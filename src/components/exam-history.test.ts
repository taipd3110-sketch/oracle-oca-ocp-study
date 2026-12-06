import { describe, it, expect } from 'vitest';
import {
  EXAM_HISTORY_KEY, HISTORY_CAP, loadHistory, saveAttempt, deleteAttempt, clearHistory,
  resultMap, newAttemptId, type Attempt,
} from './exam-history';
import { isCorrect, type Question } from './quiz-logic';

function memStore() {
  const m = new Map<string, string>();
  return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => { m.set(k, v); }, removeItem: (k: string) => { m.delete(k); }, m };
}
const attempt = (o: Partial<Attempt> = {}): Attempt => ({
  id: newAttemptId(), exam: '1z0-082', at: Date.now(), total: 2, correct: 1, pct: 50, pass: false,
  ids: ['a', 'b'], answers: { a: ['B'] }, result: { a: false, b: true }, ...o,
});

describe('exam history', () => {
  it('saves newest-first and round-trips under one key', () => {
    const s = memStore();
    saveAttempt(attempt({ id: 'one' }), s);
    saveAttempt(attempt({ id: 'two' }), s);
    expect([...s.m.keys()]).toEqual([EXAM_HISTORY_KEY]);
    expect(loadHistory(s).map(a => a.id)).toEqual(['two', 'one']);
  });

  it('caps the list at HISTORY_CAP, dropping the oldest', () => {
    const s = memStore();
    for (let i = 0; i < HISTORY_CAP + 5; i++) saveAttempt(attempt({ id: `a${i}` }), s);
    const list = loadHistory(s);
    expect(list).toHaveLength(HISTORY_CAP);
    expect(list[0].id).toBe(`a${HISTORY_CAP + 4}`);   // newest kept
    expect(list.some(a => a.id === 'a0')).toBe(false); // oldest dropped
  });

  it('deletes one attempt and clears all', () => {
    const s = memStore();
    saveAttempt(attempt({ id: 'x' }), s);
    saveAttempt(attempt({ id: 'y' }), s);
    expect(deleteAttempt('x', s).map(a => a.id)).toEqual(['y']);
    expect(loadHistory(s).map(a => a.id)).toEqual(['y']);
    clearHistory(s);
    expect(loadHistory(s)).toEqual([]);
  });

  it('ignores corrupt or non-array storage', () => {
    const s = memStore();
    s.setItem(EXAM_HISTORY_KEY, '{oops');
    expect(loadHistory(s)).toEqual([]);
    s.setItem(EXAM_HISTORY_KEY, JSON.stringify({ not: 'an array' }));
    expect(loadHistory(s)).toEqual([]);
    s.setItem(EXAM_HISTORY_KEY, JSON.stringify([{ id: 'ok', exam: 'e', at: 1, ids: [], answers: {}, result: {} }, { junk: true }]));
    expect(loadHistory(s).map(a => a.id)).toEqual(['ok']); // bad entries filtered out
    expect(loadHistory(null)).toEqual([]); // SSR: no store
  });

  it('computes the result map (id -> correct) from questions + answers', () => {
    const qs: Question[] = [
      { id: 'a', exam: 'e', stem: '', options: [], answer: ['B'], multi: false, explanation: '', flags: [], topic: 'sql', sources: [] },
      { id: 'b', exam: 'e', stem: '', options: [], answer: ['C'], multi: false, explanation: '', flags: [], topic: 'sql', sources: [] },
    ];
    expect(resultMap(qs, { a: ['B'], b: ['A'] }, isCorrect)).toEqual({ a: true, b: false });
  });

  it('generates distinct attempt ids', () => {
    expect(newAttemptId()).not.toBe(newAttemptId());
  });
});
