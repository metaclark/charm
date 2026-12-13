import { useEffect, useRef, useState } from 'react';
import { useCart } from '../cart';
import { formatVnd, hasUnknown, lineItems, mixTotal } from '../catalog';
import { useCatalog } from '../data/catalogStore';
import { useUi } from '../ui';
import { BraceletSvg } from './Bracelet';
import { Icon } from './Icon';

/** Màn đưa nhân viên: mỗi vòng một trang, vuốt ngang để chuyển. */
export function StaffView() {
  const { staffOpen, staffIndex, closeStaff } = useUi();
  const items = useCart((s) => s.items);
  const SHOP = useCatalog((s) => s.shop);
  const track = useRef<HTMLDivElement>(null);
  const [page, setPage] = useState(0);

  useEffect(() => {
    if (!staffOpen || !track.current) return;
    track.current.scrollTo({ left: staffIndex * track.current.clientWidth });
    setPage(staffIndex);
  }, [staffOpen, staffIndex]);

  if (!staffOpen || !items.length) return null;
  const grand = items.reduce((s, m) => s + mixTotal(m), 0);

  return (
    <div className="staff" role="dialog" aria-label="Đưa nhân viên xem">
      <div className="staff-top">
        <div>
          <div className="brand">{SHOP.name}</div>
          <div className="staff-sub">{items.length} vòng · tổng {formatVnd(grand)}{items.some(hasUnknown) && <span className="ask"> + Liên hệ</span>}</div>
        </div>
        <button className="icon-btn" aria-label="Đóng" onClick={closeStaff}><Icon name="x" /></button>
      </div>

      <div className="staff-track" ref={track}
        onScroll={(e) => setPage(Math.round(e.currentTarget.scrollLeft / e.currentTarget.clientWidth))}>
        {items.map((m, i) => (
          <section key={m.id} className="staff-page">
            <div className="staff-ring"><BraceletSvg cordCode={m.cordCode} noCord={m.noCord} pieces={m.pieces} /></div>
            <p className="staff-note">Thứ tự trên hình tính từ đỉnh vòng, theo chiều kim đồng hồ</p>
            <div className="staff-head"><b>Vòng {i + 1}</b><span>{m.pieces.length} món{m.noCord ? ' · không lấy dây' : ' + dây'}</span></div>
            <table className="staff-table">
              <tbody>
                {lineItems(m).map((l) => (
                  <tr key={l.code}>
                    <td className="code">{l.code}</td>
                    <td>{l.name}{l.qty > 1 && <span className="qty"> ×{l.qty}</span>}</td>
                    <td className="price">{l.unknown ? <span className="ask">Liên hệ</span> : formatVnd(l.total)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <div className="staff-total"><span>Tổng</span><b>{formatVnd(mixTotal(m))}{hasUnknown(m) && <em className="ask"> + Liên hệ</em>}</b></div>
          </section>
        ))}
      </div>

      {items.length > 1 && (
        <div className="dots">{items.map((m, i) => <span key={m.id} className={i === page ? 'on' : ''} />)}</div>
      )}
    </div>
  );
}
