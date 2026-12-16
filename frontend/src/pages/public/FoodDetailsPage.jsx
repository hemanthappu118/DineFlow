import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, Clock, ShoppingCart, Heart, Flame } from 'lucide-react';
import { menuService } from '../../services/menuService';
import { useCart } from '../../hooks/useCart';
import { useWishlist } from '../../hooks/useWishlist';
import { useToast } from '../../hooks/useToast';
import Loader from '../../components/Loader';

const FALLBACK_IMAGE = '/uploads/seed/fallback.svg';

export default function FoodDetailsPage() {
  const { id } = useParams();
  const { addToCart } = useCart();
  const { isInWishlist, toggleWishlist } = useWishlist();
  const { showToast } = useToast();

  const [item, setItem] = useState(null);
  const [loading, setLoading] = useState(true);
  const [quantity, setQuantity] = useState(1);
  const [specialInstructions, setSpecialInstructions] = useState('');

  useEffect(() => {
    menuService
      .getItemById(id)
      .then((res) => setItem(res.item))
      .catch(() => setItem(null))
      .finally(() => setLoading(false));
  }, [id]);

  if (loading) return <Loader text="Loading dish details..." />;

  if (!item) {
    return (
      <div className="container page-section">
        <div className="card" style={{ textAlign: 'center', padding: '2.5rem' }}>
          <h2>Dish not found</h2>
          <Link to="/menu" className="btn btn-primary" style={{ marginTop: '1rem' }}>
            Back to Menu
          </Link>
        </div>
      </div>
    );
  }

  const wishlisted = isInWishlist(item._id);

  const handleAdd = () => {
    addToCart(item, quantity, specialInstructions);
    showToast(`Added ${quantity} × ${item.name} to cart`, 'success');
  };

  const handleWishlist = () => {
    const added = toggleWishlist(item);
    showToast(
      added ? `Saved ${item.name} to wishlist` : `Removed ${item.name} from wishlist`,
      'info'
    );
  };

  return (
    <div className="container page-section" style={{ maxWidth: '980px' }}>
      <Link to="/menu" className="btn btn-outline btn-sm" style={{ marginBottom: '1.25rem' }}>
        <ArrowLeft size={15} /> Back to Menu
      </Link>

      <div className="card grid-2" style={{ padding: '1.5rem', alignItems: 'center' }}>
        <div style={{ borderRadius: 'var(--radius-md)', overflow: 'hidden', background: '#0f172a' }}>
          <img
            src={item.image || FALLBACK_IMAGE}
            alt={item.name}
            referrerPolicy="no-referrer"
            onError={(e) => {
              if (!e.currentTarget.src.endsWith(FALLBACK_IMAGE)) {
                e.currentTarget.src = FALLBACK_IMAGE;
              }
            }}
            style={{ width: '100%', height: '340px', objectFit: 'cover' }}
          />
        </div>

        <div>
          <div style={{ display: 'flex', gap: '0.45rem', marginBottom: '0.65rem', flexWrap: 'wrap' }}>
            <span className={`badge ${item.isVeg ? 'badge-success' : 'badge-danger'}`}>
              {item.isVeg ? 'Vegetarian' : 'Non-Vegetarian'}
            </span>
            <span className="badge badge-warning">{item.cuisine || 'Indian'}</span>
            <span className="badge badge-info">{item.category?.name}</span>
            <span className="badge badge-muted">
              <Clock size={12} /> {item.preparationTime} mins
            </span>
            {item.spiceLevel && item.spiceLevel !== 'None' && (
              <span className="badge badge-purple">
                <Flame size={12} /> {item.spiceLevel}
              </span>
            )}
          </div>

          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '0.75rem' }}>
            <h1 style={{ fontSize: '1.85rem', marginBottom: '0.5rem' }}>{item.name}</h1>
            <button
              type="button"
              className="btn btn-outline btn-sm"
              onClick={handleWishlist}
              aria-label={wishlisted ? 'Remove from wishlist' : 'Add to wishlist'}
              style={{ color: wishlisted ? '#ef4444' : undefined }}
            >
              <Heart size={16} fill={wishlisted ? '#ef4444' : 'none'} />
            </button>
          </div>

          <div style={{ fontSize: '1.55rem', fontWeight: 700, color: 'var(--accent-gold)', marginBottom: '0.85rem' }}>
            ₹{Number(item.price).toFixed(2)}
          </div>
          <p style={{ color: 'var(--text-secondary)', marginBottom: '1rem' }}>
            {item.description}
          </p>

          {item.ingredientsText && (
            <div style={{ padding: '0.7rem 0.9rem', borderRadius: 'var(--radius-sm)', background: 'var(--bg-secondary)', border: '1px solid var(--border-subtle)', fontSize: '0.85rem', marginBottom: '1.15rem' }}>
              <strong style={{ color: 'var(--accent-gold)' }}>Key Ingredients:</strong>{' '}
              <span style={{ color: 'var(--text-secondary)' }}>{item.ingredientsText}</span>
            </div>
          )}

          <div className="form-group">
            <label className="form-label">Special Kitchen Instructions (optional)</label>
            <input
              type="text"
              className="form-control"
              placeholder="e.g. Less spicy, no onions, extra crispy..."
              value={specialInstructions}
              onChange={(e) => setSpecialInstructions(e.target.value)}
            />
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '0.85rem', marginTop: '1rem' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
              <button
                className="btn btn-outline btn-sm"
                onClick={() => setQuantity((q) => Math.max(1, q - 1))}
              >
                -
              </button>
              <span style={{ minWidth: '28px', textAlign: 'center', fontWeight: 600 }}>{quantity}</span>
              <button
                className="btn btn-outline btn-sm"
                onClick={() => setQuantity((q) => q + 1)}
              >
                +
              </button>
            </div>

            <button
              className="btn btn-primary"
              style={{ flex: 1 }}
              disabled={!item.isAvailable}
              onClick={handleAdd}
            >
              <ShoppingCart size={17} />
              {item.isAvailable ? `Add to Cart · ₹${(item.price * quantity).toFixed(0)}` : 'Unavailable'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
