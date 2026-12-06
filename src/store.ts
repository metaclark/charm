import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { CAPACITY_MM } from './data/sample';
import { useCatalog } from './data/catalogStore';
import { findItem, uid, usedMm, type Mix, type Piece, type PieceKind } from './catalog';
import type { CatalogTab } from './types';

type State = Mix & {
  noCord: boolean;
  view: 'round' | 'flat';
  tab: CatalogTab;
  selectedId: string | null;
  /** Đang sửa vòng nào trong giỏ */
  editingId: string | null;
  past: Mix[];
  future: Mix[];
  toast: string | null;
  setView: (v: 'round' | 'flat') => void;
  setTab: (t: CatalogTab) => void;
  setCord: (code: string) => void;
  setNoCord: (v: boolean) => void;
  add: (kind: PieceKind, code: string) => void;
  select: (id: string | null) => void;
  step: (dir: -1 | 1) => void;
  shift: (dir: -1 | 1) => void;
  removeSelected: () => void;
  move: (id: string, to: number) => void;
  clear: () => void;
  randomize: () => void;
  undo: () => void;
  redo: () => void;
  load: (m: Mix, editingId: string | null) => void;
  reset: () => void;
  showToast: (msg: string) => void;
};

const snap = (s: Mix): Mix => ({ cordCode: s.cordCode, noCord: !!s.noCord, pieces: s.pieces });

let toastTimer: ReturnType<typeof setTimeout> | undefined;

export const useMix = create<State>()(
  persist(
    (set, get) => {
      // Ghi lịch sử trước mỗi thay đổi để Hoàn tác / Làm lại
      const change = (next: Partial<Mix>) =>
        set((s) => ({ past: [...s.past.slice(-49), snap(s)], future: [], ...next }));

      return {
        cordCode: '',
        noCord: false,
        pieces: [],
        view: 'round',
        tab: 'charm',
        selectedId: null,
        editingId: null,
        past: [],
        future: [],
        toast: null,

        setView: (view) => set({ view }),
        setTab: (tab) => set({ tab }),
        setCord: (cordCode) => {
          const s = get();
          if (s.cordCode !== cordCode || s.noCord) change({ cordCode, noCord: false });
        },
        setNoCord: (v) => get().noCord !== v && change({ noCord: v }),

        add: (kind, code) => {
          const { pieces, selectedId } = get();
          const item = findItem({ kind, code });
          if (!item) return;
          if (item.soldOut) return get().showToast('Món này đang hết hàng');
          if (usedMm(pieces) + item.widthMm > CAPACITY_MM)
            return get().showToast('Vòng đã đầy, bỏ bớt món để thêm');
          const piece: Piece = { id: uid(), kind, code };
          // Đang chọn một món thì chèn ngay sau món đó
          const at = selectedId ? pieces.findIndex((p) => p.id === selectedId) + 1 : pieces.length;
          const next = [...pieces];
          next.splice(at > 0 ? at : pieces.length, 0, piece);
          change({ pieces: next });
          if (selectedId) set({ selectedId: piece.id });
        },

        select: (id) => set((s) => ({ selectedId: id && s.selectedId === id ? null : id })),

        step: (dir) => {
          const { pieces, selectedId } = get();
          const j = pieces.findIndex((p) => p.id === selectedId) + dir;
          if (j >= 0 && j < pieces.length) set({ selectedId: pieces[j].id });
        },

        // Dời món đang chọn sang trái / phải một bước
        shift: (dir) => {
          const { pieces, selectedId } = get();
          const i = pieces.findIndex((p) => p.id === selectedId);
          const j = i + dir;
          if (i < 0 || j < 0 || j >= pieces.length) return;
          const next = [...pieces];
          [next[i], next[j]] = [next[j], next[i]];
          change({ pieces: next });
        },

        removeSelected: () => {
          const { pieces, selectedId } = get();
          if (!selectedId) return;
          change({ pieces: pieces.filter((p) => p.id !== selectedId) });
          set({ selectedId: null });
        },

        move: (id, to) => {
          const { pieces } = get();
          const from = pieces.findIndex((p) => p.id === id);
          if (from < 0) return;
          const rest = pieces.filter((p) => p.id !== id);
          const idx = Math.max(0, Math.min(to, rest.length));
          if (idx === from) return;
          rest.splice(idx, 0, pieces[from]);
          change({ pieces: rest });
        },

        clear: () => {
          if (!get().pieces.length) return;
          change({ pieces: [] });
          set({ selectedId: null });
        },

        randomize: () => {
          const cat = useCatalog.getState();
          const charms = cat.charms.filter((c) => !c.soldOut && !c.hidden);
          const beads = cat.beads.filter((b) => !b.soldOut && !b.hidden);
          if (!charms.length || !beads.length) return;
          const pick = <T,>(a: T[]) => a[Math.floor(Math.random() * a.length)];
          const stop = pick(beads);
          const n = 2 + Math.floor(Math.random() * 3);
          // Hạt chặn kẹp hai bên mỗi charm
          const pieces: Piece[] = [{ id: uid(), kind: 'bead', code: stop.code }];
          for (let i = 0; i < n; i++) {
            pieces.push({ id: uid(), kind: 'charm', code: pick(charms).code });
            pieces.push({ id: uid(), kind: 'bead', code: stop.code });
          }
          while (usedMm(pieces) > CAPACITY_MM) pieces.splice(Math.floor(pieces.length / 2), 1);
          change({ pieces });
          set({ selectedId: null });
        },

        undo: () => {
          const { past } = get();
          if (!past.length) return;
          set((s) => ({ ...past[past.length - 1], past: past.slice(0, -1), future: [snap(s), ...s.future], selectedId: null }));
        },
        redo: () => {
          const { future } = get();
          if (!future.length) return;
          set((s) => ({ ...future[0], future: future.slice(1), past: [...s.past, snap(s)], selectedId: null }));
        },

        load: (m, editingId) => {
          change({ cordCode: m.cordCode, noCord: !!m.noCord, pieces: [...m.pieces] });
          set({ editingId, selectedId: null });
        },

        reset: () => set({ pieces: [], past: [], future: [], selectedId: null, editingId: null }),

        showToast: (toast) => {
          clearTimeout(toastTimer);
          set({ toast });
          toastTimer = setTimeout(() => set({ toast: null }), 2200);
        },
      };
    },
    {
      name: 'charm-mix-v3',
      partialize: (s) => ({ cordCode: s.cordCode, noCord: s.noCord, pieces: s.pieces, view: s.view, editingId: s.editingId }),
    },
  ),
);
