// Nhập danh mục TẠM từ PunPun (chỉ để dev). Dùng: node scripts/import-punpun.mjs <catalog.json>
// Tải hình về public/punpun/ (đã .gitignore) và tạo src/data/punpun.ts
import fs from 'node:fs/promises';
import path from 'node:path';

const raw = await fs.readFile(process.argv[2], 'utf8');
const j = JSON.parse(raw.slice(raw.indexOf('{'), raw.lastIndexOf('}') + 1));

const outDir = 'public/punpun';
await fs.mkdir(outDir, { recursive: true });

const ids = new Set();
for (const c of j.charms) [c.img, c.ringImg].forEach((i) => i && ids.add(i));
for (const c of j.cords) [c.img, c.imgRight].forEach((i) => i && ids.add(i));
for (const b of j.beads) [b.img, b.ringImg].forEach((i) => i && ids.add(i));

const list = [...ids];
const failed = new Set();
let next = 0;
async function worker() {
  while (next < list.length) {
    const id = list[next++];
    const file = path.join(outDir, `${id}.png`);
    try { await fs.access(file); continue; } catch {}
    try {
      const r = await fetch(`https://lh3.googleusercontent.com/d/${id}=w480`);
      if (!r.ok) throw new Error(String(r.status));
      await fs.writeFile(file, Buffer.from(await r.arrayBuffer()));
    } catch { failed.add(id); }
  }
}
await Promise.all(Array.from({ length: 8 }, worker));

const url = (id) => (id && !failed.has(id) ? `/punpun/${id}.png` : undefined);
const now = Date.now();
const isNew = (d) => {
  const m = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(d || '');
  return !!m && (now - new Date(+m[3], +m[2] - 1, +m[1]).getTime()) / 864e5 <= 30;
};

const cords = j.cords.map((c) => ({
  code: c.code, name: 'Dây cước', clasp: /bấm/i.test(c.name) ? 'Khoá bấm' : 'Khoá nhấn',
  colorName: c.colorName, hex: c.hex, price: c.price, mm: c.mm || 2,
  imageUrl: url(c.img), imageRightUrl: url(c.imgRight),
}));
const charms = j.charms.map((c) => ({
  code: c.code, name: `${c.name.replace(/^Charm\s+/i, '')} – ${c.variant}`, group: c.group || 'Khác',
  price: c.price, widthMm: c.widthMm || 10, color: '#e6c35c',
  imageUrl: url(c.img), ringImageUrl: url(c.ringImg), hanging: c.kind === 'Treo' || undefined, isNew: isNew(c.added) || undefined,
}));
const beads = j.beads.map((b) => ({
  code: b.code, name: `${b.name} – ${b.variant}`, group: b.group || 'Hạt',
  price: Math.round(b.price / 2 / 100) * 100, widthMm: b.widthMm || 3, heightMm: b.heightMm || 5, color: '#cfd8e3',
  imageUrl: url(b.img), ringImageUrl: url(b.ringImg),
}));

const ts = `// TẠO TỰ ĐỘNG bởi scripts/import-punpun.mjs. Dữ liệu + hình TẠM của PunPun, chỉ dùng để dev, không deploy.
import type { Bead, Charm, Cord } from '../types';

export const CORDS: Cord[] = ${JSON.stringify(cords, null, 1)};

export const CHARMS: Charm[] = ${JSON.stringify(charms, null, 1)};

export const BEADS: Bead[] = ${JSON.stringify(beads, null, 1)};
`;
await fs.writeFile('src/data/punpun.ts', ts);
console.log(`cords ${cords.length}, charms ${charms.length}, beads ${beads.length}, images ${list.length}, failed ${failed.size}`);
