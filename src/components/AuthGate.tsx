import { useEffect, useState, type ReactNode } from 'react';
import type { Session } from '@supabase/supabase-js';
import { supabase } from '../lib/supabase';
import { idToEmail, isAdmin, onAuthChange } from './auth';

type Mode = 'signin' | 'signup';

/** Email + password login (Supabase Auth). The dump pages this wraps are shown
 *  only to allowlisted ("admin") accounts; another signed-in user sees a notice.
 *  Type "admin" (no "@") to sign in as the admin account. Without a configured
 *  backend (local dev) children render directly. */
export default function AuthGate({ children }: { children: (s: Session | null) => ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [admin, setAdmin] = useState<boolean | null>(null);
  const [ready, setReady] = useState(!supabase);
  const [mode, setMode] = useState<Mode>('signin');
  const [id, setId] = useState('');
  const [password, setPassword] = useState('');
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!supabase) return;
    supabase.auth.getSession().then(({ data }) => { setSession(data.session); setReady(true); });
    return onAuthChange(s => setSession(s));
  }, []);

  // Re-check allowlist (is_allowed) whenever the session changes.
  useEffect(() => {
    if (!supabase || !session) { setAdmin(null); return; }
    let live = true;
    setAdmin(null);
    isAdmin().then(ok => { if (live) setAdmin(ok); });
    return () => { live = false; };
  }, [session]);

  if (!supabase) return <>{children(null)}</>;
  if (!ready) return <p className="sync" role="status">Đang kiểm tra đăng nhập…</p>;

  if (session) {
    const banner = (
      <p className="sync auth-status">
        Đăng nhập: <b>{session.user.email}</b> ·{' '}
        <button type="button" className="link" onClick={() => supabase!.auth.signOut()}>Đăng xuất</button>
      </p>
    );
    if (admin === null) return <>{banner}<p className="sync" role="status">Đang kiểm tra quyền…</p></>;
    if (!admin) return <>{banner}<p className="hint" role="status">Phần này chỉ dành cho tài khoản được cấp quyền.</p></>;
    return <>{banner}{children(session)}</>;
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (mode === 'signup' && !id.includes('@')) { setMsg('Vui lòng dùng email thật để tạo tài khoản.'); return; }
    setBusy(true); setMsg('');
    const email = idToEmail(id);
    if (mode === 'signup') {
      // Email confirmation is off, so a successful sign-up logs the user in
      // (onAuthStateChange delivers the session).
      const { error } = await supabase!.auth.signUp({ email, password });
      setBusy(false);
      if (error) setMsg(`Không tạo được tài khoản: ${error.message}`);
      else setMsg('Đã tạo tài khoản và đăng nhập.');
    } else {
      const { error } = await supabase!.auth.signInWithPassword({ email, password });
      setBusy(false);
      if (error) setMsg(`Đăng nhập thất bại: ${error.message}`);
    }
  }

  const signup = mode === 'signup';
  return (
    <div className="quiz-card auth">
      <h3>{signup ? 'Tạo tài khoản' : 'Đăng nhập để luyện đề'}</h3>
      <p className="src">Phần luyện dump chỉ dành cho tài khoản được cấp quyền. Tiến độ sẽ được đồng bộ giữa các thiết bị.</p>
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
    </div>
  );
}
