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

const publicUrl = (path: string) => db().storage.from(BUCKET).getPublicUrl(path).data.publicUrl;
const putFile = async (path: string, blob: Blob) => {
  const { error } = await db().storage.from(BUCKET).upload(path, blob, { contentType: blob.type || 'image/png', cacheControl: '31536000' });
  if (error) throw new Error(error.message);
};

/** Lưu hình đã xử lý vào uploads/ và ảnh gốc vào originals/ (cùng tên, để xử lý lại sau). */
export async function uploadProcessed(out: Blob, original: Blob, prefix: string) {
  const safe = prefix.replace(/[^\w-]/g, '').slice(0, 40) || 'img';
  const name = `${safe}-${Date.now()}`;
  const ext = out.type === 'image/webp' ? 'webp' : 'png';
  const oext = original.type === 'image/png' ? 'png' : 'jpg';
  await putFile(`uploads/${name}.${ext}`, out);
  try { await putFile(`originals/${name}.${oext}`, original); } catch { /* ảnh gốc không bắt buộc */ }
  return publicUrl(`uploads/${name}.${ext}`);
}

/** Tìm ảnh gốc đã lưu của một hình; không có thì dùng chính hình đó. */
export async function fetchOriginal(url: string): Promise<Blob> {
  const m = url.match(/\/uploads\/([^/?]+)\.\w+(\?.*)?$/);
  if (m) {
    for (const ext of ['jpg', 'png']) {
      const r = await fetch(publicUrl(`originals/${m[1]}.${ext}`)).catch(() => null);
      if (r?.ok) return r.blob();
    }
  }
  const r = await fetch(url);
  if (!r.ok) throw new Error('Không tải được hình');
  return r.blob();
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
