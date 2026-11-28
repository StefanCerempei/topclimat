// Coșul de cumpărături, păstrat în browser (localStorage).
import { createContext, useContext, useEffect, useMemo, useState } from 'react';

const CartContext = createContext(null);
const KEY = 'tc_cart_v1';

function load() {
    try {
        const v = JSON.parse(localStorage.getItem(KEY) || '[]');
        return Array.isArray(v) ? v : [];
    } catch {
        return [];
    }
}

export function CartProvider({ children }) {
    const [items, setItems] = useState(load);

    useEffect(() => {
        try {
            localStorage.setItem(KEY, JSON.stringify(items));
        } catch {
            // modul privat / stocare plină: coșul rămâne doar în memorie
        }
    }, [items]);

    const value = useMemo(
        () => ({
            items,
            count: items.reduce((s, i) => s + i.qty, 0),
            has: (id) => items.some((i) => i.product.id === id),
            add(product, qty = 1) {
                setItems((cur) => {
                    const found = cur.find((i) => i.product.id === product.id);
                    if (found) return cur.map((i) => (i.product.id === product.id ? { ...i, qty: Math.min(20, i.qty + qty) } : i));
                    return [...cur, { product, qty }];
                });
            },
            setQty(id, qty) {
                setItems((cur) => cur.map((i) => (i.product.id === id ? { ...i, qty: Math.max(1, Math.min(20, qty)) } : i)));
            },
            remove(id) {
                setItems((cur) => cur.filter((i) => i.product.id !== id));
            },
            clear: () => setItems([])
        }),
        [items]
    );

    return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export const useCart = () => useContext(CartContext);
