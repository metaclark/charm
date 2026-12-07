/** Giá charm vàng = trọng lượng (chỉ) × giá vàng/chỉ + tiền công, làm tròn tới 1.000đ. */
export const charmGoldPrice = (weight: number | null | undefined, labor: number | null | undefined, gold: number) =>
  weight && gold ? Math.round((weight * gold + (labor || 0)) / 1000) * 1000 : null;

export const formatChi = (w: number) => `${+w.toFixed(3)} chỉ`;
