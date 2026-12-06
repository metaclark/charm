import type { ShopInfo } from '../types';

// Kiểu dòng trong các bảng Supabase (xem supabase/schema.sql)

export type CordRow = {
  code: string; clasp: string; color_name: string; hex: string; price: number; mm: number;
  image_url: string | null; image_right_url: string | null; hidden: boolean; sort: number;
};

export type CharmRow = {
  code: string; name: string; group_name: string; price: number; width_mm: number;
  image_url: string | null; ring_image_url: string | null;
  hanging: boolean; is_new: boolean; sold_out: boolean; hidden: boolean; sort: number;
};

export type BeadRow = {
  code: string; name: string; group_name: string; price: number; width_mm: number; height_mm: number;
  image_url: string | null; ring_image_url: string | null;
  is_new: boolean; sold_out: boolean; hidden: boolean; sort: number;
};

export type GroupRow = { id: number; kind: 'charm' | 'bead'; name: string; sort: number };

export type ShopRow = { id: number; name: string; address: string; map_url: string | null; links: ShopInfo['links'] };

export type AdminRow = { email: string; role: 'owner' | 'staff'; created_at?: string };
