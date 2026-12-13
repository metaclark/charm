export type BgProgress = { stage: 'download'; loaded: number; total: number } | { stage: 'infer' };

type Job = { w: number; h: number; onProgress: (p: BgProgress) => void; resolve: (m: Uint8ClampedArray) => void; reject: (e: Error) => void; timer: number };

let worker: Worker | null = null;
let seq = 0;
const jobs = new Map<number, Job>();

const finish = (id: number) => {
  const j = jobs.get(id);
  if (j) { clearTimeout(j.timer); jobs.delete(id); }
  return j;
};

function getWorker() {
  if (worker) return worker;
  const w = new Worker(new URL('./bgWorker.ts', import.meta.url), { type: 'module' });
  // Mỗi lần gọi có mã riêng: nhiều lần gọi cùng lúc (vd. React chạy effect 2 lần) không giành kết quả của nhau
  w.onmessage = (e) => {
    const m = e.data;
    if (m.type === 'progress') {
      for (const j of jobs.values()) j.onProgress({ stage: 'download', loaded: m.loaded, total: m.total });
      return;
    }
    const j = m.id != null ? jobs.get(m.id) : undefined;
    if (!j) return;
    if (m.type === 'stage') j.onProgress({ stage: 'infer' });
    else if (m.type === 'error') { finish(m.id); j.reject(new Error(m.message)); }
    else if (m.type === 'done') {
      finish(m.id);
      if (m.width !== j.w || m.height !== j.h) j.reject(new Error('Mặt nạ sai kích thước'));
      else j.resolve(m.mask as Uint8ClampedArray);
    }
  };
  w.onerror = (e) => {
    worker = null;
    const err = new Error(e.message || 'Không chạy được bộ xoá nền');
    for (const id of [...jobs.keys()]) finish(id)?.reject(err);
  };
  worker = w;
  return w;
}

/** Trả về mặt nạ (0–255, 1 kênh) cùng kích thước hình đưa vào. */
export function removeBackground(img: ImageData, onProgress: (p: BgProgress) => void): Promise<Uint8ClampedArray> {
  const w = getWorker();
  const id = ++seq;
  return new Promise((resolve, reject) => {
    // Lần đầu còn phải tải mô hình nên cho dư thời gian
    const timer = window.setTimeout(() => {
      finish(id);
      reject(new Error('Xoá nền quá lâu, thử lại hoặc tải lại trang.'));
    }, 180_000);
    jobs.set(id, { w: img.width, h: img.height, onProgress, resolve, reject, timer });
    const buf = img.data.slice().buffer;
    w.postMessage({ id, data: buf, width: img.width, height: img.height }, [buf]);
  });
}
