export type BgProgress = { stage: 'download'; loaded: number; total: number } | { stage: 'infer' };

let worker: Worker | null = null;

/** Trả về mặt nạ (0–255, 1 kênh) cùng kích thước hình đưa vào. */
export function removeBackground(img: ImageData, onProgress: (p: BgProgress) => void): Promise<Uint8ClampedArray> {
  worker ??= new Worker(new URL('./bgWorker.ts', import.meta.url), { type: 'module' });
  const w = worker;
  return new Promise((resolve, reject) => {
    w.onmessage = (e) => {
      const m = e.data;
      if (m.type === 'progress') onProgress({ stage: 'download', loaded: m.loaded, total: m.total });
      else if (m.type === 'stage') onProgress({ stage: 'infer' });
      else if (m.type === 'error') reject(new Error(m.message));
      else if (m.type === 'done') {
        if (m.width !== img.width || m.height !== img.height) reject(new Error('Mặt nạ sai kích thước'));
        else resolve(m.mask as Uint8ClampedArray);
      }
    };
    w.onerror = (e) => {
      worker = null;
      reject(new Error(e.message || 'Không chạy được bộ xoá nền'));
    };
    const buf = img.data.slice().buffer;
    w.postMessage({ data: buf, width: img.width, height: img.height }, [buf]);
  });
}
