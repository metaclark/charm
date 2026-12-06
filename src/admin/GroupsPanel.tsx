import { useCallback, useEffect, useState } from 'react';
import { Icon } from '../components/Icon';
import { db, toast } from './api';

type G = { name: string; count: number };

/** Đổi tên và sắp thứ tự nhóm hiện cho khách. */
export function GroupsPanel() {
  const [kind, setKind] = useState<'charm' | 'bead'>('charm');
  const [list, setList] = useState<G[] | null>(null);
  const table = kind === 'charm' ? 'charms' : 'beads';

  const load = useCallback(async () => {
    setList(null);
    const [g, p] = await Promise.all([
      db().from('groups').select('name, sort').eq('kind', kind).order('sort').order('id'),
      db().from(table).select('group_name'),
    ]);
    if (g.error || p.error) return toast((g.error ?? p.error)!.message);
    const counts = new Map<string, number>();
    for (const r of p.data ?? []) counts.set(r.group_name, (counts.get(r.group_name) ?? 0) + 1);
    const ordered = (g.data ?? []).map((r) => r.name as string);
    const names = [...ordered, ...[...counts.keys()].filter((n) => !ordered.includes(n))];
    setList(names.map((name) => ({ name, count: counts.get(name) ?? 0 })));
  }, [kind, table]);

  useEffect(() => { load(); }, [load]);

  const saveOrder = async (next: G[]) => {
    setList(next);
    const { error } = await db().from('groups').upsert(next.map((g, i) => ({ kind, name: g.name, sort: i })), { onConflict: 'kind,name' });
    if (error) toast(error.message);
  };

  const move = (i: number, dir: -1 | 1) => {
    if (!list) return;
    const j = i + dir;
    if (j < 0 || j >= list.length) return;
    const next = [...list];
    [next[i], next[j]] = [next[j], next[i]];
    saveOrder(next);
  };

  const rename = async (g: G) => {
    const name = prompt(`Tên mới cho nhóm “${g.name}”`, g.name)?.trim();
    if (!name || name === g.name) return;
    if (list?.some((x) => x.name === name)) return toast(`Đã có nhóm “${name}”`);
    const up = await db().from(table).update({ group_name: name }).eq('group_name', g.name);
    if (up.error) return toast(up.error.message);
    await db().from('groups').delete().eq('kind', kind).eq('name', g.name);
    const next = (list ?? []).map((x) => (x.name === g.name ? { ...x, name } : x));
    await saveOrder(next);
    toast(`Đã đổi thành “${name}”`);
  };

  const remove = async (g: G) => {
    if (!confirm(`Xoá nhóm trống “${g.name}”?`)) return;
    const { error } = await db().from('groups').delete().eq('kind', kind).eq('name', g.name);
    if (error) return toast(error.message);
    setList((l) => (l ?? []).filter((x) => x.name !== g.name));
  };

  return (
    <div className="panel">
      <div className="a-seg">
        <button className={kind === 'charm' ? 'on' : ''} onClick={() => setKind('charm')}>Nhóm charm</button>
        <button className={kind === 'bead' ? 'on' : ''} onClick={() => setKind('bead')}>Nhóm hạt</button>
      </div>
      <p className="a-note">Khách thấy các nhóm theo thứ tự này. Nhóm mới tự có khi bạn nhập tên nhóm lúc thêm sản phẩm.</p>
      {!list ? <div className="a-loading"><span className="spinner" /></div> : (
        <div className="rows">
          {list.map((g, i) => (
            <div key={g.name} className="grow">
              <span className="grow-idx">{i + 1}</span>
              <button className="grow-name" onClick={() => rename(g)}>
                <b>{g.name}</b><span>{g.count} món · chạm để đổi tên</span>
              </button>
              {g.count === 0 && <button className="icon-btn ghost sm" aria-label="Xoá nhóm" onClick={() => remove(g)}><Icon name="trash" size={15} /></button>}
              <button className="icon-btn ghost sm" aria-label="Lên" disabled={i === 0} onClick={() => move(i, -1)}><Icon name="up" size={17} /></button>
              <button className="icon-btn ghost sm" aria-label="Xuống" disabled={i === list.length - 1} onClick={() => move(i, 1)}><Icon name="down" size={17} /></button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
