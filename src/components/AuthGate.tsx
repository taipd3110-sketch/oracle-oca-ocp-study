import { useEffect, useState, type ReactNode } from 'react';
import type { Session } from '@supabase/supabase-js';
import { supabase } from '../lib/supabase';

/** Email one-time-code login (Supabase Auth). Renders children once signed in.
 *  Without a configured backend (local dev) children render directly. */
export default function AuthGate({ children }: { children: (s: Session | null) => ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [ready, setReady] = useState(!supabase);
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [step, setStep] = useState<'email' | 'code'>('email');
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!supabase) return;
    supabase.auth.getSession().then(({ data }) => { setSession(data.session); setReady(true); });
    const { data } = supabase.auth.onAuthStateChange((_e, s) => setSession(s));
    return () => data.subscription.unsubscribe();
  }, []);

  if (!supabase) return <>{children(null)}</>;
  if (!ready) return <p className="sync" role="status">Đang kiểm tra đăng nhập…</p>;
  if (session) return (
    <>
      <p className="sync auth-status">Đăng nhập: <b>{session.user.email}</b> · <button type="button" className="link" onClick={() => supabase!.auth.signOut()}>Đăng xuất</button></p>
      {children(session)}
    </>
  );

  async function google() {
    setBusy(true); setMsg('');
    const { error } = await supabase!.auth.signInWithOAuth({
      provider: 'google',
      options: { redirectTo: location.href },
    });
    if (error) { setBusy(false); setMsg(`Lỗi: ${error.message}`); }
  }
  async function sendCode(e: React.FormEvent) {
    e.preventDefault(); setBusy(true); setMsg('');
    const { error } = await supabase!.auth.signInWithOtp({
      email: email.trim().toLowerCase(),
      options: { shouldCreateUser: import.meta.env.PUBLIC_ALLOW_SIGNUP === 'true', emailRedirectTo: location.href },
    });
    setBusy(false);
    if (error) setMsg(`Lỗi: ${error.message}`);
    else { setStep('code'); setMsg('Đã gửi email. Nhập mã trong email, hoặc bấm link đăng nhập trong email.'); }
  }
  async function verify(e: React.FormEvent) {
    e.preventDefault(); setBusy(true); setMsg('');
    const { error } = await supabase!.auth.verifyOtp({ email: email.trim().toLowerCase(), token: code.trim(), type: 'email' });
    setBusy(false);
    if (error) setMsg(`Mã không đúng hoặc đã hết hạn: ${error.message}`);
  }

  return (
    <div className="quiz-card auth">
      <h3>Đăng nhập để luyện đề</h3>
      <p className="src">Phần luyện dump chỉ dành cho email được cấp quyền. Tiến độ sẽ được đồng bộ giữa các thiết bị.</p>
      <div className="btn-row">
        <button type="button" className="primary google-btn" onClick={google} disabled={busy} aria-busy={busy}>
          Đăng nhập với Google
        </button>
      </div>
      <p className="src auth-or">hoặc dùng mã qua email:</p>
      {step === 'email' ? (
        <form onSubmit={sendCode}>
          <label>Email <input type="email" required value={email} onChange={e => setEmail(e.target.value)} autoComplete="email" /></label>
          <div className="btn-row"><button type="submit" className="primary" disabled={busy} aria-busy={busy}>{busy ? 'Đang gửi…' : 'Gửi mã đăng nhập'}</button></div>
        </form>
      ) : (
        <form onSubmit={verify}>
          <label>Mã trong email <input className="code-input" inputMode="numeric" required value={code} onChange={e => setCode(e.target.value)} autoComplete="one-time-code" /></label>
          <div className="btn-row">
            <button type="submit" className="primary" disabled={busy} aria-busy={busy}>{busy ? 'Đang kiểm tra…' : 'Đăng nhập'}</button>
            <button type="button" onClick={() => setStep('email')}>Đổi email</button>
          </div>
        </form>
      )}
      {msg && <p className="hint" role="status" aria-live="polite">{msg}</p>}
    </div>
  );
}
