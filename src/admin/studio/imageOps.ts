// Các bước xử lý hình trên canvas: cắt, xoay, mặt nạ, độ sáng, độ ấm, xuất file.
export type Pt = { x: number; y: number };
export type Box = { x: number; y: number; w: number; h: number };
type Src = CanvasImageSource & { width: number; height: number };

export function makeCanvas(w: number, h: number) {
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(w));
  c.height = Math.max(1, Math.round(h));
  return c;
}
const g2d = (c: HTMLCanvasElement) => c.getContext('2d', { willReadFrequently: true })!;

/** Thu nhỏ còn tối đa `max` px cạnh dài. */
export function fit(src: Src, max: number) {
  const s = Math.min(1, max / Math.max(src.width, src.height));
  const c = makeCanvas(src.width * s, src.height * s);
  const g = g2d(c);
  g.imageSmoothingQuality = 'high';
  g.drawImage(src, 0, 0, c.width, c.height);
  return c;
}

export const pixels = (c: HTMLCanvasElement) => g2d(c).getImageData(0, 0, c.width, c.height);

/** Hình đã có nền trong suốt (vd. PNG cũ) thì dùng luôn kênh alpha. */
export function hasTransparency(d: ImageData) {
  let n = 0;
  const px = d.width * d.height;
  for (let i = 3; i < d.data.length; i += 16) if (d.data[i] < 250) n++;
  return n > (px / 4) * 0.02;
}

export function alphaOf(d: ImageData) {
  const m = new Uint8ClampedArray(d.width * d.height);
  for (let i = 0; i < m.length; i++) m[i] = d.data[i * 4 + 3];
  return m;
}

export function maskCanvas(m: Uint8ClampedArray, w: number, h: number) {
  const c = makeCanvas(w, h);
  const g = g2d(c);
  const d = g.createImageData(w, h);
  for (let i = 0; i < m.length; i++) {
    const j = i * 4;
    d.data[j] = d.data[j + 1] = d.data[j + 2] = 255;
    d.data[j + 3] = m[i];
  }
  g.putImageData(d, 0, 0);
  return c;
}

/** Làm gọn mặt nạ AI: bỏ vùng mờ (bóng đổ nhạt) và các đốm rời nhỏ. */
export function refineMask(raw: ArrayLike<number>, w: number, h: number) {
  const n = w * h;
  const m = new Uint8ClampedArray(n);
  const lo = 50;
  const hi = 200;
  for (let i = 0; i < n; i++) {
    const v = raw[i];
    m[i] = v <= lo ? 0 : v >= hi ? 255 : ((v - lo) * 255) / (hi - lo);
  }
  const lab = new Int32Array(n);
  const stack = new Int32Array(n);
  const sizes = [0];
  for (let i = 0; i < n; i++) {
    if (m[i] < 128 || lab[i]) continue;
    const id = sizes.length;
    let sp = 0;
    let cnt = 0;
    lab[i] = id;
    stack[sp++] = i;
    while (sp) {
      const p = stack[--sp];
      cnt++;
      const x = p % w;
      const nb = [x > 0 ? p - 1 : -1, x < w - 1 ? p + 1 : -1, p >= w ? p - w : -1, p < n - w ? p + w : -1];
      for (const q of nb) if (q >= 0 && !lab[q] && m[q] >= 128) { lab[q] = id; stack[sp++] = q; }
    }
    sizes.push(cnt);
  }
  const big = Math.max(...sizes);
  if (big > 0) {
    const keep = big * 0.04;
    for (let i = 0; i < n; i++) if (lab[i] && sizes[lab[i]] < keep) m[i] = 0;
    // Bỏ các điểm mờ (bóng nhạt, vân nền) nằm ngoài vùng charm chính
    let x1 = w, y1 = h, x2 = -1, y2 = -1;
    for (let i = 0; i < n; i++) {
      if (m[i] < 128) continue;
      const x = i % w;
      const y = (i - x) / w;
      if (x < x1) x1 = x;
      if (x > x2) x2 = x;
      if (y < y1) y1 = y;
      if (y > y2) y2 = y;
    }
    if (x2 >= 0) {
      const p = Math.round(Math.max(x2 - x1, y2 - y1) * 0.02) + 2;
      for (let i = 0; i < n; i++) {
        if (!m[i]) continue;
        const x = i % w;
        const y = (i - x) / w;
        if (x < x1 - p || x > x2 + p || y < y1 - p || y > y2 + p) m[i] = 0;
      }
    }
  }
  return m;
}

/** Bỏ các đốm rời nhỏ hơn 4% mảng lớn nhất. */
function dropSpecks(m: Uint8ClampedArray, w: number, h: number) {
  const n = w * h;
  const lab = new Int32Array(n);
  const stack = new Int32Array(n);
  const sizes = [0];
  for (let i = 0; i < n; i++) {
    if (m[i] < 128 || lab[i]) continue;
    const id = sizes.length;
    let sp = 0, cnt = 0;
    lab[i] = id;
    stack[sp++] = i;
    while (sp) {
      const p = stack[--sp];
      cnt++;
      const x = p % w;
      const nb = [x > 0 ? p - 1 : -1, x < w - 1 ? p + 1 : -1, p >= w ? p - w : -1, p < n - w ? p + w : -1];
      for (const q of nb) if (q >= 0 && !lab[q] && m[q] >= 128) { lab[q] = id; stack[sp++] = q; }
    }
    sizes.push(cnt);
  }
  const big = Math.max(...sizes);
  const keep = big * 0.04;
  for (let i = 0; i < n; i++) if (lab[i] && sizes[lab[i]] < keep) m[i] = 0;
}

/** Min/max theo ô vuông bán kính r (tách ngang rồi dọc). */
function boxOp(src: Uint8Array, w: number, h: number, r: number, isMin: boolean) {
  const tmp = new Uint8Array(w * h), out = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    let v = isMin ? 1 : 0;
    for (let k = -r; k <= r; k++) {
      const xx = x + k;
      const s = xx < 0 || xx >= w ? (isMin ? 0 : 0) : src[y * w + xx];
      if (isMin ? !s : s) { v = isMin ? 0 : 1; break; }
    }
    tmp[y * w + x] = v;
  }
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    let v = isMin ? 1 : 0;
    for (let k = -r; k <= r; k++) {
      const yy = y + k;
      const s = yy < 0 || yy >= h ? 0 : tmp[yy * w + x];
      if (isMin ? !s : s) { v = isMin ? 0 : 1; break; }
    }
    out[y * w + x] = v;
  }
  return out;
}

/** Gọt các dải mỏng (< 2r+1 px) chỉ trong vùng cách chỗ đã xoá bóng tối đa `near` px. */
function pruneThin(m: Uint8ClampedArray, seen: Uint8Array, w: number, h: number, r: number, near: number) {
  const bin = new Uint8Array(w * h);
  for (let i = 0; i < bin.length; i++) bin[i] = m[i] >= 128 ? 1 : 0;
  const opened = boxOp(boxOp(bin, w, h, r, true), w, h, r, false);
  const zone = boxOp(seen, w, h, near, false);
  for (let i = 0; i < bin.length; i++) if (zone[i] && bin[i] && !opened[i]) m[i] = 0;
}

/**
 * Xoá bóng đổ dính liền charm: bóng là màu xám (giống nền nhưng tối hơn), charm là vàng (ấm).
 * Dò từ viền ngoài của mặt nạ vào trong, bỏ điểm xám tối, dừng khi gặp màu vàng
 * nên các rãnh tối bên trong charm vẫn giữ. level 0..1: càng cao càng xoá mạnh.
 */
export function removeShadow(d: ImageData, mask: ArrayLike<number>, level: number) {
  const w = d.width, h = d.height, n = w * h, a = d.data;
  const out = new Uint8ClampedArray(n);
  for (let i = 0; i < n; i++) out[i] = mask[i];
  // Độ ấm (r-b)/(r+g+b) và độ sáng, làm mượt 3x3 để bớt nhiễu JPEG
  const warm0 = new Float32Array(n), lum0 = new Float32Array(n), sat0 = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const j = i * 4, r = a[j], g = a[j + 1], b = a[j + 2];
    warm0[i] = (r - b) / (r + g + b + 1);
    lum0[i] = 0.299 * r + 0.587 * g + 0.114 * b;
    sat0[i] = Math.max(r, g, b) - Math.min(r, g, b);
  }
  const warm = new Float32Array(n), lum = new Float32Array(n), sat = new Float32Array(n);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    let sw = 0, sl = 0, ss = 0, c = 0;
    for (let dy = -1; dy <= 1; dy++) {
      const yy = y + dy;
      if (yy < 0 || yy >= h) continue;
      for (let dx = -1; dx <= 1; dx++) {
        const xx = x + dx;
        if (xx < 0 || xx >= w) continue;
        const q = yy * w + xx;
        sw += warm0[q]; sl += lum0[q]; ss += sat0[q]; c++;
      }
    }
    warm[y * w + x] = sw / c;
    lum[y * w + x] = sl / c;
    sat[y * w + x] = ss / c;
  }
  // Màu nền: trung vị các điểm AI đã bỏ
  const ws: number[] = [], ls: number[] = [], ss: number[] = [];
  for (let i = 0; i < n; i += 5) if (mask[i] < 20) { ws.push(warm[i]); ls.push(lum[i]); ss.push(sat[i]); }
  if (ws.length < 200) return out;
  const med = (v: number[]) => v.sort((p, q) => p - q)[v.length >> 1];
  const bw = med(ws), bl = med(ls), bs = med(ss);
  // Bóng: tối hơn nền, gần như không màu (độ đậm màu thấp). Vàng: đậm màu kể cả chỗ tối.
  const satMax = bs + 8 + level * 16;
  const warmMax = bw + 0.1 + level * 0.12;
  // Viền bóng nhạt gần bằng nền vẫn là xám: cho phép sáng tới xấp xỉ nền
  const dark = bl * (0.92 + 0.14 * level);
  // Rất ít màu (như nền) thì bỏ dù sáng hay tối; vàng luôn đậm màu nên không bị ảnh hưởng
  const isSh = (i: number) => sat[i] < satMax && warm[i] < warmMax && (lum[i] < dark || sat[i] < bs + 6);
  // Nới ngưỡng quanh vùng đã xoá (vụn bóng sát mép)
  const isNear = (i: number) => sat[i] < satMax * 1.5 && warm[i] < warmMax + 0.06;

  const seen = new Uint8Array(n);
  const queue = new Int32Array(n);
  let qh = 0, qt = 0;
  const nbs = (p: number) => {
    const x = p % w;
    return [x > 0 ? p - 1 : -1, x < w - 1 ? p + 1 : -1, p >= w ? p - w : -1, p < n - w ? p + w : -1];
  };
  for (let p = 0; p < n; p++) {
    if (!out[p] || !isSh(p)) continue;
    let edge = out[p] < 128;
    if (!edge) for (const q of nbs(p)) if (q < 0 || mask[q] < 128) { edge = true; break; }
    if (edge) { seen[p] = 1; queue[qt++] = p; }
  }
  while (qh < qt) {
    const p = queue[qh++];
    out[p] = 0;
    for (const q of nbs(p)) if (q >= 0 && !seen[q] && out[q] && isSh(q)) { seen[q] = 1; queue[qt++] = q; }
  }
  if (!qt) return out;
  // Nới thêm tối đa 8 vòng điểm quanh vùng vừa xoá
  for (let ring = 0; ring < 8; ring++) {
    const add: number[] = [];
    for (let p = 0; p < n; p++) {
      if (!out[p] || seen[p] || !isNear(p)) continue;
      if (nbs(p).some((q) => q >= 0 && seen[q])) add.push(p);
    }
    if (!add.length) break;
    for (const p of add) { seen[p] = 1; out[p] = 0; }
  }
  // Làm mượt mép cắt: điểm giữ lại mà đa số xung quanh (5x5) đã bị xoá bóng thì bỏ
  for (let pass = 0; pass < 2; pass++) {
    const drop: number[] = [];
    for (let y = 2; y < h - 2; y++) for (let x = 2; x < w - 2; x++) {
      const p = y * w + x;
      if (!out[p] || seen[p]) continue;
      let s = 0;
      for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) if (seen[p + dy * w + dx]) s++;
      if (s >= 13) drop.push(p);
    }
    for (const p of drop) { seen[p] = 1; out[p] = 0; }
  }
  pruneThin(out, seen, w, h, 3, 14);
  dropSpecks(out, w, h);
  // Viền mềm 1px chỗ vừa cắt bóng
  for (let p = 0; p < n; p++) {
    if (out[p] >= 128 && nbs(p).some((q) => q >= 0 && seen[q])) out[p] = Math.round(out[p] * 0.6);
  }
  return out;
}

/** Độ sáng tự động: kéo phần sáng nhất của charm lên gần trắng (tối đa +30%). */
export function autoGain(d: ImageData, m: Uint8ClampedArray) {
  const hist = new Uint32Array(256);
  let count = 0;
  for (let i = 0; i < m.length; i++) {
    if (m[i] < 200) continue;
    const j = i * 4;
    hist[Math.round(0.299 * d.data[j] + 0.587 * d.data[j + 1] + 0.114 * d.data[j + 2])]++;
    count++;
  }
  if (count < 100) return 1;
  let acc = 0;
  let p98 = 255;
  for (let v = 0; v < 256; v++) {
    acc += hist[v];
    if (acc >= count * 0.98) { p98 = v; break; }
  }
  return Math.round(Math.min(1.3, Math.max(1, 235 / Math.max(1, p98))) * 100) / 100;
}

/** gain: 1 = giữ nguyên; warmth: -30..30, dương = vàng ấm hơn. */
export function adjust(src: HTMLCanvasElement, gain: number, warmth: number) {
  if (gain === 1 && warmth === 0) return src;
  const out = makeCanvas(src.width, src.height);
  const d = pixels(src);
  const a = d.data;
  for (let i = 0; i < a.length; i += 4) {
    a[i] = a[i] * gain + warmth;
    a[i + 1] = a[i + 1] * gain + warmth * 0.35;
    a[i + 2] = a[i + 2] * gain - warmth * 0.7;
  }
  g2d(out).putImageData(d, 0, 0);
  return out;
}

/** Ghép: hình đã chỉnh màu ∩ mặt nạ. */
export function composeInto(target: HTMLCanvasElement | null, adj: HTMLCanvasElement, mask: HTMLCanvasElement) {
  const c = target && target.width === adj.width && target.height === adj.height ? target : makeCanvas(adj.width, adj.height);
  const g = c.getContext('2d')!;
  g.globalCompositeOperation = 'source-over';
  g.clearRect(0, 0, c.width, c.height);
  g.drawImage(adj, 0, 0);
  g.globalCompositeOperation = 'destination-in';
  g.drawImage(mask, 0, 0);
  g.globalCompositeOperation = 'source-over';
  return c;
}

/** Cọ mềm trên mặt nạ: xoá thêm hoặc giữ lại. */
export function stroke(mask: HTMLCanvasElement, a: Pt, b: Pt, r: number, mode: 'erase' | 'keep') {
  const g = g2d(mask);
  g.save();
  g.globalCompositeOperation = mode === 'erase' ? 'destination-out' : 'source-over';
  const dist = Math.hypot(b.x - a.x, b.y - a.y);
  const steps = Math.max(1, Math.ceil(dist / Math.max(1, r / 4)));
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const x = a.x + (b.x - a.x) * t;
    const y = a.y + (b.y - a.y) * t;
    const grad = g.createRadialGradient(x, y, r * 0.55, x, y, r);
    grad.addColorStop(0, 'rgba(255,255,255,1)');
    grad.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = grad;
    g.beginPath();
    g.arc(x, y, r, 0, Math.PI * 2);
    g.fill();
  }
  g.restore();
}

export function rotate90(c: HTMLCanvasElement, dir: 1 | -1) {
  const out = makeCanvas(c.height, c.width);
  const g = g2d(out);
  g.translate(out.width / 2, out.height / 2);
  g.rotate((dir * Math.PI) / 2);
  g.drawImage(c, -c.width / 2, -c.height / 2);
  return out;
}

export function rotate(c: HTMLCanvasElement, deg: number) {
  if (!deg) return c;
  const rad = (deg * Math.PI) / 180;
  const cos = Math.abs(Math.cos(rad));
  const sin = Math.abs(Math.sin(rad));
  const out = makeCanvas(c.width * cos + c.height * sin, c.width * sin + c.height * cos);
  const g = g2d(out);
  g.imageSmoothingQuality = 'high';
  g.translate(out.width / 2, out.height / 2);
  g.rotate(rad);
  g.drawImage(c, -c.width / 2, -c.height / 2);
  return out;
}

/** Khung bao phần không trong suốt (trong vùng `region` nếu có). */
export function alphaBounds(c: HTMLCanvasElement, region?: Box): Box | null {
  const R = region ?? { x: 0, y: 0, w: c.width, h: c.height };
  const rx = Math.max(0, Math.floor(R.x));
  const ry = Math.max(0, Math.floor(R.y));
  const rw = Math.min(c.width - rx, Math.ceil(R.w));
  const rh = Math.min(c.height - ry, Math.ceil(R.h));
  if (rw <= 0 || rh <= 0) return null;
  const a = g2d(c).getImageData(rx, ry, rw, rh).data;
  let x1 = rw, y1 = rh, x2 = -1, y2 = -1;
  for (let y = 0; y < rh; y++) {
    for (let x = 0; x < rw; x++) {
      if (a[(y * rw + x) * 4 + 3] > 64) {
        if (x < x1) x1 = x;
        if (x > x2) x2 = x;
        if (y < y1) y1 = y;
        if (y > y2) y2 = y;
      }
    }
  }
  if (x2 < 0) return null;
  return { x: rx + x1, y: ry + y1, w: x2 - x1 + 1, h: y2 - y1 + 1 };
}

/** Xuất hình cuối: xoay, cắt theo khung, cắt sát charm, chừa lề 3%, căn giữa. */
export function exportImage(comp: HTMLCanvasElement, angle: number, crop: Box | null, max = 640) {
  const rot = rotate(comp, angle);
  const region = crop ? { x: crop.x * rot.width, y: crop.y * rot.height, w: crop.w * rot.width, h: crop.h * rot.height } : undefined;
  const b = alphaBounds(rot, region);
  if (!b) throw new Error('Hình trống, không còn gì để lưu');
  const pad = Math.round(Math.max(b.w, b.h) * 0.03);
  const s = Math.min(1, max / (Math.max(b.w, b.h) + pad * 2));
  const out = makeCanvas((b.w + pad * 2) * s, (b.h + pad * 2) * s);
  const g = out.getContext('2d')!;
  g.imageSmoothingQuality = 'high';
  g.drawImage(rot, b.x, b.y, b.w, b.h, pad * s, pad * s, b.w * s, b.h * s);
  return out;
}

export function toBlob(c: HTMLCanvasElement, type: string, q = 0.9): Promise<Blob> {
  return new Promise((res, rej) => c.toBlob((b) => (b ? res(b) : rej(new Error('Không tạo được file hình'))), type, q));
}
