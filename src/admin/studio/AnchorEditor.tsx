import { useRef, useState } from 'react';
import { defaultAnchor, pieceBox } from '../../lib/anchor';
import type { Anchor } from '../../types';
import './studio.css';

type Props = { src: string; hanging: boolean; value?: Anchor; onChange: (a: Anchor) => void };

const U = 100; // đơn vị vẽ cho bề rộng món
const M = 26; // lề quanh khung

/** Chỉnh điểm gắn: kéo chấm tới lỗ xỏ / khoen treo, kéo thanh để nghiêng dây, xem trước trên vòng. */
export function AnchorEditor({ src, hanging, value, onChange }: Props) {
  const a = value ?? defaultAnchor(hanging);
  const b = pieceBox(U, hanging, a);
  const svg = useRef<SVGSVGElement>(null);
  const [drag, setDrag] = useState(false);

  const toBox = (e: React.PointerEvent) => {
    const s = svg.current!;
    const pt = s.createSVGPoint();
    pt.x = e.clientX;
    pt.y = e.clientY;
    const p = pt.matrixTransform(s.getScreenCTM()!.inverse());
    const r = (v: number) => Math.round(Math.min(1, Math.max(0, v)) * 1000) / 1000;
    return { x: r(p.x / b.bw), y: r(p.y / b.bh) };
  };
  const down = (e: React.PointerEvent) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    setDrag(true);
    onChange({ ...a, ...toBox(e) });
  };
  const move = (e: React.PointerEvent) => { if (drag) onChange({ ...a, ...toBox(e) }); };

  const ax = a.x * b.bw;
  const ay = a.y * b.bh;
  const L = 400;

  // Xem trước: đoạn vòng có 2 hạt hai bên
  const pw = 46;
  const pb = pieceBox(pw, hanging, a);
  const cy = 34;

  return (
    <div className="anc">
      <div className="anc-stage">
        <span className="anc-hint">{hanging ? 'Kéo chấm tới khoen treo' : 'Kéo chấm tới lỗ xỏ dây'}</span>
        <svg ref={svg} viewBox={`${-M} ${-M} ${b.bw + M * 2} ${b.bh + M * 2}`} onPointerDown={down} onPointerMove={move}
          onPointerUp={() => setDrag(false)} onPointerCancel={() => setDrag(false)}>
          <rect x={0} y={0} width={b.bw} height={b.bh} fill="none" stroke="#0002" strokeDasharray="2 2" strokeWidth={0.5} />
          <g transform={`rotate(${a.rot} ${ax} ${ay})`}>
            <line x1={ax - L} y1={ay} x2={ax + L} y2={ay} stroke="#c98a8a" strokeWidth={5} strokeLinecap="round" opacity={0.45} />
          </g>
          <image href={src} x={0} y={0} width={b.bw} height={b.bh} preserveAspectRatio={b.par} />
          <g transform={`rotate(${a.rot} ${ax} ${ay})`}>
            <line x1={ax - L} y1={ay} x2={ax + L} y2={ay} stroke="var(--accent)" strokeWidth={0.6} strokeDasharray="3 2" />
          </g>
          <circle cx={ax} cy={ay} r={7} fill="#fff" fillOpacity={0.85} stroke="var(--accent)" strokeWidth={2} />
          <circle cx={ax} cy={ay} r={2} fill="var(--accent)" />
        </svg>
      </div>
      <div className="anc-ctl">
        <label className="st-row">
          <span>Nghiêng dây</span>
          <input type="range" min={-45} max={45} step={1} value={a.rot} onChange={(e) => onChange({ ...a, rot: +e.target.value })} />
          <span className="st-val">{a.rot > 0 ? '+' : ''}{a.rot}°</span>
        </label>
        <div className="anc-prev">
          <div className="anc-prev-head">
            <small>Xem trước trên vòng</small>
            <button className="link" onClick={() => onChange(defaultAnchor(hanging))}>Mặc định</button>
          </div>
          <svg viewBox="0 0 300 100">
            <path d={`M0 ${cy - 8} Q150 ${cy + 8} 300 ${cy - 8}`} stroke="#d7a1a1" strokeWidth={4} fill="none" />
            {[150 - pw / 2 - 9, 150 + pw / 2 + 9, 150 - pw / 2 - 25, 150 + pw / 2 + 25].map((x) => (
              <circle key={x} cx={x} cy={cy - 0.5 + ((x - 150) / 150) ** 2 * -8} r={7} fill="#efe3d6" stroke="#d9c7b3" />
            ))}
            <g transform={`translate(150 ${cy}) rotate(${-a.rot})`}>
              <image href={src} x={-pb.ax * pb.bw} y={-pb.ay * pb.bh} width={pb.bw} height={pb.bh} preserveAspectRatio={pb.par} />
            </g>
          </svg>
        </div>
      </div>
    </div>
  );
}
