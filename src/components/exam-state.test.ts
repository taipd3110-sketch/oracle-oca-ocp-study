import { describe, it, expect } from 'vitest';
import { EXAM_STATE_KEY, saveExamState, loadExamState, clearExamState, isExpired, secondsLeft, rebuildQuestions, type ExamState } from './exam-state';
import type { Question } from './quiz-logic';

function memStore() {
  const m = new Map<string, string>();
  return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => { m.set(k, v); }, removeItem: (k: string) => { m.delete(k); }, m };
}
const state = (o: Partial<ExamState> = {}): ExamState => ({
  exam: '1z0-082', ids: ['a', 'b', 'c'], answers: { a: ['B'] }, marked: { b: true }, end: 10_000, idx: 1, phase: 'test', ...o,
});
const q = (id: string) => ({ id } as Question);

describe('exam state', () => {
  it('saves and loads round-trip under one key', () => {
    const s = memStore();
    saveExamState(state(), s);
    expect([...s.m.keys()]).toEqual([EXAM_STATE_KEY]);
    expect(loadExamState(s)).toEqual(state());
  });
  it('resumes a saved confirm dialog on the review screen and rejects corrupt data', () => {
    const s = memStore();
    s.setItem(EXAM_STATE_KEY, JSON.stringify({ ...state(), phase: 'confirm', idx: 99 }));
    expect(loadExamState(s)).toMatchObject({ phase: 'review', idx: 0 });
    s.setItem(EXAM_STATE_KEY, '{oops');
    expect(loadExamState(s)).toBeNull();
    s.setItem(EXAM_STATE_KEY, JSON.stringify({ exam: 'x', ids: [] }));
    expect(loadExamState(s)).toBeNull();
    expect(loadExamState(memStore())).toBeNull();
  });
  it('detects expiry from the original end time', () => {
    expect(secondsLeft(state({ end: 65_000 }), 0)).toBe(65);
    expect(isExpired(state({ end: 65_000 }), 0)).toBe(false);
    expect(isExpired(state({ end: 65_000 }), 70_000)).toBe(true);
    expect(secondsLeft(state({ end: 65_000 }), 70_000)).toBe(0);
  });
  it('clears the saved exam', () => {
    const s = memStore();
    saveExamState(state(), s);
    clearExamState(s);
    expect(loadExamState(s)).toBeNull();
  });
  it('rebuilds questions in saved order, or null if one is gone', () => {
    const bank = [q('c'), q('a'), q('b')];
    expect(rebuildQuestions(['a', 'b', 'c'], bank)!.map(x => x.id)).toEqual(['a', 'b', 'c']);
    expect(rebuildQuestions(['a', 'z'], bank)).toBeNull();
  });
});
