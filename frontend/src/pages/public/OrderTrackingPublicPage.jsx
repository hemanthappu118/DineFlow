import { useCallback, useEffect, useState } from 'react';
import { useParams, useSearchParams } from 'react-router-dom';
import { Search, RefreshCw, Receipt } from 'lucide-react';
import { orderService } from '../../services/orderService';
import { useSocket } from '../../hooks/useSocket';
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

  const { socket, joinOrderRoom } = useSocket();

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

  return (
    <div className="container page-section" style={{ maxWidth: '760px' }}>
      <div className="page-header">
        <div>
          <h1 className="page-title">Live Order Tracking</h1>
          <p className="page-subtitle">Real-time kitchen &amp; service progress synced via Socket.IO</p>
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

      {orderData?.order && (
        <div className="card">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.75rem' }}>
            <div>
              <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>ORDER NUMBER</div>
              <h2 style={{ color: 'var(--accent-gold)' }}>{orderData.order.orderNumber}</h2>
              <div style={{ fontSize: '0.86rem', color: 'var(--text-secondary)', marginTop: '0.2rem' }}>
                Table: <strong>{orderData.order.tableNumber}</strong> · KOT: <strong>{orderData.kot?.kotNumber || 'Generated'}</strong>
              </div>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
              <StatusBadge status={orderData.order.status} />
              <button
                className="btn btn-outline btn-sm"
                onClick={() => fetchOrder(orderData.order.orderNumber)}
                title="Refresh Status"
              >
                <RefreshCw size={14} />
              </button>
            </div>
          </div>

          <OrderStatusStepper status={orderData.order.status} />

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
                {orderData.order.items.map((item, idx) => (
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
            <div style={{ fontSize: '1.05rem', fontWeight: 700 }}>
              Order Subtotal: <span style={{ color: 'var(--accent-gold)' }}>₹{Number(orderData.order.totalAmount).toFixed(2)}</span>
            </div>
            {orderData.bill && (
              <button className="btn btn-primary btn-sm" onClick={() => setShowBill(true)}>
                <Receipt size={15} /> View Bill ({orderData.bill.paymentStatus})
              </button>
            )}
          </div>
        </div>
      )}

      {showBill && orderData?.bill && (
        <PrintableBill bill={orderData.bill} onClose={() => setShowBill(false)} />
      )}
    </div>
  );
}
