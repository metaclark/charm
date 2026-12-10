import type { Anchor } from '../types';

/** Điểm gắn mặc định = cách hiển thị cũ: xỏ dây ở tâm hình, charm treo móc ở 1/6 phía trên. */
export const defaultAnchor = (hanging: boolean): Anchor => ({ x: 0.5, y: hanging ? 1 / 6 : 0.5, rot: 0 });

/**
 * Khung vẽ hình 1 món trên vòng, rộng `w` (đơn vị vẽ).
 * Điểm gắn (ax, ay) tính theo tỉ lệ của khung này; hình nằm trong khung kiểu `par`.
 */
export function pieceBox(w: number, hanging: boolean, a?: Anchor) {
  const d = a ?? defaultAnchor(hanging);
  return hanging
    ? { bw: w * 1.2, bh: w * 1.5, ax: d.x, ay: d.y, rot: d.rot, par: 'xMidYMin meet' }
    : { bw: w, bh: w, ax: d.x, ay: d.y, rot: d.rot, par: 'xMidYMid meet' };
}
