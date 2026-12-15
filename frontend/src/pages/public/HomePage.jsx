import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { QrCode, CalendarCheck, Flame, ChefHat, ArrowRight, Sparkles } from 'lucide-react';
import { menuService } from '../../services/menuService';
import FoodCard from '../../components/FoodCard';
import Loader from '../../components/Loader';

export default function HomePage() {
  const [featured, setFeatured] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    menuService
      .getItems({ availableOnly: 'true' })
      .then((res) => setFeatured((res.items || []).slice(0, 6)))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  return (
    <div>
      {/* Hero Banner */}
      <section
        style={{
          background:
            'radial-gradient(circle at top right, rgba(245, 158, 11, 0.16), transparent 45%), linear-gradient(180deg, #0b1120 0%, #111827 100%)',
          padding: '4.5rem 0 4rem',
          borderBottom: '1px solid var(--border-subtle)',
        }}
      >
        <div className="container" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: '2.5rem', alignItems: 'center' }}>
          <div>
            <span className="badge badge-warning" style={{ marginBottom: '1rem' }}>
              <Sparkles size={14} /> Smart QR Dining &amp; Live Kitchen Sync
            </span>
            <h1 style={{ fontSize: 'clamp(2rem, 4.2vw, 3.1rem)', marginBottom: '1rem' }}>
              Fine Dining Meets <span style={{ color: 'var(--accent-gold)' }}>Instant Flow</span>
            </h1>
            <p style={{ color: 'var(--text-secondary)', fontSize: '1.03rem', marginBottom: '1.75rem', maxWidth: '540px' }}>
              Scan your table QR code to browse our live kitchen menu, customize dishes, track
              preparation in real time, or reserve your favorite table in seconds.
            </p>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.85rem' }}>
              <Link to="/menu" className="btn btn-primary btn-lg">
                Explore Digital Menu <ArrowRight size={18} />
              </Link>
              <Link to="/reserve" className="btn btn-outline btn-lg">
                <CalendarCheck size={18} /> Reserve a Table
              </Link>
            </div>
          </div>

          <div className="card" style={{ borderColor: 'var(--border-accent)', background: 'rgba(30, 41, 59, 0.85)' }}>
            <h3 style={{ marginBottom: '1rem', fontSize: '1.15rem' }}>How DineFlow Works</h3>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
              <div style={{ display: 'flex', gap: '0.85rem', alignItems: 'flex-start' }}>
                <div className="kpi-icon"><QrCode size={20} /></div>
                <div>
                  <strong>1. Scan &amp; Browse (No Mandatory Signup)</strong>
                  <p style={{ color: 'var(--text-muted)', fontSize: '0.86rem' }}>
                    Scan any table QR code to automatically link your table and order directly.
                  </p>
                </div>
              </div>
              <div style={{ display: 'flex', gap: '0.85rem', alignItems: 'flex-start' }}>
                <div className="kpi-icon"><ChefHat size={20} /></div>
                <div>
                  <strong>2. Instant KOT &amp; Live Kitchen Tracking</strong>
                  <p style={{ color: 'var(--text-muted)', fontSize: '0.86rem' }}>
                    Orders route to our kitchen display immediately via Socket.IO with live status steps.
                  </p>
                </div>
              </div>
              <div style={{ display: 'flex', gap: '0.85rem', alignItems: 'flex-start' }}>
                <div className="kpi-icon"><Flame size={20} /></div>
                <div>
                  <strong>3. Reserve &amp; Dine Seamlessly</strong>
                  <p style={{ color: 'var(--text-muted)', fontSize: '0.86rem' }}>
                    Receive a unique reservation code and transparent itemized billing.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Featured Menu Section */}
      <section className="page-section">
        <div className="container">
          <div className="page-header">
            <div>
              <h2 className="page-title">Chef&apos;s Signature Dishes</h2>
              <p className="page-subtitle">Freshly pulled from our live MongoDB kitchen catalog</p>
            </div>
            <Link to="/menu" className="btn btn-outline">
              View Full Menu <ArrowRight size={16} />
            </Link>
          </div>

          {loading ? (
            <Loader text="Loading signature dishes..." />
          ) : (
            <div className="menu-grid">
              {featured.map((item) => (
                <FoodCard key={item._id} item={item} />
              ))}
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
