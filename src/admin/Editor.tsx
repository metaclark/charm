import { useState } from 'react';
import { formatVnd } from '../catalog';
import { Icon } from '../components/Icon';
import { charmGoldPrice } from '../lib/pricing';
import { db, fetchOriginal, toast, uploadImage, uploadProcessed } from './api';
import { ImageStudio } from './studio/ImageStudio';
import { AnchorEditor } from './studio/AnchorEditor';
import type { Anchor } from '../types';
import { GroupSelect, type GroupOpt } from './GroupSelect';
import { KINDS, type Field, type KindId, type Row } from './kinds';
import { usePricing } from './pricing';

type Props = { kind: KindId; row: Row; isNew: boolean; groups: GroupOpt[]; onClose: (changed: boolean) => void };

/** Màn sửa toàn màn hình cho 1 sản phẩm. */
export function Editor({ kind, row, isNew, groups, onClose }: Props) {
  const k = KINDS[kind];
  const [d, setD] = useState<Row>({ ...row });
  const [busy, setBusy] = useState<string | null>(null);
  const set = (key: string, v: unknown) => setD((s) => ({ ...s, [key]: v }));
  const pricing = usePricing((s) => s.p);
  const defPrice = kind === 'cords' ? pricing?.cord_default_price ?? 0 : pricing?.bead_default_price ?? 0;

  // cropOnly: chỉ cắt hình đã xử lý; original: ảnh gốc cũ giữ lại để còn Xử lý lại
  const [studio, setStudio] = useState<{ key: string; blob: Blob; cropOnly?: boolean; original?: Blob } | null>(null);
  const [anchorOpen, setAnchorOpen] = useState(false);
  // Điểm gắn áp cho hình hiện trên vòng: hình trên vòng nếu có, không thì hình chính
  const anchorKey = kind !== 'charms' ? null : d.ring_image_url ? 'ring_image_url' : 'image_url';
  const curAnchor: Anchor | undefined = d.anchor_x != null && d.anchor_y != null
    ? { x: Number(d.anchor_x), y: Number(d.anchor_y), rot: Number(d.anchor_rot) || 0 } : undefined;
  const setAnchor = (a?: Anchor) => setD((s) => ({ ...s, anchor_x: a?.x ?? null, anchor_y: a?.y ?? null, anchor_rot: a?.rot ?? null }));

  const reprocess = async (f: Field) => {
    const url = d[f.key];
    if (!url) return;
    setBusy(f.key);
    try {
      setStudio({ key: f.key, blob: await fetchOriginal(url) });
    } catch (e) {
      toast((e as Error).message);
    } finally {
      setBusy(null);
    }
  };

  const cropOnly = async (f: Field) => {
    const url = d[f.key];
    if (!url) return;
    setBusy(f.key);
    try {
      const r = await fetch(url);
      if (!r.ok) throw new Error('Không tải được hình');
      const [blob, original] = await Promise.all([r.blob(), fetchOriginal(url).catch(() => undefined)]);
      setStudio({ key: f.key, blob, cropOnly: true, original });
    } catch (e) {
      toast((e as Error).message);
    } finally {
      setBusy(null);
    }
  };

  const pick = async (f: Field, file?: File) => {
    if (!file) return;
    // Hình charm/hạt: mở màn xử lý (xoá nền, cắt, chỉnh màu)
    if (f.type === 'image') return setStudio({ key: f.key, blob: file });
    setBusy(f.key);
    try {
      set(f.key, await uploadImage(file, `${k.table}-${d.code || 'moi'}`));
    } catch (e) {
      toast((e as Error).message);
    } finally {
      setBusy(null);
    }
  };

  const save = async () => {
    for (const f of k.fields) {
      const v = d[f.key];
      if (f.required && (v == null || String(v).trim() === '')) return toast(`Nhập ${f.label.toLowerCase()}`);
    }
    const out: Row = { ...d, code: String(d.code).trim().toUpperCase() };
    for (const f of k.fields) {
      const v = d[f.key];
      if (f.type === 'number') out[f.key] = f.key === 'weight_chi' ? (v === '' || v == null ? null : Number(v) || null) : Number(v) || 0;
      if (f.type === 'price') out[f.key] = v === '' || v == null ? null : Number(v) || 0;
      if (f.type === 'text' || f.type === 'group') out[f.key] = String(v ?? '').trim();
      if (f.type === 'goldcalc') delete out[f.key];
    }
    // Chưa chạy migration 003 và chưa chỉnh điểm gắn: không gửi các cột này
    if (kind === 'charms' && !('anchor_x' in row) && out.anchor_x == null) {
      delete out.anchor_x; delete out.anchor_y; delete out.anchor_rot;
    }
    setBusy('save');
    const { error } = isNew
      ? await db().from(k.table).insert(out)
      : await db().from(k.table).update(out).eq('code', row.code);
    setBusy(null);
    if (error) {
      if (/anchor_/.test(error.message)) return toast('Chưa có cột điểm gắn: chạy supabase/migrations/003_anchor.sql');
      return toast(error.code === '23505' ? `Mã ${out.code} đã có, chọn mã khác` : error.message);
    }
    toast(isNew ? `Đã thêm ${out.code}` : `Đã lưu ${out.code}`);
    onClose(true);
  };

  const remove = async () => {
    if (!confirm(`Xoá hẳn ${row.code}? Không hoàn tác được.\nNếu chỉ tạm ngưng bán, hãy bật “Hết hàng” hoặc “Ẩn”.`)) return;
    setBusy('save');
    const { error } = await db().from(k.table).delete().eq('code', row.code);
    setBusy(null);
    if (error) return toast(error.message);
    toast(`Đã xoá ${row.code}`);
    onClose(true);
  };

  const field = (f: Field) => {
    const v = d[f.key];
    switch (f.type) {
      case 'group':
        return (
          <div key={f.key} className={`af ${f.half ? '' : 'full'}`}>
            <span className="af-label">{f.label}{f.required && ' *'}</span>
            <GroupSelect value={v ?? ''} options={groups} onChange={(n) => set(f.key, n)} />
          </div>
        );
      case 'price': {
        const custom = v != null && v !== '';
        return (
          <div key={f.key} className="af full">
            <span className="af-label">{f.label}</span>
            <div className="price-mode">
              <button type="button" className={!custom ? 'on' : ''} onClick={() => set(f.key, null)}>
                Mặc định<small>{formatVnd(defPrice)}</small>
              </button>
              <button type="button" className={custom ? 'on' : ''} onClick={() => !custom && set(f.key, defPrice)}>
                Giá riêng<small>{custom ? formatVnd(Number(v) || 0) : 'Tự nhập'}</small>
              </button>
            </div>
            {custom && (
              <>
                <input className="af-input" type="number" inputMode="decimal" value={v} onChange={(e) => set(f.key, e.target.value)} />
                <div className="af-row"><small>Giá mặc định đổi ở đầu danh sách</small><button type="button" className="link" onClick={() => set(f.key, null)}>Về mặc định</button></div>
              </>
            )}
          </div>
        );
      }
      case 'goldcalc': {
        const gold = pricing?.gold_price ?? 0;
        const price = charmGoldPrice(Number(d.weight_chi) || null, Number(d.labor) || 0, gold);
        return (
          <div key={f.key} className="af full gold-calc">
            {gold ? (
              <>
                <span>{Number(d.weight_chi) || 0} chỉ × {formatVnd(gold)} + {formatVnd(Number(d.labor) || 0)}</span>
                <b>{price != null ? formatVnd(price) : 'Nhập trọng lượng để tính giá'}</b>
                <small>Giá vàng cập nhật ở tab Tiệm{pricing?.gold_updated_at ? ` · ${new Date(pricing.gold_updated_at).toLocaleDateString('vi-VN')}` : ''}</small>
              </>
            ) : <small className="warn">Chưa có giá vàng. Nhập giá vàng/chỉ ở tab Tiệm.</small>}
          </div>
        );
      }
      case 'image':
      case 'strip':
        return (
          <div key={f.key} className="af full">
            <span className="af-label">{f.label}</span>
            <label className={`af-image ${f.type}`}>
              {v ? <img src={v} alt="" /> : <span className="af-image-empty"><Icon name="image" size={22} />Chạm để chọn hình</span>}
              {busy === f.key && <span className="af-image-busy"><span className="spinner" /></span>}
              <input type="file" accept="image/*" hidden onChange={(e) => { pick(f, e.target.files?.[0]); e.target.value = ''; }} />
            </label>
            {f.type === 'image' && !v && (
              <small className="af-tip">Mẹo: đặt charm trên giấy trơn một màu (trắng hoặc đen), chụp gần cửa sổ, tránh đèn rọi thẳng để ít bóng. App sẽ tự xoá nền và cắt sát.</small>
            )}
            <div className="af-row">
              {f.hint && <small>{f.hint}</small>}
              <span className="af-acts">
                {v && f.key === anchorKey && <button className="link" onClick={() => setAnchorOpen(true)}>Điểm gắn{curAnchor ? ' ✓' : ''}</button>}
                {v && f.type === 'image' && <button className="link" onClick={() => cropOnly(f)}>Cắt hình</button>}
                {v && f.type === 'image' && <button className="link" onClick={() => reprocess(f)}>Xử lý lại</button>}
                {v && <button className="link danger" onClick={() => set(f.key, null)}>Bỏ hình</button>}
              </span>
            </div>
          </div>
        );
      case 'toggle':
        return (
          <label key={f.key} className="af full af-toggle">
            <span><b>{f.label}</b>{f.hint && <small>{f.hint}</small>}</span>
            <input type="checkbox" className="switch" checked={!!v} onChange={(e) => set(f.key, e.target.checked)} />
          </label>
        );
      case 'color':
        return (
          <label key={f.key} className={`af ${f.half ? '' : 'full'}`}>
            <span className="af-label">{f.label}</span>
            <span className="af-color">
              <input type="color" value={v || '#cccccc'} onChange={(e) => set(f.key, e.target.value)} />
              <span>{String(v || '').toUpperCase()}</span>
            </span>
          </label>
        );
      default:
        return (
          <label key={f.key} className={`af ${f.half ? '' : 'full'}`}>
            <span className="af-label">{f.label}{f.required && ' *'}</span>
            <input className="af-input" value={v ?? ''}
              type={f.type === 'number' ? 'number' : 'text'} step="any" inputMode={f.type === 'number' ? 'decimal' : undefined}
              readOnly={f.key === 'code' && !isNew} autoCapitalize={f.key === 'code' ? 'characters' : 'sentences'}
              onChange={(e) => set(f.key, e.target.value)} />
            {f.key === 'price' && <small>{formatVnd(Number(v) || 0)}</small>}
            {f.key === 'code' && <small>{isNew ? 'Tự tạo số tiếp theo, sửa được' : 'Mã không đổi được'}</small>}
          </label>
        );
    }
  };

  return (
    <div className="editor">
      <header className="a-top">
        <button className="icon-btn ghost" aria-label="Quay lại" onClick={() => onClose(false)}><Icon name="back" /></button>
        <b>{isNew ? `Thêm ${k.noun}` : `Sửa ${row.code}`}</b>
        <span style={{ width: 32 }} />
      </header>
      <div className="editor-body">
        <div className="af-grid">{k.fields.map(field)}</div>
        {!isNew && <button className="btn-del" onClick={remove}><Icon name="trash" size={15} />Xoá {k.noun} này</button>}
      </div>
      <div className="editor-foot">
        <button className="btn primary block" disabled={!!busy} onClick={save}>
          {busy === 'save' ? <span className="spinner sm" /> : <Icon name="check" size={17} />}Lưu
        </button>
      </div>
      {anchorOpen && anchorKey && d[anchorKey] && (
        <AnchorSheet src={d[anchorKey]} hanging={!!d.hanging} value={curAnchor}
          onClose={(a) => { if (a !== undefined) setAnchor(a ?? undefined); setAnchorOpen(false); }} />
      )}
      {studio && (
        <ImageStudio
          source={studio.blob}
          cropOnly={studio.cropOnly}
          anchor={studio.key === anchorKey || (kind === 'charms' && studio.key === 'ring_image_url')
            ? { hanging: !!d.hanging, value: curAnchor } : undefined}
          onCancel={() => setStudio(null)}
          onSave={async (out, original, anc) => {
            const url = await uploadProcessed(out, studio.original ?? original, `${k.table}-${d.code || 'moi'}`);
            set(studio.key, url);
            // Hình mới trên vòng: điểm gắn theo hình mới (không chỉnh = mặc định)
            if (studio.key === 'ring_image_url' || (studio.key === 'image_url' && kind === 'charms' && !d.ring_image_url)) setAnchor(anc);
            setStudio(null);
            toast(studio.cropOnly ? 'Đã cắt hình. Nhớ bấm Lưu sản phẩm.' : 'Đã xử lý hình. Nhớ bấm Lưu sản phẩm.');
          }}
        />
      )}
    </div>
  );
}

/** Màn chỉnh điểm gắn riêng (không cần xử lý lại hình). a: undefined = huỷ, null = về mặc định. */
function AnchorSheet({ src, hanging, value, onClose }: { src: string; hanging: boolean; value?: Anchor; onClose: (a?: Anchor | null) => void }) {
  const [a, setA] = useState<Anchor | undefined>(value);
  return (
    <div className="anc-sheet">
      <header className="st-top">
        <button className="st-btn ghost" onClick={() => onClose(undefined)}>Huỷ</button>
        <b>Điểm gắn</b>
        <button className="st-btn pri" onClick={() => onClose(a ?? null)}><Icon name="check" size={16} />Xong</button>
      </header>
      <AnchorEditor src={src} hanging={hanging} value={a} onChange={setA} />
    </div>
  );
}
