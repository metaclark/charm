import { create } from 'zustand';
import { DEFAULT_TONE, type RGB, type ToneParams } from './studio/goldTone';
import { db, toast } from './api';

export type ToneRow = { id: number; name: string; stops: RGB[]; params: ToneParams; is_default: boolean };

type State = {
  list: ToneRow[];
  loaded: boolean;
  /** Chưa chạy migration 004 */
  missing: boolean;
  load: () => Promise<void>;
  add: (r: Omit<ToneRow, 'id'>) => Promise<ToneRow | null>;
  update: (id: number, patch: Partial<ToneRow>) => Promise<boolean>;
  remove: (id: number) => Promise<boolean>;
  setDefault: (id: number | null) => Promise<boolean>;
};

const norm = (r: ToneRow): ToneRow => ({ ...r, params: { ...DEFAULT_TONE, ...(r.params ?? {}) } });

/** Mẫu màu vàng dùng chung cả tiệm. */
export const useTones = create<State>()((set, get) => ({
  list: [],
  loaded: false,
  missing: false,
  load: async () => {
    const { data, error } = await db().from('tone_templates').select('*').order('created_at');
    if (error) return set({ loaded: true, missing: true });
    set({ loaded: true, missing: false, list: ((data ?? []) as ToneRow[]).map(norm) });
  },
  add: async (r) => {
    if (r.is_default) await get().setDefault(null);
    const { data, error } = await db().from('tone_templates').insert(r).select('*').single();
    if (error) { toast(error.message); return null; }
    const row = norm(data as ToneRow);
    set({ list: [...get().list.map((x) => (r.is_default ? { ...x, is_default: false } : x)), row] });
    return row;
  },
  update: async (id, patch) => {
    const { error } = await db().from('tone_templates').update(patch).eq('id', id);
    if (error) { toast(error.message); return false; }
    set({ list: get().list.map((x) => (x.id === id ? { ...x, ...patch } : x)) });
    return true;
  },
  remove: async (id) => {
    const { error } = await db().from('tone_templates').delete().eq('id', id);
    if (error) { toast(error.message); return false; }
    set({ list: get().list.filter((x) => x.id !== id) });
    return true;
  },
  setDefault: async (id) => {
    const { error } = await db().from('tone_templates').update({ is_default: false }).eq('is_default', true);
    if (error) { toast(error.message); return false; }
    if (id != null) {
      const r = await db().from('tone_templates').update({ is_default: true }).eq('id', id);
      if (r.error) { toast(r.error.message); return false; }
    }
    set({ list: get().list.map((x) => ({ ...x, is_default: x.id === id })) });
    return true;
  },
}));

export const gradientCss = (stops: RGB[]) =>
  `linear-gradient(90deg, ${stops.filter((_, i) => i % 4 === 0 || i === stops.length - 1).map((s) => `rgb(${s.map(Math.round).join(',')})`).join(', ')})`;
