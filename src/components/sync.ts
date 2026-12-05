import { type Progress, loadProgress, saveProgress, emptyProgress } from './quiz-logic';
import { supabase } from '../lib/supabase';

/** Merge two progress snapshots: union of sets, max of counters, exam history de-duplicated by date. */
export function mergeProgress(a: Progress, b: Progress): Progress {
  const max = (x: Record<string, number>, y: Record<string, number>) => {
    const o = { ...x };
    for (const [k, v] of Object.entries(y)) o[k] = Math.max(o[k] ?? 0, v);
    return o;
  };
  const exams = [...a.exams, ...b.exams.filter(e => !a.exams.some(x => x.date === e.date))]
    .sort((x, y) => x.date.localeCompare(y.date));
  return { right: max(a.right, b.right), wrong: max(a.wrong, b.wrong), starred: { ...a.starred, ...b.starred }, days: { ...a.days, ...b.days }, exams };
}

async function userId(): Promise<string | null> {
  if (!supabase) return null;
  const { data } = await supabase.auth.getSession();
  return data.session?.user.id ?? null;
}

/** Pull from the server (if signed in), merge with local, push back. */
export async function syncProgress(): Promise<{ progress: Progress; synced: boolean }> {
  const local = loadProgress();
  const uid = await userId();
  if (!supabase || !uid) return { progress: local, synced: false };
  const { data, error } = await supabase.from('progress').select('data').eq('user_id', uid).maybeSingle();
  if (error) return { progress: local, synced: false };
  const merged = mergeProgress(local, { ...emptyProgress(), ...((data?.data as Progress) ?? {}) });
  saveProgress(merged);
  await pushProgress(merged);
  return { progress: merged, synced: true };
}

let timer: ReturnType<typeof setTimeout> | undefined;
export function pushProgress(p: Progress, delay = 0): Promise<void> {
  return new Promise(resolve => {
    clearTimeout(timer);
    timer = setTimeout(async () => {
      const uid = await userId();
      if (supabase && uid) {
        await supabase.from('progress').upsert({ user_id: uid, data: p, updated_at: new Date().toISOString() });
      }
      resolve();
    }, delay);
  });
}
