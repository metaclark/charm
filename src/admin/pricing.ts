import { create } from 'zustand';
import type { PricingRow } from '../data/db';
import { db, toast } from './api';

type State = {
  p: PricingRow | null;
  /** Chưa chạy migration 002 (chưa có bảng pricing) */
  missing: boolean;
  load: () => Promise<void>;
  save: (patch: Partial<PricingRow>) => Promise<boolean>;
};

/** Giá vàng + giá mặc định của dây / hạt (1 dòng). */
export const usePricing = create<State>()((set, get) => ({
  p: null,
  missing: false,
  load: async () => {
    const { data, error } = await db().from('pricing').select('*').eq('id', 1).maybeSingle();
    if (error) return set({ missing: true });
    set({ missing: false, p: (data as PricingRow) ?? { gold_price: 0, gold_updated_at: null, cord_default_price: 0, bead_default_price: 0 } });
  },
  save: async (patch) => {
    const next = { ...(get().p ?? { gold_price: 0, gold_updated_at: null, cord_default_price: 0, bead_default_price: 0 }), ...patch };
    const { error } = await db().from('pricing').upsert({ id: 1, ...next });
    if (error) { toast(error.message); return false; }
    set({ p: next });
    return true;
  },
}));
