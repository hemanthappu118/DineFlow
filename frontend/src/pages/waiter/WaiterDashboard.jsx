import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { BellRing, Grid, PlusCircle, Receipt, Utensils } from 'lucide-react';
import { tableService } from '../../services/tableService';
import { orderService } from '../../services/orderService';
import { useSocket } from '../../hooks/useSocket';
import { useToast } from '../../hooks/useToast';
import Loader from '../../components/Loader';
import StatusBadge from '../../components/StatusBadge';

export default function WaiterDashboard() {
  const [tables, setTables] = useState([]);
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const { socket } = useSocket();
  const { showToast } = useToast();

  const loadData = useCallback(() => {
    Promise.all([tableService.getTables(), orderService.getAllOrders()])
      .then(([tRes, oRes]) => {
        setTables(tRes.tables || []);
        setOrders(oRes.orders || []);
      })
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  useEffect(() => {
    if (!socket) return;

    const handleNew = (payload) => {
      showToast(`New order ${payload?.order?.orderNumber} for Table ${payload?.order?.tableNumber}`, 'info');
      loadData();
    };
    const handleReady = (payload) => {
      showToast(payload?.message || 'An order is READY to serve!', 'success', 6000);
      loadData();
    };
    const handleBillRequest = (payload) => {
      showToast(payload?.message || 'Customer requested the bill!', 'warning', 7000);
      loadData();
    };

    socket.on('order:new', handleNew);
    socket.on('order:ready', handleReady);
    socket.on('bill:requested', handleBillRequest);
    socket.on('order:statusUpdated', loadData);
    socket.on('table:updated', loadData);
    socket.on('bill:paid', loadData);

    return () => {
      socket.off('order:new', handleNew);
      socket.off('order:ready', handleReady);
      socket.off('bill:requested', handleBillRequest);
      socket.off('order:statusUpdated', loadData);
      socket.off('table:updated', loadData);
      socket.off('bill:paid', loadData);
    };
  }, [socket, loadData, showToast]);

  if (loading) return <Loader text="Loading waiter desk..." />;

  const availableCount = tables.filter((t) => t.status === 'available').length;
  const occupiedCount = tables.filter((t) => t.status === 'occupied').length;
  const readyOrders = orders.filter((o) => o.status === 'ready');
  const activeOrders = orders.filter((o) => !['completed', 'cancelled'].includes(o.status));

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Waiter POS Dashboard</h1>
          <p className="page-subtitle">Real-time table floor status, ready-food alerts, and billing</p>
        </div>
        <div style={{ display: 'flex', gap: '0.6rem', flexWrap: 'wrap' }}>
          <Link to="/waiter/create-order" className="btn btn-primary btn-sm">
            <PlusCircle size={15} /> New Order
          </Link>
          <Link to="/waiter/billing" className="btn btn-outline btn-sm">
            <Receipt size={15} /> Billing &amp; Pay
          </Link>
        </div>
      </div>

      {readyOrders.length > 0 && (
        <div
          className="card"
          style={{
            marginBottom: '1.5rem',
            borderColor: 'rgba(16, 185, 129, 0.5)',
            background: 'rgba(16, 185, 129, 0.1)',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', marginBottom: '0.75rem', color: '#34d399', fontWeight: 700 }}>
            <BellRing size={20} /> {readyOrders.length} Order(s) Ready in Kitchen for Pickup!
          </div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.65rem' }}>
            {readyOrders.map((o) => (
              <Link
                key={o._id}
                to="/waiter/orders"
                className="btn btn-success btn-sm"
              >
                Table {o.tableNumber} · {o.orderNumber}
              </Link>
            ))}
          </div>
        </div>
      )}

      <div className="kpi-grid">
        <div className="kpi-card">
          <div>
            <div className="kpi-label">Available Tables</div>
            <div className="kpi-value" style={{ color: '#34d399' }}>{availableCount}</div>
          </div>
          <div className="kpi-icon"><Grid size={20} /></div>
        </div>
        <div className="kpi-card">
          <div>
            <div className="kpi-label">Occupied Tables</div>
            <div className="kpi-value" style={{ color: '#f87171' }}>{occupiedCount}</div>
          </div>
          <div className="kpi-icon"><Utensils size={20} /></div>
        </div>
        <div className="kpi-card">
          <div>
            <div className="kpi-label">Ready to Serve</div>
            <div className="kpi-value" style={{ color: 'var(--accent-gold)' }}>{readyOrders.length}</div>
          </div>
          <div className="kpi-icon"><BellRing size={20} /></div>
        </div>
        <div className="kpi-card">
          <div>
            <div className="kpi-label">Active Orders</div>
            <div className="kpi-value">{activeOrders.length}</div>
          </div>
          <div className="kpi-icon"><Receipt size={20} /></div>
        </div>
      </div>

      <div className="card">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
          <h3>Active Dining Orders</h3>
          <Link to="/waiter/orders" style={{ color: 'var(--accent-gold)', fontSize: '0.86rem' }}>Manage Orders</Link>
        </div>
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Order #</th>
                <th>Table</th>
                <th>Guest</th>
                <th>Items</th>
                <th>Amount</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {activeOrders.slice(0, 8).map((order) => (
                <tr key={order._id}>
                  <td><strong>{order.orderNumber}</strong></td>
                  <td>{order.tableNumber}</td>
                  <td>{order.guestName}</td>
                  <td>{order.items.reduce((s, i) => s + i.quantity, 0)}</td>
                  <td>₹{Number(order.totalAmount).toFixed(2)}</td>
                  <td><StatusBadge status={order.status} /></td>
                </tr>
              ))}
              {activeOrders.length === 0 && (
                <tr>
                  <td colSpan={6} style={{ textAlign: 'center', color: 'var(--text-muted)' }}>
                    No active orders right now.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
