import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';

// Cart shape: storeId -> productId -> qty. Persisted in localStorage so the
// basket survives reloads; product details are resolved from the API.
export type CartState = Record<string, Record<string, number>>;

interface CartContextType {
  cart: CartState;
  count: number;
  addItem: (storeId: string, productId: string, qty?: number) => void;
  setQty: (storeId: string, productId: string, qty: number) => void;
  clearStore: (storeId: string) => void;
  itemsOf: (storeId: string) => { productId: string; qty: number }[];
  storeIds: string[];
}

const CartContext = createContext<CartContextType>({
  cart: {},
  count: 0,
  addItem: () => {},
  setQty: () => {},
  clearStore: () => {},
  itemsOf: () => [],
  storeIds: []
});

const KEY = 'mabi_cart_v1';

function loadCart(): CartState {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object') return parsed;
    }
  } catch { /* corrupted cart — start fresh */ }
  return {};
}

export const CartProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [cart, setCart] = useState<CartState>(loadCart);

  useEffect(() => {
    try { localStorage.setItem(KEY, JSON.stringify(cart)); } catch { /* storage unavailable */ }
  }, [cart]);

  const addItem = useCallback((storeId: string, productId: string, qty = 1) => {
    setCart(prev => ({
      ...prev,
      [storeId]: { ...(prev[storeId] || {}), [productId]: ((prev[storeId] || {})[productId] || 0) + qty }
    }));
  }, []);

  const setQty = useCallback((storeId: string, productId: string, qty: number) => {
    setCart(prev => {
      const next = { ...prev, [storeId]: { ...(prev[storeId] || {}) } };
      if (qty <= 0) delete next[storeId][productId];
      else next[storeId][productId] = qty;
      if (Object.keys(next[storeId]).length === 0) delete next[storeId];
      return next;
    });
  }, []);

  const clearStore = useCallback((storeId: string) => {
    setCart(prev => {
      const next = { ...prev };
      delete next[storeId];
      return next;
    });
  }, []);

  const value = useMemo<CartContextType>(() => ({
    cart,
    count: Object.values(cart).reduce((sum, items) => sum + Object.values(items).reduce((a, b) => a + b, 0), 0),
    addItem,
    setQty,
    clearStore,
    itemsOf: (storeId: string) => Object.entries(cart[storeId] || {}).map(([productId, qty]) => ({ productId, qty })),
    storeIds: Object.keys(cart)
  }), [cart, addItem, setQty, clearStore]);

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
};

export const useCart = () => useContext(CartContext);
