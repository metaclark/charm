import { useMix } from '../store';
import { useUi } from '../ui';
import { Icon } from './Icon';

/** Bảng xem ảnh vừa tạo: lưu / chia sẻ, hoặc nhấn giữ ảnh để lưu vào Ảnh. */
export function ImagePreview() {
  const { preview, setPreview } = useUi();
  const showToast = useMix((s) => s.showToast);
  if (!preview) return null;
  const close = () => setPreview(null);

  const save = async () => {
    if (preview.status !== 'ready') return;
    const file = new File([preview.blob], preview.fileName, { type: 'image/png' });
    // Trên điện thoại: mở bảng chia sẻ để chọn "Lưu hình ảnh"
    if (navigator.canShare?.({ files: [file] })) {
      try {
        await navigator.share({ files: [file] });
        return;
      } catch (e) {
        if ((e as Error).name === 'AbortError') return;
      }
    }
    const a = document.createElement('a');
    a.href = preview.url;
    a.download = preview.fileName;
    a.click();
    showToast('Đã tải ảnh về máy');
  };

  return (
    <div className="overlay center" onClick={close}>
      <div className="preview" role="dialog" aria-label="Ảnh mẫu vòng" onClick={(e) => e.stopPropagation()}>
        <button className="icon-btn preview-close" aria-label="Đóng" onClick={close}><Icon name="x" /></button>
        {preview.status === 'loading' ? (
          <div className="preview-loading"><span className="spinner" />Đang tạo ảnh…</div>
        ) : (
          <>
            <img src={preview.url} alt="Ảnh mẫu vòng và danh sách món" />
            <p className="preview-hint">Nhấn giữ ảnh để lưu vào Ảnh, hoặc</p>
            <button className="btn primary block" onClick={save}><Icon name="download" size={17} />Lưu / chia sẻ ảnh</button>
          </>
        )}
      </div>
    </div>
  );
}
