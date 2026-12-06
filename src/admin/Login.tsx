import { useState } from 'react';
import { Icon } from '../components/Icon';
import { db } from './api';

const VI: Record<string, string> = {
  'Invalid login credentials': 'Sai email hoặc mật khẩu',
  'Email not confirmed': 'Email chưa xác nhận, mở hộp thư để xác nhận',
  'User already registered': 'Email này đã có tài khoản, hãy đăng nhập',
};

export function Login() {
  const [mode, setMode] = useState<'in' | 'up' | 'reset'>('in');
  const [email, setEmail] = useState('');
  const [pw, setPw] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok?: boolean; text: string } | null>(null);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setMsg(null);
    const em = email.trim().toLowerCase();
    if (mode !== 'reset' && pw.length < 6) return setMsg({ text: 'Mật khẩu ít nhất 6 ký tự' });
    setBusy(true);
    const auth = db().auth;
    const res = mode === 'in'
      ? await auth.signInWithPassword({ email: em, password: pw })
      : mode === 'up'
        ? await auth.signUp({ email: em, password: pw, options: { emailRedirectTo: `${location.origin}/admin` } })
        : await auth.resetPasswordForEmail(em, { redirectTo: `${location.origin}/admin` });
    setBusy(false);
    if (res.error) return setMsg({ text: VI[res.error.message] ?? res.error.message });
    if (mode === 'up' && !('session' in res.data && res.data.session)) setMsg({ ok: true, text: 'Đã tạo tài khoản. Mở email để xác nhận rồi đăng nhập.' });
    if (mode === 'reset') setMsg({ ok: true, text: 'Đã gửi email đặt lại mật khẩu.' });
  };

  return (
    <div className="login">
      <div className="login-card">
        <div className="login-logo"><Icon name="store" size={26} /></div>
        <h1>Quản lý tiệm</h1>
        <p className="sub">{mode === 'in' ? 'Đăng nhập để sửa sản phẩm' : mode === 'up' ? 'Tạo tài khoản bằng email đã được chủ tiệm thêm' : 'Nhận email đặt lại mật khẩu'}</p>
        <form onSubmit={submit}>
          <input className="af-input" type="email" inputMode="email" autoComplete="email" autoCapitalize="none" placeholder="Email"
            value={email} onChange={(e) => setEmail(e.target.value)} required />
          {mode !== 'reset' && (
            <input className="af-input" type="password" autoComplete={mode === 'up' ? 'new-password' : 'current-password'} placeholder="Mật khẩu"
              value={pw} onChange={(e) => setPw(e.target.value)} required />
          )}
          {msg && <p className={`login-msg ${msg.ok ? 'ok' : ''}`}>{msg.text}</p>}
          <button className="btn primary block" disabled={busy}>
            {busy && <span className="spinner sm" />}{mode === 'in' ? 'Đăng nhập' : mode === 'up' ? 'Tạo tài khoản' : 'Gửi email'}
          </button>
        </form>
        <div className="login-links">
          {mode !== 'in' && <button className="link" onClick={() => { setMode('in'); setMsg(null); }}>Đăng nhập</button>}
          {mode !== 'up' && <button className="link" onClick={() => { setMode('up'); setMsg(null); }}>Tạo tài khoản</button>}
          {mode !== 'reset' && <button className="link" onClick={() => { setMode('reset'); setMsg(null); }}>Quên mật khẩu</button>}
        </div>
      </div>
    </div>
  );
}
