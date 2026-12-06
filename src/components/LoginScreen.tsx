import { useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';
import { url } from '../lib/base';
import { idToEmail, isAdmin, onAuthChange } from './auth';

type Mode = 'signin' | 'signup';

/** A same-site destination from the ?next= query, or null. Only an absolute path
 *  (starting with a single "/") is accepted, to avoid an open redirect. */
function nextPath(): string | null {
  if (typeof location === 'undefined') return null;
  const n = new URLSearchParams(location.search).get('next');
  if (n && n.startsWith('/') && !n.startsWith('//')) return n;
  return null;
}

/** The site's entry login screen (page /login/). Email + password sign-in
 *  (type "admin" to reach the admin account via idToEmail), a sign-up path, and
 *  a "Vào xem thử (khách)" button that sets the guest flag and opens the home
 *  page. After login, an admin goes to ?next= (or home); anyone else goes home
 *  (preview access). Without a configured backend (local dev) it just links home. */
export default function LoginScreen() {
  const [mode, setMode] = useState<Mode>('signin');
  const [id, setId] = useState('');
  const [password, setPassword] = useState('');
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);

  // When a session appears (sign-in or sign-up), leave the login screen: admins
  // to ?next= or home, everyone else to home (locked pages would bounce back).
  useEffect(() => {
    if (!supabase) return;
    return onAuthChange(async session => {
      if (!session) return;
      const admin = await isAdmin();
      const dest = admin ? (nextPath() ?? url('/')) : url('/');
      location.replace(dest);
    });
  }, []);

  function guest() {
    try { localStorage.setItem('guest', '1'); } catch { /* ignore */ }
    location.assign(url('/'));
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!supabase) { setMsg('Chưa cấu hình đăng nhập (chạy local).'); return; }
    if (mode === 'signup' && !id.includes('@')) { setMsg('Vui lòng dùng email thật để tạo tài khoản.'); return; }
    setBusy(true); setMsg('');
    const email = idToEmail(id);
    const { error } = mode === 'signup'
      ? await supabase.auth.signUp({ email, password })
      : await supabase.auth.signInWithPassword({ email, password });
    setBusy(false);
    if (error) setMsg(`${mode === 'signup' ? 'Không tạo được tài khoản' : 'Đăng nhập thất bại'}: ${error.message}`);
    else if (mode === 'signup') setMsg('Đã tạo tài khoản, đang vào…');
    // On success onAuthChange handles the redirect.
  }

  const signup = mode === 'signup';
  return (
    <div className="gate-login">
      <div className="quiz-card auth">
        <h3>{signup ? 'Tạo tài khoản' : 'Đăng nhập'}</h3>
        <p className="src">Nội dung đầy đủ dành cho tài khoản được cấp quyền. Bạn có thể xem thử một phần với tư cách khách.</p>
        <form onSubmit={submit}>
          <label>{signup ? 'Email' : 'Email hoặc tên đăng nhập'}
            <input
              type={signup ? 'email' : 'text'}
              required
              value={id}
              onChange={e => setId(e.target.value)}
              autoComplete="username"
              autoCapitalize="none"
              spellCheck={false}
            />
          </label>
          <label>Mật khẩu
            <input
              type="password"
              required
              value={password}
              onChange={e => setPassword(e.target.value)}
              autoComplete={signup ? 'new-password' : 'current-password'}
            />
          </label>
          <div className="btn-row">
            <button type="submit" className="primary" disabled={busy} aria-busy={busy}>
              {busy ? (signup ? 'Đang tạo…' : 'Đang đăng nhập…') : (signup ? 'Tạo tài khoản' : 'Đăng nhập')}
            </button>
            <button type="button" className="link" onClick={() => { setMode(signup ? 'signin' : 'signup'); setMsg(''); }}>
              {signup ? 'Đã có tài khoản? Đăng nhập' : 'Chưa có tài khoản? Tạo tài khoản'}
            </button>
          </div>
        </form>
        {msg && <p className="hint" role="status" aria-live="polite">{msg}</p>}
        <div className="gate-guest">
          <button type="button" className="primary gate-guest-btn" onClick={guest}>Vào xem thử (khách)</button>
          <p className="src">Khách xem được trang chủ, lộ trình và bài học mẫu ngày 1.</p>
        </div>
      </div>
    </div>
  );
}
