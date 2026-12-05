export interface Option { key: string; text: string }
export interface Question {
  id: string; exam: string; stem: string; options: Option[]; answer: string[];
  multi: boolean; explanation: string; flags: string[]; topic: string;
  sources: { source: string; num: number }[]; altAnswers?: { source: string; answer: string[] }[];
  note?: string; noteBy?: 'ai' | 'human'; reviewed?: boolean;
}

export function isCorrect(q: Question, picked: string[]): boolean {
  const a = [...q.answer].sort().join(',');
  const p = [...new Set(picked)].sort().join(',');
  return a.length > 0 && a === p;
}

export function shuffle<T>(arr: T[], rnd: () => number = Math.random): T[] {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/**
 * Build a mock exam: questions with a usable answer, spread across topics in proportion to the bank.
 * Seats are allocated by largest-remainder rounding; every topic gets at least 1 when count >= number of topics.
 */
export function buildExam(bank: Question[], count: number, rnd: () => number = Math.random): Question[] {
  const usable = bank.filter(q => q.answer.length > 0 && q.options.length >= 2);
  const n = Math.max(0, Math.min(Math.floor(count), usable.length));
  if (n === 0) return [];
  const groups = new Map<string, Question[]>();
  for (const q of usable) (groups.get(q.topic) ?? groups.set(q.topic, []).get(q.topic)!).push(q);
  const g = [...groups.values()].map(qs => ({ qs, quota: (n * qs.length) / usable.length, alloc: 0 }));
  const minOne = n >= g.length;
  for (const t of g) t.alloc = Math.max(minOne ? 1 : 0, Math.floor(t.quota));
  let sum = g.reduce((a, t) => a + t.alloc, 0);
  // Too many seats (only after the min-1 bump): take back from the most over-allocated topics.
  while (sum > n) {
    let best: (typeof g)[number] | undefined;
    for (const t of g) if (t.alloc > 1 && (!best || t.alloc - t.quota > best.alloc - best.quota)) best = t;
    best!.alloc--; sum--;
  }
  // Too few seats: hand out by largest remainder, never exceeding a topic's size.
  while (sum < n) {
    let best: (typeof g)[number] | undefined;
    for (const t of g) if (t.alloc < t.qs.length && (!best || t.quota - t.alloc > best.quota - best.alloc)) best = t;
    best!.alloc++; sum++;
  }
  return shuffle(g.flatMap(t => shuffle(t.qs, rnd).slice(0, t.alloc)), rnd);
}

export interface Score { correct: number; total: number; pct: number; byTopic: Record<string, { correct: number; total: number }> }

export function score(questions: Question[], answers: Record<string, string[]>): Score {
  const byTopic: Score['byTopic'] = {};
  let correct = 0;
  for (const q of questions) {
    const ok = isCorrect(q, answers[q.id] ?? []);
    if (ok) correct++;
    const t = (byTopic[q.topic] ??= { correct: 0, total: 0 });
    t.total++; if (ok) t.correct++;
  }
  const total = questions.length;
  return { correct, total, pct: total ? Math.round((correct / total) * 100) : 0, byTopic };
}

// ---- progress stored in localStorage ----
const KEY = 'oracle-study-progress-v1';
export interface Progress {
  wrong: Record<string, number>;      // question id -> times wrong
  right: Record<string, number>;
  starred: Record<string, true>;
  exams: { exam: string; date: string; pct: number; correct: number; total: number }[];
  days: Record<string, true>;         // roadmap days completed
  items: Record<string, true>;        // lessons/labs completed, keyed by slug
  /** ms timestamp of the last change per key ("days:5", "items:<slug>", "starred:<id>", "wrong:<id>"); a key absent from its map is a tombstone. Optional for old stored data. */
  updated?: Record<string, number>;
}
export const emptyProgress = (): Progress => ({ wrong: {}, right: {}, starred: {}, exams: [], days: {}, items: {}, updated: {} });

export function loadProgress(): Progress {
  if (typeof localStorage === 'undefined') return emptyProgress();
  try { return { ...emptyProgress(), ...JSON.parse(localStorage.getItem(KEY) ?? '{}') }; }
  catch { return emptyProgress(); }
}
export function saveProgress(p: Progress) {
  if (typeof localStorage !== 'undefined') localStorage.setItem(KEY, JSON.stringify(p));
}
/** A right answer clears the question from `wrong` (tombstone); a wrong answer increments it. Both stamp `wrong:<id>`. */
export function recordAnswer(p: Progress, id: string, ok: boolean, now = Date.now()): Progress {
  const n = { ...p, wrong: { ...p.wrong }, right: { ...p.right }, updated: { ...p.updated, [`wrong:${id}`]: now } };
  if (ok) { n.right[id] = (n.right[id] ?? 0) + 1; delete n.wrong[id]; }
  else n.wrong[id] = (n.wrong[id] ?? 0) + 1;
  return n;
}
function toggleKey(p: Progress, field: 'starred' | 'days' | 'items', key: string, now: number): Progress {
  const m: Record<string, true> = { ...p[field] };
  if (m[key]) delete m[key]; else m[key] = true;
  return { ...p, [field]: m, updated: { ...p.updated, [`${field}:${key}`]: now } };
}
export const toggleStarred = (p: Progress, id: string, now = Date.now()) => toggleKey(p, 'starred', id, now);
export const toggleDay = (p: Progress, day: number | string, now = Date.now()) => toggleKey(p, 'days', String(day), now);
/** Toggle completion of a lesson/lab by its slug (mirrors `days`: tombstone + per-key timestamp). */
export const toggleItem = (p: Progress, slug: string, now = Date.now()) => toggleKey(p, 'items', slug, now);
/** Whether a lesson/lab slug is marked done. */
export const isItemDone = (p: Progress, slug: string): boolean => p.items?.[slug] === true;
/** Count how many of `slugs` are marked done (for course %). Duplicate slugs are counted once. */
export const countDoneItems = (p: Progress, slugs: string[]): number => {
  const items = p.items ?? {};
  return new Set(slugs.filter(s => items[s] === true)).size;
};
