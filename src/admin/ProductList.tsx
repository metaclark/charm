import { useCallback, useEffect, useMemo, useState } from 'react';
import { formatVnd } from '../catalog';
import { Icon } from '../components/Icon';
import { db, toast } from './api';
import { Editor } from './Editor';
import { KINDS, type KindId, type Row } from './kinds';

type Filter = 'all' | 'on' | 'sold' | 'hidden';

export function ProductList({ kind }: { kind: KindId }) {
  const k = KINDS[kind];
  const [rows, setRows] = useState<Row[] | null>(null);
  const [q, setQ] = useState('');
  const [filter, setFilter] = useState<Filter>('all');
  const [editing, setEditing] = useState<{ row: Row; isNew: boolean } | null>(null);

  const load = useCallback(async () => {
    const { data, error } = await db().from(k.table).select('*').order('sort').order('code');
    if (error) return toast(error.message);
    setRows(data ?? []);
  }, [k.table]);

  useEffect(() => {
    setRows(null);
    setQ('');
    setFilter('all');
    load();
  }, [load]);

  const groups = useMemo(() => [...new Set((rows ?? []).map((r) => r.group_name).filter(Boolean))] as string[], [rows]);

  if (editing) {
    return <Editor kind={kind} row={editing.row} isNew={editing.isNew} groups={groups}
      onClose={(changed) => { setEditing(null); if (changed) load(); }} />;
  }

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

  return (
    <div className="plist">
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
      </div>

      {!rows ? <div className="a-loading"><span className="spinner" /></div> : (
        <div className="rows">
          {shown.map((r) => (
            <button key={r.code} className={`prow ${r.sold_out || r.hidden ? 'dim' : ''}`} onClick={() => setEditing({ row: r, isNew: false })}>
              <span className={`prow-ph ${kind === 'cords' ? 'strip' : ''}`} style={!r.image_url && r.hex ? { background: r.hex } : undefined}>
                {r.image_url && <img src={r.image_url} alt="" loading="lazy" />}
              </span>
              <span className="prow-meta">
                <b>{k.title(r)}</b>
                <span>{r.code}{r.group_name ? ` · ${r.group_name}` : ''} · {formatVnd(r.price)}</span>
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

      <button className="fab" onClick={() => setEditing({ row: { ...k.empty }, isNew: true })}>
        <Icon name="plus" size={18} />Thêm {k.noun}
      </button>
    </div>
  );
}
