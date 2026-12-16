import { Link } from 'react-router-dom';
import { Clock, Plus, Eye, Heart, Star } from 'lucide-react';
import { useCart } from '../hooks/useCart';
import { useWishlist } from '../hooks/useWishlist';
import { useToast } from '../hooks/useToast';

const FALLBACK_IMAGE = '/uploads/seed/fallback.svg';

export default function FoodCard({ item }) {
  const { addToCart } = useCart();
  const { isInWishlist, toggleWishlist } = useWishlist();
  const { showToast } = useToast();

  const wishlisted = isInWishlist(item._id);

  const handleAdd = () => {
    addToCart(item, 1);
    showToast(`Added ${item.name} to cart`, 'success', 2200);
  };

  const handleWishlist = () => {
    const added = toggleWishlist(item);
    showToast(
      added ? `Saved ${item.name} to wishlist` : `Removed ${item.name} from wishlist`,
      'info',
      2000
    );
  };

  return (
    <div
      className="card card-hover"
      style={{
        padding: 0,
        overflow: 'hidden',
        display: 'flex',
        flexDirection: 'column',
        opacity: item.isAvailable ? 1 : 0.75,
      }}
    >
      <div style={{ position: 'relative', height: '195px', backgroundColor: '#0f172a' }}>
        <img
          src={item.image || FALLBACK_IMAGE}
          alt={item.name}
          loading="lazy"
          referrerPolicy="no-referrer"
          onError={(e) => {
            if (!e.currentTarget.src.endsWith(FALLBACK_IMAGE)) {
              e.currentTarget.src = FALLBACK_IMAGE;
            }
          }}
          style={{ width: '100%', height: '100%', objectFit: 'cover' }}
        />
        <div
          style={{
            position: 'absolute',
            top: '0.65rem',
            left: '0.65rem',
            right: '0.65rem',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'flex-start',
            gap: '0.4rem',
          }}
        >
          <div style={{ display: 'flex', gap: '0.35rem', flexWrap: 'wrap' }}>
            <span
              className={`badge ${item.isVeg ? 'badge-success' : 'badge-danger'}`}
              style={{ backgroundColor: 'rgba(11, 17, 32, 0.88)' }}
            >
              {item.isVeg ? 'Veg' : 'Non-Veg'}
            </span>
            {item.isPopular && (
              <span
                className="badge badge-warning"
                style={{ backgroundColor: 'rgba(11, 17, 32, 0.88)' }}
              >
                <Star size={11} fill="#f59e0b" /> Popular
              </span>
            )}
          </div>

          <button
            type="button"
            onClick={handleWishlist}
            aria-label={wishlisted ? 'Remove from wishlist' : 'Add to wishlist'}
            title={wishlisted ? 'Remove from wishlist' : 'Save to wishlist'}
            style={{
              width: '32px',
              height: '32px',
              borderRadius: '999px',
              border: '1px solid rgba(255,255,255,0.2)',
              backgroundColor: 'rgba(11, 17, 32, 0.82)',
              display: 'grid',
              placeItems: 'center',
              color: wishlisted ? '#ef4444' : '#f8fafc',
            }}
          >
            <Heart size={15} fill={wishlisted ? '#ef4444' : 'none'} />
          </button>
        </div>

        {!item.isAvailable && (
          <div
            style={{
              position: 'absolute',
              inset: 0,
              background: 'rgba(11, 17, 32, 0.65)',
              display: 'grid',
              placeItems: 'center',
              fontWeight: 700,
              color: '#f87171',
            }}
          >
            Currently Unavailable
          </div>
        )}
      </div>

      <div
        style={{
          padding: '1.1rem',
          display: 'flex',
          flexDirection: 'column',
          flex: 1,
          gap: '0.5rem',
        }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '0.5rem' }}>
          <h3 style={{ fontSize: '1.02rem' }}>{item.name}</h3>
          <span style={{ color: 'var(--accent-gold)', fontWeight: 700, fontSize: '1.05rem', whiteSpace: 'nowrap' }}>
            ₹{Number(item.price).toFixed(0)}
          </span>
        </div>

        <p style={{ color: 'var(--text-muted)', fontSize: '0.83rem', flex: 1 }}>
          {item.description || 'Prepared fresh to order by our chefs.'}
        </p>

        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontSize: '0.76rem', color: 'var(--text-secondary)', gap: '0.4rem', flexWrap: 'wrap' }}>
          <span>
            <strong style={{ color: 'var(--accent-gold)' }}>{item.cuisine || 'Indian'}</strong> · {item.category?.name || 'Special'}
          </span>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.3rem' }}>
            <Clock size={13} /> {item.preparationTime || 15} mins
          </span>
        </div>

        <div style={{ display: 'flex', gap: '0.5rem', marginTop: '0.35rem' }}>
          <button
            className="btn btn-primary btn-sm"
            style={{ flex: 1 }}
            disabled={!item.isAvailable}
            onClick={handleAdd}
          >
            <Plus size={15} /> Add to Cart
          </button>
          <Link to={`/menu/${item._id}`} className="btn btn-outline btn-sm" title="View Details">
            <Eye size={15} />
          </Link>
        </div>
      </div>
    </div>
  );
}
