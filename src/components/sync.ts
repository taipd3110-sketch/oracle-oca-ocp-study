import { type Progress, loadProgress, saveProgress, emptyProgress } from './quiz-logic';
import { supabase } from '../lib/supabase';

type Field = 'starred' | 'days' | 'wrong';

/**
 * Merge two progress snapshots.
 * starred/days/wrong: per key, the side with the newer `updated["<field>:<key>"]` wins, including removals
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
    exams,
    updated,
  };
}

async function userId(): Promise<string | null> {
  if (!supabase) return null;
  const { data } = await supabase.auth.getSession();
  return data.session?.user.id ?? null;
}

/** Pull from the server (if signed in), merge with local, save locally, push the merge back. Every push goes through here. */
export async function syncProgress(): Promise<{ progress: Progress; synced: boolean }> {
  const uid = await userId();
  if (!supabase || !uid) return { progress: loadProgress(), synced: false };
  const { data, error } = await supabase.from('progress').select('data').eq('user_id', uid).maybeSingle();
  if (error) return { progress: loadProgress(), synced: false };
  // Read local only after the network round-trip so changes made meanwhile are not lost.
  const merged = mergeProgress(loadProgress(), { ...emptyProgress(), ...((data?.data as Progress) ?? {}) });
  saveProgress(merged);
  await supabase.from('progress').upsert({ user_id: uid, data: merged, updated_at: new Date().toISOString() });
  return { progress: merged, synced: true };
}

let timer: ReturnType<typeof setTimeout> | undefined;
/** Debounced pull → merge → push. Callers must `saveProgress(p)` first; `p` is kept for call-site compatibility. */
export function pushProgress(_p?: Progress, delay = 0): Promise<void> {
  return new Promise(resolve => {
    clearTimeout(timer);
    timer = setTimeout(async () => { await syncProgress(); resolve(); }, delay);
  });
}
