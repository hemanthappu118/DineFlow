import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Utensils, Receipt } from 'lucide-react';
import { orderService } from '../../services/orderService';
import { useSocket } from '../../hooks/useSocket';
import { useToast } from '../../hooks/useToast';
import Loader from '../../components/Loader';
import StatusBadge from '../../components/StatusBadge';

export default function WaiterOrdersPage() {
  const [orders, setOrders] = useState([]);
  const [filter, setFilter] = useState('active');
  const [loading, setLoading] = useState(true);
  const { socket } = useSocket();
  const { showToast } = useToast();

  const loadOrders = useCallback(() => {
    orderService
      .getAllOrders()
      .then((res) => setOrders(res.orders || []))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    loadOrders();
  }, [loadOrders]);

  useEffect(() => {
    if (!socket) return;
    const handleBillRequested = (payload) => {
      showToast(payload?.message || 'Customer requested a bill!', 'warning', 7000);
      loadOrders();
    };

    socket.on('order:new', loadOrders);
    socket.on('order:statusUpdated', loadOrders);
    socket.on('order:ready', loadOrders);
    socket.on('bill:requested', handleBillRequested);
    socket.on('bill:paid', loadOrders);

    return () => {
      socket.off('order:new', loadOrders);
      socket.off('order:statusUpdated', loadOrders);
      socket.off('order:ready', loadOrders);
      socket.off('bill:requested', handleBillRequested);
      socket.off('bill:paid', loadOrders);
    };
  }, [socket, loadOrders]);

  const handleStatus = async (orderId, nextStatus) => {
    try {
      const res = await orderService.updateOrderStatus(orderId, nextStatus);
      showToast(res.message, 'success');
      loadOrders();
    } catch (err) {
      showToast(err.response?.data?.message || 'Status update failed.', 'error');
    }
  };

  if (loading) return <Loader text="Loading orders..." />;

  const visibleOrders = orders.filter((o) => {
    if (filter === 'active') return !['completed', 'cancelled'].includes(o.status);
    if (filter === 'ready') return o.status === 'ready';
    return true;
  });

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Order Tracking (Waiter)</h1>
          <p className="page-subtitle">Monitor kitchen preparation and mark ready orders as served</p>
        </div>
        <div style={{ display: 'flex', gap: '0.5rem' }}>
          <button className={`btn btn-sm ${filter === 'active' ? 'btn-primary' : 'btn-outline'}`} onClick={() => setFilter('active')}>Active</button>
          <button className={`btn btn-sm ${filter === 'ready' ? 'btn-primary' : 'btn-outline'}`} onClick={() => setFilter('ready')}>Ready</button>
          <button className={`btn btn-sm ${filter === 'all' ? 'btn-primary' : 'btn-outline'}`} onClick={() => setFilter('all')}>All</button>
        </div>
      </div>

      <div className="table-wrap">
        <table className="data-table">
          <thead>
            <tr>
              <th>Order #</th>
              <th>Table</th>
              <th>Guest</th>
              <th>Dishes</th>
              <th>Total</th>
              <th>Status</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {visibleOrders.map((order) => (
              <tr key={order._id}>
                <td>
                  <strong>{order.orderNumber}</strong>
                  <div style={{ fontSize: '0.74rem', color: 'var(--text-muted)', textTransform: 'uppercase' }}>
                    {order.orderType}
                  </div>
                </td>
                <td>
                  <div>{order.tableNumber}</div>
                  {order.orderType === 'delivery' && order.deliveryAddress?.fullAddress && (
                    <small style={{ color: 'var(--text-muted)' }}>
                      {order.deliveryAddress.fullAddress}, {order.deliveryAddress.city}
                    </small>
                  )}
                </td>
                <td>
                  <div>{order.guestName}</div>
                  {order.guestPhone && <small style={{ color: 'var(--text-muted)' }}>{order.guestPhone}</small>}
                </td>
                <td style={{ fontSize: '0.82rem' }}>
                  {order.items.map((i, idx) => (
                    <div key={idx}>{i.quantity} × {i.name}</div>
                  ))}
                </td>
                <td>
                  <div>₹{Number(order.totalAmount).toFixed(2)}</div>
                  <StatusBadge status={order.paymentStatus || 'unpaid'} />
                </td>
                <td>
                  <StatusBadge status={order.status} />
                  {order.billRequested && order.paymentStatus !== 'paid' && (
                    <div style={{ marginTop: '0.25rem' }}>
                      <span className="badge badge-warning" style={{ fontSize: '0.7rem' }}>Bill Requested</span>
                    </div>
                  )}
                </td>
                <td>
                  <div style={{ display: 'flex', gap: '0.45rem', flexWrap: 'wrap' }}>
                    {order.status === 'ready' && (
                      <button className="btn btn-success btn-sm" onClick={() => handleStatus(order._id, 'served')}>
                        <Utensils size={14} /> Mark Served
                      </button>
                    )}
                    {['served', 'ready', 'preparing', 'accepted', 'pending'].includes(order.status) && (
                      <Link to={`/waiter/billing?orderId=${order._id}`} className="btn btn-primary btn-sm">
                        <Receipt size={14} /> Bill
                      </Link>
                    )}
                    {order.status === 'pending' && (
                      <button className="btn btn-danger btn-sm" onClick={() => handleStatus(order._id, 'cancelled')}>
                        Cancel
                      </button>
                    )}
                  </div>
                </td>
              </tr>
            ))}
            {visibleOrders.length === 0 && (
              <tr>
                <td colSpan={7} style={{ textAlign: 'center', color: 'var(--text-muted)' }}>
                  No orders in this filter.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
