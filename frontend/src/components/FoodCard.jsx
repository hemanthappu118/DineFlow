import { Link } from 'react-router-dom';
import { Clock, Plus, Eye } from 'lucide-react';
import { useCart } from '../hooks/useCart';
import { useToast } from '../hooks/useToast';

const FALLBACK_IMAGE = '/uploads/seed/fallback.svg';

export default function FoodCard({ item }) {
  const { addToCart } = useCart();
  const { showToast } = useToast();

  const handleAdd = () => {
    addToCart(item, 1);
    showToast(`Added ${item.name} to cart`, 'success', 2200);
  };

  return (
    <div
      className="card card-hover"
      style={{
        padding: 0,
        overflow: 'hidden',
        display: 'flex',
        flexDirection: 'column',
        opacity: item.isAvailable ? 1 : 0.72,
      }}
    >
      <div style={{ position: 'relative', height: '190px', backgroundColor: '#0f172a' }}>
        <img
          src={item.image || FALLBACK_IMAGE}
          alt={item.name}
          onError={(e) => {
            e.currentTarget.src = FALLBACK_IMAGE;
          }}
          style={{ width: '100%', height: '100%', objectFit: 'cover' }}
        />
        <div
          style={{
            position: 'absolute',
            top: '0.7rem',
            left: '0.7rem',
            display: 'flex',
            gap: '0.4rem',
          }}
        >
          <span
            className={`badge ${item.isVeg ? 'badge-success' : 'badge-danger'}`}
            style={{ backgroundColor: 'rgba(11, 17, 32, 0.85)' }}
          >
            {item.isVeg ? 'Veg' : 'Non-Veg'}
          </span>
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
          gap: '0.55rem',
        }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '0.5rem' }}>
          <h3 style={{ fontSize: '1.03rem' }}>{item.name}</h3>
          <span style={{ color: 'var(--accent-gold)', fontWeight: 700, fontSize: '1.02rem', whiteSpace: 'nowrap' }}>
            ₹{Number(item.price).toFixed(0)}
          </span>
        </div>

        <p style={{ color: 'var(--text-muted)', fontSize: '0.84rem', flex: 1 }}>
          {item.description || 'Prepared fresh to order by our chefs.'}
        </p>

        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontSize: '0.78rem', color: 'var(--text-secondary)' }}>
          <span>{item.category?.name || 'Special'}</span>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.3rem' }}>
            <Clock size={13} /> {item.preparationTime || 15} mins
          </span>
        </div>

        <div style={{ display: 'flex', gap: '0.5rem', marginTop: '0.4rem' }}>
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
