import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { LogIn, ShieldCheck } from 'lucide-react';
import { useAuth } from '../../hooks/useAuth';
import { useToast } from '../../hooks/useToast';

const ROLE_HOME = {
  admin: '/admin',
  waiter: '/waiter',
  kitchen: '/kitchen',
  customer: '/customer',
};

export default function LoginPage() {
  const { login } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();
  const location = useLocation();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const user = await login({ email, password });
      showToast(`Welcome back, ${user.name}!`, 'success');
      const target = location.state?.from?.pathname || ROLE_HOME[user.role] || '/';
      navigate(target, { replace: true });
    } catch (err) {
      setError(err.response?.data?.message || 'Invalid credentials. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="container page-section" style={{ maxWidth: '460px' }}>
      <div className="card">
        <div style={{ textAlign: 'center', marginBottom: '1.5rem' }}>
          <h1 style={{ fontSize: '1.65rem', marginBottom: '0.3rem' }}>Sign In to DineFlow</h1>
          <p style={{ color: 'var(--text-muted)', fontSize: '0.9rem' }}>
            Access Customer, Waiter, Kitchen, or Admin portal
          </p>
        </div>

        {error && (
          <div
            style={{
              padding: '0.75rem 1rem',
              borderRadius: 'var(--radius-sm)',
              background: 'rgba(239, 68, 68, 0.14)',
              border: '1px solid rgba(239, 68, 68, 0.35)',
              color: '#fca5a5',
              fontSize: '0.88rem',
              marginBottom: '1rem',
            }}
          >
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit}>
          <div className="form-group">
            <label className="form-label">Email Address</label>
            <input
              type="email"
              className="form-control"
              placeholder="you@example.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
          </div>

          <div className="form-group">
            <label className="form-label">Password</label>
            <input
              type="password"
              className="form-control"
              placeholder="Enter your password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
            />
          </div>

          <button type="submit" className="btn btn-primary" style={{ width: '100%' }} disabled={submitting}>
            <LogIn size={17} /> {submitting ? 'Signing in...' : 'Sign In'}
          </button>
        </form>

        <div style={{ marginTop: '1.25rem', padding: '0.9rem', borderRadius: 'var(--radius-sm)', background: 'var(--bg-secondary)', border: '1px solid var(--border-subtle)', fontSize: '0.82rem' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', marginBottom: '0.45rem', color: 'var(--accent-gold)', fontWeight: 600 }}>
            <ShieldCheck size={15} /> Seeded Demo Accounts (click email to fill)
          </div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.4rem' }}>
            {['admin@dineflow.com', 'waiter@dineflow.com', 'kitchen@dineflow.com', 'customer@dineflow.com'].map((demoEmail) => (
              <button
                key={demoEmail}
                type="button"
                className="btn btn-outline btn-sm"
                style={{ fontSize: '0.75rem', padding: '0.25rem 0.55rem' }}
                onClick={() => setEmail(demoEmail)}
              >
                {demoEmail.split('@')[0]}
              </button>
            ))}
          </div>
          <p style={{ color: 'var(--text-muted)', marginTop: '0.45rem', fontSize: '0.76rem' }}>
            Use the development demo password documented in <code>README.md</code>.
          </p>
        </div>

        <p style={{ textAlign: 'center', marginTop: '1.15rem', fontSize: '0.88rem', color: 'var(--text-muted)' }}>
          New guest? <Link to="/register" style={{ color: 'var(--accent-gold)', fontWeight: 600 }}>Create a Customer Account</Link>
        </p>
      </div>
    </div>
  );
}
