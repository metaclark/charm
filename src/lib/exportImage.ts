import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { BraceletSvg } from '../components/Bracelet';
import { formatVnd, hasUnknown, lineItems, mixTotal, type Mix } from '../catalog';
import { useCatalog } from '../data/catalogStore';
import { useMix } from '../store';
import { useUi } from '../ui';

const FONT = '"Be Vietnam Pro", system-ui, sans-serif';
const MONO = 'ui-monospace, Menlo, monospace';

const dataUrls = new Map<string, Promise<string>>();
const toDataUrl = (url: string) => {
  if (!dataUrls.has(url)) {
    dataUrls.set(url, fetch(url).then((r) => r.blob()).then((b) => new Promise<string>((res, rej) => {
      const fr = new FileReader();
      fr.onload = () => res(fr.result as string);
      fr.onerror = rej;
      fr.readAsDataURL(b);
    })));
  }
  return dataUrls.get(url)!;
};

/** Vẽ vòng thành ảnh: render SVG, nhúng hình vào dạng data URL để canvas vẽ được. */
async function braceletImage(m: Mix, size: number) {
  let svg = renderToStaticMarkup(createElement(BraceletSvg, { cordCode: m.cordCode, noCord: m.noCord, pieces: m.pieces }));
  const urls = [...new Set([...svg.matchAll(/href="([^"#][^"]*)"/g)].map((x) => x[1]))];
  for (const u of urls) {
    const d = await toDataUrl(u.replace(/&amp;/g, '&'));
    svg = svg.split(`href="${u}"`).join(`href="${d}"`);
  }
  svg = svg.replace('<svg', `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}"`);
  const img = new Image();
  img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
  await img.decode();
  // Safari đôi khi chưa vẽ hình con trong SVG ở lần đầu: vẽ nháp một lần trước
  const warm = document.createElement('canvas');
  warm.width = warm.height = 8;
  warm.getContext('2d')!.drawImage(img, 0, 0, 8, 8);
  await new Promise((r) => setTimeout(r, 60));
  return img;
}

function fit(ctx: CanvasRenderingContext2D, text: string, max: number) {
  if (ctx.measureText(text).width <= max) return text;
  let t = text;
  while (t.length > 1 && ctx.measureText(t + '…').width > max) t = t.slice(0, -1);
  return t + '…';
}

const hostOf = (url: string) => { try { return new URL(url).hostname.replace(/^www\./, ''); } catch { return url; } };

export async function renderMixPng(m: Mix, title: string): Promise<Blob> {
  await Promise.all(['800 56px', '600 28px', '400 28px'].map((f) => document.fonts.load(`${f} "Be Vietnam Pro"`)));
  const SHOP = useCatalog.getState().shop;
  const RING = 820;
  const ring = await braceletImage(m, RING);
  const lines = lineItems(m);

  const W = 1080, P = 64, ROW = 64, BOX = 860;
  const hasLinks = SHOP.links.length > 0;
  const H = P + 72 + 44 + (hasLinks ? 40 : 0) + 24 + BOX + 36 + 60 + lines.length * ROW + 16 + 76 + (hasUnknown(m) ? 36 : 0) + 44 + P;

  const cv = document.createElement('canvas');
  cv.width = W;
  cv.height = H;
  const ctx = cv.getContext('2d')!;
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, W, H);
  ctx.textBaseline = 'alphabetic';

  let y = P;
  // Thông tin tiệm
  ctx.fillStyle = '#b5536b';
  ctx.font = `800 56px ${FONT}`;
  ctx.fillText(SHOP.name, P, y + 50);
  ctx.fillStyle = '#9a8585';
  ctx.font = `400 26px ${FONT}`;
  ctx.textAlign = 'right';
  ctx.fillText(new Date().toLocaleDateString('vi-VN'), W - P, y + 48);
  ctx.textAlign = 'left';
  y += 72;
  ctx.font = `400 28px ${FONT}`;
  ctx.fillText(fit(ctx, SHOP.address, W - 2 * P), P, y + 28);
  y += 44;
  if (hasLinks) {
    ctx.font = `400 26px ${FONT}`;
    ctx.fillText(fit(ctx, SHOP.links.map((l) => hostOf(l.url)).join('  ·  '), W - 2 * P), P, y + 26);
    y += 40;
  }
  y += 24;

  // Hình vòng
  ctx.fillStyle = '#faf5f2';
  ctx.beginPath();
  ctx.roundRect(P, y, W - 2 * P, BOX, 40);
  ctx.fill();
  ctx.drawImage(ring, (W - RING) / 2, y + (BOX - RING) / 2, RING, RING);
  y += BOX + 36;

  // Tiêu đề danh sách
  ctx.fillStyle = '#3a2a2a';
  ctx.font = `800 36px ${FONT}`;
  ctx.fillText(title, P, y + 36);
  ctx.fillStyle = '#9a8585';
  ctx.font = `400 24px ${FONT}`;
  ctx.textAlign = 'right';
  ctx.fillText(`${m.pieces.length} món${m.noCord ? ' · không lấy dây' : ' + dây'}`, W - P, y + 34);
  ctx.textAlign = 'left';
  y += 60;

  // Danh sách món
  const nameX = P + 210;
  for (const l of lines) {
    ctx.strokeStyle = '#ecdcd6';
    ctx.setLineDash([6, 6]);
    ctx.beginPath();
    ctx.moveTo(P, y + ROW - 1);
    ctx.lineTo(W - P, y + ROW - 1);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = '#9a8585';
    ctx.font = `600 24px ${MONO}`;
    ctx.fillText(fit(ctx, l.code, 190), P, y + 42);
    ctx.fillStyle = l.unknown ? '#c0473f' : '#3a2a2a';
    ctx.font = `600 28px ${FONT}`;
    const price = l.unknown ? 'Liên hệ' : formatVnd(l.total);
    ctx.textAlign = 'right';
    ctx.fillText(price, W - P, y + 42);
    ctx.fillStyle = '#3a2a2a';
    const priceW = ctx.measureText(price).width;
    ctx.textAlign = 'left';
    ctx.font = `400 28px ${FONT}`;
    const qty = l.qty > 1 ? `  ×${l.qty}` : '';
    ctx.fillText(fit(ctx, l.name, W - P - priceW - 24 - nameX - ctx.measureText(qty).width) + qty, nameX, y + 42);
    y += ROW;
  }
  y += 16;

  // Tổng
  ctx.fillStyle = '#3a2a2a';
  ctx.font = `800 40px ${FONT}`;
  ctx.fillText('Tổng', P, y + 50);
  ctx.fillStyle = '#b5536b';
  ctx.font = `800 48px ${FONT}`;
  ctx.textAlign = 'right';
  ctx.fillText(formatVnd(mixTotal(m)), W - P, y + 52);
  if (hasUnknown(m)) {
    ctx.fillStyle = '#c0473f';
    ctx.font = `700 26px ${FONT}`;
    ctx.fillText('+ Liên hệ', W - P, y + 88);
    y += 36;
  }
  y += 76;

  ctx.fillStyle = '#9a8585';
  ctx.font = `400 24px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.fillText('Mang ảnh này tới tiệm · nhân viên sẽ đo tay và làm vừa', W / 2, y + 28);

  return new Promise((res, rej) => cv.toBlob((b) => (b ? res(b) : rej(new Error('toBlob'))), 'image/png'));
}

/** Mở bảng xem trước rồi tạo ảnh; khách lưu hoặc chia sẻ từ đó. */
export async function saveMixImage(m: Mix, title: string) {
  if (!m.pieces.length) return useMix.getState().showToast('Chọn ít nhất 1 charm hoặc hạt');
  const ui = useUi.getState();
  ui.setPreview({ status: 'loading' });
  try {
    const blob = await renderMixPng(m, title);
    if (useUi.getState().preview?.status !== 'loading') return; // khách đã đóng
    const stamp = new Date().toISOString().slice(0, 10);
    useUi.getState().setPreview({ status: 'ready', blob, url: URL.createObjectURL(blob), fileName: `${useCatalog.getState().shop.name}-${stamp}-${Date.now() % 10000}.png` });
  } catch (e) {
    console.error(e);
    useUi.getState().setPreview(null);
    useMix.getState().showToast('Không tạo được ảnh, thử lại nhé');
  }
}
