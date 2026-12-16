import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  DollarSign,
  ShoppingBag,
  Users,
  Grid,
  CalendarClock,
  AlertTriangle,
  TrendingUp,
} from 'lucide-react';
import { adminService } from '../../services/adminService';
import { useSocket } from '../../hooks/useSocket';
import Loader from '../../components/Loader';

export default function AdminDashboard() {
  const [analytics, setAnalytics] = useState(null);
  const [loading, setLoading] = useState(true);
  const { socket } = useSocket();

  const loadAnalytics = useCallback(() => {
    adminService
      .getAnalytics()
      .then((res) => setAnalytics(res.analytics))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    loadAnalytics();
  }, [loadAnalytics]);

  useEffect(() => {
    if (!socket) return;
    socket.on('order:new', loadAnalytics);
    socket.on('bill:paid', loadAnalytics);
    socket.on('table:updated', loadAnalytics);
    return () => {
      socket.off('order:new', loadAnalytics);
      socket.off('bill:paid', loadAnalytics);
      socket.off('table:updated', loadAnalytics);
    };
  }, [socket, loadAnalytics]);

  if (loading) return <Loader text="Calculating live MongoDB analytics..." />;
  if (!analytics) return <div className="card">Could not load analytics.</div>;

  const { summary, dailyRevenue, popularItems, lowStockItems } = analytics;
  const maxDailyRev = Math.max(...dailyRevenue.map((d) => d.revenue), 1);

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Admin Overview</h1>
          <p className="page-subtitle">Real-time operational KPIs and MongoDB sales aggregations</p>
        </div>
        <Link to="/admin/reports" className="btn btn-primary btn-sm">
          <TrendingUp size={15} /> Detailed Sales Reports
        </Link>
      </div>

      <div className="kpi-grid">
        <div className="kpi-card">
          <div>
            <div className="kpi-label">Total Revenue</div>
            <div className="kpi-value" style={{ color: 'var(--accent-gold)' }}>₹{summary.totalRevenue.toFixed(0)}</div>
            <small style={{ color: 'var(--text-muted)' }}>Today: ₹{summary.todayRevenue.toFixed(0)}</small>
          </div>
          <div className="kpi-icon"><DollarSign size={20} /></div>
        </div>

        <div className="kpi-card">
          <div>
            <div className="kpi-label">Total Orders</div>
            <div className="kpi-value">{summary.totalOrders}</div>
            <small style={{ color: '#fbbf24' }}>Pending: {summary.pendingOrders}</small>
          </div>
          <div className="kpi-icon"><ShoppingBag size={20} /></div>
        </div>

        <div className="kpi-card">
          <div>
            <div className="kpi-label">Available Tables</div>
            <div className="kpi-value">{summary.availableTables} / {summary.totalTables}</div>
            <small style={{ color: 'var(--text-muted)' }}>Pending Reservations: {summary.pendingReservations}</small>
          </div>
          <div className="kpi-icon"><Grid size={20} /></div>
        </div>

        <div className="kpi-card">
          <div>
            <div className="kpi-label">Registered Customers</div>
            <div className="kpi-value">{summary.totalCustomers}</div>
            <small style={{ color: summary.lowStockCount > 0 ? '#f87171' : '#34d399' }}>
              Low Stock Alerts: {summary.lowStockCount}
            </small>
          </div>
          <div className="kpi-icon"><Users size={20} /></div>
        </div>
      </div>

      <div className="grid-2" style={{ marginBottom: '1.5rem' }}>
        {/* Daily Revenue Bar Chart */}
        <div className="card">
          <h3 style={{ marginBottom: '1rem' }}>Daily Revenue Trend</h3>
          {dailyRevenue.length === 0 ? (
            <p style={{ color: 'var(--text-muted)' }}>No completed payments recorded yet.</p>
          ) : (
            <div style={{ display: 'flex', alignItems: 'flex-end', gap: '0.6rem', height: '200px', paddingTop: '1rem' }}>
              {dailyRevenue.map((day) => {
                const heightPct = Math.max(10, Math.round((day.revenue / maxDailyRev) * 100));
                return (
                  <div
                    key={day._id}
                    style={{
                      flex: 1,
                      display: 'flex',
                      flexDirection: 'column',
                      alignItems: 'center',
                      height: '100%',
                      justifyContent: 'flex-end',
                      gap: '0.35rem',
                    }}
                    title={`${day._id}: ₹${day.revenue.toFixed(2)} (${day.transactions} tx)`}
                  >
                    <small style={{ fontSize: '0.7rem', color: 'var(--accent-gold)' }}>
                      ₹{day.revenue.toFixed(0)}
                    </small>
                    <div
                      style={{
                        width: '100%',
                        maxWidth: '42px',
                        height: `${heightPct}%`,
                        borderRadius: '6px 6px 0 0',
                        background: 'var(--accent-gradient)',
                      }}
                    />
                    <small style={{ fontSize: '0.68rem', color: 'var(--text-muted)' }}>
                      {day._id.slice(5)}
                    </small>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Popular Food Items */}
        <div className="card">
          <h3 style={{ marginBottom: '1rem' }}>Most Popular Dishes</h3>
          {popularItems.length === 0 ? (
            <p style={{ color: 'var(--text-muted)' }}>No order data yet.</p>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.6rem' }}>
              {popularItems.slice(0, 5).map((item, idx) => (
                <div
                  key={item._id || idx}
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    padding: '0.65rem 0.85rem',
                    borderRadius: 'var(--radius-sm)',
                    background: 'var(--bg-secondary)',
                  }}
                >
                  <div>
                    <strong>{idx + 1}. {item.name}</strong>
                    <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                      {item.quantitySold} portions sold
                    </div>
                  </div>
                  <strong style={{ color: 'var(--accent-gold)' }}>₹{item.revenue.toFixed(0)}</strong>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Low Stock Alerts */}
      {lowStockItems.length > 0 && (
        <div className="card" style={{ borderColor: 'rgba(239, 68, 68, 0.45)' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.85rem' }}>
            <h3 style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', color: '#f87171' }}>
              <AlertTriangle size={18} /> Low Inventory Alerts
            </h3>
            <Link to="/admin/inventory" className="btn btn-outline btn-sm">Restock Inventory</Link>
          </div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.65rem' }}>
            {lowStockItems.map((inv) => (
              <span key={inv._id} className="badge badge-danger">
                {inv.itemName}: {Number(Number(inv.quantity).toFixed(2))} {inv.unit} (Min: {inv.minThreshold})
              </span>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
