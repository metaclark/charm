import { useEffect, useRef } from 'react';
import { decodeMix, findItem } from './catalog';
import { CartSheet } from './components/CartSheet';
import { Catalog } from './components/Catalog';
import { ConfirmDialog } from './components/ConfirmDialog';
import { Header } from './components/Header';
import { Icon } from './components/Icon';
import { ImagePreview } from './components/ImagePreview';
import { Stage } from './components/Stage';
import { StaffView } from './components/StaffView';
import { Viewer } from './components/Viewer';
import { useCatalog } from './data/catalogStore';
import { useMix } from './store';

export default function App() {
  const mix = useMix();
  const cat = useCatalog();
  const linkDone = useRef(false);

  // Chiều cao app = vùng nhìn thấy thật (Safari co giãn thanh công cụ, bàn phím mở)
  useEffect(() => {
    const vv = window.visualViewport;
    const fit = () => {
      document.documentElement.style.setProperty('--app-h', `${Math.round(vv ? vv.height : window.innerHeight)}px`);
      window.scrollTo(0, 0);
    };
    fit();
    vv?.addEventListener('resize', fit);
    window.addEventListener('resize', fit);
    return () => { vv?.removeEventListener('resize', fit); window.removeEventListener('resize', fit); };
  }, []);

  // Tải danh mục, và tải lại mỗi khi khách quay lại app
  useEffect(() => {
    useCatalog.getState().load();
    const onVis = () => document.visibilityState === 'visible' && useCatalog.getState().load();
    document.addEventListener('visibilitychange', onVis);
    return () => document.removeEventListener('visibilitychange', onVis);
  }, []);

  // Mã cũ (trước khi đổi sang V-/C-/H-) → mã mới; dây không còn bán → dây đầu tiên
  useEffect(() => {
    if (cat.status !== 'ready') return;
    if (!cat.cords.some((c) => c.code === mix.cordCode && !c.hidden)) {
      const cord = cat.cords.find((c) => !c.hidden && mix.cordCode && c.legacyCode === mix.cordCode) ?? cat.cords.find((c) => !c.hidden);
      if (cord) useMix.setState({ cordCode: cord.code });
    }
    const { pieces } = useMix.getState();
    if (pieces.some((p) => { const it = findItem(p); return it && it.code !== p.code; })) {
      useMix.setState({ pieces: pieces.map((p) => { const it = findItem(p); return it ? { ...p, code: it.code } : p; }) });
    }
  }, [cat.status, cat.cords, cat.charms, cat.beads, mix.cordCode]);

  // Mở link chia sẻ ?m=...: nạp đúng mẫu vòng rồi xoá tham số khỏi thanh địa chỉ
  useEffect(() => {
    if (cat.status !== 'ready' || linkDone.current) return;
    linkDone.current = true;
    const code = new URLSearchParams(location.search).get('m');
    if (!code) return;
    history.replaceState(null, '', location.pathname);
    const m = decodeMix(code);
    if (!m) return mix.showToast('Link mẫu vòng không còn dùng được');
    mix.load(m, null);
    mix.showToast('Đã mở mẫu vòng được chia sẻ');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cat.status]);

  if (cat.status !== 'ready' || !cat.cords.length) {
    return (
      <div className="app boot">
        {cat.status === 'loading' && <span className="spinner" />}
        {cat.status === 'error' && (
          <>
            <Icon name="alert" size={28} />
            <p>Không tải được danh mục</p>
            <button className="btn primary" onClick={() => cat.load()}>Thử lại</button>
          </>
        )}
        {cat.status === 'ready' && <p>Tiệm chưa có sản phẩm</p>}
      </div>
    );
  }

  return (
    <div className="app">
      <Header />
      <Stage />
      <Catalog />
      <CartSheet />
      <StaffView />
      <Viewer />
      <ImagePreview />
      <ConfirmDialog />
      {mix.toast && <div className="toast" role="status">{mix.toast}</div>}
    </div>
  );
}
