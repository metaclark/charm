// Nạp danh mục tạm (src/data/punpun.ts + public/punpun/*.png) lên Supabase.
// Dùng: node --env-file=.env scripts/seed-supabase.mjs
// Cần trong .env: VITE_SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, OWNER_EMAIL
import fs from 'node:fs/promises';
import { createClient } from '@supabase/supabase-js';

const url = process.env.VITE_SUPABASE_URL;
const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
const owner = (process.env.OWNER_EMAIL ?? '').trim().toLowerCase();
if (!url || !key) {
  console.error('Thiếu VITE_SUPABASE_URL hoặc SUPABASE_SERVICE_ROLE_KEY trong .env');
  process.exit(1);
}
const sb = createClient(url, key, { auth: { persistSession: false } });
const BUCKET = 'products';

const src = await fs.readFile('src/data/punpun.ts', 'utf8');
const pick = (name) => {
  const m = src.match(new RegExp(`export const ${name}: \\w+\\[\\] = (\\[[\\s\\S]*?\\]);\\n`));
  if (!m) throw new Error('Không đọc được ' + name);
  return JSON.parse(m[1]);
};
const cords = pick('CORDS');
const charms = pick('CHARMS');
const beads = pick('BEADS');

const uploaded = new Map();
let done = 0;
async function up(local) {
  if (!local) return null;
  if (uploaded.has(local)) return uploaded.get(local);
  const path = `punpun/${local.split('/').pop()}`;
  const body = await fs.readFile(`public${local}`);
  // Mạng chập chờn: thử lại tối đa 5 lần, chờ lâu dần
  for (let attempt = 1; ; attempt++) {
    const { error } = await sb.storage.from(BUCKET).upload(path, body, { contentType: 'image/png', upsert: true, cacheControl: '31536000' });
    if (!error) break;
    if (attempt >= 5) throw new Error(`${path}: ${error.message}`);
    console.warn(`  thử lại ${path} (${attempt}/5): ${error.message}`);
    await new Promise((r) => setTimeout(r, 1000 * 2 ** attempt));
  }
  done++;
  if (done % 25 === 0) console.log(`  đã tải ${done} hình…`);
  const u = sb.storage.from(BUCKET).getPublicUrl(path).data.publicUrl;
  uploaded.set(local, u);
  return u;
}

async function mapLimit(items, n, fn) {
  const out = new Array(items.length);
  let i = 0;
  await Promise.all(Array.from({ length: n }, async () => {
    while (i < items.length) {
      const k = i++;
      out[k] = await fn(items[k], k);
    }
  }));
  return out;
}

const cordRows = await mapLimit(cords, 3, async (c, i) => ({
  code: c.code, clasp: c.clasp, color_name: c.colorName, hex: c.hex, price: c.price, mm: c.mm ?? 2,
  image_url: await up(c.imageUrl), image_right_url: await up(c.imageRightUrl), hidden: false, sort: i,
}));
const charmRows = await mapLimit(charms, 3, async (c, i) => ({
  code: c.code, name: c.name, group_name: c.group, price: c.price, width_mm: c.widthMm,
  image_url: await up(c.imageUrl), ring_image_url: await up(c.ringImageUrl),
  hanging: !!c.hanging, is_new: !!c.isNew, sold_out: false, hidden: false, sort: i,
}));
const beadRows = await mapLimit(beads, 3, async (b, i) => ({
  code: b.code, name: b.name, group_name: b.group, price: b.price, width_mm: b.widthMm, height_mm: b.heightMm ?? 5,
  image_url: await up(b.imageUrl), ring_image_url: await up(b.ringImageUrl),
  is_new: !!b.isNew, sold_out: false, hidden: false, sort: i,
}));
console.log(`Đã tải ${uploaded.size} hình lên kho "${BUCKET}"`);

for (const [table, rows] of [['cords', cordRows], ['charms', charmRows], ['beads', beadRows]]) {
  const { error } = await sb.from(table).upsert(rows);
  if (error) throw new Error(`${table}: ${error.message}`);
}

const order = (rows) => [...new Set(rows.map((r) => r.group_name))];
const groups = [
  ...order(charmRows).map((name, i) => ({ kind: 'charm', name, sort: i })),
  ...order(beadRows).map((name, i) => ({ kind: 'bead', name, sort: i })),
];
{
  const { error } = await sb.from('groups').upsert(groups, { onConflict: 'kind,name' });
  if (error) throw new Error(`groups: ${error.message}`);
}

if (owner) {
  const { error } = await sb.from('admins').upsert({ email: owner, role: 'owner' });
  if (error) throw new Error(`admins: ${error.message}`);
}

console.log(`Xong: ${cordRows.length} dây, ${charmRows.length} charm, ${beadRows.length} hạt, ${groups.length} nhóm${owner ? `, chủ tiệm ${owner}` : ''}`);
