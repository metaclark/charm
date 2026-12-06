import { useEffect, useState } from 'react';
import { Icon } from '../components/Icon';
import type { ShopRow } from '../data/db';
import type { ShopInfo } from '../types';
import { db, toast } from './api';

const KINDS: ShopInfo['links'][number]['kind'][] = ['tiktok', 'facebook', 'instagram', 'zalo'];
const LABEL = { tiktok: 'TikTok', facebook: 'Facebook', instagram: 'Instagram', zalo: 'Zalo' };

export function ShopPanel({ canEdit }: { canEdit: boolean }) {
  const [s, setS] = useState<ShopRow | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    db().from('shop').select('*').eq('id', 1).maybeSingle().then(({ data, error }) => {
      if (error) toast(error.message);
      setS((data as ShopRow) ?? { id: 1, name: 'Charm', address: '', map_url: null, links: [] });
    });
  }, []);

  if (!s) return <div className="a-loading"><span className="spinner" /></div>;
  const set = (p: Partial<ShopRow>) => setS({ ...s, ...p });
  const setLink = (i: number, p: Partial<ShopInfo['links'][number]>) => set({ links: s.links.map((l, j) => (j === i ? { ...l, ...p } : l)) });

  const save = async () => {
    if (!s.name.trim()) return toast('Nhập tên tiệm');
    setBusy(true);
    const links = s.links.filter((l) => l.url.trim()).map((l) => ({ kind: l.kind, url: l.url.trim() }));
    const { error } = await db().from('shop').upsert({ ...s, id: 1, name: s.name.trim(), address: s.address.trim(), map_url: s.map_url?.trim() || null, links });
    setBusy(false);
    toast(error ? error.message : 'Đã lưu thông tin tiệm');
  };

  return (
    <div className="panel">
      {!canEdit && <p className="a-note warn"><Icon name="alert" size={14} />Chỉ chủ tiệm sửa được phần này.</p>}
      <fieldset disabled={!canEdit} className="af-grid">
        <label className="af full"><span className="af-label">Tên tiệm *</span><input className="af-input" value={s.name} onChange={(e) => set({ name: e.target.value })} /></label>
        <label className="af full"><span className="af-label">Địa chỉ</span><input className="af-input" value={s.address} onChange={(e) => set({ address: e.target.value })} /></label>
        <label className="af full"><span className="af-label">Link Google Maps</span><input className="af-input" inputMode="url" value={s.map_url ?? ''} onChange={(e) => set({ map_url: e.target.value })} /></label>
        <div className="af full">
          <span className="af-label">Mạng xã hội</span>
          {s.links.map((l, i) => (
            <div key={i} className="link-row">
              <select className="af-input" value={l.kind} onChange={(e) => setLink(i, { kind: e.target.value as typeof l.kind })}>
                {KINDS.map((k) => <option key={k} value={k}>{LABEL[k]}</option>)}
              </select>
              <input className="af-input" inputMode="url" placeholder="https://…" value={l.url} onChange={(e) => setLink(i, { url: e.target.value })} />
              <button className="icon-btn ghost sm" aria-label="Bỏ link" onClick={() => set({ links: s.links.filter((_, j) => j !== i) })}><Icon name="x" size={15} /></button>
            </div>
          ))}
          {s.links.length < 4 && (
            <button className="link" onClick={() => set({ links: [...s.links, { kind: KINDS.find((k) => !s.links.some((l) => l.kind === k)) ?? 'tiktok', url: '' }] })}>
              <Icon name="plus" size={14} />Thêm link
            </button>
          )}
        </div>
      </fieldset>
      {canEdit && <button className="btn primary block" disabled={busy} onClick={save}><Icon name="check" size={17} />Lưu</button>}
      <p className="a-note">Thông tin này hiện ở đầu trang và trên ảnh khách lưu về.</p>
    </div>
  );
}
