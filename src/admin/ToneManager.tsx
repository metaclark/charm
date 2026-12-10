import { useEffect, useState } from 'react';
import { Icon } from '../components/Icon';
import { toast } from './api';
import * as op from './studio/imageOps';
import { removeBackground } from './studio/removeBg';
import { DEFAULT_TONE, templateFrom, type RGB } from './studio/goldTone';
import { gradientCss, useTones } from './tone';

/** Mẫu màu vàng: tạo từ hình mẫu, đổi tên, đặt mặc định, xoá. Mọi nhân viên sửa được. */
export function ToneManager() {
  const t = useTones();
  const [busy, setBusy] = useState('');
  const [draft, setDraft] = useState<{ stops: RGB[]; preview: string; name: string; def: boolean } | null>(null);

  useEffect(() => { if (!t.loaded) t.load(); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  if (!t.loaded) return null;
  if (t.missing) return <p className="a-note warn"><Icon name="alert" size={14} />Chưa có bảng mẫu màu: chạy supabase/migrations/004_tone_templates.sql</p>;

  const fromImage = async (file?: File) => {
    if (!file) return;
    setBusy('Đang tách charm khỏi hình mẫu…');
    try {
      const bmp = await createImageBitmap(file);
      const base = op.fit(bmp, 1024);
      const px = op.pixels(base);
      const m = op.hasTransparency(px) ? op.alphaOf(px) : op.refineMask(await removeBackground(px, () => {}), base.width, base.height);
      const { stops } = templateFrom(px, m);
      const cut = op.exportImage(op.composeInto(null, base, op.maskCanvas(m, base.width, base.height)), 0, null, 480);
      setDraft({ stops, preview: cut.toDataURL('image/png'), name: `Mẫu ${t.list.length + 1}`, def: !t.list.some((x) => x.is_default) });
    } catch (e) {
      toast((e as Error).message);
    } finally {
      setBusy('');
    }
  };

  const saveDraft = async () => {
    if (!draft?.name.trim()) return toast('Nhập tên mẫu');
    const r = await t.add({ name: draft.name.trim(), stops: draft.stops, params: DEFAULT_TONE, is_default: draft.def });
    if (r) { toast(`Đã tạo mẫu ${r.name}`); setDraft(null); }
  };

  return (
    <div className="tone-box">
      <div className="tone-head">
        <b>Mẫu màu vàng</b>
        <small>Áp lên hình charm khi xử lý hình. Mẫu mặc định tự áp cho hình mới.</small>
      </div>
      {t.list.map((x) => (
        <div key={x.id} className="tone-row">
          <i style={{ background: gradientCss(x.stops) }} />
          <span className="tone-name">{x.name}{x.is_default && <em>Mặc định</em>}</span>
          {!x.is_default && <button className="link" onClick={() => t.setDefault(x.id)}>Đặt mặc định</button>}
          <button className="icon-btn ghost sm" aria-label="Đổi tên" onClick={() => { const n = prompt('Tên mẫu', x.name)?.trim(); if (n) t.update(x.id, { name: n }); }}><Icon name="edit" size={15} /></button>
          <button className="icon-btn ghost sm" aria-label="Xoá" onClick={() => { if (confirm(`Xoá mẫu ${x.name}?`)) t.remove(x.id); }}><Icon name="trash" size={15} /></button>
        </div>
      ))}
      {!t.list.length && <small className="tone-empty">Chưa có mẫu. Chọn một ảnh charm đẹp (chụp studio) để tạo mẫu.</small>}
      <label className="tone-add">
        {busy ? <><span className="spinner sm dark" />{busy}</> : <><Icon name="plus" size={15} />Tạo mẫu từ hình mẫu</>}
        <input type="file" accept="image/*" hidden disabled={!!busy} onChange={(e) => { fromImage(e.target.files?.[0]); e.target.value = ''; }} />
      </label>

      {draft && (
        <div className="anc-sheet">
          <header className="st-top">
            <button className="st-btn ghost" onClick={() => setDraft(null)}>Huỷ</button>
            <b>Mẫu màu mới</b>
            <button className="st-btn pri" onClick={saveDraft}><Icon name="check" size={16} />Lưu mẫu</button>
          </header>
          <div className="tone-draft">
            <div className="tone-ref"><img src={draft.preview} alt="" /></div>
            <small>App đã tách charm khỏi nền và đo dải màu vàng:</small>
            <div className="tone-grad" style={{ background: gradientCss(draft.stops) }} />
            <div className="tone-grad-lab"><span>Tối</span><span>Vừa</span><span>Sáng</span></div>
            <label className="af"><span className="af-label">Tên mẫu</span>
              <input className="af-input" value={draft.name} onChange={(e) => setDraft({ ...draft, name: e.target.value })} />
            </label>
            <label className="af-toggle">
              <span><b>Dùng mặc định cho hình mới</b></span>
              <input type="checkbox" className="switch" checked={draft.def} onChange={(e) => setDraft({ ...draft, def: e.target.checked })} />
            </label>
          </div>
        </div>
      )}
    </div>
  );
}
