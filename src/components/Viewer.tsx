import { useEffect, useRef, useState, type PointerEvent as RPointerEvent } from 'react';
import { formatVnd, hasUnknown, lineItems, mixTotal } from '../catalog';
import { saveMixImage } from '../lib/exportImage';
import { useMix } from '../store';
import { useUi } from '../ui';
import { BraceletSvg } from './Bracelet';
import { Icon } from './Icon';

type Z = { s: number; x: number; y: number };
const MAX = 6;
const ID: Z = { s: 1, x: 0, y: 0 };

/** Xem vòng toàn màn hình: phóng to bằng 2 ngón / nút +−, kéo bằng 1 ngón, chạm 2 lần để về vừa. */
export function Viewer() {
  const open = useUi((u) => u.viewerOpen);
  const close = useUi((u) => u.closeViewer);
  const mix = useMix();
  const [view, setView] = useState(mix.view);
  const [z, setZRaw] = useState<Z>(ID);
  const zr = useRef<Z>(ID);
  const box = useRef<HTMLDivElement>(null);
  const pts = useRef(new Map<number, { x: number; y: number }>());
  const g = useRef<{ d: number; mx: number; my: number; z: Z } | null>(null);
  const pan = useRef<{ sx: number; sy: number; z: Z } | null>(null);
  const lastTap = useRef(0);

  const setZ = (n: Z) => {
    const r = box.current?.getBoundingClientRect();
    const s = Math.min(MAX, Math.max(1, n.s));
    const mx = r ? ((s - 1) * r.width) / 2 : 0;
    const my = r ? ((s - 1) * r.height) / 2 : 0;
    const v = s === 1 ? ID : { s, x: Math.min(mx, Math.max(-mx, n.x)), y: Math.min(my, Math.max(-my, n.y)) };
    zr.current = v;
    setZRaw(v);
  };

  useEffect(() => { if (open) { setView(useMix.getState().view); setZ(ID); } }, [open]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { setZ(ID); }, [view]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!open) return null;

  const rel = (x: number, y: number) => {
    const r = box.current!.getBoundingClientRect();
    return { x: x - r.left - r.width / 2, y: y - r.top - r.height / 2 };
  };
  // Phóng quanh điểm p (toạ độ so với tâm khung)
  const zoomAt = (p: { x: number; y: number }, s2: number, from = zr.current) => {
    const s = Math.min(MAX, Math.max(1, s2));
    setZ({ s, x: p.x - (s * (p.x - from.x)) / from.s, y: p.y - (s * (p.y - from.y)) / from.s });
  };
  const startPinch = () => {
    const [a, b] = [...pts.current.values()];
    const m = rel((a.x + b.x) / 2, (a.y + b.y) / 2);
    g.current = { d: Math.hypot(a.x - b.x, a.y - b.y) || 1, mx: m.x, my: m.y, z: zr.current };
    pan.current = null;
  };
  const startPan = () => {
    const [a] = [...pts.current.values()];
    pan.current = { sx: a.x, sy: a.y, z: zr.current };
    g.current = null;
  };

  const down = (e: RPointerEvent) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    pts.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pts.current.size === 2) return startPinch();
    if (pts.current.size === 1) {
      const now = Date.now();
      if (now - lastTap.current < 300) { setZ(ID); lastTap.current = 0; }
      else lastTap.current = now;
      startPan();
    }
  };
  const move = (e: RPointerEvent) => {
    if (!pts.current.has(e.pointerId)) return;
    pts.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pts.current.size >= 2 && g.current) {
      const [a, b] = [...pts.current.values()];
      const m = rel((a.x + b.x) / 2, (a.y + b.y) / 2);
      const G = g.current;
      const s = Math.min(MAX, Math.max(1, (G.z.s * Math.hypot(a.x - b.x, a.y - b.y)) / G.d));
      setZ({ s, x: m.x - (s * (G.mx - G.z.x)) / G.z.s, y: m.y - (s * (G.my - G.z.y)) / G.z.s });
    } else if (pan.current) {
      const P = pan.current;
      setZ({ ...P.z, x: P.z.x + e.clientX - P.sx, y: P.z.y + e.clientY - P.sy });
    }
  };
  const up = (e: RPointerEvent) => {
    pts.current.delete(e.pointerId);
    if (pts.current.size === 1) startPan();
    else if (!pts.current.size) { g.current = null; pan.current = null; }
  };

  const lines = lineItems(mix);
  return (
    <div className="viewer" role="dialog" aria-label="Xem vòng toàn màn hình">
      <div className="vw-top">
        <button className="tbtn" aria-label="Đóng" onClick={close}><Icon name="x" size={17} /></button>
        <div className="seg" role="radiogroup">
          <button role="radio" aria-checked={view === 'round'} className={view === 'round' ? 'on' : ''} onClick={() => setView('round')}>Tròn</button>
          <button role="radio" aria-checked={view === 'flat'} className={view === 'flat' ? 'on' : ''} onClick={() => setView('flat')}>Ngang</button>
        </div>
        <button className="tbtn" aria-label="Lưu ảnh" disabled={!mix.pieces.length} onClick={() => saveMixImage(mix, 'Mẫu vòng của bạn')}><Icon name="download" size={16} /></button>
      </div>
      <div className="vw-stage" ref={box} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}>
        <div className="vw-content" style={{ transform: `translate(${z.x}px, ${z.y}px) scale(${z.s})` }}>
          <BraceletSvg cordCode={mix.cordCode} noCord={mix.noCord} pieces={mix.pieces} view={view} />
        </div>
        <div className="vw-zoom">
          <button aria-label="Phóng to" onClick={() => zoomAt({ x: 0, y: 0 }, zr.current.s * 1.5)} disabled={z.s >= MAX}><Icon name="plus" size={18} /></button>
          <button aria-label="Thu nhỏ" onClick={() => zoomAt({ x: 0, y: 0 }, zr.current.s / 1.5)} disabled={z.s <= 1}><Icon name="minus" size={18} /></button>
        </div>
        {z.s === 1 && <p className="vw-hint">Hai ngón để phóng to · chạm 2 lần để về vừa màn hình</p>}
      </div>
      <div className="vw-list">
        <div className="vw-head"><b>Mẫu vòng của bạn</b><span>{mix.pieces.length} món{mix.noCord ? ' · không lấy dây' : ' + dây'}</span></div>
        <table className="staff-table">
          <tbody>
            {lines.map((l) => (
              <tr key={l.code}>
                <td className="code">{l.code}</td>
                <td>{l.name}{l.qty > 1 && <span className="qty"> ×{l.qty}</span>}</td>
                <td className="price">{l.unknown ? <span className="ask">Liên hệ</span> : formatVnd(l.total)}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <div className="staff-total"><span>Tổng</span><b>{formatVnd(mixTotal(mix))}{hasUnknown(mix) && <em className="ask"> + Liên hệ</em>}</b></div>
      </div>
    </div>
  );
}
