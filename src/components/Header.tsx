import { useCart } from '../cart';
import { useCatalog } from '../data/catalogStore';
import { useUi } from '../ui';
import { Icon } from './Icon';

export function Header() {
  const SHOP = useCatalog((s) => s.shop);
  const count = useCart((s) => s.items.length);
  const openCart = useUi((s) => s.openCart);
  return (
    <header className="header">
      <div className="brand-wrap">
        <div className="brand">{SHOP.name}</div>
        <a className="shop-addr" href={SHOP.mapUrl} target="_blank" rel="noreferrer">
          <Icon name="pin" size={12} />
          <span>{SHOP.address}</span>
        </a>
      </div>
      <div className="header-actions">
        {SHOP.links.map((l) => (
          <a key={l.kind} className="icon-btn ghost" href={l.url} target="_blank" rel="noreferrer" aria-label={l.kind}>
            <Icon name={l.kind} size={17} />
          </a>
        ))}
        <button className="icon-btn" aria-label={count ? `Giỏ, ${count} vòng` : 'Giỏ trống'} onClick={openCart}>
          <Icon name="bag" />
          {count > 0 && <span key={count} className="badge">{count}</span>}
        </button>
      </div>
    </header>
  );
}
