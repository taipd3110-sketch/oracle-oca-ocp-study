import type { Session } from '@supabase/supabase-js';
import { supabase } from '../lib/supabase';

/** Map a typed identifier to an email. A value with no "@" (e.g. the literal
 *  "admin") becomes "<id-lowercased>@oracle-study.app"; anything containing "@"
 *  is treated as a real email and used as-is (lower-cased). */
export function idToEmail(id: string): string {
  const t = id.trim().toLowerCase();
  return t.includes('@') ? t : `${t}@oracle-study.app`;
}

const CACHE_PREFIX = 'isAdmin:';
const cacheKey = (userId: string) => `${CACHE_PREFIX}${userId}`;

function clearAdminCache() {
  if (typeof sessionStorage === 'undefined') return;
  for (let i = sessionStorage.length - 1; i >= 0; i--) {
    const k = sessionStorage.key(i);
    if (k && k.startsWith(CACHE_PREFIX)) sessionStorage.removeItem(k);
  }
}

/** The current Supabase session, or null when signed out / backend not configured. */
export async function currentSession(): Promise<Session | null> {
  if (!supabase) return null;
  const { data } = await supabase.auth.getSession();
  return data.session;
}

/** True when the user is signed in AND `is_allowed()` returns true (email in the
 *  allowlist). The result is cached in sessionStorage per user id; the cache is
 *  cleared on every auth change and on sign-out (see onAuthChange). */
export async function isAdmin(): Promise<boolean> {
  if (!supabase) return false;
  const { data: { session } } = await supabase.auth.getSession();
  if (!session) return false;
  const key = cacheKey(session.user.id);
  if (typeof sessionStorage !== 'undefined') {
    const cached = sessionStorage.getItem(key);
    if (cached !== null) return cached === '1';
  }
  const { data, error } = await supabase.rpc('is_allowed');
  const allowed = !error && data === true;
  if (typeof sessionStorage !== 'undefined') sessionStorage.setItem(key, allowed ? '1' : '0');
  return allowed;
}

/** Subscribe to Supabase auth changes. The isAdmin cache is cleared before each
 *  callback (and on sign-out) so a stale allow/deny never survives a session
 *  change. Returns an unsubscribe function. Calls back once with null when the
 *  backend is not configured. */
export function onAuthChange(cb: (session: Session | null) => void): () => void {
  if (!supabase) { cb(null); return () => {}; }
  const { data } = supabase.auth.onAuthStateChange((_event, session) => {
    clearAdminCache();
    cb(session);
  });
  return () => data.subscription.unsubscribe();
}
