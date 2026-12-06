import { useCart } from '../cart';
import { findCord } from '../catalog';
import { useMix } from '../store';

/** Lưu vòng đang mix vào giỏ (hoặc cập nhật vòng đang sửa), rồi trở về vòng trống. */
export function addCurrentToCart() {
  const mix = useMix.getState();
  const cart = useCart.getState();
  if (!mix.pieces.length) return mix.showToast('Chọn ít nhất 1 charm hoặc hạt');
  const m = { cordCode: findCord(mix.cordCode).code, noCord: mix.noCord, pieces: mix.pieces };
  const editIndex = mix.editingId ? cart.items.findIndex((i) => i.id === mix.editingId) : -1;
  if (mix.editingId && cart.update(mix.editingId, m)) {
    mix.showToast(`Đã cập nhật Vòng ${editIndex + 1}`);
  } else {
    cart.add(m);
    mix.showToast(`Đã thêm Vòng ${cart.items.length + 1} vào giỏ`);
  }
  mix.reset();
}
