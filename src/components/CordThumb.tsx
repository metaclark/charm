import { useId } from 'react';
import type { Cord } from '../types';

// Ảnh thẻ dây: 1/4 vòng (tâm ở góc dưới trái), khoá nhấn ở giữa cung. Toạ độ trong khung 100×100.
const CX = 8, CY = 92, R = 74, H = 7;
const ARC = `M ${CX} ${CY - R} A ${R} ${R} 0 0 1 ${CX + R} ${CY}`;

/** cord = undefined: "Không lấy dây" (cung nét đứt). */
export function CordThumb({ cord }: { cord?: Cord }) {
  const pre = useId().replace(/:/g, '');
  if (!cord) {
    return (
      <svg viewBox="0 0 100 100" aria-hidden>
        <path d={ARC} fill="none" stroke="#d9ccc8" strokeWidth={1.6} strokeDasharray="3 5" strokeLinecap="round" />
      </svg>
    );
  }
  // Ghép các mảnh cắt từ dải hình dây, xoay theo tiếp tuyến (giống vòng tròn trên khung vòng)
  const len = (Math.PI / 2) * R;
  const n = Math.ceil(len / (H * 0.9));
  const seg = len / n;
  const vw = (30 * seg) / H;
  const tiles = cord.imageUrl ? Array.from({ length: n }, (_, i) => {
    const a = -Math.PI / 2 + (Math.PI / 2) * ((i + 0.5) / n);
    const off = (i * vw) % (280 - vw);
    return (
      <g key={i} transform={`translate(${CX + R * Math.cos(a)} ${CY + R * Math.sin(a)}) rotate(${(a * 180) / Math.PI + 90})`}>
        <svg x={-seg / 2 - 0.3} y={-H / 2} width={seg + 0.6} height={H} viewBox={`${off} 0 ${vw} 30`} preserveAspectRatio="none">
          <image href={cord.imageUrl} width={290} height={30} preserveAspectRatio="none" />
        </svg>
      </g>
    );
  }) : null;
  const am = -Math.PI / 4, L = 24, d = 8.5, half = (L - 2) / 2;
  const gold = `url(#${pre}g)`;
  return (
    <svg viewBox="0 0 100 100" aria-hidden>
      <defs>
        <linearGradient id={`${pre}g`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#9c7618" />
          <stop offset="0.22" stopColor="#f7de82" />
          <stop offset="0.5" stopColor="#e3b43e" />
          <stop offset="0.82" stopColor="#b8891f" />
          <stop offset="1" stopColor="#7d5c12" />
        </linearGradient>
        <filter id={`${pre}s`} x="-10%" y="-10%" width="120%" height="120%">
          <feDropShadow dx="0" dy="0.7" stdDeviation="0.7" floodColor="#3a2a2a" floodOpacity="0.45" />
        </filter>
      </defs>
      <g filter={`url(#${pre}s)`}>
        {/* Màu dây hiện ngay trong lúc hình dây đang tải */}
        <path d={ARC} fill="none" stroke={cord.hex} strokeWidth={H * 0.8} />
        {tiles}
        <g transform={`translate(${CX + R * Math.cos(am)} ${CY + R * Math.sin(am)}) rotate(45)`}>
          <rect x={-L / 2} y={-d / 2} width={half} height={d} rx={d * 0.32} fill={gold} stroke="#9a7420" strokeWidth={0.4} />
          <rect x={1} y={-d / 2} width={half} height={d} rx={d * 0.32} fill={gold} stroke="#9a7420" strokeWidth={0.4} />
          <rect x={-1} y={-d * 0.54} width={2} height={d * 1.08} rx={1} fill={gold} stroke="#7d5c12" strokeWidth={0.4} />
          <circle cx={-2 - d * 0.55} cy={0} r={d * 0.11} fill="#5a4010" />
        </g>
      </g>
    </svg>
  );
}
