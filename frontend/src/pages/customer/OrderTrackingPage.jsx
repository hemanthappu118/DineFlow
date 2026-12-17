import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, RefreshCw, Receipt, BellRing } from 'lucide-react';
import { orderService } from '../../services/orderService';
import { useSocket } from '../../hooks/useSocket';
import { useToast } from '../../hooks/useToast';
import Loader from '../../components/Loader';
import StatusBadge from '../../components/StatusBadge';
import OrderStatusStepper from '../../components/OrderStatusStepper';
import PrintableBill from '../../components/PrintableBill';

export default function OrderTrackingPage() {
  const { id } = useParams();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [showBill, setShowBill] = useState(false);
  const [requestingBill, setRequestingBill] = useState(false);

  const { socket, joinOrderRoom } = useSocket();
  const { showToast } = useToast();

  const fetchOrder = useCallback(() => {
    orderService
      .getOrderById(id)
      .then((res) => setData(res))
      .finally(() => setLoading(false));
  }, [id]);

  useEffect(() => {
    fetchOrder();
  }, [fetchOrder]);

  useEffect(() => {
    if (!socket || !id) return;
    joinOrderRoom(id);

    const onUpdate = (payload) => {
      if (payload?.order?._id === id || payload?.kot?.order === id) {
        fetchOrder();
      }
    };

    socket.on('order:statusUpdated', onUpdate);
    socket.on('kot:updated', onUpdate);
    socket.on('bill:paid', onUpdate);

    const handleRequestBill = async () => {
    setRequestingBill(true);
    try {
      const res = await orderService.requestBillById(order._id);
      showToast(res.message, 'success');
      fetchOrder();
    } catch (err) {
      showToast(err.response?.data?.message || 'Could not request bill.', 'error');
    } finally {
      setRequestingBill(false);
    }
  };

  return () => {
      socket.off('order:statusUpdated', onUpdate);
      socket.off('kot:updated', onUpdate);
      socket.off('bill:paid', onUpdate);
    };
  }, [socket, id, joinOrderRoom, fetchOrder]);

  if (loading) return <Loader text="Loading order tracking..." />;
  if (!data?.order) return <div className="card">Order not found.</div>;

  const { order, kot, bill } = data;

  const handleRequestBill = async () => {
    setRequestingBill(true);
    try {
      const res = await orderService.requestBillById(order._id);
      showToast(res.message, 'success');
      fetchOrder();
    } catch (err) {
      showToast(err.response?.data?.message || 'Could not request bill.', 'error');
    } finally {
      setRequestingBill(false);
    }
  };

  return (
    <div>
      <Link to="/customer/orders" className="btn btn-outline btn-sm" style={{ marginBottom: '1rem' }}>
        <ArrowLeft size={15} /> Back to My Orders
      </Link>

      <div className="card">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.75rem' }}>
          <div>
            <h1 style={{ fontSize: '1.45rem', color: 'var(--accent-gold)' }}>{order.orderNumber}</h1>
            <p style={{ color: 'var(--text-muted)', fontSize: '0.88rem' }}>
              Service: <strong style={{ textTransform: 'capitalize' }}>{order.orderType}</strong> ({order.tableNumber}) · KOT: <strong>{kot?.kotNumber || 'N/A'}</strong>
            </p>
          </div>
          <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center', flexWrap: 'wrap' }}>
            <StatusBadge status={order.status} />
            <StatusBadge status={order.paymentStatus} />
            <button className="btn btn-outline btn-sm" onClick={fetchOrder}>
              <RefreshCw size={14} /> Refresh
            </button>
          </div>
        </div>

        {order.orderType === 'delivery' && order.deliveryAddress?.fullAddress && (
          <div style={{ marginTop: '0.85rem', padding: '0.75rem', borderRadius: 'var(--radius-sm)', background: 'var(--bg-secondary)', fontSize: '0.85rem' }}>
            <strong>Delivery To ({order.guestName} · {order.guestPhone}):</strong>{' '}
            {order.deliveryAddress.fullAddress}, {order.deliveryAddress.city} - {order.deliveryAddress.pincode}
            {order.deliveryAddress.landmark ? ` (Near ${order.deliveryAddress.landmark})` : ''}
          </div>
        )}

        <OrderStatusStepper status={order.status} />

        <div className="table-wrap" style={{ marginTop: '1rem' }}>
          <table className="data-table">
            <thead>
              <tr>
                <th>Item</th>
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
            <div style={{ fontWeight: 700, fontSize: '1.08rem' }}>
              Total Payable: <span style={{ color: 'var(--accent-gold)' }}>₹{Number(order.totalAmount).toFixed(2)}</span>
            </div>
            <small style={{ color: 'var(--text-muted)' }}>
              Payment: {order.paymentMethod?.toUpperCase()} ({order.paymentStatus})
              {order.discountAmount > 0 ? ` · Saved ₹${Number(order.discountAmount).toFixed(2)}` : ''}
            </small>
          </div>
          <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
            {order.status !== 'cancelled' && (!bill || bill.paymentStatus !== 'paid') && (
              <button
                className="btn btn-outline btn-sm"
                disabled={requestingBill || order.billRequested}
                onClick={handleRequestBill}
              >
                <BellRing size={15} /> {order.billRequested ? 'Bill Requested ✓' : requestingBill ? 'Notifying...' : 'Request Bill'}
              </button>
            )}
            {bill && (
              <button className="btn btn-primary btn-sm" onClick={() => setShowBill(true)}>
                <Receipt size={15} /> View / Print Bill ({bill.paymentStatus})
              </button>
            )}
          </div>
        </div>
      </div>

      {showBill && bill && <PrintableBill bill={bill} onClose={() => setShowBill(false)} />}
    </div>
  );
}
