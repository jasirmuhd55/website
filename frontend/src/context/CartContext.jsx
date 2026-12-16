import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';

const CartContext = createContext(null);

const CART_STORAGE_KEY = 'pureglow_cart_v1';
const WISHLIST_STORAGE_KEY = 'pureglow_wishlist_v1';

export function CartProvider({ children }) {
  const [items, setItems] = useState(() => {
    try {
      const saved = localStorage.getItem(CART_STORAGE_KEY);
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  const [wishlist, setWishlist] = useState(() => {
    try {
      const saved = localStorage.getItem(WISHLIST_STORAGE_KEY);
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  const [isDrawerOpen, setIsDrawerOpen] = useState(false);
  const [promo, setPromo] = useState(null);

  useEffect(() => {
    localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(items));
  }, [items]);

  useEffect(() => {
    localStorage.setItem(WISHLIST_STORAGE_KEY, JSON.stringify(wishlist));
  }, [wishlist]);

  const addItem = (product, qty = 1) => {
    if (!product || product.stock_quantity <= 0) return;
    setItems((prev) => {
      const existing = prev.find((i) => i.id === product.id);
      if (existing) {
        const nextQty = Math.min(product.stock_quantity, existing.quantity + qty);
        return prev.map((i) =>
          i.id === product.id
            ? { ...i, quantity: nextQty, price: Number(product.price), stock_quantity: product.stock_quantity }
            : i
        );
      }
      return [
        ...prev,
        {
          id: product.id,
          name: product.name,
          price: Number(product.price),
          image_url: product.image_url,
          size_label: product.size_label,
          stock_quantity: product.stock_quantity,
          quantity: Math.min(product.stock_quantity, qty)
        }
      ];
    });
    setIsDrawerOpen(true);
  };

  const updateQuantity = (productId, nextQty) => {
    if (nextQty <= 0) {
      setItems((prev) => prev.filter((i) => i.id !== productId));
      return;
    }
    setItems((prev) =>
      prev.map((i) =>
        i.id === productId
          ? { ...i, quantity: Math.min(i.stock_quantity || 99, nextQty) }
          : i
      )
    );
  };

  const removeItem = (productId) => {
    setItems((prev) => prev.filter((i) => i.id !== productId));
  };

  const clearCart = () => {
    setItems([]);
    setPromo(null);
  };

  const toggleWishlist = (productId) => {
    setWishlist((prev) =>
      prev.includes(productId) ? prev.filter((id) => id !== productId) : [...prev, productId]
    );
  };

  const totals = useMemo(() => {
    const itemCount = items.reduce((acc, i) => acc + i.quantity, 0);
    const subtotal = Math.round(items.reduce((acc, i) => acc + i.price * i.quantity, 0) * 100) / 100;

    let discount = 0;
    if (promo && subtotal >= Number(promo.min_order_amount || 0)) {
      if (promo.discount_type === 'percent') {
        discount = subtotal * (Number(promo.discount_value) / 100);
      } else {
        discount = Number(promo.discount_value);
      }
      discount = Math.round(Math.min(subtotal, discount) * 100) / 100;
    }

    const afterDiscount = Math.max(0, Math.round((subtotal - discount) * 100) / 100);
    const shipping = afterDiscount === 0 ? 0 : afterDiscount >= 50 ? 0 : 5.99;
    const total = Math.round((afterDiscount + shipping) * 100) / 100;

    return { itemCount, subtotal, discount, shipping, total };
  }, [items, promo]);

  return (
    <CartContext.Provider
      value={{
        items,
        wishlist,
        promo,
        setPromo,
        isDrawerOpen,
        setIsDrawerOpen,
        addItem,
        updateQuantity,
        removeItem,
        clearCart,
        toggleWishlist,
        ...totals
      }}
    >
      {children}
    </CartContext.Provider>
  );
}

export function useCart() {
  const ctx = useContext(CartContext);
  if (!ctx) throw new Error('useCart must be used within CartProvider');
  return ctx;
}
