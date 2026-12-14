import { useState } from 'react';
import { Icon } from '../components/Icon';
import { fold, makeMatcher } from '../lib/search';

export type GroupOpt = { name: string; count: number };

/** Bảng chọn nhóm có ô tìm; gõ tên chưa có thì tạo nhóm mới. */
export function GroupPicker({ value, options, title = 'Chọn nhóm', onPick, onClose }: {
  value?: string; options: GroupOpt[]; title?: string; onPick: (name: string) => void; onClose: () => void;
}) {
  const [q, setQ] = useState('');
  const needle = q.trim();
  const match = makeMatcher(q);
  const shown = options.filter((o) => !match || match(o.name));
  // Trùng tên bỏ qua dấu ("con giap" = "Con giáp") thì dùng nhóm có sẵn, không tạo nhóm mới
  const exactOpt = needle ? options.find((o) => fold(o.name) === fold(needle)) : undefined;
  const exact = !!exactOpt;
  const pick = (n: string) => { onPick(n); onClose(); };
  return (
    <div className="overlay" onClick={onClose}>
      <div className="bottom-sheet gsel-sheet" onClick={(e) => e.stopPropagation()}>
        <div className="grab" />
        <div className="sheet-head"><h3>{title}</h3><button className="icon-btn ghost" aria-label="Đóng" onClick={onClose}><Icon name="x" /></button></div>
        <div className="a-search gsel-search">
          <Icon name="search" size={16} />
          <input autoFocus placeholder="Tìm hoặc gõ tên nhóm mới" value={q} onChange={(e) => setQ(e.target.value)}
            onKeyDown={(e) => { if (e.key === 'Enter' && needle) pick(exactOpt?.name ?? q.trim()); }} />
        </div>
        <div className="gsel-list">
          {shown.map((o) => (
            <button key={o.name} className={o.name === value ? 'on' : ''} onClick={() => pick(o.name)}>
              <b>{o.name}</b><span>{o.count} món</span>{o.name === value && <Icon name="check" size={16} />}
            </button>
          ))}
          {needle && !exact && (
            <button className="gsel-new" onClick={() => pick(q.trim())}><Icon name="plus" size={15} />Tạo nhóm “{q.trim()}”</button>
          )}
          {!shown.length && !needle && <p className="a-empty">Chưa có nhóm nào</p>}
        </div>
      </div>
    </div>
  );
}

/** Ô chọn nhóm trong màn sửa. */
export function GroupSelect({ value, options, onChange }: { value: string; options: GroupOpt[]; onChange: (v: string) => void }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" className="af-input gsel-btn" onClick={() => setOpen(true)}>
        <span className={value ? '' : 'ph'}>{value || 'Chọn nhóm'}</span><Icon name="down" size={16} />
      </button>
      {open && <GroupPicker value={value} options={options} onPick={onChange} onClose={() => setOpen(false)} />}
    </>
  );
}
