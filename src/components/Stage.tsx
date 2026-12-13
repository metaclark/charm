import { useEffect, useRef, useState } from 'react';
import { useCart } from '../cart';
import { findItem, formatVnd, hasUnknown, mixTotal } from '../catalog';
import { addCurrentToCart } from '../lib/cartActions';
import { saveMixImage } from '../lib/exportImage';
import { shareMix } from '../lib/share';
import { useMix } from '../store';
import { useUi } from '../ui';
import { Bracelet } from './Bracelet';
import { Icon } from './Icon';

export function Stage() {
  const s = useMix();
  const items = useCart((c) => c.items);
  const confirm = useUi((u) => u.confirm);
  const openViewer = useUi((u) => u.openViewer);
  const scrollRef = useRef<HTMLDivElement>(null);
  const [view, setView] = useState({ l: 0, w: 1 });
  const onScroll = () => {
    const el = scrollRef.current;
    if (el) setView({ l: el.scrollLeft / el.scrollWidth, w: el.clientWidth / el.scrollWidth });
  };
  const charms = s.pieces.filter((p) => p.kind === 'charm').length;
  const beads = s.pieces.length - charms;
  const selIndex = s.pieces.findIndex((p) => p.id === s.selectedId);
  const selItem = selIndex >= 0 ? findItem(s.pieces[selIndex]) : undefined;
  const editIndex = s.editingId ? items.findIndex((i) => i.id === s.editingId) : -1;
  const empty = !s.pieces.length;
  // Dạng Tròn: thứ tự chạy theo chiều kim đồng hồ, ở đáy vòng là từ phải sang trái trên màn hình.
  // Nút trái/phải luôn đi theo hướng nhìn thấy.
  const L: -1 | 1 = s.view === 'round' ? 1 : -1;
  const Rt: -1 | 1 = L === 1 ? -1 : 1;
  const last = s.pieces.length - 1;
  const leftEnd = L === 1 ? selIndex === last : selIndex === 0;
  const rightEnd = L === 1 ? selIndex === 0 : selIndex === last;

  // Dạng Ngang: cuộn tới cụm charm (luôn nằm giữa dây)
  useEffect(() => {
    const el = scrollRef.current;
    if (s.view === 'flat' && el) {
      el.scrollTo({ left: (el.scrollWidth - el.clientWidth) / 2, behavior: 'smooth' });
      requestAnimationFrame(onScroll);
    }
  }, [s.view, s.pieces.length]);

  const clearAll = () => confirm({
    title: 'Xoá hết charm?',
    body: `Bỏ ${s.pieces.length} món khỏi vòng. Bạn vẫn có thể bấm Hoàn tác.`,
    ok: 'Xoá hết',
    onOk: s.clear,
  });
  const title = editIndex >= 0 ? `Vòng ${editIndex + 1}` : 'Mẫu vòng của bạn';

  return (
    <section className="stage" aria-label="Khu vực mix vòng">
      <div className="stage-top">
        <div className="seg" role="radiogroup">
          <button role="radio" aria-checked={s.view === 'round'} className={s.view === 'round' ? 'on' : ''} onClick={() => s.setView('round')}>Tròn</button>
          <button role="radio" aria-checked={s.view === 'flat'} className={s.view === 'flat' ? 'on' : ''} onClick={() => s.setView('flat')}>Ngang</button>
        </div>
        <label className="cord-check">
          <input type="checkbox" checked={!s.noCord} onChange={(e) => s.setNoCord(!e.target.checked)} />
          <span className="box"><Icon name="check" size={12} /></span>Có dây
        </label>
        <button className="chip push" onClick={s.randomize}><Icon name="shuffle" size={14} />Random</button>
        <button className="chip icon" onClick={openViewer} disabled={empty} aria-label="Xem toàn màn hình"><Icon name="expand" size={14} /></button>
      </div>

      <div className="canvas-wrap">
      <div className="canvas-btns left">
        <button onClick={s.undo} disabled={!s.past.length} aria-label="Hoàn tác"><Icon name="undo" size={15} /></button>
        <button onClick={s.redo} disabled={!s.future.length} aria-label="Làm lại"><Icon name="redo" size={15} /></button>
      </div>
      <div className={`stage-canvas ${s.view}`}>
        {s.view === 'flat'
          ? <>
              <div className="flat-scroll" ref={scrollRef} onScroll={onScroll}><Bracelet /></div>
              <div className="flat-track" aria-hidden><span style={{ left: `${view.l * 100}%`, width: `${view.w * 100}%` }} /></div>
            </>
          : <Bracelet />}
        <div className="stage-total" aria-live="polite">
          {!empty && <small>{charms} charm · {beads} hạt</small>}
          <b>{formatVnd(mixTotal(s))}{hasUnknown(s) && <em className="ask"> + Liên hệ</em>}</b>
          {empty && <small className="stage-empty">Chạm charm bên dưới để thêm vào vòng</small>}
        </div>
      </div>
      </div>

      {selItem ? (
        <div className="selbar">
          <div className="selbar-mid">
            <span className="selbar-name">{selItem.name}</span>
            <span className="selbar-hint">Món {selIndex + 1}/{s.pieces.length}</span>
          </div>
          <div className="selbar-row">
            <div className="btn-group" aria-label="Chọn món">
              <button className="tbtn" aria-label="Chọn món bên trái" disabled={leftEnd} onClick={() => s.step(L)}><Icon name="back" size={16} /></button>
              <button className="tbtn" aria-label="Chọn món bên phải" disabled={rightEnd} onClick={() => s.step(Rt)}><Icon name="next" size={16} /></button>
            </div>
            <div className="btn-group" aria-label="Dời món">
              <button className="tbtn" aria-label="Dời sang trái" disabled={leftEnd} onClick={() => s.shift(L)}><Icon name="moveL" size={16} /></button>
              <button className="tbtn" aria-label="Dời sang phải" disabled={rightEnd} onClick={() => s.shift(Rt)}><Icon name="moveR" size={16} /></button>
            </div>
            <button className="chip danger push" onClick={s.removeSelected}><Icon name="trash" size={14} />Bỏ</button>
          </div>
        </div>
      ) : (
        <div className="tools">
          <button className="tbtn" onClick={clearAll} disabled={empty} aria-label="Xoá hết"><Icon name="trash" size={16} /></button>
          <button className="tbtn" onClick={() => saveMixImage(s, title)} disabled={empty} aria-label="Lưu ảnh"><Icon name="download" size={16} /></button>
          <button className="tbtn" onClick={() => shareMix(s)} disabled={empty} aria-label="Chia sẻ link"><Icon name="share" size={16} /></button>
          <button className="add-pill" onClick={addCurrentToCart} disabled={empty}>
            <Icon name="bag" size={16} />{editIndex >= 0 ? 'Cập nhật' : 'Vào giỏ'}
          </button>
        </div>
      )}

      {editIndex >= 0 && (
        <div className="editbar">
          <span><Icon name="edit" size={13} /> Đang sửa Vòng {editIndex + 1} trong giỏ</span>
          <button className="chip" onClick={s.reset}>Huỷ sửa</button>
        </div>
      )}
    </section>
  );
}
