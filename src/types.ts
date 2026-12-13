export type Cord = {
  code: string;
  /** Mã cũ trước khi đổi sang C-/H-/V- (giỏ hàng, link chia sẻ cũ vẫn tra được) */
  legacyCode?: string;
  name: string;
  clasp: string;
  colorName: string;
  hex: string;
  price: number;
  /** Độ dày dây (mm) */
  mm?: number;
  /** Dải hình dây nằm ngang, lặp dọc theo vòng */
  imageUrl?: string;
  imageRightUrl?: string;
  hidden?: boolean;
};

/** Điểm gắn lên dây, theo tỉ lệ khung hình (0..1); rot: độ nghiêng của dây qua lỗ xỏ (độ). */
export type Anchor = { x: number; y: number; rot: number };

export type Charm = {
  code: string;
  /** Mã cũ trước khi đổi sang C-/H-/V- (giỏ hàng, link chia sẻ cũ vẫn tra được) */
  legacyCode?: string;
  name: string;
  group: string;
  price: number;
  widthMm: number;
  /** Màu tạm khi chưa có hình */
  color: string;
  imageUrl?: string;
  ringImageUrl?: string;
  /** Trọng lượng vàng (chỉ) và tiền công; giá tính theo giá vàng */
  weightChi?: number;
  labor?: number;
  /** Chưa tính được giá (chưa nhập chỉ hoặc chưa có giá vàng) */
  noPrice?: boolean;
  /** Charm treo: thả ra ngoài vòng */
  hanging?: boolean;
  /** Điểm gắn đã chỉnh; không có thì dùng mặc định */
  anchor?: Anchor;
  /** Ngày thêm (ISO) */
  createdAt?: string;
  isNew?: boolean;
  soldOut?: boolean;
  hidden?: boolean;
};

export type Bead = {
  code: string;
  /** Mã cũ trước khi đổi sang C-/H-/V- (giỏ hàng, link chia sẻ cũ vẫn tra được) */
  legacyCode?: string;
  name: string;
  group: string;
  price: number;
  widthMm: number;
  heightMm?: number;
  color: string;
  imageUrl?: string;
  ringImageUrl?: string;
  createdAt?: string;
  isNew?: boolean;
  soldOut?: boolean;
  hidden?: boolean;
};

export type ShopInfo = {
  name: string;
  address: string;
  mapUrl?: string;
  links: { kind: 'tiktok' | 'facebook' | 'instagram' | 'zalo'; url: string }[];
};

export type CatalogTab = 'vong' | 'charm' | 'hat';
