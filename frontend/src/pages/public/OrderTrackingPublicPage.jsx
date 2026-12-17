import { useCallback, useEffect, useState } from 'react';
import { useParams, useSearchParams } from 'react-router-dom';
import { Search, RefreshCw, Receipt, MapPin, BellRing } from 'lucide-react';
import { orderService } from '../../services/orderService';
import { useSocket } from '../../hooks/useSocket';
import { useToast } from '../../hooks/useToast';
import OrderStatusStepper from '../../components/OrderStatusStepper';
import StatusBadge from '../../components/StatusBadge';
import PrintableBill from '../../components/PrintableBill';

export default function OrderTrackingPublicPage() {
  const { orderNumber: paramNumber } = useParams();
  const [searchParams] = useSearchParams();
  const initialNumber = paramNumber || searchParams.get('order') || '';

  const [orderNumberInput, setOrderNumberInput] = useState(initialNumber);
  const [orderData, setOrderData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [showBill, setShowBill] = useState(false);
  const [requestingBill, setRequestingBill] = useState(false);

  const { socket, joinOrderRoom } = useSocket();
  const { showToast } = useToast();

  const fetchOrder = useCallback(async (num) => {
    if (!num || !num.trim()) return;
    setLoading(true);
    setError('');
    try {
      const res = await orderService.trackByOrderNumber(num.trim());
      setOrderData(res);
    } catch (err) {
      setOrderData(null);
      setError(err.response?.data?.message || 'Order not found.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (initialNumber) {
      fetchOrder(initialNumber);
    }
  }, [initialNumber, fetchOrder]);

  useEffect(() => {
    if (!socket || !orderData?.order?._id) return;
    const orderId = orderData.order._id;
    joinOrderRoom(orderId);

    const handleUpdate = (payload) => {
      if (payload?.order?._id === orderId || payload?.kot?.order === orderId) {
        fetchOrder(orderData.order.orderNumber);
      }
    };

    socket.on('order:statusUpdated', handleUpdate);
    socket.on('kot:updated', handleUpdate);
    socket.on('bill:paid', handleUpdate);

    return () => {
      socket.off('order:statusUpdated', handleUpdate);
      socket.off('kot:updated', handleUpdate);
      socket.off('bill:paid', handleUpdate);
    };
  }, [socket, orderData?.order?._id, orderData?.order?.orderNumber, joinOrderRoom, fetchOrder]);

  const order = orderData?.order;

  const handleRequestBill = async () => {
    if (!order) return;
    setRequestingBill(true);
    try {
      const res = await orderService.requestBillByOrderNumber(order.orderNumber);
      showToast(res.message, 'success');
      fetchOrder(order.orderNumber);
    } catch (err) {
      showToast(err.response?.data?.message || 'Could not request bill.', 'error');
    } finally {
      setRequestingBill(false);
    }
  };

  return (
    <div className="container page-section" style={{ maxWidth: '780px' }}>
      <div className="page-header">
        <div>
          <h1 className="page-title">Live Order Tracking</h1>
          <p className="page-subtitle">Real-time kitchen &amp; delivery progress synced via Socket.IO</p>
        </div>
      </div>

      <form
        className="card"
        onSubmit={(e) => {
          e.preventDefault();
          fetchOrder(orderNumberInput);
        }}
        style={{ display: 'flex', gap: '0.75rem', marginBottom: '1.5rem', flexWrap: 'wrap' }}
      >
        <input
          type="text"
          className="form-control"
          placeholder="Enter Order Number (e.g. ORD-...)"
          value={orderNumberInput}
          onChange={(e) => setOrderNumberInput(e.target.value.toUpperCase())}
          style={{ flex: 1, minWidth: '200px' }}
          required
        />
        <button type="submit" className="btn btn-primary" disabled={loading}>
          <Search size={16} /> {loading ? 'Tracking...' : 'Track Order'}
        </button>
      </form>

      {error && (
        <div className="card" style={{ borderColor: 'rgba(239,68,68,0.4)', color: '#fca5a5' }}>
          {error}
        </div>
      )}

      {order && (
        <div className="card">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.75rem' }}>
            <div>
              <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>ORDER CONFIRMATION</div>
              <h2 style={{ color: 'var(--accent-gold)' }}>{order.orderNumber}</h2>
              <div style={{ fontSize: '0.86rem', color: 'var(--text-secondary)', marginTop: '0.2rem' }}>
                Service: <strong style={{ textTransform: 'capitalize' }}>{order.orderType}</strong> ({order.tableNumber}) · KOT: <strong>{orderData.kot?.kotNumber || 'Generated'}</strong>
              </div>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
              <StatusBadge status={order.status} />
              <StatusBadge status={order.paymentStatus} />
              <button
                className="btn btn-outline btn-sm"
                onClick={() => fetchOrder(order.orderNumber)}
                title="Refresh Status"
              >
                <RefreshCw size={14} />
              </button>
            </div>
          </div>

          {order.orderType === 'delivery' && order.deliveryAddress?.fullAddress && (
            <div style={{ marginTop: '0.9rem', padding: '0.75rem', borderRadius: 'var(--radius-sm)', background: 'var(--bg-secondary)', fontSize: '0.86rem', display: 'flex', gap: '0.5rem', alignItems: 'flex-start' }}>
              <MapPin size={16} color="#f59e0b" style={{ flexShrink: 0, marginTop: '2px' }} />
              <div>
                <strong>Delivery Address ({order.guestName} · {order.guestPhone}):</strong>{' '}
                {order.deliveryAddress.fullAddress}, {order.deliveryAddress.city} - {order.deliveryAddress.pincode}
                {order.deliveryAddress.landmark ? ` (Near ${order.deliveryAddress.landmark})` : ''}
              </div>
            </div>
          )}

          <OrderStatusStepper status={order.status} />

          <h3 style={{ fontSize: '1rem', marginTop: '1rem', marginBottom: '0.65rem' }}>Ordered Items</h3>
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Dish</th>
                  <th>Qty</th>
                  <th>Price</th>
                  <th style={{ textAlign: 'right' }}>Total</th>
                </tr>
              </thead>
              <tbody>
                {order.items.map((item, idx) => (
                  <tr key={idx}>
                    <td>
                      <div>{item.name}</div>
                      {item.specialInstructions && (
                        <small style={{ color: 'var(--accent-gold)' }}>Note: {item.specialInstructions}</small>
                      )}
                    </td>
                    <td>{item.quantity}</td>
                    <td>₹{Number(item.price).toFixed(2)}</td>
                    <td style={{ textAlign: 'right' }}>₹{(item.price * item.quantity).toFixed(2)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '1.1rem', flexWrap: 'wrap', gap: '0.75rem' }}>
            <div>
              <div style={{ fontSize: '1.08rem', fontWeight: 700 }}>
                Total Payable: <span style={{ color: 'var(--accent-gold)' }}>₹{Number(order.totalAmount).toFixed(2)}</span>
              </div>
              <small style={{ color: 'var(--text-muted)' }}>
                Payment Method: {order.paymentMethod?.toUpperCase()} ({order.paymentStatus})
              </small>
            </div>
            <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
              {order.status !== 'cancelled' && (!orderData.bill || orderData.bill.paymentStatus !== 'paid') && (
                <button
                  className="btn btn-outline btn-sm"
                  disabled={requestingBill || order.billRequested}
                  onClick={handleRequestBill}
                >
                  <BellRing size={15} /> {order.billRequested ? 'Bill Requested ✓' : requestingBill ? 'Notifying...' : 'Request Bill'}
                </button>
              )}
              {orderData.bill && (
                <button className="btn btn-primary btn-sm" onClick={() => setShowBill(true)}>
                  <Receipt size={15} /> View / Print Bill
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {showBill && orderData?.bill && (
        <PrintableBill bill={orderData.bill} onClose={() => setShowBill(false)} />
      )}
    </div>
  );
}
