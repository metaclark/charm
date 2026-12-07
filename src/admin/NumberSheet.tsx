import { useState } from 'react';
import { formatVnd } from '../catalog';
import { Icon } from '../components/Icon';

/** Bảng nhập một con số (dùng cho thao tác hàng loạt và giá mặc định). */
export function NumberSheet({ title, hint, initial, money, onSubmit, onClose }: {
  title: string; hint?: string; initial?: number | null; money?: boolean;
  onSubmit: (n: number) => void | Promise<void>; onClose: () => void;
}) {
  const [v, setV] = useState(initial != null ? String(initial) : '');
  const n = Number(v);
  const ok = v.trim() !== '' && Number.isFinite(n) && n >= 0;
  return (
    <div className="overlay" onClick={onClose}>
      <div className="bottom-sheet" onClick={(e) => e.stopPropagation()}>
        <div className="grab" />
        <div className="sheet-head"><h3>{title}</h3><button className="icon-btn ghost" aria-label="Đóng" onClick={onClose}><Icon name="x" /></button></div>
        <form className="num-form" onSubmit={(e) => { e.preventDefault(); if (ok) { onSubmit(n); onClose(); } }}>
          <input autoFocus className="af-input" type="number" step="any" inputMode="decimal" value={v} onChange={(e) => setV(e.target.value)} />
          <small>{money && ok ? formatVnd(n) : hint}</small>
          <button className="btn primary block" disabled={!ok}><Icon name="check" size={17} />Áp dụng</button>
        </form>
      </div>
    </div>
  );
}
