import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Icon } from '../../components/Icon';
import * as op from './imageOps';
import { removeBackground } from './removeBg';
import { AnchorEditor } from './AnchorEditor';
import type { Anchor } from '../../types';
import { applyTone, DEFAULT_TONE, type ToneParams } from './goldTone';
import { gradientCss, useTones } from '../tone';
import './studio.css';

type Tool = 'erase' | 'keep' | 'rotate' | 'crop' | 'light' | 'anchor';
type Props = {
  source: Blob;
  /** Có = charm: hiện công cụ Điểm gắn */
  anchor?: { hanging: boolean; value?: Anchor };
  /** Chỉ cắt / xoay / tẩy trên hình đã xử lý: không xoá nền lại, không đổi màu */
  cropOnly?: boolean;
  onCancel: () => void;
  /** out: hình đã xử lý (webp/png trong suốt); original: ảnh gốc thu nhỏ để xử lý lại sau. */
  onSave: (out: Blob, original: Blob, anchor?: Anchor) => Promise<void>;
};
type Snap = { base: HTMLCanvasElement; mask: HTMLCanvasElement };

const clone = (c: HTMLCanvasElement) => {
  const o = op.makeCanvas(c.width, c.height);
  o.getContext('2d')!.drawImage(c, 0, 0);
  return o;
};
const sub = (c: HTMLCanvasElement, b: op.Box) => {
  const o = op.makeCanvas(b.w, b.h);
  o.getContext('2d')!.drawImage(c, b.x, b.y, b.w, b.h, 0, 0, o.width, o.height);
  return o;
};

const TOOLS: { id: Tool; label: string; icon: JSX.Element }[] = [
  { id: 'erase', label: 'Xoá thêm', icon: <path d="M4 20h16M7 16l-3-3 9-9 6 6-6 6H7zM9.5 8.5l6 6" /> },
  { id: 'keep', label: 'Giữ lại', icon: <path d="M4 20c3 0 5-1.5 5-4l9.5-9.5a2.1 2.1 0 0 0-3-3L6 13c-2.5 0-4 2-2 7z" /> },
  { id: 'rotate', label: 'Xoay', icon: <><path d="M4 12a8 8 0 1 0 2.4-5.7" /><path d="M4 4v4.5h4.5" /></> },
  { id: 'crop', label: 'Cắt', icon: <path d="M7 3v14h14M3 7h14v14" /> },
  { id: 'light', label: 'Mẫu màu', icon: <><circle cx="12" cy="12" r="4" /><path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6l1.4 1.4M17 17l1.4 1.4M5.6 18.4L7 17M17 7l1.4-1.4" /></> },
  { id: 'anchor', label: 'Điểm gắn', icon: <><path d="M2 8h20" /><circle cx="12" cy="8" r="2.5" /><path d="M12 10.5V14M8 17a4 4 0 0 0 8 0" /></> },
];

const SHADOW_DEFAULT = 0.85;

export function ImageStudio({ source, anchor, cropOnly, onCancel, onSave }: Props) {
  const [anc, setAnc] = useState<Anchor | undefined>(anchor?.value);
  const [preview, setPreview] = useState<string | null>(null);
  const view = useRef<HTMLCanvasElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const S = useRef<{ base: HTMLCanvasElement | null; mask: HTMLCanvasElement | null; adj: HTMLCanvasElement | null; original: HTMLCanvasElement | null; transparent: boolean; autoGain: number; px: ImageData | null; m1: Uint8ClampedArray | null; geo: boolean }>(
    { base: null, mask: null, adj: null, original: null, transparent: false, autoGain: 1, px: null, m1: null, geo: false });
  const history = useRef<Snap[]>([]);

  const [phase, setPhase] = useState<'load' | 'download' | 'infer' | 'ready' | 'error'>('load');
  const [pct, setPct] = useState(0);
  const [err, setErr] = useState('');
  const [tool, setTool] = useState<Tool>(cropOnly ? 'crop' : 'erase');
  const [before, setBefore] = useState(false);
  const [gain, setGain] = useState(1);
  const [warmth, setWarmth] = useState(0);
  const [brush, setBrush] = useState(16);
  const [angle, setAngle] = useState(0);
  const [crop, setCrop] = useState<op.Box | null>(null);
  const [ver, setVer] = useState(0);
  const [undoN, setUndoN] = useState(0);
  const [saving, setSaving] = useState(false);
  const [area, setArea] = useState({ w: 0, h: 0 });
  // Xoá bóng đổ: tắt sẵn, bật lên và chỉnh mức được (chỉ trước khi xoay/cắt)
  const [shadowOn, setShadowOn] = useState(false);
  const [shadowLv, setShadowLv] = useState(SHADOW_DEFAULT);

  // Mẫu màu vàng: undefined = chưa chọn (sẽ lấy mẫu mặc định), null = Gốc
  const tones = useTones();
  const [toneId, setToneId] = useState<number | null | undefined>(cropOnly ? null : undefined);
  const [tp, setTp] = useState<ToneParams>(DEFAULT_TONE);
  const tpl = tones.list.find((t) => t.id === toneId);
  useEffect(() => { if (!tones.loaded) tones.load(); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (toneId !== undefined || !tones.loaded) return;
    const d = tones.list.find((t) => t.is_default);
    if (d) { setToneId(d.id); setTp(d.params); } else setToneId(null);
  }, [tones.loaded, tones.list, toneId]);
  const toneOf = (b: HTMLCanvasElement, m: HTMLCanvasElement) =>
    tpl ? applyTone(b, m, { stops: tpl.stops }, tp) : op.adjust(b, gain, warmth);
  const saveAsNew = async () => {
    if (!tpl) return;
    const name = prompt('Tên mẫu mới', `${tpl.name} (chỉnh)`)?.trim();
    if (!name) return;
    const r = await tones.add({ name, stops: tpl.stops, params: tp, is_default: false });
    if (r) setToneId(r.id);
  };

  // 1. Tải hình + xoá nền
  useEffect(() => {
    let dead = false;
    (async () => {
      try {
        const bmp = await createImageBitmap(source);
        const original = op.fit(bmp, 1600);
        const base = op.fit(bmp, 1024);
        bmp.close?.();
        const px = op.pixels(base);
        const transparent = op.hasTransparency(px);
        let m: Uint8ClampedArray;
        let m1: Uint8ClampedArray | null = null;
        if (transparent) m = op.alphaOf(px);
        else {
          const raw = await removeBackground(px, (p) => {
            if (dead) return;
            if (p.stage === 'download') { setPhase('download'); setPct(p.total ? p.loaded / p.total : 0); }
            else setPhase('infer');
          });
          m1 = op.refineMask(raw, base.width, base.height);
          m = m1;
        }
        if (dead) return;
        const ag = transparent ? 1 : op.autoGain(px, m);
        S.current = { base, mask: op.maskCanvas(m, base.width, base.height), adj: null, original, transparent, autoGain: ag, px: m1 ? px : null, m1, geo: false };
        setGain(ag);
        setPhase('ready');
        setVer((v) => v + 1);
      } catch (e) {
        if (dead) return;
        setErr((e as Error)?.message || 'Lỗi không rõ');
        setPhase('error');
      }
    })();
    return () => { dead = true; };
  }, [source]);

  // Kích thước vùng xem
  useLayoutEffect(() => {
    const el = stage.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setArea({ w: el.clientWidth, h: el.clientHeight }));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const draw = useCallback(() => {
    const c = view.current;
    const s = S.current;
    if (!c || !s.base || !s.mask) return;
    if (c.width !== s.base.width || c.height !== s.base.height) { c.width = s.base.width; c.height = s.base.height; }
    if (before) {
      const g = c.getContext('2d')!;
      g.clearRect(0, 0, c.width, c.height);
      g.drawImage(s.base, 0, 0);
    } else op.composeInto(c, s.adj ?? s.base, s.mask);
  }, [before]);

  useEffect(() => {
    const s = S.current;
    if (!s.base || !s.mask) return;
    // Mẫu màu nặng hơn: đợi kéo thanh xong một chút mới tính lại
    const id = setTimeout(() => { s.adj = toneOf(s.base!, s.mask!); draw(); }, tpl ? 120 : 0);
    return () => clearTimeout(id);
  }, [ver, gain, warmth, tpl, tp, draw]); // eslint-disable-line react-hooks/exhaustive-deps

  const snapshot = () => {
    const s = S.current;
    history.current.push({ base: s.base!, mask: clone(s.mask!) });
    if (history.current.length > 15) history.current.shift();
    setUndoN(history.current.length);
  };
  const undo = () => {
    const p = history.current.pop();
    if (!p) return;
    S.current.base = p.base;
    S.current.mask = p.mask;
    S.current.adj = null;
    setAngle(0);
    setCrop(null);
    setUndoN(history.current.length);
    setVer((v) => v + 1);
  };

  // Đổi nút gạt / mức xoá bóng: tính lại mặt nạ từ mặt nạ AI (có hoàn tác)
  const shadowApplied = useRef(`0:${SHADOW_DEFAULT}`);
  useEffect(() => {
    const key = `${shadowOn ? 1 : 0}:${shadowLv}`;
    if (key === shadowApplied.current) return;
    const id = setTimeout(() => {
      const s = S.current;
      if (!s.px || !s.m1 || s.geo || !s.base) return;
      shadowApplied.current = key;
      snapshot();
      const m = shadowOn ? op.removeShadow(s.px, s.m1, shadowLv) : s.m1;
      s.mask = op.maskCanvas(m, s.base.width, s.base.height);
      s.adj = null;
      setVer((v) => v + 1);
    }, 180);
    return () => clearTimeout(id);
  }, [shadowOn, shadowLv]); // eslint-disable-line react-hooks/exhaustive-deps

  // Xoay nhỏ / cắt chỉ "nướng" vào hình khi rời công cụ hoặc khi lưu
  const bake = () => {
    const s = S.current;
    if (!s.base || !s.mask) return false;
    let changed = false;
    if (angle) {
      snapshot();
      s.base = op.rotate(s.base, angle);
      s.mask = op.rotate(s.mask, angle);
      setAngle(0);
      changed = true;
    }
    if (crop && (crop.x > 0.001 || crop.y > 0.001 || crop.w < 0.999 || crop.h < 0.999)) {
      if (!changed) snapshot();
      const b = { x: crop.x * s.base.width, y: crop.y * s.base.height, w: crop.w * s.base.width, h: crop.h * s.base.height };
      s.base = sub(s.base, b);
      s.mask = sub(s.mask, b);
      changed = true;
    }
    setCrop(null);
    if (changed) {
      s.adj = null;
      s.geo = true;
      setVer((v) => v + 1);
    }
    return changed;
  };

  const pickTool = (t: Tool) => {
    if (t === tool) return;
    bake();
    setBefore(false);
    setTool(t);
    if (t === 'anchor') {
      // Điểm gắn tính trên hình cuối (đã cắt sát) nên xuất thử để chỉnh
      const s = S.current;
      try {
        const out = op.exportImage(op.composeInto(null, toneOf(s.base!, s.mask!), s.mask!), 0, null, 640);
        setPreview(out.toDataURL('image/png'));
      } catch (e) { setErr((e as Error).message); }
    }
    if (t === 'crop') fitCrop();
  };

  /** Khung cắt mặc định: sát charm, chừa lề 6% */
  const fitCrop = () => {
    const s = S.current;
    const b = op.alphaBounds(op.composeInto(null, s.base!, s.mask!));
    const W = s.base!.width;
    const H = s.base!.height;
    if (b) {
      const p = Math.max(b.w, b.h) * 0.06;
      const x = Math.max(0, b.x - p);
      const y = Math.max(0, b.y - p);
      setCrop({ x: x / W, y: y / H, w: (Math.min(W, b.x + b.w + p) - x) / W, h: (Math.min(H, b.y + b.h + p) - y) / H });
    } else setCrop({ x: 0, y: 0, w: 1, h: 1 });
  };
  // Chế độ chỉ cắt: mở sẵn khung cắt khi hình đã tải
  useEffect(() => { if (cropOnly && phase === 'ready' && tool === 'crop' && !crop) fitCrop(); }, [phase]); // eslint-disable-line react-hooks/exhaustive-deps

  const turn = (dir: 1 | -1) => {
    const s = S.current;
    bake();
    snapshot();
    s.base = op.rotate90(s.base!, dir);
    s.mask = op.rotate90(s.mask!, dir);
    s.adj = null;
    s.geo = true;
    setVer((v) => v + 1);
  };

  // 2. Cọ
  const last = useRef<op.Pt | null>(null);
  const toPt = (e: React.PointerEvent) => {
    const c = view.current!;
    const r = c.getBoundingClientRect();
    return { x: ((e.clientX - r.left) * c.width) / r.width, y: ((e.clientY - r.top) * c.height) / r.height, k: c.width / r.width };
  };
  const brushing = (tool === 'erase' || tool === 'keep') && !before;
  // Chuột (máy tính): con trỏ là vòng tròn đúng bằng vùng cọ (bán kính = cỡ cọ, tính theo px màn hình)
  const brushCursor = useMemo(() => {
    const d = brush * 2 + 4, c = d / 2;
    const ring = (stroke: string, w: number) => `<circle cx='${c}' cy='${c}' r='${brush}' fill='none' stroke='${stroke}' stroke-width='${w}'/>`;
    const svg = `<svg xmlns='http://www.w3.org/2000/svg' width='${d}' height='${d}'>${ring('white', 3)}${ring('#3a2a2a', 1)}<circle cx='${c}' cy='${c}' r='1.2' fill='#3a2a2a'/></svg>`;
    return `url("data:image/svg+xml,${encodeURIComponent(svg)}") ${c} ${c}, crosshair`;
  }, [brush]);
  const down = (e: React.PointerEvent) => {
    if (!brushing) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    snapshot();
    const p = toPt(e);
    last.current = p;
    op.stroke(S.current.mask!, p, p, brush * p.k, tool as 'erase' | 'keep');
    draw();
  };
  const move = (e: React.PointerEvent) => {
    const a = last.current;
    if (!a) return;
    const p = toPt(e);
    op.stroke(S.current.mask!, a, p, brush * p.k, tool as 'erase' | 'keep');
    last.current = p;
    draw();
  };
  const up = () => { last.current = null; };

  // 3. Khung cắt
  const drag = useRef<{ mode: string; sx: number; sy: number; box: op.Box } | null>(null);
  const base = S.current.base;
  const scale = base && area.w ? Math.min(area.w / base.width, area.h / base.height) : 0;
  const dispW = base ? base.width * scale : 0;
  const dispH = base ? base.height * scale : 0;
  const cropDown = (mode: string) => (e: React.PointerEvent) => {
    if (!crop) return;
    e.stopPropagation();
    (e.currentTarget as Element).setPointerCapture(e.pointerId);
    drag.current = { mode, sx: e.clientX, sy: e.clientY, box: crop };
  };
  const cropMove = (e: React.PointerEvent) => {
    const d = drag.current;
    if (!d) return;
    const dx = (e.clientX - d.sx) / dispW;
    const dy = (e.clientY - d.sy) / dispH;
    const MIN = 0.08;
    let { x, y, w, h } = d.box;
    if (d.mode === 'move') {
      x = Math.min(1 - w, Math.max(0, x + dx));
      y = Math.min(1 - h, Math.max(0, y + dy));
    } else {
      let x2 = x + w;
      let y2 = y + h;
      if (d.mode.includes('w')) x = Math.min(x2 - MIN, Math.max(0, x + dx));
      if (d.mode.includes('e')) x2 = Math.max(x + MIN, Math.min(1, x2 + dx));
      if (d.mode.includes('n')) y = Math.min(y2 - MIN, Math.max(0, y + dy));
      if (d.mode.includes('s')) y2 = Math.max(y + MIN, Math.min(1, y2 + dy));
      w = x2 - x;
      h = y2 - y;
    }
    setCrop({ x, y, w, h });
  };

  // 4. Lưu
  const save = async () => {
    const s = S.current;
    if (!s.base || !s.mask || !s.original) return;
    setSaving(true);
    try {
      bake();
      const adj = toneOf(s.base, s.mask);
      const out = op.exportImage(op.composeInto(null, adj, s.mask), 0, null, 640);
      let blob = await op.toBlob(out, 'image/webp', 0.92);
      if (blob.type !== 'image/webp') blob = await op.toBlob(out, 'image/png');
      const orig = await op.toBlob(s.original, s.transparent ? 'image/png' : 'image/jpeg', 0.86);
      await onSave(blob, orig, anchor ? anc : undefined);
    } catch (e) {
      setErr((e as Error).message);
      setSaving(false);
    }
  };

  const ready = phase === 'ready';
  const pctTxt = Math.round(pct * 100);

  return (
    <div className="studio">
      <header className="st-top">
        <button className="st-btn ghost" onClick={onCancel} disabled={saving}>Huỷ</button>
        <b>{cropOnly ? 'Cắt hình' : 'Xử lý hình'}</b>
        <button className="st-btn pri" onClick={save} disabled={!ready || saving}>
          {saving ? <span className="spinner sm" /> : <Icon name="check" size={16} />}Lưu
        </button>
      </header>

      <div className="st-bar">
        <div className="st-seg">
          <button className={before ? 'on' : ''} onClick={() => { bake(); setBefore(true); }} disabled={!ready || tool === 'anchor'}>Ảnh gốc</button>
          <button className={!before ? 'on' : ''} onClick={() => setBefore(false)} disabled={!ready || tool === 'anchor'}>Đã xử lý</button>
        </div>
        <button className="st-icon" onClick={undo} disabled={!undoN || !ready} aria-label="Hoàn tác"><Icon name="undo" /></button>
      </div>

      {tool === 'anchor' && preview && anchor && (
        <AnchorEditor src={preview} hanging={anchor.hanging} value={anc} onChange={setAnc} />
      )}
      <div className={`st-stage ${before ? 'plain' : ''} ${tool === 'anchor' ? 'off' : ''}`} ref={stage}>
        {base && ready && (
          <div className="st-wrap" style={{ width: dispW, height: dispH }}>
            <canvas ref={view} className={brushing ? 'brush' : ''}
              style={{ width: dispW, height: dispH, transform: angle ? `rotate(${angle}deg)` : undefined, cursor: brushing ? brushCursor : undefined }}
              onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} />
            {tool === 'rotate' && angle !== 0 && <div className="st-grid" />}
            {tool === 'crop' && crop && (
              <div className="st-crop-layer" onPointerMove={cropMove} onPointerUp={() => { drag.current = null; }}>
                <div className="st-crop" onPointerDown={cropDown('move')}
                  style={{ left: `${crop.x * 100}%`, top: `${crop.y * 100}%`, width: `${crop.w * 100}%`, height: `${crop.h * 100}%` }}>
                  {['nw', 'ne', 'sw', 'se'].map((m) => <span key={m} className={`st-h ${m}`} onPointerDown={cropDown(m)} />)}
                </div>
              </div>
            )}
          </div>
        )}
        {!ready && (
          <div className="st-loading">
            {phase === 'error' ? (
              <>
                <Icon name="alert" size={26} />
                <b>Không xử lý được hình</b>
                <small>{err}</small>
                <button className="st-btn ghost" onClick={onCancel}>Đóng</button>
              </>
            ) : (
              <>
                <span className="spinner" />
                <b>{phase === 'download' ? `Đang tải bộ xoá nền… ${pctTxt}%` : phase === 'infer' ? 'Đang xoá nền…' : 'Đang mở hình…'}</b>
                {phase === 'download' && <div className="st-prog"><i style={{ width: `${pctTxt}%` }} /></div>}
                <small>{phase === 'download' ? 'Chỉ tải lần đầu (~44MB), lần sau dùng ngay.' : 'Xử lý ngay trên máy, hình không gửi đi đâu.'}</small>
              </>
            )}
          </div>
        )}
      </div>

      {err && ready && <div className="st-err">{err}</div>}

      <div className="st-panel" hidden={tool === 'anchor'}>
        {tool === 'erase' || tool === 'keep' ? (
          <div className="st-stack">
            {S.current.m1 && (
              <div className="st-row">
                <span>Xoá bóng</span>
                <button role="switch" aria-checked={shadowOn} aria-label="Xoá bóng" className={`st-switch ${shadowOn ? 'on' : ''}`}
                  onClick={() => setShadowOn(!shadowOn)} disabled={!ready || S.current.geo}><i /></button>
                <input type="range" min={0} max={1} step={0.05} value={shadowLv} aria-label="Mức xoá bóng"
                  onChange={(e) => setShadowLv(+e.target.value)} disabled={!ready || !shadowOn || S.current.geo} />
                <span className="st-val">{Math.round(shadowLv * 100)}</span>
              </div>
            )}
            <label className="st-row">
              <span>Cỡ cọ</span>
              <input type="range" min={6} max={44} value={brush} onChange={(e) => setBrush(+e.target.value)} />
              <i className="st-dot" style={{ width: brush, height: brush }} />
            </label>
          </div>
        ) : tool === 'rotate' ? (
          <div className="st-row">
            <button className="st-icon" onClick={() => turn(-1)} disabled={!ready} aria-label="Xoay trái 90°"><Icon name="undo" /></button>
            <input type="range" min={-45} max={45} step={0.5} value={angle} onChange={(e) => setAngle(+e.target.value)} disabled={!ready} />
            <span className="st-val" onClick={() => setAngle(0)}>{angle > 0 ? '+' : ''}{angle}°</span>
            <button className="st-icon" onClick={() => turn(1)} disabled={!ready} aria-label="Xoay phải 90°"><Icon name="redo" /></button>
          </div>
        ) : tool === 'crop' ? (
          <div className="st-row note">
            <span>Kéo góc khung để cắt. Hình luôn được cắt sát và căn giữa khi lưu.</span>
            <button className="link" onClick={() => setCrop({ x: 0, y: 0, w: 1, h: 1 })}>Cả hình</button>
          </div>
        ) : (
          <div className="st-light">
            {tones.missing ? <small className="st-note">Chưa có bảng mẫu màu (chạy migration 004).</small> : (
              <div className="st-chips">
                <button className={!tpl ? 'on' : ''} onClick={() => setToneId(null)}>
                  <i style={{ background: 'linear-gradient(90deg,#6b6250,#d8cdb0)' }} />Gốc
                </button>
                {tones.list.map((t) => (
                  <button key={t.id} className={tpl?.id === t.id ? 'on' : ''} onClick={() => { setToneId(t.id); setTp(t.params); }}>
                    <i style={{ background: gradientCss(t.stops) }} />{t.name}
                  </button>
                ))}
              </div>
            )}
            {tpl ? (
              <>
                {([
                  ['Độ mạnh', 'strength', 0, 1, 0.01, (v: number) => Math.round(v * 100)],
                  ['Nâng vùng tối', 'lift', 0, 1, 0.01, (v: number) => Math.round(v * 100)],
                  ['Tương phản', 'contrast', 0, 1, 0.01, (v: number) => Math.round(v * 100)],
                  ['Khối nổi', 'depth', 0, 1, 0.01, (v: number) => Math.round(v * 100)],
                  ['Độ sáng', 'gain', 0.7, 1.4, 0.01, (v: number) => Math.round((v - 1) * 100)],
                  ['Độ nét', 'sharpen', 0, 1, 0.01, (v: number) => Math.round(v * 100)],
                  ['Giữ màu men', 'keep', 0, 1, 0.01, (v: number) => Math.round(v * 100)],
                ] as const).map(([label, key, min, max, step, fmt]) => (
                  <label key={key} className="st-row">
                    <span>{label}</span>
                    <input type="range" min={min} max={max} step={step} value={tp[key] ?? 0} onChange={(e) => setTp({ ...tp, [key]: +e.target.value })} />
                    <span className="st-val">{fmt(tp[key] ?? 0)}</span>
                  </label>
                ))}
                <div className="st-acts">
                  <button className="link" onClick={() => setTp(tpl.params)}>Về mẫu</button>
                  <button className="link" onClick={saveAsNew}>Lưu thành mẫu mới</button>
                </div>
              </>
            ) : (
              <>
                <label className="st-row">
                  <span>Độ sáng</span>
                  <input type="range" min={0.7} max={1.5} step={0.01} value={gain} onChange={(e) => setGain(+e.target.value)} />
                  <span className="st-val">{Math.round((gain - 1) * 100)}</span>
                </label>
                <label className="st-row">
                  <span>Độ ấm</span>
                  <input type="range" min={-30} max={30} step={1} value={warmth} onChange={(e) => setWarmth(+e.target.value)} />
                  <span className="st-val">{warmth}</span>
                </label>
                <div className="st-acts"><button className="link" onClick={() => { setGain(S.current.autoGain); setWarmth(0); }}>Về tự động</button></div>
              </>
            )}
          </div>
        )}
      </div>

      <nav className="st-tools">
        {TOOLS.filter((t) => (t.id !== 'anchor' || anchor) && !(cropOnly && t.id === 'light')).map((t) => (
          <button key={t.id} className={tool === t.id ? 'on' : ''} onClick={() => pickTool(t.id)} disabled={!ready}>
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round">{t.icon}</svg>
            {t.label}
          </button>
        ))}
      </nav>
    </div>
  );
}
