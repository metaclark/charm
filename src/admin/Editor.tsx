import { useState } from 'react';
import { formatVnd } from '../catalog';
import { Icon } from '../components/Icon';
import { db, toast, uploadImage } from './api';
import { KINDS, type Field, type KindId, type Row } from './kinds';

type Props = { kind: KindId; row: Row; isNew: boolean; groups: string[]; onClose: (changed: boolean) => void };

/** Màn sửa toàn màn hình cho 1 sản phẩm. */
export function Editor({ kind, row, isNew, groups, onClose }: Props) {
  const k = KINDS[kind];
  const [d, setD] = useState<Row>({ ...row });
  const [busy, setBusy] = useState<string | null>(null);
  const set = (key: string, v: unknown) => setD((s) => ({ ...s, [key]: v }));

  const pick = async (f: Field, file?: File) => {
    if (!file) return;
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
      if (f.type === 'number') out[f.key] = Number(d[f.key]) || 0;
      if (f.type === 'text' || f.type === 'group') out[f.key] = String(d[f.key] ?? '').trim();
    }
    setBusy('save');
    const { error } = isNew
      ? await db().from(k.table).insert(out)
      : await db().from(k.table).update(out).eq('code', row.code);
    setBusy(null);
    if (error) return toast(error.code === '23505' ? `Mã ${out.code} đã có, chọn mã khác` : error.message);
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
            <div className="af-row">
              {f.hint && <small>{f.hint}</small>}
              {v && <button className="link danger" onClick={() => set(f.key, null)}>Bỏ hình</button>}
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
      case 'clasp':
        return (
          <div key={f.key} className={`af ${f.half ? '' : 'full'}`}>
            <span className="af-label">{f.label}</span>
            <div className="af-seg">
              {['Khoá bấm', 'Khoá nhấn'].map((c) => (
                <button key={c} className={v === c ? 'on' : ''} onClick={() => set(f.key, c)}>{c.replace('Khoá ', '')}</button>
              ))}
            </div>
          </div>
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
            <input className="af-input" value={v ?? ''} list={f.type === 'group' ? `groups-${kind}` : undefined}
              type={f.type === 'number' ? 'number' : 'text'} step="any" inputMode={f.type === 'number' ? 'decimal' : undefined}
              readOnly={f.key === 'code' && !isNew} autoCapitalize={f.key === 'code' ? 'characters' : 'sentences'}
              onChange={(e) => set(f.key, e.target.value)} />
            {f.key === 'price' && <small>{formatVnd(Number(v) || 0)}</small>}
            {f.key === 'code' && !isNew && <small>Mã không đổi được</small>}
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
        <datalist id={`groups-${kind}`}>{groups.map((g) => <option key={g} value={g} />)}</datalist>
        <div className="af-grid">{k.fields.map(field)}</div>
        {!isNew && <button className="btn-del" onClick={remove}><Icon name="trash" size={15} />Xoá {k.noun} này</button>}
      </div>
      <div className="editor-foot">
        <button className="btn primary block" disabled={!!busy} onClick={save}>
          {busy === 'save' ? <span className="spinner sm" /> : <Icon name="check" size={17} />}Lưu
        </button>
      </div>
    </div>
  );
}
