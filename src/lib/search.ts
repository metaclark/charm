/**
 * Tìm kiếm tiếng Việt không cần gõ dấu.
 * - Gõ không dấu khớp mọi dấu: "de" khớp "dê", "dế", "đề"…
 * - Gõ có dấu thì dấu đã gõ phải có: "dê" khớp "dê", "dế" nhưng không khớp "de", "dè".
 * - Nhiều từ: mỗi từ phải có mặt, không cần đúng thứ tự ("vang de" khớp "Con dê vàng").
 */

type Ch = { b: string; m: string };
const cache = new Map<string, Ch>();

/** Tách 1 ký tự thành chữ gốc + các dấu; "đ" coi là "d" có dấu gạch. */
function split(c: string): Ch {
  let r = cache.get(c);
  if (!r) {
    const l = c.toLowerCase();
    if (l === 'đ') r = { b: 'd', m: 'đ' };
    else {
      const d = l.normalize('NFD');
      r = { b: d[0] ?? l, m: d.slice(1) };
    }
    cache.set(c, r);
  }
  return r;
}

const chars = (s: string) => Array.from(s.normalize('NFC'));

function charMatch(q: string, t: string) {
  if (q === t) return true;
  const a = split(q), b = split(t);
  if (a.b !== b.b) return false;
  for (const m of a.m) if (!b.m.includes(m)) return false;
  return true;
}

function contains(text: string[], tok: string[]) {
  outer: for (let i = 0; i + tok.length <= text.length; i++) {
    for (let j = 0; j < tok.length; j++) if (!charMatch(tok[j], text[i + j])) continue outer;
    return true;
  }
  return false;
}

/** Bỏ dấu, chữ thường, gộp khoảng trắng: dùng để so trùng tên (vd. nhóm). */
export function fold(s: string) {
  return chars(s).map((c) => split(c).b).join('').trim().replace(/\s+/g, ' ');
}

/** Tạo hàm khớp cho 1 câu tìm; trả null khi câu tìm trống. */
export function makeMatcher(query: string): ((...fields: unknown[]) => boolean) | null {
  const tokens = query.trim().split(/\s+/).filter(Boolean).map(chars);
  if (!tokens.length) return null;
  return (...fields) => {
    const text = chars(fields.map((f) => String(f ?? '')).join(' '));
    return tokens.every((t) => contains(text, t));
  };
}
