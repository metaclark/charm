// Mẫu màu vàng: lấy dải màu theo độ sáng từ hình mẫu, rồi tô lại charm theo dải đó.
// Giữ nguyên thứ tự sáng/tối của từng điểm (nên giữ chi tiết), chỉ thay màu + cân sáng.
import { makeCanvas, pixels } from './imageOps';

export type RGB = [number, number, number];
/** stops: màu tại các mức sáng từ tối nhất (0) tới sáng nhất (1) của charm mẫu. */
export type GoldTemplate = { stops: RGB[] };
/**
 * strength 0..1 · lift 0..1 (nâng vùng tối) · contrast 0..1 · depth 0..1 (khối nổi) · gain 0.7..1.4 · sharpen 0..1
 * · keep 0..1 (giữ màu men: chỉ tô lại phần vàng kim, giữ nguyên men hồng/xanh/...)
 */
export type ToneParams = { strength: number; lift: number; contrast?: number; depth?: number; gain: number; sharpen: number; keep?: number };
export const DEFAULT_TONE: ToneParams = { strength: 0.9, lift: 0.15, contrast: 0.35, depth: 0.5, gain: 1.02, sharpen: 0.35 };

/** Đường cong chữ S: tối hơn ở vùng tối, sáng hơn ở vùng sáng. */
const sCurve = (q: number, c: number) => {
  const e = 1 + c * 1.6;
  return q < 0.5 ? 0.5 * Math.pow(2 * q, e) : 1 - 0.5 * Math.pow(2 * (1 - q), e);
};

const N_STOPS = 33;
const lum = (r: number, g: number, b: number) => 0.299 * r + 0.587 * g + 0.114 * b;

/** Đo dải màu từ phần charm (mặt nạ > 220) của hình mẫu. */
export function templateFrom(d: ImageData, mask: ArrayLike<number>): GoldTemplate {
  const cnt = new Float64Array(256);
  const sr = new Float64Array(256);
  const sg = new Float64Array(256);
  const sb = new Float64Array(256);
  let total = 0;
  for (let i = 0; i < mask.length; i++) {
    if (mask[i] < 220) continue;
    const j = i * 4;
    const r = d.data[j], g = d.data[j + 1], b = d.data[j + 2];
    const v = Math.round(lum(r, g, b));
    cnt[v]++; sr[v] += r; sg[v] += g; sb[v] += b;
    total++;
  }
  if (total < 200) throw new Error('Không thấy charm trong hình mẫu');
  const stops: RGB[] = [];
  const half = total / (N_STOPS - 1) / 2;
  for (let s = 0; s < N_STOPS; s++) {
    const c = (s / (N_STOPS - 1)) * total;
    // Bỏ 1% tối nhất / sáng nhất (nhiễu, viền)
    const lo = Math.max(total * 0.01, c - half);
    const hi = Math.min(total * 0.99, c + half);
    let acc = 0, w = 0, r = 0, g = 0, b = 0;
    for (let v = 0; v < 256; v++) {
      const a = acc, z = acc + cnt[v];
      acc = z;
      const ov = Math.min(z, Math.max(hi, lo + 1)) - Math.max(a, lo);
      if (ov <= 0 || !cnt[v]) continue;
      const k = ov / cnt[v];
      w += ov; r += sr[v] * k; g += sg[v] * k; b += sb[v] * k;
    }
    stops.push(w ? [r / w, g / w, b / w] : stops[stops.length - 1] ?? [200, 160, 40]);
  }
  return { stops: stops.map((s) => s.map(Math.round) as RGB) };
}

function stopAt(t: GoldTemplate, q: number): RGB {
  const x = Math.min(1, Math.max(0, q)) * (t.stops.length - 1);
  const i = Math.min(t.stops.length - 2, Math.floor(x));
  const f = x - i;
  const a = t.stops[i], b = t.stops[i + 1];
  return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f];
}

/**
 * Mức "là vàng kim" của 1 điểm (0..1) theo sắc độ: vàng/cam = 1, hồng/xanh/tím = 0.
 * Điểm trắng/xám/tối (ít màu) = 0.5, để vùng xung quanh quyết định khi làm mờ.
 */
function goldness(r: number, g: number, b: number) {
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn;
  if (mx < 40 || d / mx < 0.16) return 0.5;
  let h = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
  h = (h * 60 + 360) % 360;
  const dist = h < 22 ? 22 - h : h > 62 ? Math.min(h - 62, 360 - h + 22) : 0;
  return Math.max(0, 1 - dist / 18);
}

/** Bản đồ trọng số tô màu (0..1) cho từng điểm khi giữ màu men. */
function keepWeights(d: ImageData, ma: Uint8ClampedArray, keep: number) {
  const { width: w, height: h, data: a } = d;
  const n = w * h;
  let W = new Float32Array(n);
  for (let i = 0; i < n; i++) W[i] = goldness(a[i * 4], a[i * 4 + 1], a[i * 4 + 2]);
  // Làm mờ để viền men / chấm bóng trắng trên men đi theo vùng xung quanh
  const r = Math.max(2, Math.round(Math.min(w, h) / 120));
  for (let pass = 0; pass < 2; pass++) {
    for (const horiz of [true, false]) {
      const out = new Float32Array(n);
      const len = horiz ? w : h, lines = horiz ? h : w;
      for (let l = 0; l < lines; l++) {
        const idx = (p: number) => (horiz ? l * w + p : p * w + l);
        let sum = 0, c = 0;
        for (let p = -r; p < len + r; p++) {
          const add = p + r, rem = p - r - 1;
          if (add >= 0 && add < len) { sum += W[idx(add)]; c++; }
          if (rem >= 0 && rem < len) { sum -= W[idx(rem)]; c--; }
          if (p >= 0 && p < len) out[idx(p)] = sum / c;
        }
      }
      W = out;
    }
  }
  for (let i = 0; i < n; i++) {
    // Kéo giãn để vùng vàng rõ ràng = 1, men rõ ràng = 0
    const g = Math.min(1, Math.max(0, (W[i] - 0.3) / 0.4));
    W[i] = ma[i * 4 + 3] < 128 ? 0 : 1 - keep * (1 - g);
  }
  return W;
}

/** Áp mẫu lên hình; mask = canvas mặt nạ (alpha) để đo phân bố sáng trong charm. */
export function applyTone(src: HTMLCanvasElement, mask: HTMLCanvasElement, t: GoldTemplate, p: ToneParams) {
  const d = pixels(src);
  const ma = pixels(mask).data;
  const a = d.data;
  const n = d.width * d.height;
  const W = p.keep ? keepWeights(d, ma, p.keep) : null;
  // Phân bố độ sáng trong charm (chỉ phần được tô) → thứ hạng (0..1) của từng mức sáng
  const hist = new Float64Array(256);
  let total = 0;
  for (let i = 0; i < n; i++) {
    if (ma[i * 4 + 3] < 128) continue;
    const wt = W ? W[i] : 1;
    hist[Math.round(lum(a[i * 4], a[i * 4 + 1], a[i * 4 + 2]))] += wt;
    total += wt;
  }
  const lut: RGB[] = new Array(256);
  let acc = 0;
  const g = 1 / (1 + p.lift * 0.8);
  for (let v = 0; v < 256; v++) {
    const q = total ? (acc + hist[v] / 2) / total : v / 255;
    acc += hist[v];
    const c = stopAt(t, sCurve(Math.pow(q, g), p.contrast ?? 0));
    lut[v] = [c[0] * p.gain, c[1] * p.gain, c[2] * p.gain];
  }
  for (let i = 0; i < n; i++) {
    const j = i * 4;
    const s = W ? p.strength * W[i] : p.strength;
    const c = lut[Math.round(lum(a[j], a[j + 1], a[j + 2]))];
    a[j] = a[j] * (1 - s) + c[0] * s;
    a[j + 1] = a[j + 1] * (1 - s) + c[1] * s;
    a[j + 2] = a[j + 2] * (1 - s) + c[2] * s;
  }
  if (p.depth) localContrast(d, ma, Math.max(4, Math.round(Math.min(d.width, d.height) / 40)), p.depth * 1.2, W);
  if (p.sharpen > 0) sharpen(d, p.sharpen * 1.4);
  const out = makeCanvas(src.width, src.height);
  out.getContext('2d')!.putImageData(d, 0, 0);
  return out;
}

/** Khối nổi: tăng tương phản cục bộ theo độ sáng (bán kính lớn), chỉ trong charm. */
function localContrast(d: ImageData, ma: Uint8ClampedArray, r: number, k: number, W: Float32Array | null) {
  const { width: w, height: h, data: a } = d;
  const n = w * h;
  const L = new Float32Array(n);
  for (let i = 0; i < n; i++) L[i] = ma[i * 4 + 3] > 128 ? lum(a[i * 4], a[i * 4 + 1], a[i * 4 + 2]) : -1;
  // Làm mờ hộp 2 chiều, chỉ tính điểm trong charm (để viền không bị tối)
  const blur = (src: Float32Array, horiz: boolean) => {
    const out = new Float32Array(n);
    const len = horiz ? w : h, lines = horiz ? h : w;
    for (let l = 0; l < lines; l++) {
      let s = 0, c = 0;
      const idx = (p: number) => (horiz ? l * w + p : p * w + l);
      for (let p = -r; p < len + r; p++) {
        const add = p + r, rem = p - r - 1;
        if (add >= 0 && add < len && src[idx(add)] >= 0) { s += src[idx(add)]; c++; }
        if (rem >= 0 && rem < len && src[idx(rem)] >= 0) { s -= src[idx(rem)]; c--; }
        if (p >= 0 && p < len) out[idx(p)] = src[idx(p)] < 0 ? -1 : c ? s / c : src[idx(p)];
      }
    }
    return out;
  };
  const B = blur(blur(L, true), false);
  for (let i = 0; i < n; i++) {
    if (L[i] < 0) continue;
    const delta = (L[i] - B[i]) * k * (W ? W[i] : 1);
    const j = i * 4;
    a[j] += delta; a[j + 1] += delta; a[j + 2] += delta * 0.8;
  }
}

/** Làm nét: ảnh + k × (ảnh − ảnh mờ 3×3). */
function sharpen(d: ImageData, k: number) {
  const { width: w, height: h, data: a } = d;
  const src = new Uint8ClampedArray(a);
  for (let y = 1; y < h - 1; y++) {
    for (let x = 1; x < w - 1; x++) {
      const j = (y * w + x) * 4;
      for (let c = 0; c < 3; c++) {
        let sum = 0;
        for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) sum += src[j + (dy * w + dx) * 4 + c];
        a[j + c] = src[j + c] + k * (src[j + c] - sum / 9);
      }
    }
  }
}
