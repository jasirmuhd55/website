import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { useAuth } from './AuthContext';
import { api } from '../api/client';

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
  const [updatingIds, setUpdatingIds] = useState([]);
  const [cartNotice, setCartNotice] = useState('');
  const prevScopeRef = useRef(null);
  const pendingIdsRef = useRef(new Set());
  const cartStateRef = useRef(cartState);
  cartStateRef.current = cartState;

  const setProductPending = useCallback((productId, pending) => {
    if (pending) {
      pendingIdsRef.current.add(productId);
    } else {
      pendingIdsRef.current.delete(productId);
    }
    setUpdatingIds(Array.from(pendingIdsRef.current));
  }, []);

  useEffect(() => {
    if (!storageScope) return;

    // Remove legacy unscoped keys so previous customer items never leak across accounts
    localStorage.removeItem(LEGACY_CART_STORAGE_KEY);
    localStorage.removeItem(LEGACY_WISHLIST_STORAGE_KEY);

    const prevScope = prevScopeRef.current;
    prevScopeRef.current = storageScope;

    if (prevScope !== null && prevScope !== storageScope) {
      setIsDrawerOpen(false);
      setCartNotice('');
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

  const applyServerValidation = useCallback(
    async (candidateItems, targetProductId = null) => {
      if (!storageScope) return false;
      if (targetProductId !== null) {
        if (pendingIdsRef.current.has(targetProductId)) return false;
        setProductPending(targetProductId, true);
      }

      try {
        if (candidateItems.length === 0) {
          setCartState((prev) => ({ ...prev, scope: storageScope, items: [] }));
          setCartNotice('');
          return true;
        }

        const res = await api.validateCart(candidateItems);
        setCartState((prev) => ({
          ...prev,
          scope: storageScope,
          items: res.items || []
        }));

        if (Array.isArray(res.adjustments) && res.adjustments.length > 0) {
          setCartNotice(res.adjustments[0].message);
        } else {
          setCartNotice('');
        }
        return true;
      } catch (err) {
        setCartNotice(err.message || 'Unable to verify stock right now.');
        return false;
      } finally {
        if (targetProductId !== null) {
          setProductPending(targetProductId, false);
        }
      }
    },
    [storageScope, setProductPending]
  );

  const syncCartWithServer = useCallback(async () => {
    const current = cartStateRef.current;
    if (!storageScope || current.scope !== storageScope || current.items.length === 0) return;
    await applyServerValidation(current.items);
  }, [storageScope, applyServerValidation]);

  const addItem = async (product, qty = 1) => {
    if (!product || product.stock_quantity <= 0 || !storageScope) return false;
    if (pendingIdsRef.current.has(product.id)) return false;

    const currentItems =
      cartStateRef.current.scope === storageScope ? cartStateRef.current.items : [];
    const existing = currentItems.find((i) => i.id === product.id);
    const candidateItems = existing
      ? currentItems.map((i) =>
          i.id === product.id
            ? { ...i, quantity: i.quantity + Math.max(1, Number(qty) || 1) }
            : i
        )
      : [...currentItems, { id: product.id, quantity: Math.max(1, Number(qty) || 1) }];

    const ok = await applyServerValidation(candidateItems, product.id);
    if (ok) {
      setIsDrawerOpen(true);
    }
    return ok;
  };

  const updateQuantity = async (productId, nextQty) => {
    if (!storageScope || pendingIdsRef.current.has(productId)) return;
    const currentItems =
      cartStateRef.current.scope === storageScope ? cartStateRef.current.items : [];

    if (nextQty <= 0) {
      setCartState((prev) => ({
        ...prev,
        scope: storageScope,
        items: (prev.scope === storageScope ? prev.items : []).filter((i) => i.id !== productId)
      }));
      setCartNotice('');
      return;
    }

    const candidateItems = currentItems.map((i) =>
      i.id === productId ? { ...i, quantity: nextQty } : i
    );
    await applyServerValidation(candidateItems, productId);
  };

  const removeItem = (productId) => {
    if (!storageScope) return;
    setCartState((prev) => ({
      ...prev,
      scope: storageScope,
      items: (prev.scope === storageScope ? prev.items : []).filter((i) => i.id !== productId)
    }));
    setCartNotice('');
  };

  const clearCart = () => {
    if (!storageScope) return;
    setCartState((prev) => ({ ...prev, scope: storageScope, items: [] }));
    setCartNotice('');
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
        updatingIds,
        cartNotice,
        setCartNotice,
        syncCartWithServer,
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
