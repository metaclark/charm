import { create } from 'zustand';

export type Preview = { status: 'loading' } | { status: 'ready'; url: string; blob: Blob; fileName: string };
export type Ask = { title: string; body?: string; ok: string; onOk: () => void };

type Ui = {
  cartOpen: boolean;
  staffOpen: boolean;
  staffIndex: number;
  preview: Preview | null;
  ask: Ask | null;
  viewerOpen: boolean;
  openViewer: () => void;
  closeViewer: () => void;
  openCart: () => void;
  closeCart: () => void;
  openStaff: (i: number) => void;
  closeStaff: () => void;
  setPreview: (p: Preview | null) => void;
  confirm: (a: Ask) => void;
  closeAsk: () => void;
};

export const useUi = create<Ui>()((set) => ({
  cartOpen: false,
  staffOpen: false,
  staffIndex: 0,
  preview: null,
  ask: null,
  viewerOpen: false,
  openViewer: () => set({ viewerOpen: true }),
  closeViewer: () => set({ viewerOpen: false }),
  openCart: () => set({ cartOpen: true }),
  closeCart: () => set({ cartOpen: false }),
  openStaff: (staffIndex) => set({ staffOpen: true, staffIndex, cartOpen: false }),
  // Đóng màn nhân viên thì quay lại giỏ
  closeStaff: () => set({ staffOpen: false, cartOpen: true }),
  setPreview: (preview) =>
    set((s) => {
      if (s.preview?.status === 'ready' && s.preview !== preview) URL.revokeObjectURL(s.preview.url);
      return { preview };
    }),
  confirm: (ask) => set({ ask }),
  closeAsk: () => set({ ask: null }),
}));
