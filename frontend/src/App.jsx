import { useEffect, useState } from 'react';
import { UtensilsCrossed, Database, Server, RefreshCw, CheckCircle2, AlertCircle } from 'lucide-react';
import api from './services/api';

function App() {
  const [health, setHealth] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const fetchHealth = async () => {
    setLoading(true);
    setError('');
    try {
      const response = await api.get('/health');
      setHealth(response.data);
    } catch (err) {
      setError(
        err.response?.data?.message ||
          'Could not reach backend API. Ensure the Express server is running on port 5000.'
      );
      setHealth(null);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchHealth();
  }, []);

  return (
    <div style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column', justifyContent: 'center', padding: '2rem 1rem' }}>
      <div className="container" style={{ maxWidth: '820px' }}>
        <div className="card" style={{ borderColor: 'var(--border-accent)' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.85rem', marginBottom: '1rem' }}>
            <div
              style={{
                width: '48px',
                height: '48px',
                borderRadius: '12px',
                background: 'var(--accent-gradient)',
                display: 'grid',
                placeItems: 'center',
                color: '#0b1120',
              }}
            >
              <UtensilsCrossed size={26} />
            </div>
            <div>
              <h1 style={{ fontSize: '1.75rem', letterSpacing: '-0.02em' }}>
                Dine<span style={{ color: 'var(--accent-gold)' }}>Flow</span>
              </h1>
              <p style={{ color: 'var(--text-muted)', fontSize: '0.92rem' }}>
                Smart Restaurant Management System — Milestone 1 Foundation
              </p>
            </div>
          </div>

          <p style={{ color: 'var(--text-secondary)', marginBottom: '1.5rem' }}>
            Project skeleton, Express + Socket.IO server, Vite React client, and MongoDB connection are initialized.
            Live system verification is displayed below.
          </p>

          <div
            style={{
              backgroundColor: 'var(--bg-secondary)',
              borderRadius: 'var(--radius-md)',
              padding: '1.25rem',
              border: '1px solid var(--border-subtle)',
              marginBottom: '1.25rem',
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem', flexWrap: 'wrap', gap: '0.75rem' }}>
              <h2 style={{ fontSize: '1.05rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                <Server size={18} color="#f59e0b" /> Backend &amp; Database Connectivity
              </h2>
              <button className="btn btn-outline" onClick={fetchHealth} disabled={loading} style={{ padding: '0.45rem 0.9rem', fontSize: '0.85rem' }}>
                <RefreshCw size={15} />
                {loading ? 'Checking...' : 'Re-check'}
              </button>
            </div>

            {loading && <p style={{ color: 'var(--text-muted)' }}>Connecting to Express API &amp; MongoDB...</p>}

            {!loading && error && (
              <div style={{ display: 'flex', alignItems: 'flex-start', gap: '0.65rem', color: '#f87171' }}>
                <AlertCircle size={20} style={{ flexShrink: 0, marginTop: '2px' }} />
                <div>
                  <strong>Connection Failed:</strong> {error}
                </div>
              </div>
            )}

            {!loading && health && (
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '1rem' }}>
                <div style={{ padding: '0.9rem', borderRadius: 'var(--radius-sm)', background: 'var(--bg-card)' }}>
                  <div style={{ color: 'var(--text-muted)', fontSize: '0.8rem', marginBottom: '0.35rem' }}>API Service</div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontWeight: 600 }}>
                    <CheckCircle2 size={18} color="#10b981" />
                    <span>{health.service}</span>
                  </div>
                  <div style={{ marginTop: '0.5rem' }}>
                    <span className="badge badge-success">Mode: {health.environment}</span>
                  </div>
                </div>

                <div style={{ padding: '0.9rem', borderRadius: 'var(--radius-sm)', background: 'var(--bg-card)' }}>
                  <div style={{ color: 'var(--text-muted)', fontSize: '0.8rem', marginBottom: '0.35rem', display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                    <Database size={14} /> MongoDB Connection
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontWeight: 600 }}>
                    <CheckCircle2 size={18} color="#10b981" />
                    <span style={{ textTransform: 'capitalize' }}>{health.database?.status}</span>
                  </div>
                  <div style={{ color: 'var(--text-secondary)', fontSize: '0.82rem', marginTop: '0.45rem' }}>
                    DB: <code>{health.database?.name}</code> @ <code>{health.database?.host}</code>
                  </div>
                </div>
              </div>
            )}
          </div>

          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.75rem', fontSize: '0.85rem', color: 'var(--text-muted)' }}>
            <span>Stack: MongoDB · Express · React (Vite) · Node.js · Socket.IO</span>
            <span className="badge badge-warning">Milestone 1 Ready</span>
          </div>
        </div>
      </div>
    </div>
  );
}

export default App;
