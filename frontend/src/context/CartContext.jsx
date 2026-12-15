import { createContext, useContext, useEffect, useMemo, useState } from 'react';

const CartContext = createContext(null);

const CART_STORAGE_KEY = 'dineflow_cart';
const TABLE_STORAGE_KEY = 'dineflow_qr_table';

export function CartProvider({ children }) {
  const [items, setItems] = useState(() => {
    try {
      const saved = localStorage.getItem(CART_STORAGE_KEY);
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  const [tableContext, setTableContext] = useState(() => {
    try {
      const saved = localStorage.getItem(TABLE_STORAGE_KEY);
      return saved ? JSON.parse(saved) : null;
    } catch {
      return null;
    }
  });

  useEffect(() => {
    localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(items));
  }, [items]);

  useEffect(() => {
    if (tableContext) {
      localStorage.setItem(TABLE_STORAGE_KEY, JSON.stringify(tableContext));
    } else {
      localStorage.removeItem(TABLE_STORAGE_KEY);
    }
  }, [tableContext]);

  const addToCart = (menuItem, quantity = 1, specialInstructions = '') => {
    setItems((prev) => {
      const existingIndex = prev.findIndex((i) => i.menuItemId === menuItem._id);
      if (existingIndex > -1) {
        const updated = [...prev];
        updated[existingIndex] = {
          ...updated[existingIndex],
          quantity: updated[existingIndex].quantity + quantity,
          specialInstructions:
            specialInstructions || updated[existingIndex].specialInstructions,
        };
        return updated;
      }
      return [
        ...prev,
        {
          menuItemId: menuItem._id,
          name: menuItem.name,
          price: menuItem.price,
          image: menuItem.image,
          isVeg: menuItem.isVeg,
          quantity,
          specialInstructions,
        },
      ];
    });
  };

  const updateQuantity = (menuItemId, quantity) => {
    if (quantity <= 0) {
      removeFromCart(menuItemId);
      return;
    }
    setItems((prev) =>
      prev.map((item) =>
        item.menuItemId === menuItemId ? { ...item, quantity } : item
      )
    );
  };

  const updateInstructions = (menuItemId, specialInstructions) => {
    setItems((prev) =>
      prev.map((item) =>
        item.menuItemId === menuItemId ? { ...item, specialInstructions } : item
      )
    );
  };

  const removeFromCart = (menuItemId) => {
    setItems((prev) => prev.filter((item) => item.menuItemId !== menuItemId));
  };

  const clearCart = () => setItems([]);

  const cartCount = useMemo(
    () => items.reduce((sum, item) => sum + item.quantity, 0),
    [items]
  );

  const cartSubtotal = useMemo(
    () =>
      Math.round(
        items.reduce((sum, item) => sum + item.price * item.quantity, 0) * 100
      ) / 100,
    [items]
  );

  return (
    <CartContext.Provider
      value={{
        items,
        tableContext,
        setTableContext,
        addToCart,
        updateQuantity,
        updateInstructions,
        removeFromCart,
        clearCart,
        cartCount,
        cartSubtotal,
      }}
    >
      {children}
    </CartContext.Provider>
  );
}

export const useCartContext = () => useContext(CartContext);
