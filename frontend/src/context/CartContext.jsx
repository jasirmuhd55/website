import React, { createContext, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { useAuth } from './AuthContext';

const CartContext = createContext(null);

const LEGACY_CART_STORAGE_KEY = 'pureglow_cart_v1';
const LEGACY_WISHLIST_STORAGE_KEY = 'pureglow_wishlist_v1';
const CART_KEY_PREFIX = 'pureglow_cart_v1_';
const WISHLIST_KEY_PREFIX = 'pureglow_wishlist_v1_';

function readStoredList(key) {
  try {
    const saved = localStorage.getItem(key);
    const parsed = saved ? JSON.parse(saved) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function CartProvider({ children }) {
  const { user, loading: authLoading } = useAuth();
  const storageScope = authLoading
    ? null
    : user?.email
    ? String(user.email).trim().toLowerCase()
    : 'guest';

  const [cartState, setCartState] = useState({
    scope: null,
    items: [],
    wishlist: []
  });
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);
  const prevScopeRef = useRef(null);

  useEffect(() => {
    if (!storageScope) return;

    // Remove legacy unscoped keys so previous customer items never leak across accounts
    localStorage.removeItem(LEGACY_CART_STORAGE_KEY);
    localStorage.removeItem(LEGACY_WISHLIST_STORAGE_KEY);

    const prevScope = prevScopeRef.current;
    prevScopeRef.current = storageScope;

    if (prevScope !== null && prevScope !== storageScope) {
      setIsDrawerOpen(false);
      // Clear guest storage when logging out or switching into an email session
      if (storageScope === 'guest' || prevScope === 'guest') {
        localStorage.removeItem(`${CART_KEY_PREFIX}guest`);
        localStorage.removeItem(`${WISHLIST_KEY_PREFIX}guest`);
      }
    }

    const nextItems = readStoredList(`${CART_KEY_PREFIX}${storageScope}`);
    const nextWishlist = readStoredList(`${WISHLIST_KEY_PREFIX}${storageScope}`);

    setCartState({
      scope: storageScope,
      items: nextItems,
      wishlist: nextWishlist
    });
  }, [storageScope]);

  useEffect(() => {
    if (!storageScope || cartState.scope !== storageScope) return;
    localStorage.setItem(`${CART_KEY_PREFIX}${storageScope}`, JSON.stringify(cartState.items));
  }, [cartState.items, cartState.scope, storageScope]);

  useEffect(() => {
    if (!storageScope || cartState.scope !== storageScope) return;
    localStorage.setItem(`${WISHLIST_KEY_PREFIX}${storageScope}`, JSON.stringify(cartState.wishlist));
  }, [cartState.wishlist, cartState.scope, storageScope]);

  const items = cartState.scope === storageScope ? cartState.items : [];
  const wishlist = cartState.scope === storageScope ? cartState.wishlist : [];

  const addItem = (product, qty = 1) => {
    if (!product || product.stock_quantity <= 0 || !storageScope) return;
    setCartState((prev) => {
      const currentItems = prev.scope === storageScope ? prev.items : [];
      const currentWishlist = prev.scope === storageScope ? prev.wishlist : [];
      const existing = currentItems.find((i) => i.id === product.id);
      const nextItems = existing
        ? currentItems.map((i) =>
            i.id === product.id
              ? {
                  ...i,
                  quantity: Math.min(product.stock_quantity, i.quantity + qty),
                  price: Number(product.price),
                  stock_quantity: product.stock_quantity
                }
              : i
          )
        : [
            ...currentItems,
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
      return { scope: storageScope, items: nextItems, wishlist: currentWishlist };
    });
    setIsDrawerOpen(true);
  };

  const updateQuantity = (productId, nextQty) => {
    if (!storageScope) return;
    setCartState((prev) => {
      const currentItems = prev.scope === storageScope ? prev.items : [];
      const nextItems =
        nextQty <= 0
          ? currentItems.filter((i) => i.id !== productId)
          : currentItems.map((i) =>
              i.id === productId
                ? { ...i, quantity: Math.min(i.stock_quantity || 99, nextQty) }
                : i
            );
      return { ...prev, scope: storageScope, items: nextItems };
    });
  };

  const removeItem = (productId) => {
    if (!storageScope) return;
    setCartState((prev) => ({
      ...prev,
      scope: storageScope,
      items: (prev.scope === storageScope ? prev.items : []).filter((i) => i.id !== productId)
    }));
  };

  const clearCart = () => {
    if (!storageScope) return;
    setCartState((prev) => ({ ...prev, scope: storageScope, items: [] }));
  };

  const toggleWishlist = (productId) => {
    if (!storageScope) return;
    setCartState((prev) => {
      const currentWishlist = prev.scope === storageScope ? prev.wishlist : [];
      const nextWishlist = currentWishlist.includes(productId)
        ? currentWishlist.filter((id) => id !== productId)
        : [...currentWishlist, productId];
      return { ...prev, scope: storageScope, wishlist: nextWishlist };
    });
  };

  const totals = useMemo(() => {
    const itemCount = items.reduce((acc, i) => acc + i.quantity, 0);
    const subtotal = Math.round(items.reduce((acc, i) => acc + i.price * i.quantity, 0) * 100) / 100;

    const shipping = subtotal === 0 ? 0 : subtotal >= 50 ? 0 : 5.99;
    const total = Math.round((subtotal + shipping) * 100) / 100;

    return { itemCount, subtotal, shipping, total };
  }, [items]);

  return (
    <CartContext.Provider
      value={{
        items,
        wishlist,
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
