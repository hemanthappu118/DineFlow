import { Link } from 'react-router-dom';
import { Heart } from 'lucide-react';
import { useWishlist } from '../../hooks/useWishlist';
import FoodCard from '../../components/FoodCard';
import EmptyState from '../../components/EmptyState';

export default function WishlistPage() {
  const { wishlist } = useWishlist();

  if (wishlist.length === 0) {
    return (
      <div className="container page-section" style={{ maxWidth: '720px' }}>
        <EmptyState
          icon={Heart}
          title="Your wishlist is empty"
          description="Tap the heart icon on any dish to save your favorites for quick ordering."
          action={<Link to="/menu" className="btn btn-primary">Explore Digital Menu</Link>}
        />
      </div>
    );
  }

  return (
    <div className="container page-section">
      <div className="page-header">
        <div>
          <h1 className="page-title">Saved Wishlist Dishes</h1>
          <p className="page-subtitle">Your favorite picks ready to add to cart anytime</p>
        </div>
        <Link to="/menu" className="btn btn-outline btn-sm">Browse Full Menu</Link>
      </div>

      <div className="menu-grid">
        {wishlist.map((item) => (
          <FoodCard key={item._id} item={item} />
        ))}
      </div>
    </div>
  );
}
