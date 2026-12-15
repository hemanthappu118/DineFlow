import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ShoppingBag, CalendarCheck, Receipt, Utensils } from 'lucide-react';
import { orderService } from '../../services/orderService';
import { reservationService } from '../../services/reservationService';
import { billingService } from '../../services/billingService';
import { useAuth } from '../../hooks/useAuth';
import Loader from '../../components/Loader';
import StatusBadge from '../../components/StatusBadge';

export default function CustomerDashboard() {
  const { user } = useAuth();
  const [orders, setOrders] = useState([]);
  const [reservations, setReservations] = useState([]);
  const [bills, setBills] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([
      orderService.getMyOrders(),
      reservationService.getMyReservations(),
      billingService.getMyBills(),
    ])
      .then(([ordRes, resRes, billRes]) => {
        setOrders(ordRes.orders || []);
        setReservations(resRes.reservations || []);
        setBills(billRes.bills || []);
      })
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <Loader text="Loading your portal..." />;

  const activeOrders = orders.filter((o) => !['completed', 'cancelled'].includes(o.status));

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Welcome, {user?.name}</h1>
          <p className="page-subtitle">Track live orders, manage table reservations, and view receipts</p>
        </div>
        <div style={{ display: 'flex', gap: '0.6rem', flexWrap: 'wrap' }}>
          <Link to="/menu" className="btn btn-primary btn-sm"><Utensils size={15} /> Order Food</Link>
          <Link to="/reserve" className="btn btn-outline btn-sm"><CalendarCheck size={15} /> Book Table</Link>
        </div>
      </div>

      <div className="kpi-grid">
        <div className="kpi-card">
          <div>
            <div className="kpi-label">Active Orders</div>
            <div className="kpi-value">{activeOrders.length}</div>
          </div>
          <div className="kpi-icon"><ShoppingBag size={20} /></div>
        </div>
        <div className="kpi-card">
          <div>
            <div className="kpi-label">Total Orders</div>
            <div className="kpi-value">{orders.length}</div>
          </div>
          <div className="kpi-icon"><Utensils size={20} /></div>
        </div>
        <div className="kpi-card">
          <div>
            <div className="kpi-label">Reservations</div>
            <div className="kpi-value">{reservations.length}</div>
          </div>
          <div className="kpi-icon"><CalendarCheck size={20} /></div>
        </div>
        <div className="kpi-card">
          <div>
            <div className="kpi-label">Bills Recorded</div>
            <div className="kpi-value">{bills.length}</div>
          </div>
          <div className="kpi-icon"><Receipt size={20} /></div>
        </div>
      </div>

      <div className="grid-2">
        <div className="card">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
            <h3>Recent Orders</h3>
            <Link to="/customer/orders" style={{ color: 'var(--accent-gold)', fontSize: '0.86rem' }}>View All</Link>
          </div>
          {orders.length === 0 ? (
            <p style={{ color: 'var(--text-muted)' }}>No orders yet.</p>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.7rem' }}>
              {orders.slice(0, 4).map((order) => (
                <div
                  key={order._id}
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    padding: '0.75rem',
                    borderRadius: 'var(--radius-sm)',
                    background: 'var(--bg-secondary)',
                  }}
                >
                  <div>
                    <Link to={`/customer/orders/${order._id}`} style={{ fontWeight: 600, color: 'var(--accent-gold)' }}>
                      {order.orderNumber}
                    </Link>
                    <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                      Table {order.tableNumber} · ₹{Number(order.totalAmount).toFixed(0)}
                    </div>
                  </div>
                  <StatusBadge status={order.status} />
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="card">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
            <h3>Upcoming Reservations</h3>
            <Link to="/customer/reservations" style={{ color: 'var(--accent-gold)', fontSize: '0.86rem' }}>View All</Link>
          </div>
          {reservations.length === 0 ? (
            <p style={{ color: 'var(--text-muted)' }}>No reservations found.</p>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.7rem' }}>
              {reservations.slice(0, 4).map((res) => (
                <div
                  key={res._id}
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    padding: '0.75rem',
                    borderRadius: 'var(--radius-sm)',
                    background: 'var(--bg-secondary)',
                  }}
                >
                  <div>
                    <strong>{res.reservationCode}</strong>
                    <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                      Table {res.table?.tableNumber} · {res.reservationDate} at {res.timeSlot}
                    </div>
                  </div>
                  <StatusBadge status={res.status} />
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
