import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Search, QrCode, ShoppingBag } from 'lucide-react';
import { menuService } from '../../services/menuService';
import { useDebounce } from '../../hooks/useDebounce';
import { useCart } from '../../hooks/useCart';
import FoodCard from '../../components/FoodCard';
import Loader from '../../components/Loader';
import EmptyState from '../../components/EmptyState';

export default function MenuPage() {
  const [categories, setCategories] = useState([]);
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);

  const [selectedCategory, setSelectedCategory] = useState('all');
  const [search, setSearch] = useState('');
  const [vegOnly, setVegOnly] = useState(false);
  const [sort, setSort] = useState('featured');

  const debouncedSearch = useDebounce(search, 250);
  const { tableContext, cartCount, cartSubtotal } = useCart();

  useEffect(() => {
    menuService.getCategories({ activeOnly: 'true' }).then((res) => {
      setCategories(res.categories || []);
    });
  }, []);

  useEffect(() => {
    setLoading(true);
    menuService
      .getItems({
        category: selectedCategory,
        search: debouncedSearch,
        isVeg: vegOnly ? 'true' : undefined,
        sort: sort === 'featured' ? undefined : sort,
      })
      .then((res) => setItems(res.items || []))
      .finally(() => setLoading(false));
  }, [selectedCategory, debouncedSearch, vegOnly, sort]);

  return (
    <div className="container page-section">
      {tableContext && (
        <div
          className="card"
          style={{
            marginBottom: '1.5rem',
            borderColor: 'var(--border-accent)',
            background: 'rgba(245, 158, 11, 0.1)',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            flexWrap: 'wrap',
            gap: '0.75rem',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
            <QrCode size={24} color="#f59e0b" />
            <div>
              <strong>Dining at Table {tableContext.tableNumber}</strong>
              <p style={{ fontSize: '0.84rem', color: 'var(--text-secondary)' }}>
                Zone: {tableContext.location?.toUpperCase()} · Capacity: {tableContext.capacity} guests · Guest ordering active
              </p>
            </div>
          </div>
          {cartCount > 0 && (
            <Link to="/cart" className="btn btn-primary btn-sm">
              <ShoppingBag size={15} /> View Cart ({cartCount}) · ₹{cartSubtotal.toFixed(0)}
            </Link>
          )}
        </div>
      )}

      <div className="page-header">
        <div>
          <h1 className="page-title">Digital Restaurant Menu</h1>
          <p className="page-subtitle">Browse fresh dishes, customize instructions, and order seamlessly</p>
        </div>
      </div>

      {/* Filters Toolbar */}
      <div className="card" style={{ marginBottom: '1.5rem', padding: '1rem' }}>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '0.85rem', alignItems: 'center' }}>
          <div style={{ position: 'relative' }}>
            <Search
              size={16}
              style={{ position: 'absolute', left: '0.8rem', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }}
            />
            <input
              type="text"
              className="form-control"
              placeholder="Search dishes, ingredients..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              style={{ paddingLeft: '2.35rem' }}
            />
          </div>

          <select className="form-control" value={sort} onChange={(e) => setSort(e.target.value)}>
            <option value="featured">Sort: Featured</option>
            <option value="price_asc">Price: Low to High</option>
            <option value="price_desc">Price: High to Low</option>
            <option value="name_asc">Name: A to Z</option>
          </select>

          <label style={{ display: 'inline-flex', alignItems: 'center', gap: '0.5rem', cursor: 'pointer', fontSize: '0.9rem' }}>
            <input
              type="checkbox"
              checked={vegOnly}
              onChange={(e) => setVegOnly(e.target.checked)}
              style={{ width: '17px', height: '17px', accentColor: '#10b981' }}
            />
            <span>Vegetarian Only</span>
          </label>
        </div>

        {/* Category Pills */}
        <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap', marginTop: '1rem' }}>
          <button
            className={`btn btn-sm ${selectedCategory === 'all' ? 'btn-primary' : 'btn-outline'}`}
            onClick={() => setSelectedCategory('all')}
          >
            All Categories
          </button>
          {categories.map((cat) => (
            <button
              key={cat._id}
              className={`btn btn-sm ${selectedCategory === cat._id ? 'btn-primary' : 'btn-outline'}`}
              onClick={() => setSelectedCategory(cat._id)}
            >
              {cat.name}
            </button>
          ))}
        </div>
      </div>

      {loading ? (
        <Loader text="Loading menu items..." />
      ) : items.length === 0 ? (
        <EmptyState
          title="No dishes match your filters"
          description="Try clearing your search or choosing another category."
          action={
            <button
              className="btn btn-outline"
              onClick={() => {
                setSearch('');
                setSelectedCategory('all');
                setVegOnly(false);
              }}
            >
              Reset Filters
            </button>
          }
        />
      ) : (
        <div className="menu-grid">
          {items.map((item) => (
            <FoodCard key={item._id} item={item} />
          ))}
        </div>
      )}
    </div>
  );
}
