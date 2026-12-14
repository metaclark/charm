import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { formatVnd, groupsOf } from '../catalog';
import { formatChi } from '../lib/pricing';
import { makeMatcher } from '../lib/search';
import { useCatalog } from '../data/catalogStore';
import { useMix } from '../store';
import type { Bead, CatalogTab, Charm } from '../types';
import { CordThumb } from './CordThumb';
import { Icon } from './Icon';

const TABS: { id: CatalogTab; label: string }[] = [
  { id: 'vong', label: 'Vòng' },
  { id: 'charm', label: 'Charm' },
  { id: 'hat', label: 'Hạt' },
];

let measureCtx: CanvasRenderingContext2D | null = null;

/** Tên 1 dòng, tên dài cắt ở giữa theo độ rộng thật: "Con dê ô…ỏi vàng". */
function MidName({ name }: { name: string }) {
  const ref = useRef<HTMLSpanElement>(null);
  const [text, setText] = useState(name);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const fit = () => {
      const w = el.clientWidth;
      if (!w) return;
      const cs = getComputedStyle(el);
      measureCtx ??= document.createElement('canvas').getContext('2d');
      const ctx = measureCtx!;
      ctx.font = `${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
      if (ctx.measureText(name).width <= w) return setText(name);
      const build = (n: number) => name.slice(0, Math.ceil(n / 2)).trimEnd() + '…' + name.slice(name.length - Math.floor(n / 2)).trimStart();
      let lo = 0, hi = name.length - 1;
      while (lo < hi) {
        const mid = Math.ceil((lo + hi) / 2);
        if (ctx.measureText(build(mid)).width <= w) lo = mid; else hi = mid - 1;
      }
      setText(build(lo));
    };
    fit();
    document.fonts?.ready.then(fit);
    const ro = new ResizeObserver(fit);
    ro.observe(el);
    return () => ro.disconnect();
  }, [name]);
  return <span ref={ref} className="card-name" title={name}>{text}</span>;
}

function CordPanel() {
  const { cordCode, noCord, setCord, setNoCord } = useMix();
  const cords = useCatalog((s) => s.cords);
  const visible = cords.filter((c) => !c.hidden);
  // Mã dây trống / đã xoá: đang dùng dây đầu tiên
  const cur = visible.find((c) => c.code === cordCode || (cordCode && c.legacyCode === cordCode)) ?? visible[0];

  return (
    <div className="cord-panel">
      <div className="grid" role="radiogroup" aria-label="Chọn dây">
        <button role="radio" aria-checked={noCord} className={`card cord-card ${noCord ? 'on' : ''}`} onClick={() => setNoCord(true)}>
          {noCord && <span className="cord-ok"><Icon name="check" size={11} /></span>}
          <span className="card-ph"><CordThumb /></span>
          <span className="card-name">Không lấy dây</span>
          <span className="card-sub">Chỉ mua charm</span>
        </button>
        {visible.map((c) => {
          const on = !noCord && c.code === cur?.code;
          return (
            <button key={c.code} role="radio" aria-checked={on} className={`card cord-card ${on ? 'on' : ''}`} onClick={() => setCord(c.code)}
              aria-label={`Dây ${c.colorName.toLowerCase()}, ${formatVnd(c.price)}`}>
              {on && <span className="cord-ok"><Icon name="check" size={11} /></span>}
              <span className="card-ph"><CordThumb cord={c} /></span>
              <span className="card-name">Dây {c.colorName.toLowerCase()}</span>
              <span className="card-price">{formatVnd(c.price)}</span>
            </button>
          );
        })}
      </div>
      <p className="hint"><Icon name="user" size={13} />Không cần chọn độ dài: tới tiệm, nhân viên sẽ đo tay và làm vòng vừa với bạn.</p>
    </div>
  );
}

type Sort = 'pop' | 'new' | 'asc' | 'desc';
const SORTS: { id: Sort; label: string }[] = [
  { id: 'pop', label: 'Phổ biến' },
  { id: 'new', label: 'Mới nhất' },
  { id: 'asc', label: 'Giá thấp → cao' },
  { id: 'desc', label: 'Giá cao → thấp' },
];
const SORT_KEY = 'charm-sort-v1';

function ItemGrid({ items, kind, query }: { items: (Charm | Bead)[]; kind: 'charm' | 'bead'; query: string }) {
  const add = useMix((s) => s.add);
  const order = useCatalog((s) => s.groups[kind]);
  const gold = useCatalog((s) => s.gold);
  const [group, setGroup] = useState('Tất cả');
  const [sort, setSortRaw] = useState<Sort>(() => (localStorage.getItem(SORT_KEY) as Sort) || 'pop');
  const [menu, setMenu] = useState(false);
  const setSort = (s: Sort) => { setSortRaw(s); localStorage.setItem(SORT_KEY, s); setMenu(false); };
  const visible = useMemo(() => items.filter((i) => !i.hidden && !i.soldOut), [items]);
  const groups = useMemo(() => {
    const g = ['Tất cả'];
    if (visible.some((i) => i.isNew)) g.push('Mới');
    // Theo thứ tự nhóm trong Admin, nhóm chưa xếp thì để cuối; bỏ nhóm không có món
    const present = new Set(groupsOf(visible));
    const sorted = [...order.filter((n) => present.has(n)), ...[...present].filter((n) => !order.includes(n))];
    return [...g, ...sorted];
  }, [visible, order]);

  const q = query.trim().toLowerCase();
  const match = makeMatcher(query);
  const filtered = visible.filter((i) => {
    if (match) return match(i.name, i.code, i.group);
    if (group === 'Tất cả') return true;
    if (group === 'Mới') return i.isNew;
    return i.group === group;
  });
  // Sắp trong từng nhóm: giữ thứ tự nhóm, chỉ đổi thứ tự món bên trong
  const gIdx = new Map(groups.map((g, n) => [g, n]));
  const pos = new Map(visible.map((i, n) => [i.code, n]));
  const noPrice = (i: Charm | Bead) => 'noPrice' in i && !!i.noPrice;
  const cmp = (a: Charm | Bead, b: Charm | Bead) => {
    if (sort === 'new') {
      const d = (b.createdAt ?? '').localeCompare(a.createdAt ?? '');
      if (d) return d;
      return Number(!!b.isNew) - Number(!!a.isNew);
    }
    if (sort === 'asc' || sort === 'desc') {
      if (noPrice(a) !== noPrice(b)) return noPrice(a) ? 1 : -1;
      return sort === 'asc' ? a.price - b.price : b.price - a.price;
    }
    return 0;
  };
  const shown = sort === 'pop' ? filtered : [...filtered].sort((a, b) =>
    (gIdx.get(a.group) ?? 999) - (gIdx.get(b.group) ?? 999) || cmp(a, b) || pos.get(a.code)! - pos.get(b.code)!);

  return (
    <>
      <div className="grid-head">
        {kind === 'charm' && gold
          ? <p className="gold-line">Giá vàng hôm nay: <b>{formatVnd(gold.price)}</b>/chỉ{gold.updatedAt ? ` · ${new Date(gold.updatedAt).toLocaleDateString('vi-VN')}` : ''}</p>
          : <span />}
        <div className="sort-wrap">
          <button className={`sort-pill ${sort !== 'pop' ? 'on' : ''}`} onClick={() => setMenu(!menu)} aria-haspopup="menu" aria-expanded={menu}>
            <Icon name="sort" size={13} />{SORTS.find((s) => s.id === sort)!.label}
          </button>
          {menu && (
            <>
              <div className="sort-scrim" onClick={() => setMenu(false)} />
              <div className="sort-menu" role="menu">
                {SORTS.map((s) => (
                  <button key={s.id} role="menuitemradio" aria-checked={s.id === sort} className={s.id === sort ? 'on' : ''} onClick={() => setSort(s.id)}>
                    {s.label}{s.id === sort && <Icon name="check" size={14} />}
                  </button>
                ))}
              </div>
            </>
          )}
        </div>
      </div>
      {!q && (
        <nav className="groups" aria-label="Nhóm">
          {groups.map((g) => (
            <button key={g} className={`group ${g === group ? 'on' : ''}`} onClick={() => setGroup(g)}>{g}</button>
          ))}
        </nav>
      )}
      <div className="grid">
        {shown.map((i) => (
          <button key={i.code} className="card" onClick={() => add(kind, i.code)} aria-label={`Thêm ${i.name}, ${noPrice(i) ? 'giá liên hệ' : formatVnd(i.price)}`}>
            <span className="card-ph" style={{ background: i.imageUrl ? undefined : i.color }}>
              {i.imageUrl && <img src={i.imageUrl} alt="" loading="lazy" />}
            </span>
            {i.isNew && <span className="tag new">Mới</span>}
            <MidName name={i.name} />
            {/* Charm: chỉ hiện chỉ vàng; hạt: hiện giá */}
            {kind === 'charm'
              ? ('weightChi' in i && i.weightChi
                  ? <span className="card-price">{formatChi(i.weightChi)}</span>
                  : noPrice(i) ? <span className="card-price ask">Liên hệ</span> : null)
              : <span className="card-price">{formatVnd(i.price)}</span>}
          </button>
        ))}
        {!shown.length && <p className="empty">Không có món nào{q ? ` cho “${query}”` : ''}</p>}
      </div>
    </>
  );
}

export function Catalog() {
  const { tab, setTab } = useMix();
  const charms = useCatalog((s) => s.charms);
  const beads = useCatalog((s) => s.beads);
  const [searching, setSearching] = useState(false);
  const [query, setQuery] = useState('');
  const listTab = tab === 'hat' ? 'hat' : 'charm';
  // Đang tìm: thu gọn màn hình để kết quả không bị bàn phím che
  useEffect(() => {
    document.body.classList.toggle('is-searching', searching);
    return () => document.body.classList.remove('is-searching');
  }, [searching]);

  return (
    <section className="sheet" aria-label="Danh mục">
      <div className="tabs" role="tablist">
        {searching ? (
          <div className="search">
            <Icon name="search" size={16} />
            <input autoFocus placeholder={listTab === 'hat' ? 'Tìm hạt theo tên, mã…' : 'Tìm charm theo tên, mã…'}
              value={query} onChange={(e) => setQuery(e.target.value)} />
            <button className="icon-btn ghost sm" aria-label="Đóng tìm kiếm" onClick={() => { setSearching(false); setQuery(''); }}>
              <Icon name="x" size={16} />
            </button>
          </div>
        ) : (
          <>
            {TABS.map((t) => (
              <button key={t.id} role="tab" aria-selected={tab === t.id} className={`tab ${tab === t.id ? 'on' : ''}`} onClick={() => setTab(t.id)}>
                {t.label}
              </button>
            ))}
            <button className="icon-btn ghost sm push" aria-label="Tìm kiếm"
              onClick={() => { if (tab === 'vong') setTab('charm'); setSearching(true); }}>
              <Icon name="search" size={17} />
            </button>
          </>
        )}
      </div>
      <div className="sheet-body">
        {tab === 'vong' && !searching && <CordPanel />}
        {(tab !== 'vong' || searching) && (listTab === 'hat'
          ? <ItemGrid key="hat" items={beads} kind="bead" query={query} />
          : <ItemGrid key="charm" items={charms} kind="charm" query={query} />)}
      </div>
    </section>
  );
}
