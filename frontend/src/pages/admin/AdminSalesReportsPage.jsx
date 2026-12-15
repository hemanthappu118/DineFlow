import { useEffect, useState } from 'react';
import { Calendar, TrendingUp, CreditCard } from 'lucide-react';
import { adminService } from '../../services/adminService';
import { billingService } from '../../services/billingService';
import Loader from '../../components/Loader';

export default function AdminSalesReportsPage() {
  const [analytics, setAnalytics] = useState(null);
  const [payments, setPayments] = useState([]);
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [loading, setLoading] = useState(true);

  const fetchReport = () => {
    setLoading(true);
    Promise.all([
      adminService.getAnalytics({
        startDate: startDate || undefined,
        endDate: endDate || undefined,
      }),
      billingService.getPayments(),
    ])
      .then(([aRes, pRes]) => {
        setAnalytics(aRes.analytics);
        setPayments(pRes.payments || []);
      })
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    fetchReport();
  }, []);

  if (loading) return <Loader text="Running MongoDB aggregation reports..." />;
  if (!analytics) return null;

  const { summary, paymentMethods, popularItems, monthlyRevenue } = analytics;

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Sales Analytics &amp; Reports</h1>
          <p className="page-subtitle">MongoDB aggregation reports with date-range filtering</p>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            fetchReport();
          }}
          style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap', alignItems: 'center' }}
        >
          <Calendar size={16} color="#f59e0b" />
          <input type="date" className="form-control" style={{ width: 'auto' }} value={startDate} onChange={(e) => setStartDate(e.target.value)} />
          <span>to</span>
          <input type="date" className="form-control" style={{ width: 'auto' }} value={endDate} onChange={(e) => setEndDate(e.target.value)} />
          <button type="submit" className="btn btn-primary btn-sm">Apply</button>
          {(startDate || endDate) && (
            <button
              type="button"
              className="btn btn-outline btn-sm"
              onClick={() => {
                setStartDate('');
                setEndDate('');
                setTimeout(fetchReport, 0);
              }}
            >
              Clear
            </button>
          )}
        </form>
      </div>

      <div className="kpi-grid">
        <div className="kpi-card">
          <div><div className="kpi-label">Filtered Revenue</div><div className="kpi-value" style={{ color: 'var(--accent-gold)' }}>₹{summary.totalRevenue.toFixed(2)}</div></div>
          <div className="kpi-icon"><TrendingUp size={20} /></div>
        </div>
        <div className="kpi-card">
          <div><div className="kpi-label">Weekly Revenue (7d)</div><div className="kpi-value">₹{summary.weeklyRevenue.toFixed(2)}</div></div>
          <div className="kpi-icon"><TrendingUp size={20} /></div>
        </div>
        <div className="kpi-card">
          <div><div className="kpi-label">Monthly Revenue (30d)</div><div className="kpi-value">₹{summary.monthlyRevenue.toFixed(2)}</div></div>
          <div className="kpi-icon"><TrendingUp size={20} /></div>
        </div>
        <div className="kpi-card">
          <div><div className="kpi-label">Completed Orders</div><div className="kpi-value">{summary.completedOrders}</div></div>
          <div className="kpi-icon"><CreditCard size={20} /></div>
        </div>
      </div>

      <div className="grid-2" style={{ marginBottom: '1.5rem' }}>
        <div className="card">
          <h3 style={{ marginBottom: '0.9rem' }}>Payment Method Breakdown</h3>
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Method</th>
                  <th>Transactions</th>
                  <th>Total Collected</th>
                </tr>
              </thead>
              <tbody>
                {paymentMethods.map((pm) => (
                  <tr key={pm._id}>
                    <td style={{ textTransform: 'uppercase', fontWeight: 600 }}>{pm._id}</td>
                    <td>{pm.count}</td>
                    <td style={{ color: 'var(--accent-gold)', fontWeight: 700 }}>₹{Number(pm.total).toFixed(2)}</td>
                  </tr>
                ))}
                {paymentMethods.length === 0 && (
                  <tr><td colSpan={3} style={{ textAlign: 'center', color: 'var(--text-muted)' }}>No payments in range.</td></tr>
                )}
              </tbody>
            </table>
          </div>
        </div>

        <div className="card">
          <h3 style={{ marginBottom: '0.9rem' }}>Monthly Revenue Ledger</h3>
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Month</th>
                  <th>Transactions</th>
                  <th>Revenue</th>
                </tr>
              </thead>
              <tbody>
                {monthlyRevenue.map((m) => (
                  <tr key={m._id}>
                    <td><strong>{m._id}</strong></td>
                    <td>{m.transactions}</td>
                    <td style={{ color: 'var(--accent-gold)', fontWeight: 700 }}>₹{Number(m.revenue).toFixed(2)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      <div className="card" style={{ marginBottom: '1.5rem' }}>
        <h3 style={{ marginBottom: '0.9rem' }}>Top Performing Menu Items</h3>
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Dish Name</th>
                <th>Quantity Sold</th>
                <th>Gross Revenue</th>
              </tr>
            </thead>
            <tbody>
              {popularItems.map((item, idx) => (
                <tr key={item._id || idx}>
                  <td><strong>{item.name}</strong></td>
                  <td>{item.quantitySold}</td>
                  <td style={{ color: 'var(--accent-gold)', fontWeight: 700 }}>₹{Number(item.revenue).toFixed(2)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <div className="card">
        <h3 style={{ marginBottom: '0.9rem' }}>Recent Payment History (Simulated Mode)</h3>
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Payment #</th>
                <th>Bill #</th>
                <th>Order #</th>
                <th>Method</th>
                <th>Amount</th>
                <th>Date</th>
              </tr>
            </thead>
            <tbody>
              {payments.slice(0, 15).map((p) => (
                <tr key={p._id}>
                  <td><strong>{p.paymentNumber}</strong></td>
                  <td>{p.bill?.billNumber || '—'}</td>
                  <td>{p.order?.orderNumber || '—'}</td>
                  <td style={{ textTransform: 'uppercase' }}>{p.method}</td>
                  <td style={{ fontWeight: 700, color: '#34d399' }}>₹{Number(p.amount).toFixed(2)}</td>
                  <td>{new Date(p.createdAt).toLocaleString()}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
