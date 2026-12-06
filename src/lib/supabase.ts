import { createClient } from '@supabase/supabase-js';

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const key = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;

/** Chưa cấu hình Supabase thì app khách dùng danh mục tạm trên máy (src/data/punpun.ts). */
export const hasSupabase = !!(url && key);
export const supabase = hasSupabase ? createClient(url!, key!) : null;
export const BUCKET = 'products';
