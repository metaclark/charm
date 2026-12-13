import type { ShopInfo } from '../types';

// Kiểu dòng trong các bảng Supabase (xem supabase/schema.sql)

export type CordRow = {
  code: string; legacy_code?: string | null; clasp: string; color_name: string; hex: string; price: number | null; mm: number;
  image_url: string | null; image_right_url: string | null; hidden: boolean; sort: number;
};

export type CharmRow = {
  code: string; legacy_code?: string | null; name: string; group_name: string; price: number; width_mm: number;
  weight_chi?: number | null; labor?: number | null;
  anchor_x?: number | null; anchor_y?: number | null; anchor_rot?: number | null;
  image_url: string | null; ring_image_url: string | null;
  hanging: boolean; is_new: boolean; sold_out: boolean; hidden: boolean; sort: number;
  created_at?: string;
};

export type BeadRow = {
  code: string; legacy_code?: string | null; name: string; group_name: string; price: number | null; width_mm: number; height_mm: number;
  image_url: string | null; ring_image_url: string | null;
  is_new: boolean; sold_out: boolean; hidden: boolean; sort: number;
  created_at?: string;
};

export type GroupRow = { id: number; kind: 'charm' | 'bead'; name: string; sort: number };

export type ShopRow = { id: number; name: string; address: string; map_url: string | null; links: ShopInfo['links'] };

export type PricingRow = {
  gold_price: number; gold_updated_at: string | null; cord_default_price: number; bead_default_price: number;
};

export type AdminRow = { email: string; role: 'owner' | 'staff'; created_at?: string };
