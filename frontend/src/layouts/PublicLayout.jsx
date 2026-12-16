import { useState } from 'react';
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import {
  UtensilsCrossed,
  ShoppingCart,
  Menu,
  X,
  QrCode,
  LogOut,
  LayoutDashboard,
  Heart,
} from 'lucide-react';
import { useAuth } from '../hooks/useAuth';
import { useCart } from '../hooks/useCart';
import { useWishlist } from '../hooks/useWishlist';

export default function PublicLayout() {
  const { user, isAuthenticated, logout } = useAuth();
  const { cartCount, tableContext, setTableContext } = useCart();
  const { wishlistCount } = useWishlist();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const navigate = useNavigate();

  const dashboardPath =
    user?.role === 'admin'
      ? '/admin'
      : user?.role === 'waiter'
      ? '/waiter'
      : user?.role === 'kitchen'
      ? '/kitchen'
      : '/customer';

  const handleLogout = () => {
    logout();
    navigate('/');
  };

  return (
    <div style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column' }}>
      <header className="top-navbar">
        <div className="container navbar-inner">
          <Link to="/" style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
            <div
              style={{
                width: '38px',
                height: '38px',
                borderRadius: '10px',
                background: 'var(--accent-gradient)',
                display: 'grid',
                placeItems: 'center',
                color: '#0b1120',
              }}
            >
              <UtensilsCrossed size={20} />
            </div>
            <span style={{ fontFamily: 'var(--font-heading)', fontWeight: 700, fontSize: '1.25rem' }}>
              Dine<span style={{ color: 'var(--accent-gold)' }}>Flow</span>
            </span>
          </Link>

          <nav className="nav-links desktop-nav">
            <NavLink to="/" end className="nav-link">Home</NavLink>
            <NavLink to="/menu" className="nav-link">Menu</NavLink>
            <NavLink to="/scan" className="nav-link" style={{ display: 'inline-flex', alignItems: 'center', gap: '0.3rem' }}>
              <QrCode size={15} /> Scan QR
            </NavLink>
            <NavLink to="/reserve" className="nav-link">Reserve Table</NavLink>
            <NavLink to="/reservation-lookup" className="nav-link">Find Reservation</NavLink>
            <NavLink to="/track-order" className="nav-link">Track Order</NavLink>
          </nav>

          <div className="navbar-actions">
            {tableContext && (
              <span className="badge badge-warning qr-table-chip" title="Active QR Table">
                <QrCode size={13} /> Table {tableContext.tableNumber}
                <button
                  onClick={() => setTableContext(null)}
                  style={{ background: 'none', border: 'none', color: 'inherit', marginLeft: '2px', fontWeight: 700 }}
                  title="Clear QR Table"
                >
                  ×
                </button>
              </span>
            )}

            <Link to="/wishlist" className="btn btn-outline btn-sm" title="Saved Wishlist" aria-label="Wishlist">
              <Heart size={16} color={wishlistCount > 0 ? '#ef4444' : 'currentColor'} fill={wishlistCount > 0 ? '#ef4444' : 'none'} />
              {wishlistCount > 0 && <span>{wishlistCount}</span>}
            </Link>

            <Link to="/cart" className="btn btn-outline btn-sm" style={{ position: 'relative' }} aria-label="Cart">
              <ShoppingCart size={16} />
              <span className="desktop-nav">Cart</span>
              {cartCount > 0 && (
                <span
                  style={{
                    background: 'var(--accent-gold)',
                    color: '#0b1120',
                    borderRadius: '999px',
                    padding: '0 0.45rem',
                    fontSize: '0.72rem',
                    fontWeight: 700,
                  }}
                >
                  {cartCount}
                </span>
              )}
            </Link>

            {isAuthenticated ? (
              <div className="desktop-nav desktop-auth-actions">
                <Link to={dashboardPath} className="btn btn-primary btn-sm">
                  <LayoutDashboard size={15} /> {user.role === 'customer' ? 'Portal' : `${user.role} Desk`}
                </Link>
                <button className="btn btn-outline btn-sm" onClick={handleLogout} title="Logout" aria-label="Logout">
                  <LogOut size={15} />
                </button>
              </div>
            ) : (
              <div className="desktop-nav desktop-auth-actions">
                <Link to="/login" className="btn btn-outline btn-sm">Login</Link>
                <Link to="/register" className="btn btn-primary btn-sm">Register</Link>
              </div>
            )}

            <button
              className="btn btn-outline btn-sm mobile-only"
              onClick={() => setMobileMenuOpen((prev) => !prev)}
              aria-label="Toggle Menu"
            >
              {mobileMenuOpen ? <X size={18} /> : <Menu size={18} />}
            </button>
          </div>
        </div>

        {mobileMenuOpen && (
          <div
            className="container"
            style={{
              paddingBottom: '1rem',
              display: 'flex',
              flexDirection: 'column',
              gap: '0.65rem',
              borderTop: '1px solid var(--border-subtle)',
              paddingTop: '0.85rem',
            }}
          >
            <NavLink to="/" end className="nav-link" onClick={() => setMobileMenuOpen(false)}>Home</NavLink>
            <NavLink to="/menu" className="nav-link" onClick={() => setMobileMenuOpen(false)}>Digital Menu</NavLink>
            <NavLink to="/scan" className="nav-link" onClick={() => setMobileMenuOpen(false)}>Scan Table QR</NavLink>
            <NavLink to="/reserve" className="nav-link" onClick={() => setMobileMenuOpen(false)}>Reserve Table</NavLink>
            <NavLink to="/reservation-lookup" className="nav-link" onClick={() => setMobileMenuOpen(false)}>Find Reservation</NavLink>
            <NavLink to="/track-order" className="nav-link" onClick={() => setMobileMenuOpen(false)}>Track Order</NavLink>
            {isAuthenticated ? (
              <div style={{ display: 'flex', gap: '0.5rem', marginTop: '0.25rem' }}>
                <Link to={dashboardPath} className="btn btn-primary btn-sm" onClick={() => setMobileMenuOpen(false)}>
                  Dashboard
                </Link>
                <button className="btn btn-outline btn-sm" onClick={handleLogout}>Logout</button>
              </div>
            ) : (
              <div style={{ display: 'flex', gap: '0.5rem', marginTop: '0.25rem' }}>
                <Link to="/login" className="btn btn-outline btn-sm" onClick={() => setMobileMenuOpen(false)}>Login</Link>
                <Link to="/register" className="btn btn-primary btn-sm" onClick={() => setMobileMenuOpen(false)}>Register</Link>
              </div>
            )}
          </div>
        )}
      </header>

      <main style={{ flex: 1 }}>
        <Outlet />
      </main>

      <footer
        style={{
          borderTop: '1px solid var(--border-subtle)',
          background: 'var(--bg-secondary)',
          padding: '1.75rem 0',
          marginTop: 'auto',
        }}
      >
        <div className="container" style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: '1rem', color: 'var(--text-muted)', fontSize: '0.85rem' }}>
          <div>
            <strong style={{ color: 'var(--text-primary)' }}>DineFlow</strong> — Smart Restaurant Management System (MERN + Socket.IO)
          </div>
          <div>Open Daily: 11:00 AM – 11:30 PM · QR Dine-In &amp; Table Reservations</div>
        </div>
      </footer>
    </div>
  );
}
