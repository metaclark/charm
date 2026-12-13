// Web worker: xoá nền bằng AI chạy ngay trên máy (không gửi hình ra ngoài).
// Mô hình ormbg (Apache-2.0), bản uint8 ~44MB, tải 1 lần rồi trình duyệt tự giữ lại.
import { env, pipeline, RawImage } from '@huggingface/transformers';

// Mô hình nằm sẵn trong app (public/models/), không phụ thuộc CDN bên ngoài.
env.allowLocalModels = true;
env.allowRemoteModels = false;
env.localModelPath = '/models/';
// Dev server / SPA trả index.html (200) cho file không có → coi là 404 để thư viện bỏ qua.
env.fetch = async (input: string | URL, init?: RequestInit) => {
  const r = await fetch(input, init);
  if (r.ok && (r.headers.get('content-type') || '').includes('text/html')) {
    return new Response(null, { status: 404, statusText: 'Not Found' });
  }
  return r;
};
// Phần chạy AI (onnxruntime) cũng lấy từ app, không để thư viện tự tải từ CDN jsdelivr
// (bản dev của onnxruntime-web không có trên CDN, hoặc mạng chặn CDN).
import ortMjs from '../../../node_modules/onnxruntime-web/dist/ort-wasm-simd-threaded.asyncify.mjs?url';
import ortWasm from '../../../node_modules/onnxruntime-web/dist/ort-wasm-simd-threaded.asyncify.wasm?url';
const onnxWasm = (env.backends.onnx as { wasm?: { wasmPaths?: unknown } }).wasm;
if (onnxWasm) onnxWasm.wasmPaths = { mjs: new URL(ortMjs, self.location.href).href, wasm: new URL(ortWasm, self.location.href).href };

const MODEL = 'onnx-community/ormbg-ONNX';

type Seg = (img: RawImage) => Promise<{ mask: RawImage }[]>;
const ctx = self as unknown as {
  postMessage(m: unknown, t?: Transferable[]): void;
  onmessage: ((e: MessageEvent) => void) | null;
};

let seg: Promise<Seg> | null = null;
const files = new Map<string, [number, number]>();

function load(): Promise<Seg> {
  if (!seg) {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const make = pipeline as any;
    seg = make('image-segmentation', MODEL, {
      device: 'wasm',
      dtype: 'uint8',
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      progress_callback: (p: any) => {
        if (p?.status !== 'progress' || !p.file) return;
        files.set(p.file, [p.loaded ?? 0, p.total ?? 0]);
        let loaded = 0;
        let total = 0;
        for (const [l, t] of files.values()) { loaded += l; total += t; }
        ctx.postMessage({ type: 'progress', loaded, total });
      },
    }) as Promise<Seg>;
    seg.catch(() => { seg = null; });
  }
  return seg!;
}

ctx.onmessage = async (e) => {
  const { id, data, width, height } = e.data as { id: number; data: ArrayBuffer; width: number; height: number };
  try {
    const s = await load();
    ctx.postMessage({ type: 'stage', stage: 'infer', id });
    const out = await s(new RawImage(new Uint8ClampedArray(data), width, height, 4));
    const m = out[0].mask;
    const src = m.data as ArrayLike<number>;
    const ch = m.channels || 1;
    const a = new Uint8ClampedArray(m.width * m.height);
    for (let i = 0; i < a.length; i++) a[i] = src[i * ch];
    ctx.postMessage({ type: 'done', id, mask: a, width: m.width, height: m.height }, [a.buffer]);
  } catch (err) {
    ctx.postMessage({ type: 'error', id, message: (err as Error)?.message ?? String(err) });
  }
};
