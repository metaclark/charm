// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type Row = Record<string, any>;

export type FieldType = 'text' | 'number' | 'color' | 'image' | 'strip' | 'toggle' | 'group' | 'price' | 'goldcalc';
export type Field = { key: string; label: string; type: FieldType; required?: boolean; hint?: string; half?: boolean };
export type KindId = 'cords' | 'charms' | 'beads';

export type Kind = {
  table: KindId;
  /** Tiền tố mã tự động: V-1, C-1, H-1 */
  prefix: string;
  noun: string;
  groupKind?: 'charm' | 'bead';
  fields: Field[];
  title: (r: Row) => string;
  empty: Row;
};

const stock: Field[] = [
  { key: 'is_new', label: 'Nhãn “Mới”', type: 'toggle' },
  { key: 'sold_out', label: 'Hết hàng', type: 'toggle', hint: 'Ẩn khỏi trang khách cho tới khi tắt' },
  { key: 'hidden', label: 'Ẩn khỏi trang khách', type: 'toggle' },
];

export const KINDS: Record<KindId, Kind> = {
  cords: {
    table: 'cords',
    prefix: 'V',
    noun: 'dây',
    title: (r) => r.color_name,
    empty: { code: '', clasp: 'Khoá nhấn', color_name: '', hex: '#cccccc', price: null, mm: 2, image_url: null, hidden: false },
    fields: [
      { key: 'code', label: 'Mã', type: 'text', required: true, half: true },
      { key: 'color_name', label: 'Tên màu', type: 'text', required: true, half: true },
      { key: 'hex', label: 'Màu thay hình', type: 'color', half: true },
      { key: 'mm', label: 'Dày (mm)', type: 'number', half: true },
      { key: 'price', label: 'Giá', type: 'price' },
      { key: 'image_url', label: 'Hình dải dây', type: 'strip', hint: 'Ảnh nằm ngang, nền trong suốt; được lặp dọc theo vòng' },
      { key: 'hidden', label: 'Ẩn khỏi trang khách', type: 'toggle' },
    ],
  },
  charms: {
    table: 'charms',
    prefix: 'C',
    noun: 'charm',
    groupKind: 'charm',
    title: (r) => r.name,
    empty: { code: '', name: '', group_name: '', price: 0, weight_chi: null, labor: 0, width_mm: 15, image_url: null, ring_image_url: null, hanging: false, is_new: true, sold_out: false, hidden: false },
    fields: [
      { key: 'image_url', label: 'Hình', type: 'image', hint: 'Nền trong suốt, chụp thẳng mặt' },
      { key: 'code', label: 'Mã', type: 'text', required: true, half: true },
      { key: 'group_name', label: 'Nhóm', type: 'group', required: true, half: true },
      { key: 'name', label: 'Tên', type: 'text', required: true },
      { key: 'weight_chi', label: 'Trọng lượng (chỉ)', type: 'number', half: true },
      { key: 'labor', label: 'Tiền công', type: 'number', half: true },
      { key: '_gold', label: 'Giá', type: 'goldcalc' },
      { key: 'width_mm', label: 'Rộng (mm)', type: 'number', half: true },
      { key: 'hanging', label: 'Charm treo', type: 'toggle', hint: 'Thả ra ngoài vòng thay vì xỏ trên dây' },
      ...stock,
      { key: 'ring_image_url', label: 'Hình trên vòng (tuỳ chọn)', type: 'image', hint: 'Dùng khi hình nhìn trên vòng khác hình bán' },
    ],
  },
  beads: {
    table: 'beads',
    prefix: 'H',
    noun: 'hạt',
    groupKind: 'bead',
    title: (r) => r.name,
    empty: { code: '', name: '', group_name: '', price: null, width_mm: 3, height_mm: 5, image_url: null, ring_image_url: null, is_new: true, sold_out: false, hidden: false },
    fields: [
      { key: 'image_url', label: 'Hình', type: 'image' },
      { key: 'code', label: 'Mã', type: 'text', required: true, half: true },
      { key: 'group_name', label: 'Nhóm', type: 'group', required: true, half: true },
      { key: 'name', label: 'Tên', type: 'text', required: true },
      { key: 'price', label: 'Giá (1 hạt)', type: 'price' },
      { key: 'width_mm', label: 'Rộng (mm)', type: 'number', half: true },
      { key: 'height_mm', label: 'Cao (mm)', type: 'number', half: true },
      ...stock,
      { key: 'ring_image_url', label: 'Hình trên vòng (tuỳ chọn)', type: 'image', hint: 'Hình đứng, nhìn ngang dây' },
    ],
  },
};

/** Mã tiếp theo theo tiền tố (lớn nhất + 1), ví dụ C-41. Mã tự đặt khác dạng thì bỏ qua. */
export function nextCode(prefix: string, codes: string[]) {
  const re = new RegExp(`^${prefix}-(\\d+)$`, 'i');
  const max = codes.reduce((m, c) => Math.max(m, Number(re.exec(c)?.[1] ?? 0)), 0);
  return `${prefix}-${max + 1}`;
}
