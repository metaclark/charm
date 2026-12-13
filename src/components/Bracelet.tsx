import { useEffect, useId, useLayoutEffect, useRef, useState, type PointerEvent as RPointerEvent } from 'react';
import { findCord, findItem, type Piece } from '../catalog';
import { CLASP_MM, LENGTH_CM } from '../data/sample';
import { pieceBox } from '../lib/anchor';
import { useMix } from '../store';
import type { Bead, Charm, Cord } from '../types';

const W = 300;
const C = W / 2;
// Tâm vòng hơi lệch lên để charm treo ở đáy không bị cắt
const CY = 126;
const R = 112;
const DEG = 180 / Math.PI;
const TAU = Math.PI * 2;
const LEN = LENGTH_CM * 10;
/** Dạng Ngang: vẽ theo tỉ lệ thật, dài hơn màn hình để cuộn ngang */
const FK = 3; // đơn vị / mm
// Khung thấp: dây sát trên, chừa vừa đủ chỗ cho charm treo thả xuống
const FLAT = { x0: 10, x1: 10 + LEN * FK, y: 36, w: 20 + LEN * FK, h: 90 };
/** Đường kính ống khoá (mm) */
const CLASP_D = 3.4;

type View = 'round' | 'flat';
/** t: vị trí dọc theo vòng tính từ khoá (góc ở dạng tròn, x ở dạng ngang) */
type Placed = { piece: Piece; item?: Charm | Bead; x: number; y: number; w: number; rot: number; t: number };

const isHanging = (it?: Charm | Bead) => !!it && 'hanging' in it && !!it.hanging;
/** Độ võng của vòng tròn tại hai đầu khoá dài len (so với đỉnh vòng) */
const claspSag = (len: number) => R - Math.sqrt(R * R - (len / 2) ** 2);
const pxPerMm = (view: View) => (view === 'flat' ? FK : (TAU * R) / LEN);

/** Vòng tròn: cụm món ở đáy, thứ tự tính từ khoá (đỉnh) theo chiều kim đồng hồ. */
function placeRound(pieces: Piece[]): Placed[] {
  const k = pxPerMm('round');
  const items = pieces.map((p) => findItem(p));
  const total = items.reduce((s, i) => s + (i?.widthMm ?? 0), 0);
  let cur = Math.PI / 2 - (total / LEN) * Math.PI;
  return pieces.map((piece, i) => {
    const span = ((items[i]?.widthMm ?? 0) / LEN) * TAU;
    const a = cur + span / 2;
    cur += span;
    return { piece, item: items[i], x: C + R * Math.cos(a), y: CY + R * Math.sin(a), w: (items[i]?.widthMm ?? 0) * k, rot: a * DEG - 90, t: a };
  });
}

function placeFlat(pieces: Piece[]): Placed[] {
  const items = pieces.map((p) => findItem(p));
  const total = items.reduce((s, i) => s + (i?.widthMm ?? 0), 0);
  let cur = (FLAT.x0 + FLAT.x1) / 2 - (total * FK) / 2;
  return pieces.map((piece, i) => {
    const w = (items[i]?.widthMm ?? 0) * FK;
    const x = cur + w / 2;
    cur += w;
    return { piece, item: items[i], x, y: FLAT.y, w, rot: 0, t: x };
  });
}

/** Dây cước vòng tròn: ghép các mảnh cắt từ dải hình dây, xoay theo tiếp tuyến. */
function RoundCord({ cord }: { cord: Cord }) {
  const h = Math.max(3, (cord.mm ?? 2) * pxPerMm('round'));
  if (!cord.imageUrl) return <circle cx={C} cy={CY} r={R} fill="none" stroke={cord.hex} strokeWidth={h} />;
  const circ = TAU * R;
  const n = Math.ceil(circ / (h * 0.9));
  const seg = circ / n;
  const vw = (30 * seg) / h;
  const tiles = [];
  for (let i = 0; i < n; i++) {
    const a = (TAU * i) / n;
    const right = Math.cos(a) > 0;
    const off = (i * vw) % (280 - vw);
    tiles.push(
      <g key={i} transform={`translate(${C + R * Math.cos(a)} ${CY + R * Math.sin(a)}) rotate(${a * DEG + 90})`}>
        <svg x={-seg / 2 - 0.4} y={-h / 2} width={seg + 0.8} height={h} viewBox={`${off} 0 ${vw} 30`} preserveAspectRatio="none">
          {/* Vẽ hình trực tiếp (không dùng <use>): Safari iPhone không vẽ lại <use> khi đổi dây */}
          <image href={(right && cord.imageRightUrl) || cord.imageUrl} width={290} height={30} preserveAspectRatio="none" />
        </svg>
      </g>,
    );
  }
  return (
    <g>
      {/* Màu dây hiện ngay trong lúc hình dây đang tải */}
      <circle cx={C} cy={CY} r={R} fill="none" stroke={cord.hex} strokeWidth={h * 0.8} />
      {tiles}
    </g>
  );
}

function FlatCord({ cord, pre }: { cord: Cord; pre: string }) {
  const h = Math.max(3, (cord.mm ?? 2) * FK);
  const tileW = (h * 290) / 30;
  const capL = CLASP_MM * 0.5 * FK;
  const tubeR = CLASP_MM * 0.5 * FK;
  const d = CLASP_D * FK;
  const mid = (FLAT.x0 + FLAT.x1) / 2;
  const a = FLAT.x0 + capL, b = FLAT.x1 - tubeR;
  // id có mã dây để trình duyệt không dùng lại mẫu của dây cũ
  const pid = `${pre}${cord.code.replace(/[^\w]/g, '')}pat`;
  const fill = (right: boolean) => (cord.imageUrl ? `url(#${pid}${right ? 'R' : 'L'})` : cord.hex);
  return (
    <g>
      <defs>
        {[false, true].map((right) => (
          <pattern key={String(right)} id={`${pid}${right ? 'R' : 'L'}`} patternUnits="userSpaceOnUse" x={0} y={FLAT.y - h / 2} width={tileW} height={h}>
            <image href={(right && cord.imageRightUrl) || cord.imageUrl} width={tileW} height={h} preserveAspectRatio="none" />
          </pattern>
        ))}
      </defs>
      {/* Màu dây hiện ngay trong lúc hình dây đang tải */}
      <rect x={a} y={FLAT.y - h * 0.4} width={b - a} height={h * 0.8} rx={h * 0.4} fill={cord.hex} />
      <rect x={a} y={FLAT.y - h / 2} width={mid - a} height={h} fill={fill(false)} />
      <rect x={mid} y={FLAT.y - h / 2} width={b - mid} height={h} fill={fill(true)} />
      <ClaspPart pre={pre} x={FLAT.x0} y={FLAT.y} w={capL} d={d} />
      <ClaspPart pre={pre} x={b} y={FLAT.y} w={tubeR} d={d} />
      <circle cx={FLAT.x0 + capL - d * 0.55} cy={FLAT.y - d * 0.05} r={d * 0.11} fill="#5a4010" />
    </g>
  );
}

/** Không lấy dây: chỉ vẽ đường chấm mờ để thấy vị trí charm. */
function NoCordGuide({ view }: { view: View }) {
  const st = { fill: 'none', stroke: '#d9ccc8', strokeWidth: 1.4, strokeDasharray: '3 5', strokeLinecap: 'round' as const };
  return view === 'flat'
    ? <line x1={FLAT.x0} y1={FLAT.y} x2={FLAT.x1} y2={FLAT.y} {...st} />
    : <circle cx={C} cy={CY} r={R} {...st} />;
}

/** Một đoạn ống vàng (vẽ từ x, nằm ngang, tâm theo y). */
function ClaspPart({ pre, x, y, w, d }: { pre: string; x: number; y: number; w: number; d: number }) {
  return (
    <g>
      <rect x={x} y={y - d / 2} width={w} height={d} rx={d * 0.32} fill={`url(#${pre}gold)`} stroke="#9a7420" strokeWidth={0.35} />
      <rect x={x + d * 0.3} y={y - d * 0.34} width={w - d * 0.6} height={d * 0.14} rx={d * 0.07} fill="#fff6cf" opacity={0.75} />
    </g>
  );
}

/** Khoá nhấn: hai ống dài bằng nhau, vòng khía mảnh ở giữa, chấm nhỏ trên ống trái. */
function Clasp({ pre, x, y, len, d }: { pre: string; x: number; y: number; len: number; d: number }) {
  const x0 = x - len / 2;
  const collar = Math.max(0.8, d * 0.2);
  const half = (len - collar) / 2;
  return (
    <g>
      <ClaspPart pre={pre} x={x0} y={y} w={half} d={d} />
      <ClaspPart pre={pre} x={x0 + half + collar} y={y} w={half} d={d} />
      <rect x={x0 + half} y={y - d * 0.54} width={collar} height={d * 1.08} rx={collar / 2} fill={`url(#${pre}gold)`} stroke="#7d5c12" strokeWidth={0.35} />
      <circle cx={x0 + half - d * 0.55} cy={y - d * 0.05} r={Math.max(0.5, d * 0.11)} fill="#5a4010" />
    </g>
  );
}

type PieceProps = {
  p: Placed; k: number; selected?: boolean; lifted?: boolean; isStatic?: boolean;
  /** id bộ lọc bóng (áp riêng từng hình để không để lại vệt khi trượt) */
  shadow?: string;
  onDown?: (e: RPointerEvent) => void;
};

/** Khung hình 1 món (toạ độ trước khi xoay theo vòng); rot: góc chỉnh riêng của hình. */
function pieceRect(p: Placed, k: number) {
  const it = p.item!;
  let bw = p.w, bh = p.w, bx = -p.w / 2, dy = -p.w / 2, rot = 0, par = 'xMidYMid meet';
  if ('heightMm' in it) {
    if (it.heightMm && it.ringImageUrl) { bh = it.heightMm * k; dy = -bh / 2; }
  } else {
    // Charm: đặt theo điểm gắn (charm treo: móc trên dây, thân thả ra ngoài vòng, trục +y hướng ra ngoài)
    const b = pieceBox(p.w, isHanging(it), (it as Charm).anchor);
    bw = b.bw; bh = b.bh; bx = -b.ax * bw; dy = -b.ay * bh; rot = b.rot; par = b.par;
  }
  return { bw, bh, bx, dy, rot, par };
}

/** Tỉ lệ rộng/cao thật của hình món (để tính phần hình chiếm trong khung) */
const imgAspect = new Map<string, number>();

/** Tải tỉ lệ hình còn thiếu; trả về số lần đã cập nhật để vẽ lại khung. */
function useImgAspects(hrefs: string[]) {
  const [ver, setVer] = useState(0);
  const key = hrefs.filter((h) => !imgAspect.has(h)).join('|');
  useEffect(() => {
    if (!key) return;
    let live = true;
    for (const h of key.split('|')) {
      const img = new Image();
      img.onload = () => {
        if (img.naturalWidth && img.naturalHeight) imgAspect.set(h, img.naturalWidth / img.naturalHeight);
        if (live) setVer((v) => v + 1);
      };
      img.src = h;
    }
    return () => { live = false; };
  }, [key]);
  return ver;
}

/** Phần hình thật chiếm trong khung (hình đặt kiểu "meet"); chưa biết tỉ lệ thì lấy cả khung. */
function contentRect(r: ReturnType<typeof pieceRect>, href?: string) {
  const a = href ? imgAspect.get(href) : undefined;
  if (!a) return r;
  const cw = Math.min(r.bw, r.bh * a), ch = cw / a;
  const top = r.par.includes('YMin') ? r.dy : r.dy + (r.bh - ch) / 2;
  return { ...r, bx: r.bx + (r.bw - cw) / 2, dy: top, bw: cw, bh: ch };
}

/**
 * Khung vẽ dạng Tròn: mặc định vừa khít vòng (W×W), nới ra hai bên / phía dưới
 * khi có charm thò ra ngoài để không bị cắt.
 */
function roundViewBox(placed: Placed[], k: number) {
  let x0 = 0, x1 = W, y1 = W;
  for (const p of placed) {
    if (!p.item) continue;
    const { bw, bh, bx, dy, rot } = contentRect(pieceRect(p, k), p.item.ringImageUrl ?? p.item.imageUrl);
    // Chừa thêm 5% cho lúc món được chọn (phóng to)
    const a = ((p.rot - rot) * Math.PI) / 180, cos = Math.cos(a) * 1.05, sin = Math.sin(a) * 1.05;
    for (const [u, v] of [[bx, dy], [bx + bw, dy], [bx, dy + bh], [bx + bw, dy + bh]]) {
      const x = p.x + u * cos - v * sin, y = p.y + u * sin + v * cos;
      x0 = Math.min(x0, x); x1 = Math.max(x1, x); y1 = Math.max(y1, y);
    }
  }
  // Nới đều hai bên để vòng vẫn nằm giữa
  const pad = Math.ceil(Math.max(0, -x0, x1 - W));
  return { x: -pad, y: 0, w: W + pad * 2, h: Math.ceil(y1) };
}

/** Hình đã tải xong (giữ qua các lần vẽ lại để không nhấp nháy lại) */
const loadedImgs = new Set<string>();

function PieceView({ p, k, selected, lifted, isStatic, shadow, onDown }: PieceProps) {
  const it = p.item;
  const href = it?.ringImageUrl ?? it?.imageUrl;
  const [ok, setOk] = useState(() => !href || loadedImgs.has(href));
  if (!it) return null;
  const done = () => { if (href) loadedImgs.add(href); setOk(true); };
  const { bw, bh, bx, dy, rot, par } = pieceRect(p, k);
  // Đang kéo hiển thị giống đang chọn
  const on = selected || lifted;
  const sc = on ? 1.1 : 1;
  const flt = shadow ? `url(#${shadow})` : undefined;
  // Trang khách dùng CSS transform để có hiệu ứng trượt; ảnh lưu về dùng thuộc tính transform
  const pos = isStatic
    ? { transform: `translate(${p.x} ${p.y}) rotate(${p.rot})` }
    : { style: { transform: `translate(${p.x}px, ${p.y}px) rotate(${p.rot}deg) scale(${sc})` } };
  return (
    <g className={isStatic ? undefined : `pc ${lifted ? 'lift' : ''}`} {...pos}
      onPointerDown={onDown} style={{ ...('style' in pos ? pos.style : {}), cursor: onDown ? 'grab' : undefined }}>
      <g className={isStatic ? undefined : 'pc-body'}>
       <g transform={rot ? `rotate(${-rot})` : undefined}>
        {on && <rect x={bx - 3} y={dy - 3} width={bw + 6} height={bh + 6} rx={6} fill="var(--accent-soft)" stroke="var(--accent)" strokeWidth={1.4} strokeDasharray="3 2" />}
        {href && !isStatic && !ok && (
          // Đang tải: khối mờ nhấp nháy đúng kích thước món
          <rect className="pc-ph" x={bx + bw * 0.08} y={dy + bh * 0.08} width={bw * 0.84} height={bh * 0.84} rx={Math.min(bw, bh) * 0.42} fill={it.color} />
        )}
        {href
          ? <image href={href} x={bx} y={dy} width={bw} height={bh} preserveAspectRatio={par} filter={flt}
              className={isStatic ? undefined : `pc-img ${ok ? 'in' : ''}`} onLoad={done} onError={done} />
          : <circle r={p.w / 2} fill={it.color} stroke="#fff" strokeWidth={1} filter={flt} />}
        {/* Vùng chạm đúng bằng hình (tối thiểu nhỏ cho hạt rất mảnh) */}
        {onDown && <rect x={bx - (Math.max(bw, 10) - bw) / 2} y={dy} width={Math.max(bw, 10)} height={bh} fill="transparent" />}
       </g>
      </g>
    </g>
  );
}

type Drag = { id: string; pointerId: number; sx: number; sy: number; x: number; y: number; to: number; moved: boolean };
type Pan = { pointerId: number; sx: number; sl: number; moved: boolean };

type Props = {
  cordCode: string;
  noCord?: boolean;
  pieces: Piece[];
  view?: View;
  selectedId?: string | null;
  onSelect?: (id: string | null) => void;
  onMove?: (id: string, to: number) => void;
};

/** Hình vòng (màn mix, giỏ, màn nhân viên, ảnh lưu về). */
export function BraceletSvg({ cordCode, noCord, pieces, view = 'round', selectedId = null, onSelect, onMove }: Props) {
  const pre = useId().replace(/[^a-zA-Z0-9]/g, '');
  const svgRef = useRef<SVGSVGElement>(null);
  const [drag, setDrag] = useState<Drag | null>(null);
  const [pan, setPan] = useState<Pan | null>(null);
  const cord = findCord(cordCode);
  const k = pxPerMm(view);
  const place = view === 'flat' ? placeFlat : placeRound;
  const interactive = !!(onSelect || onMove);
  const scroller = () => (view === 'flat' ? (svgRef.current?.parentElement ?? null) : null);

  // Chạm trúng charm: chặn cuộn ngay từ đầu để kéo đổi chỗ được (touch-action không có tác dụng
  // với phần tử bên trong SVG). Chạm chỗ trống vẫn để trình duyệt cuộn ngang bình thường.
  useEffect(() => {
    const svg = svgRef.current;
    if (!svg || !interactive) return;
    const onStart = (e: TouchEvent) => {
      if ((e.target as Element | null)?.closest?.('.pc')) e.preventDefault();
    };
    svg.addEventListener('touchstart', onStart, { passive: false });
    return () => svg.removeEventListener('touchstart', onStart);
  }, [interactive]);

  const toSvg = (e: RPointerEvent) => {
    const svg = svgRef.current!;
    const pt = svg.createSVGPoint();
    pt.x = e.clientX;
    pt.y = e.clientY;
    const m = svg.getScreenCTM();
    return m ? pt.matrixTransform(m.inverse()) : pt;
  };

  // Đang kéo: xếp lại thứ tự xem trước, các món khác trượt nhường chỗ
  const dragPiece = drag?.moved ? pieces.find((p) => p.id === drag.id) : undefined;
  let shown = pieces;
  if (drag && dragPiece) {
    shown = pieces.filter((p) => p.id !== drag.id);
    shown.splice(drag.to, 0, dragPiece);
  }
  const placed = place(shown);
  const sorted = [...placed].sort((a, b) => {
    const rank = (q: Placed) => (q.piece.id === dragPiece?.id ? 2 : isHanging(q.item) ? 0 : 1);
    return rank(a) - rank(b);
  });

  // Giữ ngón tay trong khung khi kéo ra ngoài; không để lỗi làm hỏng thao tác
  const capture = (e: RPointerEvent) => {
    try { svgRef.current?.setPointerCapture(e.pointerId); } catch { /* bỏ qua */ }
  };
  // Chạm trúng hình món: chọn / kéo. Chạm chỗ trống: cuộn ngang (dạng Ngang) hoặc bỏ chọn.
  const downPiece = (id: string) => (e: RPointerEvent) => {
    e.stopPropagation();
    const p = toSvg(e);
    capture(e);
    setDrag({ id, pointerId: e.pointerId, sx: e.clientX, sy: e.clientY, x: p.x, y: p.y, to: pieces.findIndex((q) => q.id === id), moved: false });
  };
  const down = (e: RPointerEvent) => {
    setPan({ pointerId: e.pointerId, sx: e.clientX, sl: scroller()?.scrollLeft ?? 0, moved: false });
  };

  const move = (e: RPointerEvent) => {
    if (pan && e.pointerId === pan.pointerId) {
      // Cuộn ngang do trình duyệt tự làm (touch-action: pan-x); ở đây chỉ ghi nhận là đã vuốt
      if (!pan.moved && Math.abs(e.clientX - pan.sx) > 6) setPan({ ...pan, moved: true });
      return;
    }
    if (!drag || e.pointerId !== drag.pointerId || !onMove) return;
    if (!drag.moved && Math.hypot(e.clientX - drag.sx, e.clientY - drag.sy) < 6) return;
    // Dạng Ngang: kéo sát mép thì tự cuộn theo
    const sc = scroller();
    if (sc) {
      const r = sc.getBoundingClientRect();
      if (e.clientX < r.left + 40) sc.scrollLeft -= 10;
      else if (e.clientX > r.right - 40) sc.scrollLeft += 10;
    }
    const p = toSvg(e);
    const others = place(pieces.filter((q) => q.id !== drag.id));
    let pos = p.x;
    if (view === 'round') {
      pos = Math.atan2(p.y - CY, p.x - C);
      if (pos < -Math.PI / 2) pos += TAU;
    }
    const to = others.filter((q) => q.t < pos).length;
    if (!drag.moved) navigator.vibrate?.(8);
    setDrag({ ...drag, x: p.x, y: p.y, to, moved: true });
  };

  const up = (e: RPointerEvent) => {
    if (pan && e.pointerId === pan.pointerId) {
      if (!pan.moved) onSelect?.(null);
      setPan(null);
      return;
    }
    if (!drag || e.pointerId !== drag.pointerId) return;
    if (drag.moved) onMove?.(drag.id, drag.to);
    else onSelect?.(drag.id);
    setDrag(null);
  };

  const label = noCord ? `Charm không lấy dây, ${pieces.length} món` : `Vòng dây cước ${cord.colorName}, ${pieces.length} món`;
  const flat = view === 'flat';
  // Tính theo thứ tự thật (không theo lúc đang kéo) để khung không nhảy khi kéo
  const real = flat ? [] : place(pieces);
  useImgAspects(real.flatMap((p) => { const h = p.item?.ringImageUrl ?? p.item?.imageUrl; return h ? [h] : []; }));
  const vb = flat ? null : roundViewBox(real, k);
  // Cho khung chứa biết tâm vòng (theo % chiều cao) để chữ tổng tiền căn đúng giữa vòng
  const cyPct = vb ? ((CY - vb.y) / vb.h) * 100 : null;
  useLayoutEffect(() => {
    const el = svgRef.current?.parentElement;
    if (el && cyPct != null) el.style.setProperty('--ring-cy', `${cyPct}%`);
  }, [cyPct]);

  return (
    <svg ref={svgRef} viewBox={vb ? `${vb.x} ${vb.y} ${vb.w} ${vb.h}` : `0 0 ${FLAT.w} ${FLAT.h}`}
      style={vb ? { aspectRatio: `${vb.w} / ${vb.h}` } : undefined}
      className={`bracelet ${flat ? 'flat' : ''}`} role="img" aria-label={label}
      onPointerDown={interactive ? down : undefined}
      onPointerMove={interactive ? move : undefined}
      onPointerUp={interactive ? up : undefined}
      onPointerCancel={interactive ? () => { setDrag(null); setPan(null); } : undefined}>
      <defs>
        <linearGradient id={`${pre}gold`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#9c7618" />
          <stop offset="0.22" stopColor="#f7de82" />
          <stop offset="0.5" stopColor="#e3b43e" />
          <stop offset="0.82" stopColor="#b8891f" />
          <stop offset="1" stopColor="#7d5c12" />
        </linearGradient>
        {/* Bóng nhẹ để dây / hạt màu nhạt vẫn nổi trên nền trắng */}
        <filter id={`${pre}sh`} x="-10%" y="-10%" width="120%" height="120%">
          <feDropShadow dx="0" dy="0.7" stdDeviation="0.7" floodColor="#3a2a2a" floodOpacity="0.5" />
        </filter>
      </defs>
      {noCord ? <NoCordGuide view={view} /> : (
        <g filter={`url(#${pre}sh)`}>
          {flat ? <FlatCord key={cord.code} cord={cord} pre={pre} /> : (
            <>
              <RoundCord key={cord.code} cord={cord} />
              {/* Khoá thẳng nằm trên vòng cong: hạ xuống bằng độ cong để dây đi vào giữa hai đầu khoá */}
              <Clasp pre={pre} x={C} y={CY - R + claspSag(CLASP_MM * k)} len={CLASP_MM * k} d={CLASP_D * k} />
            </>
          )}
        </g>
      )}
      <g>
        {sorted.map((p) => {
          const lifted = p.piece.id === dragPiece?.id;
          return (
            <PieceView key={p.piece.id} k={k} isStatic={!interactive} shadow={`${pre}sh`}
              p={lifted && drag ? { ...p, x: drag.x, y: drag.y } : p}
              lifted={lifted} selected={p.piece.id === selectedId}
              onDown={interactive ? downPiece(p.piece.id) : undefined} />
          );
        })}
      </g>
    </svg>
  );
}

/** Vòng đang mix, gắn với store. */
export function Bracelet() {
  const { cordCode, noCord, pieces, view, selectedId, select, move } = useMix();
  return <BraceletSvg cordCode={cordCode} noCord={noCord} pieces={pieces} view={view} selectedId={selectedId} onSelect={select} onMove={move} />;
}
