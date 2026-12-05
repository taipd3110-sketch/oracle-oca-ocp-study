import type { Question } from './quiz-logic';

/** In-progress exam simulation, persisted so a page reload does not lose it (US-38). */
export const EXAM_STATE_KEY = 'oca-exam-sim';

export type SavedPhase = 'test' | 'review';
export interface ExamState {
  exam: string;
  ids: string[];
  answers: Record<string, string[]>;
  marked: Record<string, boolean>;
  end: number;
  idx: number;
  phase: SavedPhase;
}

type Store = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;
const defaultStore = (): Store | null => (typeof localStorage === 'undefined' ? null : localStorage);

export function saveExamState(s: ExamState, store: Store | null = defaultStore()) {
  try { store?.setItem(EXAM_STATE_KEY, JSON.stringify(s)); } catch { /* quota/private mode: best effort */ }
}

export function clearExamState(store: Store | null = defaultStore()) {
  try { store?.removeItem(EXAM_STATE_KEY); } catch { /* ignore */ }
}

/** Returns the saved exam, or null when missing/corrupt. A saved 'confirm' dialog resumes on the review screen. */
export function loadExamState(store: Store | null = defaultStore()): ExamState | null {
  try {
    const raw = store?.getItem(EXAM_STATE_KEY);
    if (!raw) return null;
    const s = JSON.parse(raw);
    if (!s || typeof s.exam !== 'string' || !Array.isArray(s.ids) || !s.ids.length || typeof s.end !== 'number' || !s.end) return null;
    const idx = Number.isInteger(s.idx) && s.idx >= 0 && s.idx < s.ids.length ? s.idx : 0;
    return {
      exam: s.exam, ids: s.ids.map(String), end: s.end, idx,
      answers: s.answers && typeof s.answers === 'object' ? s.answers : {},
      marked: s.marked && typeof s.marked === 'object' ? s.marked : {},
      phase: s.phase === 'test' ? 'test' : 'review',
    };
  } catch { return null; }
}

/** Seconds left before the original end time (0 when expired). */
export function secondsLeft(s: Pick<ExamState, 'end'>, now = Date.now()) {
  return Math.max(0, Math.round((s.end - now) / 1000));
}
export const isExpired = (s: Pick<ExamState, 'end'>, now = Date.now()) => secondsLeft(s, now) === 0;

/** Rebuilds the exam's question list in its original order; null if any question is no longer in the bank. */
export function rebuildQuestions(ids: string[], bank: Question[]): Question[] | null {
  const byId = new Map(bank.map(q => [q.id, q]));
  const qs = ids.map(id => byId.get(id));
  return qs.every(Boolean) ? (qs as Question[]) : null;
}
