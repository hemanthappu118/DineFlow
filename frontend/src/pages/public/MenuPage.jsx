import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Search, QrCode, ShoppingBag, Star } from 'lucide-react';
import { menuService } from '../../services/menuService';
import { useDebounce } from '../../hooks/useDebounce';
import { useCart } from '../../hooks/useCart';
import FoodCard from '../../components/FoodCard';
import Loader from '../../components/Loader';
import EmptyState from '../../components/EmptyState';

const CUISINES = ['all', 'Indian', 'Italian', 'Chinese', 'Mexican', 'Japanese', 'Thai', 'American', 'Korean'];

export default function MenuPage() {
  const [searchParams, setSearchParams] = useSearchParams();

  const [categories, setCategories] = useState([]);
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);

  const [selectedCategory, setSelectedCategory] = useState(searchParams.get('category') || 'all');
  const [selectedCuisine, setSelectedCuisine] = useState(searchParams.get('cuisine') || 'all');
  const [search, setSearch] = useState('');
  const [dietFilter, setDietFilter] = useState('all'); // 'all' | 'veg' | 'nonveg'
  const [priceRange, setPriceRange] = useState('all'); // 'all' | '0-150' | '150-250' | '250-9999'
  const [popularOnly, setPopularOnly] = useState(false);
  const [sort, setSort] = useState('popular');

  const debouncedSearch = useDebounce(search, 250);
  const { tableContext, cartCount, cartSubtotal } = useCart();

  useEffect(() => {
    const paramCuisine = searchParams.get('cuisine');
    if (paramCuisine) setSelectedCuisine(paramCuisine);
  }, [searchParams]);

  useEffect(() => {
    menuService.getCategories({ activeOnly: 'true' }).then((res) => {
      setCategories(res.categories || []);
    });
  }, []);

  useEffect(() => {
    setLoading(true);
    let minPrice;
    let maxPrice;
    if (priceRange !== 'all') {
      const [min, max] = priceRange.split('-');
      minPrice = min;
      maxPrice = max;
    }

    menuService
      .getItems({
        category: selectedCategory,
        cuisine: selectedCuisine,
        search: debouncedSearch,
        isVeg: dietFilter === 'veg' ? 'true' : dietFilter === 'nonveg' ? 'false' : undefined,
        isPopular: popularOnly ? 'true' : undefined,
        minPrice,
        maxPrice,
        sort,
      })
      .then((res) => setItems(res.items || []))
      .finally(() => setLoading(false));
  }, [selectedCategory, selectedCuisine, debouncedSearch, dietFilter, priceRange, popularOnly, sort]);

  const resetFilters = () => {
    setSearch('');
    setSelectedCategory('all');
    setSelectedCuisine('all');
    setDietFilter('all');
    setPriceRange('all');
    setPopularOnly(false);
    setSort('popular');
    setSearchParams({});
  };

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
          <h1 className="page-title">International Digital Menu</h1>
          <p className="page-subtitle">
            {items.length} dish{items.length === 1 ? '' : 'es'} available across 8 global cuisines
          </p>
        </div>
      </div>

      {/* Filters Toolbar */}
      <div className="card" style={{ marginBottom: '1.5rem', padding: '1.1rem' }}>
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))',
            gap: '0.75rem',
            alignItems: 'center',
          }}
        >
          <div style={{ position: 'relative' }}>
            <Search
              size={16}
              style={{
                position: 'absolute',
                left: '0.8rem',
                top: '50%',
                transform: 'translateY(-50%)',
                color: 'var(--text-muted)',
              }}
            />
            <input
              type="text"
              className="form-control"
              placeholder="Search dishes, cuisines..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              style={{ paddingLeft: '2.35rem' }}
            />
          </div>

          <select
            className="form-control"
            value={selectedCuisine}
            onChange={(e) => setSelectedCuisine(e.target.value)}
            aria-label="Filter by Cuisine"
          >
            {CUISINES.map((c) => (
              <option key={c} value={c}>
                {c === 'all' ? 'All Cuisines (8)' : `${c} Cuisine`}
              </option>
            ))}
          </select>

          <select
            className="form-control"
            value={dietFilter}
            onChange={(e) => setDietFilter(e.target.value)}
            aria-label="Filter by Diet"
          >
            <option value="all">Veg &amp; Non-Veg</option>
            <option value="veg">Vegetarian Only</option>
            <option value="nonveg">Non-Vegetarian Only</option>
          </select>

          <select
            className="form-control"
            value={priceRange}
            onChange={(e) => setPriceRange(e.target.value)}
            aria-label="Filter by Price"
          >
            <option value="all">All Prices</option>
            <option value="0-150">Under ₹150</option>
            <option value="150-250">₹150 – ₹250</option>
            <option value="250-9999">₹250+</option>
          </select>

          <select
            className="form-control"
            value={sort}
            onChange={(e) => setSort(e.target.value)}
            aria-label="Sort Menu"
          >
            <option value="popular">Sort: Popular First</option>
            <option value="featured">Sort: Latest</option>
            <option value="price_asc">Price: Low to High</option>
            <option value="price_desc">Price: High to Low</option>
            <option value="name_asc">Name: A to Z</option>
          </select>
        </div>

        {/* Popular Toggle + Category Pills */}
        <div style={{ display: 'flex', gap: '0.45rem', flexWrap: 'wrap', marginTop: '1rem', alignItems: 'center' }}>
          <button
            type="button"
            className={`btn btn-sm ${popularOnly ? 'btn-primary' : 'btn-outline'}`}
            onClick={() => setPopularOnly((prev) => !prev)}
          >
            <Star size={13} fill={popularOnly ? '#0b1120' : 'none'} /> Popular Picks
          </button>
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
        <Loader text="Loading international menu..." />
      ) : items.length === 0 ? (
        <EmptyState
          title="No dishes match your filters"
          description="Try clearing your search, price range, or cuisine filter."
          action={
            <button className="btn btn-outline" onClick={resetFilters}>
              Reset All Filters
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
