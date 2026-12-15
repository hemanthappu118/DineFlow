import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Eye, ShoppingBag } from 'lucide-react';
import { orderService } from '../../services/orderService';
import { useSocket } from '../../hooks/useSocket';
import Loader from '../../components/Loader';
import EmptyState from '../../components/EmptyState';
import StatusBadge from '../../components/StatusBadge';

export default function MyOrdersPage() {
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const { socket } = useSocket();

  const fetchOrders = useCallback(() => {
    orderService
      .getMyOrders()
      .then((res) => setOrders(res.orders || []))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    fetchOrders();
  }, [fetchOrders]);

  useEffect(() => {
    if (!socket) return;
    socket.on('order:statusUpdated', fetchOrders);
    socket.on('bill:paid', fetchOrders);
    return () => {
      socket.off('order:statusUpdated', fetchOrders);
      socket.off('bill:paid', fetchOrders);
    };
  }, [socket, fetchOrders]);

  if (loading) return <Loader text="Loading your orders..." />;

  if (orders.length === 0) {
    return (
      <EmptyState
        icon={ShoppingBag}
        title="No orders yet"
        description="Browse the menu to place your first order."
        action={<Link to="/menu" className="btn btn-primary">Explore Menu</Link>}
      />
    );
  }

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">My Orders</h1>
          <p className="page-subtitle">Real-time status tracking for your dining &amp; takeaway orders</p>
        </div>
      </div>

      <div className="table-wrap">
        <table className="data-table">
          <thead>
            <tr>
              <th>Order #</th>
              <th>Table / Type</th>
              <th>Items</th>
              <th>Total</th>
              <th>Status</th>
              <th>Date</th>
              <th>Action</th>
            </tr>
          </thead>
          <tbody>
            {orders.map((order) => (
              <tr key={order._id}>
                <td><strong>{order.orderNumber}</strong></td>
                <td>{order.tableNumber} ({order.orderType})</td>
                <td>{order.items.reduce((s, i) => s + i.quantity, 0)} items</td>
                <td>₹{Number(order.totalAmount).toFixed(2)}</td>
                <td><StatusBadge status={order.status} /></td>
                <td>{new Date(order.createdAt).toLocaleString()}</td>
                <td>
                  <Link to={`/customer/orders/${order._id}`} className="btn btn-outline btn-sm">
                    <Eye size={14} /> Track
                  </Link>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
