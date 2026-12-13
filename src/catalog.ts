import { useCatalog } from './data/catalogStore';
import type { Bead, Charm, Cord } from './types';

export type PieceKind = 'charm' | 'bead';
export type Piece = { id: string; kind: PieceKind; code: string };
/** noCord: khách chỉ lấy charm, không lấy dây */
export type Mix = { cordCode: string; noCord?: boolean; pieces: Piece[] };

/** Tra theo mã, kể cả mã cũ (trước khi đổi sang C-/H-/V-) */
const byCode = <T extends { code: string; legacyCode?: string }>(list: T[]) => {
  const m = new Map<string, T>();
  for (const x of list) if (x.legacyCode) m.set(x.legacyCode, x);
  for (const x of list) m.set(x.code, x);
  return m;
};

// Bảng tra theo mã, tính lại khi danh mục đổi
const memo = { charms: [] as Charm[], beads: [] as Bead[], cm: new Map<string, Charm>(), bm: new Map<string, Bead>() };
function maps() {
  const { charms, beads } = useCatalog.getState();
  if (memo.charms !== charms) {
    memo.charms = charms;
    memo.cm = byCode(charms);
  }
  if (memo.beads !== beads) {
    memo.beads = beads;
    memo.bm = byCode(beads);
  }
  return memo;
}

export const uid = () => Math.random().toString(36).slice(2, 9);

export const findCord = (code: string): Cord => {
  const { cords } = useCatalog.getState();
  return cords.find((c) => c.code === code) ?? cords.find((c) => code && c.legacyCode === code) ?? cords.find((c) => !c.hidden) ?? cords[0];
};

export const findItem = (p: Pick<Piece, 'kind' | 'code'>): Charm | Bead | undefined =>
  p.kind === 'charm' ? maps().cm.get(p.code) : maps().bm.get(p.code);

export const pieceWidth = (p: Piece) => findItem(p)?.widthMm ?? 0;
export const usedMm = (pieces: Piece[]) => pieces.reduce((s, p) => s + pieceWidth(p), 0);

export const formatVnd = (n: number) => n.toLocaleString('vi-VN') + 'đ';

export const groupsOf = (items: { group: string }[]) => [...new Set(items.map((i) => i.group))];

export const mixTotal = (m: Mix) =>
  (m.noCord ? 0 : findCord(m.cordCode).price) + m.pieces.reduce((s, p) => s + (findItem(p)?.price ?? 0), 0);

/** Món chưa có giá (charm chưa nhập trọng lượng): hiện "Liên hệ" */
export const isNoPrice = (it: Charm | Bead | undefined) => !!it && 'noPrice' in it && !!it.noPrice;
/** Vòng có món giá Liên hệ thì tổng hiện thêm "+ Liên hệ" */
export const hasUnknown = (m: Mix) => m.pieces.some((p) => isNoPrice(findItem(p)));

export const cordLabel = (c: Cord) => `${c.name} ${c.colorName.toLowerCase()}`;

export type Line = { code: string; name: string; qty: number; total: number; unknown?: boolean };

/** Danh sách món để nhân viên lấy hàng: dây trước, rồi charm/hạt gộp theo mã. */
export function lineItems(m: Mix): Line[] {
  const cord = findCord(m.cordCode);
  const lines: Line[] = m.noCord ? [] : [{ code: cord.code, name: cordLabel(cord), qty: 1, total: cord.price }];
  const by = new Map<string, Line>();
  for (const p of m.pieces) {
    const it = findItem(p);
    if (!it) continue;
    const key = p.kind + p.code;
    const l = by.get(key);
    if (l) {
      l.qty++;
      l.total += it.price;
    } else {
      const w = 'weightChi' in it && it.weightChi ? ` · ${+it.weightChi.toFixed(3)} chỉ` : '';
      const n = { code: it.code, name: it.name + w, qty: 1, total: it.price, unknown: isNoPrice(it) };
      by.set(key, n);
      lines.push(n);
    }
  }
  return lines;
}

/** Mã ngắn cho link chia sẻ: CUOC-1~cBEAR-5,bVC-1 */
export const encodeMix = (m: Mix) =>
  `${m.noCord ? '-' : findCord(m.cordCode).code}~${m.pieces.map((p) => (p.kind === 'charm' ? 'c' : 'b') + p.code).join(',')}`;

export function decodeMix(s: string): Mix | null {
  const [code, rest = ''] = s.split('~');
  const noCord = code === '-';
  const cord = useCatalog.getState().cords.find((c) => (c.code === code || c.legacyCode === code) && !c.hidden);
  if (!noCord && !cord) return null;
  const cordCode = noCord ? findCord('').code : cord!.code;
  const pieces: Piece[] = [];
  for (const tok of rest.split(',').filter(Boolean)) {
    const kind: PieceKind = tok[0] === 'c' ? 'charm' : 'bead';
    const code = tok.slice(1);
    const it = findItem({ kind, code });
    if (it && !it.soldOut && !it.hidden) pieces.push({ id: uid(), kind, code: it.code });
  }
  return { cordCode, noCord, pieces };
}

export const shareUrl = (m: Mix) =>
  `${location.origin}${location.pathname}?m=${encodeURIComponent(encodeMix(m))}`;
