import { Link, useNavigate } from 'react-router-dom';
import { Trash2, ShoppingBag, ArrowRight, QrCode } from 'lucide-react';
import { useCart } from '../../hooks/useCart';
import EmptyState from '../../components/EmptyState';

const FALLBACK_IMAGE = '/uploads/seed/fallback.svg';

export default function CartPage() {
  const {
    items,
    tableContext,
    updateQuantity,
    updateInstructions,
    removeFromCart,
    clearCart,
    cartSubtotal,
  } = useCart();
  const navigate = useNavigate();

  if (items.length === 0) {
    return (
      <div className="container page-section" style={{ maxWidth: '720px' }}>
        <EmptyState
          icon={ShoppingBag}
          title="Your cart is empty"
          description="Browse our digital menu to add delicious dishes to your order."
          action={
            <Link to="/menu" className="btn btn-primary">
              Browse Digital Menu
            </Link>
          }
        />
      </div>
    );
  }

  return (
    <div className="container page-section" style={{ maxWidth: '960px' }}>
      <div className="page-header">
        <div>
          <h1 className="page-title">Your Order Cart</h1>
          <p className="page-subtitle">Review dishes, adjust quantities, or add kitchen instructions</p>
        </div>
        <button className="btn btn-outline btn-sm" onClick={clearCart}>
          Clear Cart
        </button>
      </div>

      {tableContext && (
        <div className="badge badge-warning" style={{ marginBottom: '1rem', padding: '0.45rem 0.9rem', fontSize: '0.84rem' }}>
          <QrCode size={15} /> Ordering for Table {tableContext.tableNumber} ({tableContext.location})
        </div>
      )}

      <div className="pos-split">
        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.9rem' }}>
          {items.map((item) => (
            <div key={item.menuItemId} className="card" style={{ padding: '1rem' }}>
              <div style={{ display: 'flex', gap: '1rem', alignItems: 'center', flexWrap: 'wrap' }}>
                <img
                  src={item.image || FALLBACK_IMAGE}
                  alt={item.name}
                  referrerPolicy="no-referrer"
                  onError={(e) => {
                    if (!e.currentTarget.src.endsWith(FALLBACK_IMAGE)) {
                      e.currentTarget.src = FALLBACK_IMAGE;
                    }
                  }}
                  style={{ width: '76px', height: '76px', borderRadius: '10px', objectFit: 'cover' }}
                />

                <div style={{ flex: 1, minWidth: '160px' }}>
                  <h3 style={{ fontSize: '1.02rem' }}>{item.name}</h3>
                  <div style={{ color: 'var(--accent-gold)', fontWeight: 600 }}>
                    ₹{Number(item.price).toFixed(2)} each
                  </div>
                </div>

                <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
                  <button
                    className="btn btn-outline btn-sm"
                    onClick={() => updateQuantity(item.menuItemId, item.quantity - 1)}
                  >
                    -
                  </button>
                  <span style={{ minWidth: '24px', textAlign: 'center', fontWeight: 600 }}>
                    {item.quantity}
                  </span>
                  <button
                    className="btn btn-outline btn-sm"
                    onClick={() => updateQuantity(item.menuItemId, item.quantity + 1)}
                  >
                    +
                  </button>
                </div>

                <div style={{ fontWeight: 700, minWidth: '75px', textAlign: 'right' }}>
                  ₹{(item.price * item.quantity).toFixed(2)}
                </div>

                <button
                  className="btn btn-danger btn-sm"
                  onClick={() => removeFromCart(item.menuItemId)}
                  title="Remove item"
                >
                  <Trash2 size={15} />
                </button>
              </div>

              <div style={{ marginTop: '0.75rem' }}>
                <input
                  type="text"
                  className="form-control"
                  style={{ fontSize: '0.84rem', padding: '0.45rem 0.75rem' }}
                  placeholder="Special instructions for kitchen (optional)..."
                  value={item.specialInstructions || ''}
                  onChange={(e) => updateInstructions(item.menuItemId, e.target.value)}
                />
              </div>
            </div>
          ))}
        </div>

        <div className="card" style={{ position: 'sticky', top: '86px' }}>
          <h3 style={{ marginBottom: '1rem' }}>Order Summary</h3>
          <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.5rem', color: 'var(--text-secondary)' }}>
            <span>Items Subtotal</span>
            <span>₹{cartSubtotal.toFixed(2)}</span>
          </div>
          <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)', marginBottom: '1.25rem' }}>
            Applicable taxes &amp; service charges are calculated on final billing.
          </p>
          <button
            className="btn btn-primary btn-lg"
            style={{ width: '100%' }}
            onClick={() => navigate('/checkout')}
          >
            Proceed to Checkout <ArrowRight size={18} />
          </button>
          <Link to="/menu" className="btn btn-outline" style={{ width: '100%', marginTop: '0.6rem' }}>
            Add More Items
          </Link>
        </div>
      </div>
    </div>
  );
}
