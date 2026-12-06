import { create } from 'zustand';
import { BUCKET, supabase } from '../lib/supabase';

export const db = () => {
  if (!supabase) throw new Error('Chưa cấu hình Supabase (.env)');
  return supabase;
};

// Thông báo nhỏ trong Admin
type ToastState = { msg: string | null; show: (m: string) => void };
let timer: ReturnType<typeof setTimeout> | undefined;
export const useAdminToast = create<ToastState>()((set) => ({
  msg: null,
  show: (msg) => {
    clearTimeout(timer);
    set({ msg });
    timer = setTimeout(() => set({ msg: null }), 2600);
  },
}));
export const toast = (m: string) => useAdminToast.getState().show(m);

/** Thu nhỏ hình còn tối đa 480px, giữ nền trong suốt. */
async function resizeImage(file: File, max = 480): Promise<Blob> {
  const bmp = await createImageBitmap(file);
  const s = Math.min(1, max / Math.max(bmp.width, bmp.height));
  const cv = document.createElement('canvas');
  cv.width = Math.round(bmp.width * s);
  cv.height = Math.round(bmp.height * s);
  cv.getContext('2d')!.drawImage(bmp, 0, 0, cv.width, cv.height);
  // Máy không tạo được webp sẽ tự trả về png
  return new Promise((res, rej) => cv.toBlob((b) => (b ? res(b) : rej(new Error('Không xử lý được hình'))), 'image/webp', 0.9));
}

export async function uploadImage(file: File, prefix: string) {
  const blob = await resizeImage(file);
  const ext = blob.type === 'image/webp' ? 'webp' : 'png';
  const safe = prefix.replace(/[^\w-]/g, '').slice(0, 40) || 'img';
  const path = `uploads/${safe}-${Date.now()}.${ext}`;
  const { error } = await db().storage.from(BUCKET).upload(path, blob, { contentType: blob.type || 'image/png', cacheControl: '31536000' });
  if (error) throw new Error(error.message);
  return db().storage.from(BUCKET).getPublicUrl(path).data.publicUrl;
}
