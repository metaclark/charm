import { shareUrl, type Mix } from '../catalog';
import { useMix } from '../store';

/** Chia sẻ link mở lại đúng mẫu vòng. Dùng bảng chia sẻ của điện thoại, không có thì chép link. */
export async function shareMix(m: Mix) {
  const toast = useMix.getState().showToast;
  if (!m.pieces.length) return toast('Chọn ít nhất 1 charm hoặc hạt');
  const url = shareUrl(m);
  if (navigator.share) {
    try {
      await navigator.share({ title: 'Mẫu vòng của mình', url });
      return;
    } catch (e) {
      if ((e as Error).name === 'AbortError') return;
    }
  }
  try {
    await navigator.clipboard.writeText(url);
    toast('Đã chép link mẫu vòng');
  } catch {
    window.prompt('Chép link mẫu vòng:', url);
  }
}
