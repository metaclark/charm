import { create } from 'zustand';
import { hasSupabase, supabase } from '../lib/supabase';
import type { Bead, Charm, Cord, ShopInfo } from '../types';
import type { BeadRow, CharmRow, CordRow, GroupRow, ShopRow } from './db';

export type GroupOrder = { charm: string[]; bead: string[] };
type Data = { cords: Cord[]; charms: Charm[]; beads: Bead[]; groups: GroupOrder; shop: ShopInfo };
type State = Data & { status: 'loading' | 'ready' | 'error'; error?: string; load: () => Promise<void> };

export const DEFAULT_SHOP: ShopInfo = {
  name: 'Charm',
  address: '12 Nguyễn Huệ, Q.1, TP.HCM',
  mapUrl: 'https://maps.google.com/?q=12+Nguyen+Hue+Quan+1',
  links: [
    { kind: 'tiktok', url: 'https://www.tiktok.com/' },
    { kind: 'instagram', url: 'https://www.instagram.com/' },
    { kind: 'facebook', url: 'https://www.facebook.com/' },
  ],
};

const CACHE_KEY = 'charm-catalog-v1';
const u = (s: string | null) => s || undefined;

const toCord = (r: CordRow): Cord => ({
  code: r.code, name: 'Dây cước', clasp: r.clasp, colorName: r.color_name, hex: r.hex, price: r.price,
  mm: r.mm, imageUrl: u(r.image_url), imageRightUrl: u(r.image_right_url), hidden: r.hidden,
});
const toCharm = (r: CharmRow): Charm => ({
  code: r.code, name: r.name, group: r.group_name, price: r.price, widthMm: r.width_mm, color: '#e6c35c',
  imageUrl: u(r.image_url), ringImageUrl: u(r.ring_image_url),
  hanging: r.hanging, isNew: r.is_new, soldOut: r.sold_out, hidden: r.hidden,
});
const toBead = (r: BeadRow): Bead => ({
  code: r.code, name: r.name, group: r.group_name, price: r.price, widthMm: r.width_mm, heightMm: r.height_mm,
  color: '#cfd8e3', imageUrl: u(r.image_url), ringImageUrl: u(r.ring_image_url),
  isNew: r.is_new, soldOut: r.sold_out, hidden: r.hidden,
});

async function fetchRemote(): Promise<Data> {
  const sb = supabase!;
  const [c, ch, b, g, s] = await Promise.all([
    sb.from('cords').select('*').order('sort').order('code'),
    sb.from('charms').select('*').order('sort').order('code'),
    sb.from('beads').select('*').order('sort').order('code'),
    sb.from('groups').select('*').order('sort').order('id'),
    sb.from('shop').select('*').eq('id', 1).maybeSingle(),
  ]);
  const err = c.error ?? ch.error ?? b.error ?? g.error ?? s.error;
  if (err) throw new Error(err.message);
  const groups = (g.data ?? []) as GroupRow[];
  const shop = s.data as ShopRow | null;
  return {
    cords: ((c.data ?? []) as CordRow[]).map(toCord),
    charms: ((ch.data ?? []) as CharmRow[]).map(toCharm),
    beads: ((b.data ?? []) as BeadRow[]).map(toBead),
    groups: {
      charm: groups.filter((x) => x.kind === 'charm').map((x) => x.name),
      bead: groups.filter((x) => x.kind === 'bead').map((x) => x.name),
    },
    shop: shop ? { name: shop.name, address: shop.address, mapUrl: u(shop.map_url), links: shop.links ?? [] } : DEFAULT_SHOP,
  };
}

async function fetchLocal(): Promise<Data> {
  const m = await import('./punpun');
  const order = (items: { group: string }[]) => [...new Set(items.map((i) => i.group))];
  return { cords: m.CORDS, charms: m.CHARMS, beads: m.BEADS, groups: { charm: order(m.CHARMS), bead: order(m.BEADS) }, shop: DEFAULT_SHOP };
}

function readCache(): Data | null {
  if (!hasSupabase) return null;
  try {
    return JSON.parse(localStorage.getItem(CACHE_KEY) ?? 'null');
  } catch {
    return null;
  }
}

const cached = readCache();
let inflight: Promise<void> | null = null;

/** Danh mục sản phẩm. Mở app thấy ngay bản đã lưu trên máy, rồi tải bản mới từ Supabase. */
export const useCatalog = create<State>()((set, get) => ({
  cords: cached?.cords ?? [],
  charms: cached?.charms ?? [],
  beads: cached?.beads ?? [],
  groups: cached?.groups ?? { charm: [], bead: [] },
  shop: cached?.shop ?? DEFAULT_SHOP,
  status: cached ? 'ready' : 'loading',
  load: () => {
    if (!inflight) {
      inflight = (async () => {
        try {
          const data = hasSupabase ? await fetchRemote() : await fetchLocal();
          if (hasSupabase) localStorage.setItem(CACHE_KEY, JSON.stringify(data));
          set({ ...data, status: 'ready', error: undefined });
        } catch (e) {
          console.error(e);
          if (get().status !== 'ready') set({ status: 'error', error: (e as Error).message });
        } finally {
          inflight = null;
        }
      })();
    }
    return inflight;
  },
}));
