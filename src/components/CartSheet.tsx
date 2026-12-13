import { useCart } from '../cart';
import { findCord, findItem, formatVnd, hasUnknown, mixTotal } from '../catalog';
import { saveMixImage } from '../lib/exportImage';
import { useMix } from '../store';
import { useUi } from '../ui';
import { BraceletSvg } from './Bracelet';
import { Icon } from './Icon';

export function CartSheet() {
  const { cartOpen, closeCart, openStaff, confirm } = useUi();
  const { items, remove } = useCart();
  const { load, editingId, reset, showToast } = useMix();
  if (!cartOpen) return null;
  const total = items.reduce((s, m) => s + mixTotal(m), 0);

  const edit = (id: string) => {
    const m = items.find((i) => i.id === id);
    if (!m) return;
    load(m, id);
    closeCart();
  };
  const del = (id: string, i: number) => confirm({
    title: `Xoá Vòng ${i + 1} khỏi giỏ?`,
    ok: 'Xoá',
    onOk: () => {
      remove(id);
      if (editingId === id) reset();
      showToast(`Đã xoá Vòng ${i + 1}`);
    },
  });

  return (
    <div className="overlay" onClick={closeCart}>
      <div className="bottom-sheet" role="dialog" aria-label="Giỏ" onClick={(e) => e.stopPropagation()}>
        <div className="grab" />
        <div className="sheet-head">
          <div>
            <h3>Giỏ của bạn</h3>
            <p className="sub">Lưu trên máy này · mang tới tiệm để mua</p>
          </div>
          <button className="icon-btn ghost" aria-label="Đóng" onClick={closeCart}><Icon name="x" /></button>
        </div>

        {!items.length ? (
          <div className="cart-empty">
            <Icon name="bag" size={34} />
            <p>Giỏ đang trống</p>
            <small>Mix vòng xong, bấm “Thêm vào giỏ” để lưu lại</small>
            <button className="btn primary" onClick={closeCart}>Mix vòng</button>
          </div>
        ) : (
          <>
            <div className="cart-list">
              {items.map((m, i) => {
                const cord = findCord(m.cordCode);
                const charms = m.pieces.filter((p) => p.kind === 'charm').length;
                return (
                  <div key={m.id} className={`cart-item ${editingId === m.id ? 'editing' : ''}`}>
                    <button className="cart-thumb" onClick={() => openStaff(i)} aria-label={`Xem Vòng ${i + 1}`}>
                      <BraceletSvg cordCode={m.cordCode} noCord={m.noCord} pieces={m.pieces} />
                    </button>
                    <div className="cart-meta">
                      <div className="cart-title"><b>Vòng {i + 1}</b><b>{formatVnd(mixTotal(m))}{hasUnknown(m) && <em className="ask"> + Liên hệ</em>}</b></div>
                      <span>{m.noCord ? 'Không lấy dây' : `Dây cước ${cord.colorName.toLowerCase()}`} · {charms} charm · {m.pieces.length - charms} hạt</span>
                      {(() => {
                        const gone = m.pieces.filter((p) => { const it = findItem(p); return !it || it.soldOut || it.hidden; }).length;
                        return gone > 0 && <span className="cart-warn"><Icon name="alert" size={12} />{gone} món đã hết hàng, bấm Sửa để đổi</span>;
                      })()}
                      <div className="cart-actions">
                        <button className="mini" onClick={() => edit(m.id)}><Icon name="edit" size={13} />Sửa</button>
                        <button className="mini" onClick={() => saveMixImage(m, `Vòng ${i + 1}`)}><Icon name="download" size={13} />Lưu ảnh</button>
                        <button className="mini danger" onClick={() => del(m.id, i)} aria-label={`Xoá Vòng ${i + 1}`}><Icon name="trash" size={13} /></button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
            <div className="cart-foot">
              <div className="cart-sum"><span>Tổng tạm tính · {items.length} vòng</span><b>{formatVnd(total)}{items.some(hasUnknown) && <em className="ask"> + Liên hệ</em>}</b></div>
              <button className="btn primary block" onClick={() => openStaff(0)}><Icon name="user" size={17} />Đưa nhân viên xem</button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
