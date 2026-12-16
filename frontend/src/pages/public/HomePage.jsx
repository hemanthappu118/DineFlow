import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  QrCode,
  CalendarCheck,
  Truck,
  ArrowRight,
  Sparkles,
  Globe2,
  Star,
} from 'lucide-react';
import { menuService } from '../../services/menuService';
import FoodCard from '../../components/FoodCard';
import Loader from '../../components/Loader';

const CUISINES = [
  { name: 'Indian', tagline: 'Tandoor, Curries & Biryani' },
  { name: 'Italian', tagline: 'Wood-Fired Pizza & Pasta' },
  { name: 'Chinese', tagline: 'Wok Noodles & Dim Sum' },
  { name: 'Mexican', tagline: 'Tacos, Nachos & Burritos' },
  { name: 'Japanese', tagline: 'Sushi, Ramen & Gyoza' },
  { name: 'Thai', tagline: 'Pad Thai & Green Curry' },
  { name: 'American', tagline: 'Smash Burgers & Desserts' },
  { name: 'Korean', tagline: 'Bibimbap & Fried Chicken' },
];

export default function HomePage() {
  const [popular, setPopular] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    menuService
      .getItems({ availableOnly: 'true', isPopular: 'true', sort: 'popular' })
      .then((res) => setPopular((res.items || []).slice(0, 8)))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  return (
    <div>
      {/* Hero Banner */}
      <section
        style={{
          background:
            'radial-gradient(circle at top right, rgba(245, 158, 11, 0.18), transparent 45%), linear-gradient(180deg, #0b1120 0%, #111827 100%)',
          padding: '4.25rem 0 3.75rem',
          borderBottom: '1px solid var(--border-subtle)',
        }}
      >
        <div
          className="container"
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))',
            gap: '2.5rem',
            alignItems: 'center',
          }}
        >
          <div>
            <span className="badge badge-warning" style={{ marginBottom: '1rem' }}>
              <Sparkles size={14} /> 8 Global Cuisines · QR Dine-In &amp; Home Delivery
            </span>
            <h1 style={{ fontSize: 'clamp(2rem, 4.2vw, 3.1rem)', marginBottom: '1rem' }}>
              Global Flavors, <span style={{ color: 'var(--accent-gold)' }}>Smart Dining</span>
            </h1>
            <p
              style={{
                color: 'var(--text-secondary)',
                fontSize: '1.03rem',
                marginBottom: '1.75rem',
                maxWidth: '550px',
              }}
            >
              Explore authentic Indian, Italian, Chinese, Mexican, Japanese, Thai, American, and
              Korean dishes at honest prices. Scan your table QR, order delivery, or book a table
              in seconds.
            </p>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.85rem' }}>
              <Link to="/menu" className="btn btn-primary btn-lg">
                Explore Full Menu <ArrowRight size={18} />
              </Link>
              <Link to="/scan" className="btn btn-secondary btn-lg">
                <QrCode size={18} /> Scan Table QR
              </Link>
              <Link to="/reserve" className="btn btn-outline btn-lg">
                <CalendarCheck size={18} /> Reserve a Table
              </Link>
            </div>
          </div>

          <div
            className="card"
            style={{
              borderColor: 'var(--border-accent)',
              background: 'rgba(30, 41, 59, 0.85)',
            }}
          >
            <h3 style={{ marginBottom: '1rem', fontSize: '1.15rem' }}>Complete Dining Experience</h3>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
              <div style={{ display: 'flex', gap: '0.85rem', alignItems: 'flex-start' }}>
                <div className="kpi-icon"><QrCode size={20} /></div>
                <div>
                  <strong>Table QR Menu &amp; Ordering</strong>
                  <p style={{ color: 'var(--text-muted)', fontSize: '0.86rem' }}>
                    Scan any table QR code to order straight to our kitchen display with zero signup friction.
                  </p>
                </div>
              </div>
              <div style={{ display: 'flex', gap: '0.85rem', alignItems: 'flex-start' }}>
                <div className="kpi-icon"><Truck size={20} /></div>
                <div>
                  <strong>Doorstep Delivery &amp; Takeaway</strong>
                  <p style={{ color: 'var(--text-muted)', fontSize: '0.86rem' }}>
                    Choose delivery with full address details, Cash on Delivery, or verified test online payment.
                  </p>
                </div>
              </div>
              <div style={{ display: 'flex', gap: '0.85rem', alignItems: 'flex-start' }}>
                <div className="kpi-icon"><CalendarCheck size={20} /></div>
                <div>
                  <strong>Smart Table Reservations</strong>
                  <p style={{ color: 'var(--text-muted)', fontSize: '0.86rem' }}>
                    Real-time capacity and time-slot checks with instant confirmation codes.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Explore 8 Cuisines */}
      <section className="page-section" style={{ paddingBottom: '1.5rem' }}>
        <div className="container">
          <div className="page-header" style={{ marginBottom: '1.25rem' }}>
            <div>
              <h2 className="page-title" style={{ display: 'flex', alignItems: 'center', gap: '0.55rem' }}>
                <Globe2 size={24} color="#f59e0b" /> Explore 8 International Cuisines
              </h2>
              <p className="page-subtitle">Tap any cuisine to filter our live menu</p>
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(210px, 1fr))', gap: '0.85rem' }}>
            {CUISINES.map((c) => (
              <Link
                key={c.name}
                to={`/menu?cuisine=${encodeURIComponent(c.name)}`}
                className="card card-hover"
                style={{ padding: '1rem 1.1rem', display: 'flex', flexDirection: 'column', gap: '0.25rem' }}
              >
                <strong style={{ color: 'var(--accent-gold)', fontSize: '1.05rem' }}>{c.name}</strong>
                <span style={{ color: 'var(--text-muted)', fontSize: '0.82rem' }}>{c.tagline}</span>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* Popular Dishes Section */}
      <section className="page-section">
        <div className="container">
          <div className="page-header">
            <div>
              <h2 className="page-title" style={{ display: 'flex', alignItems: 'center', gap: '0.55rem' }}>
                <Star size={24} color="#f59e0b" fill="#f59e0b" /> Most Popular Dishes
              </h2>
              <p className="page-subtitle">Guest favorites freshly served across all cuisines</p>
            </div>
            <Link to="/menu" className="btn btn-outline">
              View All Dishes <ArrowRight size={16} />
            </Link>
          </div>

          {loading ? (
            <Loader text="Loading popular dishes..." />
          ) : (
            <div className="menu-grid">
              {popular.map((item) => (
                <FoodCard key={item._id} item={item} />
              ))}
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
