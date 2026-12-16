import { createContext, useContext, useEffect, useState } from 'react';

const WishlistContext = createContext(null);
const WISHLIST_KEY = 'dineflow_wishlist';

const readWishlist = () => {
  try {
    const raw = localStorage.getItem(WISHLIST_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    localStorage.removeItem(WISHLIST_KEY);
    return [];
  }
};

export function WishlistProvider({ children }) {
  const [wishlist, setWishlist] = useState(readWishlist);

  useEffect(() => {
    localStorage.setItem(WISHLIST_KEY, JSON.stringify(wishlist));
  }, [wishlist]);

  const isInWishlist = (menuItemId) =>
    wishlist.some((entry) => entry._id === menuItemId);

  const toggleWishlist = (menuItem) => {
    let added = false;
    setWishlist((prev) => {
      const exists = prev.some((entry) => entry._id === menuItem._id);
      if (exists) {
        added = false;
        return prev.filter((entry) => entry._id !== menuItem._id);
      }
      added = true;
      return [
        ...prev,
        {
          _id: menuItem._id,
          name: menuItem.name,
          price: menuItem.price,
          image: menuItem.image,
          cuisine: menuItem.cuisine,
          isVeg: menuItem.isVeg,
          isAvailable: menuItem.isAvailable,
          isPopular: menuItem.isPopular,
          preparationTime: menuItem.preparationTime,
          description: menuItem.description,
          category: menuItem.category,
        },
      ];
    });
    return added;
  };

  const removeFromWishlist = (menuItemId) => {
    setWishlist((prev) => prev.filter((entry) => entry._id !== menuItemId));
  };

  return (
    <WishlistContext.Provider
      value={{
        wishlist,
        wishlistCount: wishlist.length,
        isInWishlist,
        toggleWishlist,
        removeFromWishlist,
      }}
    >
      {children}
    </WishlistContext.Provider>
  );
}

export const useWishlistContext = () => useContext(WishlistContext);
