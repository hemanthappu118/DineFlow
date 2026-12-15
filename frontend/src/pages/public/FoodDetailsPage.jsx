import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, Clock, ShoppingCart } from 'lucide-react';
import { menuService } from '../../services/menuService';
import { useCart } from '../../hooks/useCart';
import { useToast } from '../../hooks/useToast';
import Loader from '../../components/Loader';

const FALLBACK_IMAGE = '/uploads/seed/fallback.svg';

export default function FoodDetailsPage() {
  const { id } = useParams();
  const { addToCart } = useCart();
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

  const handleAdd = () => {
    addToCart(item, quantity, specialInstructions);
    showToast(`Added ${quantity} × ${item.name} to cart`, 'success');
  };

  return (
    <div className="container page-section" style={{ maxWidth: '960px' }}>
      <Link to="/menu" className="btn btn-outline btn-sm" style={{ marginBottom: '1.25rem' }}>
        <ArrowLeft size={15} /> Back to Menu
      </Link>

      <div className="card grid-2" style={{ padding: '1.5rem', alignItems: 'center' }}>
        <div style={{ borderRadius: 'var(--radius-md)', overflow: 'hidden', background: '#0f172a' }}>
          <img
            src={item.image || FALLBACK_IMAGE}
            alt={item.name}
            onError={(e) => {
              e.currentTarget.src = FALLBACK_IMAGE;
            }}
            style={{ width: '100%', height: '320px', objectFit: 'cover' }}
          />
        </div>

        <div>
          <div style={{ display: 'flex', gap: '0.5rem', marginBottom: '0.65rem', flexWrap: 'wrap' }}>
            <span className={`badge ${item.isVeg ? 'badge-success' : 'badge-danger'}`}>
              {item.isVeg ? 'Vegetarian' : 'Non-Vegetarian'}
            </span>
            <span className="badge badge-info">{item.category?.name}</span>
            <span className="badge badge-muted">
              <Clock size={12} /> {item.preparationTime} mins
            </span>
          </div>

          <h1 style={{ fontSize: '1.85rem', marginBottom: '0.5rem' }}>{item.name}</h1>
          <div style={{ fontSize: '1.5rem', fontWeight: 700, color: 'var(--accent-gold)', marginBottom: '0.85rem' }}>
            ₹{Number(item.price).toFixed(2)}
          </div>
          <p style={{ color: 'var(--text-secondary)', marginBottom: '1.25rem' }}>
            {item.description}
          </p>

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
