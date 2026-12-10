export type IconName =
  | 'bag' | 'download' | 'pin' | 'search' | 'undo' | 'redo' | 'shuffle' | 'trash' | 'x'
  | 'share' | 'edit' | 'user' | 'grip'
  | 'plus' | 'back' | 'next' | 'moveL' | 'moveR' | 'logout' | 'up' | 'down' | 'image' | 'store' | 'alert' | 'check'
  | 'tiktok' | 'instagram' | 'facebook' | 'zalo'
  | 'list' | 'grid' | 'sort' | 'expand' | 'minus';

const paths: Record<IconName, JSX.Element> = {
  bag: <><circle cx="9.5" cy="19.5" r="1.5" /><circle cx="17" cy="19.5" r="1.5" /><path d="M3 4h2.2l2.4 11.2h10.6L20.4 7.5H6.4" /></>,
  next: <path d="M9 5l7 7-7 7" />,
  moveL: <><path d="M20 12H5M10 7l-5 5 5 5" /></>,
  moveR: <><path d="M4 12h15M14 7l5 5-5 5" /></>,
  download: <path d="M12 4v11M7 10l5 5 5-5M5 20h14" />,
  pin: <><path d="M12 21s7-6 7-12a7 7 0 0 0-14 0c0 6 7 12 7 12z" /><circle cx="12" cy="9" r="2.5" /></>,
  search: <><circle cx="11" cy="11" r="6" /><path d="M20 20l-4-4" /></>,
  undo: <><path d="M9 14L4 9l5-5" /><path d="M4 9h10a6 6 0 0 1 0 12h-3" /></>,
  redo: <><path d="M15 14l5-5-5-5" /><path d="M20 9H10a6 6 0 0 0 0 12h3" /></>,
  shuffle: <path d="M16 4h4v4M4 20L20 4M20 16v4h-4M14 14l6 6M4 4l5 5" />,
  trash: <path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3" />,
  x: <path d="M6 6l12 12M18 6L6 18" />,
  share: <><circle cx="6" cy="12" r="2.5" /><circle cx="18" cy="6" r="2.5" /><circle cx="18" cy="18" r="2.5" /><path d="M8.2 10.9l7.6-3.8M8.2 13.1l7.6 3.8" /></>,
  edit: <path d="M4 20h4L19 9l-4-4L4 16zM13 7l4 4" />,
  user: <><circle cx="12" cy="8" r="3.5" /><path d="M5 20a7 7 0 0 1 14 0" /></>,
  grip: <path d="M9 6h.01M15 6h.01M9 12h.01M15 12h.01M9 18h.01M15 18h.01" />,
  plus: <path d="M12 5v14M5 12h14" />,
  back: <path d="M15 5l-7 7 7 7" />,
  logout: <><path d="M15 4h3a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-3" /><path d="M10 8l-4 4 4 4M6 12h10" /></>,
  up: <path d="M6 15l6-6 6 6" />,
  down: <path d="M6 9l6 6 6-6" />,
  image: <><rect x="4" y="5" width="16" height="14" rx="3" /><circle cx="9" cy="10" r="1.6" /><path d="M20 16l-5-5-8 8" /></>,
  store: <><path d="M4 9l1.5-5h13L20 9" /><path d="M4 9a2.7 2.7 0 0 0 5.3 0 2.7 2.7 0 0 0 5.4 0 2.7 2.7 0 0 0 5.3 0" /><path d="M5 11v9h14v-9M10 20v-5h4v5" /></>,
  alert: <><path d="M12 4l9 16H3z" /><path d="M12 10v4M12 17h.01" /></>,
  check: <path d="M5 12l5 5 9-10" />,
  list: <path d="M9 6h11M9 12h11M9 18h11M4.5 6h.01M4.5 12h.01M4.5 18h.01" />,
  grid: <><rect x="4" y="4" width="7" height="7" rx="2" /><rect x="13" y="4" width="7" height="7" rx="2" /><rect x="4" y="13" width="7" height="7" rx="2" /><rect x="13" y="13" width="7" height="7" rx="2" /></>,
  sort: <path d="M8 4v16M4 8l4-4 4 4M16 20V4M12 16l4 4 4-4" />,
  expand: <path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5" />,
  minus: <path d="M5 12h14" />,
  tiktok: <path d="M14 3v11a3.5 3.5 0 1 1-3.5-3.5M14 3c.5 2.5 2.3 4 5 4" />,
  instagram: <><rect x="4" y="4" width="16" height="16" rx="5" /><circle cx="12" cy="12" r="3.5" /><circle cx="17" cy="7" r=".6" /></>,
  facebook: <path d="M14 21v-8h3l.5-3.5H14V7.5c0-1 .4-1.6 1.7-1.6H17.6V3a20 20 0 0 0-2.7-.2C12.3 2.8 10.6 4.4 10.6 7v2.5H8V13h2.6v8" />,
  zalo: <><path d="M4 12a8 7 0 1 1 4 6l-4 1.5 1.3-3.3A6.8 6.8 0 0 1 4 12z" /><path d="M9 10h4l-4 4h4" /></>,
};

export function Icon({ name, size = 18 }: { name: IconName; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8}
      strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      {paths[name]}
    </svg>
  );
}
