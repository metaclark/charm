import { useCallback, useEffect, useMemo, useState } from 'react';
import { formatVnd } from '../catalog';
import { Icon } from '../components/Icon';
import { charmGoldPrice, formatChi } from '../lib/pricing';
import { db, toast } from './api';
import { Editor } from './Editor';
import { GroupPicker, type GroupOpt } from './GroupSelect';
import { KINDS, type KindId, type Row } from './kinds';
import { NumberSheet } from './NumberSheet';
import { usePricing } from './pricing';

type Filter = 'all' | 'on' | 'sold' | 'hidden';
type Sheet = null | 'price' | 'weight' | 'labor' | 'group' | 'default';

export function ProductList({ kind }: { kind: KindId }) {
  const k = KINDS[kind];
  const { p: pricing, save: savePricing } = usePricing();
  const [rows, setRows] = useState<Row[] | null>(null);
  const [q, setQ] = useState('');
  const [filter, setFilter] = useState<Filter>('all');
  const [editing, setEditing] = useState<{ row: Row; isNew: boolean } | null>(null);
  const [selecting, setSelecting] = useState(false);
  const [sel, setSel] = useState<Set<string>>(new Set());
  const [sheet, setSheet] = useState<Sheet>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    const { data, error } = await db().from(k.table).select('*').order('sort').order('code');
    if (error) return toast(error.message);
    setRows(data ?? []);
  }, [k.table]);

  useEffect(() => {
    setRows(null);
    setQ('');
    setFilter('all');
    setSelecting(false);
    setSel(new Set());
    load();
  }, [load]);

  const groups: GroupOpt[] = useMemo(() => {
    const m = new Map<string, number>();
    for (const r of rows ?? []) if (r.group_name) m.set(r.group_name, (m.get(r.group_name) ?? 0) + 1);
    return [...m].map(([name, count]) => ({ name, count }));
  }, [rows]);

  if (editing) {
    return <Editor kind={kind} row={editing.row} isNew={editing.isNew} groups={groups}
      onClose={(changed) => { setEditing(null); if (changed) load(); }} />;
  }

  const hasDefault = kind !== 'charms';
  const defKey = kind === 'cords' ? 'cord_default_price' : 'bead_default_price';
  const defPrice = hasDefault ? pricing?.[defKey] ?? 0 : 0;
  const gold = pricing?.gold_price ?? 0;
  const priceOf = (r: Row) => {
    if (kind === 'charms') {
      const v = charmGoldPrice(r.weight_chi, r.labor, gold);
      return v == null ? 'Chưa có giá' : formatVnd(v);
    }
    return r.price == null ? `${formatVnd(defPrice)} · mặc định` : `${formatVnd(r.price)} · riêng`;
  };

  const all = rows ?? [];
  const count = { all: all.length, on: all.filter((r) => !r.sold_out && !r.hidden).length, sold: all.filter((r) => r.sold_out).length, hidden: all.filter((r) => r.hidden).length };
  const chips: { id: Filter; label: string }[] = kind === 'cords'
    ? [{ id: 'all', label: 'Tất cả' }, { id: 'hidden', label: 'Đang ẩn' }]
    : [{ id: 'all', label: 'Tất cả' }, { id: 'on', label: 'Đang bán' }, { id: 'sold', label: 'Hết hàng' }, { id: 'hidden', label: 'Đang ẩn' }];

  const needle = q.trim().toLowerCase();
  const shown = all.filter((r) => {
    if (filter === 'on' && (r.sold_out || r.hidden)) return false;
    if (filter === 'sold' && !r.sold_out) return false;
    if (filter === 'hidden' && !r.hidden) return false;
    if (!needle) return true;
    return [r.code, k.title(r), r.group_name].some((s) => String(s ?? '').toLowerCase().includes(needle));
  });

  const toggle = (code: string) => setSel((s) => { const n = new Set(s); if (n.has(code)) n.delete(code); else n.add(code); return n; });
  const allShownSelected = shown.length > 0 && shown.every((r) => sel.has(r.code));
  const selectAll = () => setSel(allShownSelected ? new Set() : new Set(shown.map((r) => r.code)));
  const exitSelect = () => { setSelecting(false); setSel(new Set()); };

  // Thao tác hàng loạt trên các món đã chọn
  const bulk = async (patch: Row, label: string) => {
    const codes = [...sel];
    if (!codes.length) return;
    setBusy(true);
    const { error } = await db().from(k.table).update(patch).in('code', codes);
    setBusy(false);
    if (error) return toast(error.message);
    toast(`${label}: ${codes.length} ${k.noun}`);
    await load();
  };
  const bulkDelete = async () => {
    const codes = [...sel];
    if (!codes.length || !confirm(`Xoá hẳn ${codes.length} ${k.noun}? Không hoàn tác được.`)) return;
    setBusy(true);
    const { error } = await db().from(k.table).delete().in('code', codes);
    setBusy(false);
    if (error) return toast(error.message);
    toast(`Đã xoá ${codes.length} ${k.noun}`);
    exitSelect();
    load();
  };
  const selRows = all.filter((r) => sel.has(r.code));
  const anyOn = (key: string) => selRows.some((r) => !r[key]);

  return (
    <div className={`plist ${selecting ? 'selecting' : ''}`}>
      {hasDefault && (
        <button className="def-price" onClick={() => setSheet('default')} disabled={!pricing}>
          <span>Giá mặc định{kind === 'beads' ? ' (1 hạt)' : ''}<small>Áp cho mọi {k.noun} không có giá riêng</small></span>
          <b>{pricing ? formatVnd(defPrice) : '…'}</b><Icon name="edit" size={15} />
        </button>
      )}
      {kind === 'charms' && (
        <p className="a-note">Giá charm = trọng lượng (chỉ) × giá vàng {gold ? formatVnd(gold) : '(chưa nhập)'}/chỉ + tiền công. Giá vàng sửa ở tab Tiệm.</p>
      )}
      <div className="a-search">
        <Icon name="search" size={16} />
        <input placeholder="Tìm theo tên, mã, nhóm…" value={q} onChange={(e) => setQ(e.target.value)} />
        {q && <button aria-label="Xoá tìm" onClick={() => setQ('')}><Icon name="x" size={15} /></button>}
      </div>
      <div className="a-chips">
        {chips.map((c) => (
          <button key={c.id} className={filter === c.id ? 'on' : ''} onClick={() => setFilter(c.id)}>
            {c.label} <span>{count[c.id]}</span>
          </button>
        ))}
        <button className={`sel-toggle ${selecting ? 'on' : ''}`} onClick={() => (selecting ? exitSelect() : setSelecting(true))}>
          {selecting ? 'Xong' : 'Chọn'}
        </button>
      </div>

      {selecting && (
        <div className="sel-head">
          <span>Đã chọn {sel.size}</span>
          <button className="link" onClick={selectAll}>{allShownSelected ? 'Bỏ chọn' : `Chọn tất cả (${shown.length})`}</button>
        </div>
      )}

      {!rows ? <div className="a-loading"><span className="spinner" /></div> : (
        <div className="rows">
          {shown.map((r) => (
            <button key={r.code} className={`prow ${r.sold_out || r.hidden ? 'dim' : ''} ${sel.has(r.code) ? 'picked' : ''}`}
              onClick={() => (selecting ? toggle(r.code) : setEditing({ row: r, isNew: false }))}>
              {selecting && <span className={`ck ${sel.has(r.code) ? 'on' : ''}`}><Icon name="check" size={13} /></span>}
              <span className={`prow-ph ${kind === 'cords' ? 'strip' : ''}`} style={!r.image_url && r.hex ? { background: r.hex } : undefined}>
                {r.image_url && <img src={r.image_url} alt="" loading="lazy" />}
              </span>
              <span className="prow-meta">
                <b>{k.title(r)}</b>
                <span>{r.code}{r.group_name ? ` · ${r.group_name}` : ''}{kind === 'charms' && r.weight_chi ? ` · ${formatChi(r.weight_chi)}` : ''}</span>
                <span className="prow-price">{priceOf(r)}</span>
              </span>
              <span className="prow-tags">
                {r.sold_out && <span className="pill red">Hết hàng</span>}
                {r.hidden && <span className="pill">Ẩn</span>}
                {r.is_new && !r.sold_out && !r.hidden && <span className="pill rose">Mới</span>}
              </span>
            </button>
          ))}
          {!shown.length && <p className="a-empty">Không có {k.noun} nào</p>}
        </div>
      )}

      {selecting ? (
        <div className={`bulk-bar ${sel.size ? '' : 'off'}`}>
          {kind === 'charms' ? (
            <>
              <button disabled={busy} onClick={() => setSheet('weight')}>Đặt chỉ vàng</button>
              <button disabled={busy} onClick={() => setSheet('labor')}>Tiền công</button>
            </>
          ) : (
            <>
              <button disabled={busy} onClick={() => setSheet('price')}>Đặt giá riêng</button>
              <button disabled={busy} onClick={() => bulk({ price: null }, 'Về giá mặc định')}>Về mặc định</button>
            </>
          )}
          {kind !== 'cords' && <button disabled={busy} onClick={() => setSheet('group')}>Đổi nhóm</button>}
          {kind !== 'cords' && <button disabled={busy} onClick={() => bulk({ sold_out: anyOn('sold_out') }, anyOn('sold_out') ? 'Hết hàng' : 'Còn hàng')}>{anyOn('sold_out') ? 'Hết hàng' : 'Còn hàng'}</button>}
          <button disabled={busy} onClick={() => bulk({ hidden: anyOn('hidden') }, anyOn('hidden') ? 'Đã ẩn' : 'Đã hiện')}>{anyOn('hidden') ? 'Ẩn' : 'Hiện'}</button>
          {kind !== 'cords' && <button disabled={busy} onClick={() => bulk({ is_new: anyOn('is_new') }, anyOn('is_new') ? 'Gắn “Mới”' : 'Bỏ “Mới”')}>{anyOn('is_new') ? 'Gắn “Mới”' : 'Bỏ “Mới”'}</button>}
          <button disabled={busy} className="danger" onClick={bulkDelete}><Icon name="trash" size={14} />Xoá</button>
        </div>
      ) : (
        <button className="fab" onClick={() => setEditing({ row: { ...k.empty }, isNew: true })}>
          <Icon name="plus" size={18} />Thêm {k.noun}
        </button>
      )}

      {sheet === 'default' && (
        <NumberSheet title={`Giá mặc định ${k.noun}`} money initial={defPrice}
          onSubmit={async (n) => { if (await savePricing({ [defKey]: n })) toast('Đã lưu giá mặc định'); }} onClose={() => setSheet(null)} />
      )}
      {sheet === 'price' && (
        <NumberSheet title={`Giá riêng cho ${sel.size} ${k.noun}`} money onSubmit={(n) => bulk({ price: n }, 'Đã đặt giá')} onClose={() => setSheet(null)} />
      )}
      {sheet === 'weight' && (
        <NumberSheet title={`Trọng lượng cho ${sel.size} charm`} hint="Đơn vị: chỉ (vd 0.12)" onSubmit={(n) => bulk({ weight_chi: n || null }, 'Đã đặt chỉ vàng')} onClose={() => setSheet(null)} />
      )}
      {sheet === 'labor' && (
        <NumberSheet title={`Tiền công cho ${sel.size} charm`} money onSubmit={(n) => bulk({ labor: n }, 'Đã đặt tiền công')} onClose={() => setSheet(null)} />
      )}
      {sheet === 'group' && (
        <GroupPicker title={`Đổi nhóm ${sel.size} ${k.noun}`} options={groups} onPick={(g) => bulk({ group_name: g }, `Chuyển sang “${g}”`)} onClose={() => setSheet(null)} />
      )}
    </div>
  );
}
