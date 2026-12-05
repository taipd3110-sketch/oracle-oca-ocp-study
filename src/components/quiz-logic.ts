export interface Option { key: string; text: string }
export interface Question {
  id: string; exam: string; stem: string; options: Option[]; answer: string[];
  multi: boolean; explanation: string; flags: string[]; topic: string;
  sources: { source: string; num: number }[]; altAnswers?: { source: string; answer: string[] }[];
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

/** Build a mock exam: questions with a usable answer, spread across topics in proportion to the bank. */
export function buildExam(bank: Question[], count: number, rnd: () => number = Math.random): Question[] {
  const usable = bank.filter(q => q.answer.length > 0 && q.options.length >= 2);
  return shuffle(usable, rnd).slice(0, Math.min(count, usable.length));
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
  /** ms timestamp of the last change per key ("days:5", "starred:<id>", "wrong:<id>"); a key absent from its map is a tombstone. Optional for old stored data. */
  updated?: Record<string, number>;
}
export const emptyProgress = (): Progress => ({ wrong: {}, right: {}, starred: {}, exams: [], days: {}, updated: {} });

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
function toggleKey(p: Progress, field: 'starred' | 'days', key: string, now: number): Progress {
  const m: Record<string, true> = { ...p[field] };
  if (m[key]) delete m[key]; else m[key] = true;
  return { ...p, [field]: m, updated: { ...p.updated, [`${field}:${key}`]: now } };
}
export const toggleStarred = (p: Progress, id: string, now = Date.now()) => toggleKey(p, 'starred', id, now);
export const toggleDay = (p: Progress, day: number | string, now = Date.now()) => toggleKey(p, 'days', String(day), now);
