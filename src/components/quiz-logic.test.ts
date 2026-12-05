import { describe, it, expect } from 'vitest';
import { isCorrect, score, buildExam, recordAnswer, emptyProgress, type Question } from './quiz-logic';

const q = (id: string, answer: string[], topic = 'sql'): Question => ({
  id, exam: '1z0-082', stem: 's', options: ['A', 'B', 'C', 'D'].map(k => ({ key: k, text: k })),
  answer, multi: answer.length > 1, explanation: '', flags: [], topic, sources: [],
});

describe('quiz logic', () => {
  it('grades single and multi answers, order-insensitive', () => {
    expect(isCorrect(q('1', ['B']), ['B'])).toBe(true);
    expect(isCorrect(q('1', ['A', 'C']), ['C', 'A'])).toBe(true);
    expect(isCorrect(q('1', ['A', 'C']), ['A'])).toBe(false);
    expect(isCorrect(q('1', ['A', 'C']), ['A', 'C', 'D'])).toBe(false);
  });
  it('never marks a question without an answer key as correct', () => {
    expect(isCorrect(q('1', []), [])).toBe(false);
  });
  it('scores by topic', () => {
    const qs = [q('1', ['A'], 'sql'), q('2', ['B'], 'undo'), q('3', ['C'], 'undo')];
    const s = score(qs, { '1': ['A'], '2': ['B'], '3': ['A'] });
    expect(s.correct).toBe(2); expect(s.pct).toBe(67);
    expect(s.byTopic.undo).toEqual({ correct: 1, total: 2 });
  });
  it('builds exams only from answerable questions and caps at bank size', () => {
    const bank = [q('1', ['A']), q('2', []), q('3', ['C'])];
    const e = buildExam(bank, 10);
    expect(e.length).toBe(2);
    expect(e.every(x => x.answer.length)).toBe(true);
  });
  it('clears a wrong mark once answered right', () => {
    let p = recordAnswer(emptyProgress(), 'x', false);
    expect(p.wrong.x).toBe(1);
    p = recordAnswer(p, 'x', true);
    expect(p.wrong.x).toBeUndefined(); expect(p.right.x).toBe(1);
  });
});
