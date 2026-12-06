import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { uid, type Mix } from './catalog';

export type CartItem = Mix & { id: string; createdAt: number };

type Cart = {
  items: CartItem[];
  add: (m: Mix) => string;
  /** Trả về false nếu vòng không còn trong giỏ */
  update: (id: string, m: Mix) => boolean;
  remove: (id: string) => void;
};

// Giỏ chỉ lưu trên máy khách: không có tài khoản, không gửi lên server.
export const useCart = create<Cart>()(
  persist(
    (set, get) => ({
      items: [],
      add: (m) => {
        const id = uid();
        set((s) => ({ items: [...s.items, { id, createdAt: Date.now(), cordCode: m.cordCode, noCord: !!m.noCord, pieces: [...m.pieces] }] }));
        return id;
      },
      update: (id, m) => {
        if (!get().items.some((i) => i.id === id)) return false;
        set((s) => ({ items: s.items.map((i) => (i.id === id ? { ...i, cordCode: m.cordCode, noCord: !!m.noCord, pieces: [...m.pieces] } : i)) }));
        return true;
      },
      remove: (id) => set((s) => ({ items: s.items.filter((i) => i.id !== id) })),
    }),
    { name: 'charm-cart-v1' },
  ),
);
