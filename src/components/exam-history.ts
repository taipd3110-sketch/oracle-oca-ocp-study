import type { Question } from './quiz-logic';

/**
 * Finished mock-exam attempts, kept LOCAL per device/browser (no Supabase sync, by design).
 * Each attempt stores per-question detail so the history page can colour the grid and show
 * the review panel. `result` (id -> correct) is computed at save time, so colouring the grid
 * never needs the question bank re-loaded.
 */
export const EXAM_HISTORY_KEY = 'oracle-exam-history-v1';
export const HISTORY_CAP = 50;

export interface Attempt {
  id: string;
  exam: string;
  at: number;                       // ms epoch when finished
  total: number;
  correct: number;
  pct: number;
  pass: boolean;
  durationSec?: number;
  ids: string[];                    // question ids in exam order
  answers: Record<string, string[]>;
  result: Record<string, boolean>;  // id -> correct, computed at save time
}

type Store = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;
const defaultStore = (): Store | null => (typeof localStorage === 'undefined' ? null : localStorage);

function isAttempt(a: unknown): a is Attempt {
  const o = a as Attempt;
  return !!o && typeof o.id === 'string' && typeof o.exam === 'string' && typeof o.at === 'number'
    && Array.isArray(o.ids) && !!o.answers && typeof o.answers === 'object'
    && !!o.result && typeof o.result === 'object';
}

/** Returns attempts newest-first; [] when missing/corrupt. */
export function loadHistory(store: Store | null = defaultStore()): Attempt[] {
  try {
    const raw = store?.getItem(EXAM_HISTORY_KEY);
    if (!raw) return [];
    const arr = JSON.parse(raw);
    return Array.isArray(arr) ? arr.filter(isAttempt) : [];
  } catch { return []; }
}

/** Prepend an attempt (newest first), cap the list, and persist. Returns the new list. */
export function saveAttempt(a: Attempt, store: Store | null = defaultStore()): Attempt[] {
  const list = [a, ...loadHistory(store)].slice(0, HISTORY_CAP);
  try { store?.setItem(EXAM_HISTORY_KEY, JSON.stringify(list)); } catch { /* quota/private mode: best effort */ }
  return list;
}

/** Remove one attempt by id and persist. Returns the new list. */
export function deleteAttempt(id: string, store: Store | null = defaultStore()): Attempt[] {
  const list = loadHistory(store).filter(a => a.id !== id);
  try { store?.setItem(EXAM_HISTORY_KEY, JSON.stringify(list)); } catch { /* ignore */ }
  return list;
}

/** Drop every stored attempt. */
export function clearHistory(store: Store | null = defaultStore()) {
  try { store?.removeItem(EXAM_HISTORY_KEY); } catch { /* ignore */ }
}

/** Build the id -> correct map for an attempt (used at save time in Quiz). */
export function resultMap(questions: Question[], answers: Record<string, string[]>, isCorrect: (q: Question, picked: string[]) => boolean): Record<string, boolean> {
  const r: Record<string, boolean> = {};
  for (const q of questions) r[q.id] = isCorrect(q, answers[q.id] ?? []);
  return r;
}

/** A short unique id for an attempt. */
export const newAttemptId = (): string =>
  `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
