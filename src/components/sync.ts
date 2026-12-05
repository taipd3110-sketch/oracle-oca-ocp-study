import { type Progress, loadProgress, saveProgress, emptyProgress } from './quiz-logic';
import { supabase } from '../lib/supabase';

type Field = 'starred' | 'days' | 'items' | 'wrong';

/**
 * Merge two progress snapshots.
 * starred/days/items/wrong: per key, the side with the newer `updated["<field>:<key>"]` wins, including removals
 * (key absent = tombstone). Equal/missing timestamps (old-format data) fall back to union / max.
 * right: max per key. exams: union, de-duplicated by exam+date.
 */
export function mergeProgress(a: Progress, b: Progress): Progress {
  const ua = a.updated ?? {}, ub = b.updated ?? {};
  const updated: Record<string, number> = { ...ua };
  for (const [k, t] of Object.entries(ub)) updated[k] = Math.max(updated[k] ?? 0, t);

  function field<V>(f: Field, x: Record<string, V>, y: Record<string, V>, tie: (p?: V, q?: V) => V | undefined) {
    const prefix = `${f}:`;
    const keys = new Set([...Object.keys(x), ...Object.keys(y)]);
    for (const k of Object.keys(updated)) if (k.startsWith(prefix)) keys.add(k.slice(prefix.length));
    const o: Record<string, V> = {};
    for (const k of keys) {
      const ta = ua[prefix + k] ?? 0, tb = ub[prefix + k] ?? 0;
      const v = ta > tb ? x[k] : tb > ta ? y[k] : tie(x[k], y[k]);
      if (v !== undefined) o[k] = v;
    }
    return o;
  }
  const union = <V,>(p?: V, q?: V) => p ?? q;
  const max = (p?: number, q?: number) => (p === undefined ? q : q === undefined ? p : Math.max(p, q));

  const right = { ...a.right };
  for (const [k, v] of Object.entries(b.right ?? {})) right[k] = Math.max(right[k] ?? 0, v);
  const id = (e: Progress['exams'][number]) => `${e.exam}|${e.date}`;
  const exams = [...(a.exams ?? []), ...(b.exams ?? []).filter(e => !(a.exams ?? []).some(x => id(x) === id(e)))]
    .sort((x, y) => x.date.localeCompare(y.date));
  return {
    right,
    wrong: field('wrong', a.wrong ?? {}, b.wrong ?? {}, max),
    starred: field('starred', a.starred ?? {}, b.starred ?? {}, union),
    days: field('days', a.days ?? {}, b.days ?? {}, union),
    items: field('items', a.items ?? {}, b.items ?? {}, union),
    exams,
    updated,
  };
}

async function userId(): Promise<string | null> {
  if (!supabase) return null;
  const { data } = await supabase.auth.getSession();
  return data.session?.user.id ?? null;
}

export type SyncStatus = { state: 'idle' | 'syncing' | 'ok' | 'error'; message?: string };
let status: SyncStatus = { state: 'idle' };
const listeners = new Set<(s: SyncStatus) => void>();
export function getSyncStatus(): SyncStatus { return status; }
export function setSyncStatus(s: SyncStatus) { status = s; listeners.forEach(l => l(s)); }
/** Calls `fn` now and on every change; returns an unsubscribe function. */
export function subscribeSyncStatus(fn: (s: SyncStatus) => void): () => void {
  listeners.add(fn); fn(status);
  return () => { listeners.delete(fn); };
}

/**
 * Fold `merged` into whatever is in localStorage *now*, save and return it.
 * Local writes made while a sync was in flight (e.g. an answer given during the upsert, SYNC-07) carry newer
 * per-key timestamps, so they win over the older merged snapshot; remote-only keys from `merged` are kept.
 */
function settle(merged: Progress | undefined): Progress {
  if (!merged) return loadProgress();
  const latest = mergeProgress(loadProgress(), merged);
  saveProgress(latest);
  return latest;
}

/**
 * Pull from the server (if signed in), merge with local, save locally, push the merge back. Every push goes through here.
 * The returned `progress` is re-read from localStorage after the last await, so callers can `setProgress(r.progress)`
 * without overwriting changes saved while the sync was running.
 */
export async function syncProgress(): Promise<{ progress: Progress; synced: boolean }> {
  setSyncStatus({ state: 'syncing' });
  let merged: Progress | undefined;
  try {
    const uid = await userId();
    if (!supabase || !uid) { setSyncStatus({ state: 'idle' }); return { progress: loadProgress(), synced: false }; }
    const { data, error } = await supabase.from('progress').select('data').eq('user_id', uid).maybeSingle();
    if (error) throw error;
    // Read local only after the network round-trip so changes made meanwhile are not lost.
    merged = mergeProgress(loadProgress(), { ...emptyProgress(), ...((data?.data as Progress) ?? {}) });
    saveProgress(merged);
    const { error: upErr } = await supabase.from('progress').upsert({ user_id: uid, data: merged, updated_at: new Date().toISOString() });
    if (upErr) throw upErr;
    setSyncStatus({ state: 'ok' });
    // Changes saved during the upsert are not on the server yet; the caller's pushProgress() for them uploads them.
    return { progress: settle(merged), synced: true };
  } catch (e) {
    setSyncStatus({ state: 'error', message: (e as { message?: string })?.message ?? String(e) });
    return { progress: settle(merged), synced: false };
  }
}

let timer: ReturnType<typeof setTimeout> | undefined;
let waiters: (() => void)[] = [];
function runPush() {
  timer = undefined;
  const w = waiters; waiters = [];
  syncProgress().finally(() => w.forEach(r => r()));
}
/** Debounced pull → merge → push. Callers must `saveProgress(p)` first; `p` is kept for call-site compatibility. */
export function pushProgress(_p?: Progress, delay = 0): Promise<void> {
  return new Promise(resolve => {
    waiters.push(resolve);
    clearTimeout(timer);
    timer = setTimeout(runPush, delay);
  });
}
/** Run a pending debounced push now (no-op if none). */
export function flushPendingPush() {
  if (timer === undefined) return;
  clearTimeout(timer);
  runPush();
}
// Best effort: don't lose a debounced push when the tab is hidden or closed.
if (typeof document !== 'undefined') {
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') flushPendingPush(); });
  window.addEventListener('pagehide', flushPendingPush);
}
