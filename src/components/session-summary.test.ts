import { describe, it, expect } from 'vitest';
import { sessionSummary } from './session-summary';
import type { Question } from './quiz-logic';

const q = (id: string, topic: string): Question => ({
  id, exam: '1z0-082', stem: 's', options: [{ key: 'A', text: 'a' }, { key: 'B', text: 'b' }],
  answer: ['A'], multi: false, explanation: '', flags: [], topic, sources: [],
});

describe('sessionSummary', () => {
  const list = [q('1', 'sql'), q('2', 'sql'), q('3', 'backup'), q('4', 'backup'), q('5', 'net')];

  it('counts checked / correct / wrong and keeps skipped separate', () => {
    const s = sessionSummary(list, { '1': true, '2': false, '3': true, '4': true });
    expect(s).toMatchObject({ total: 5, checked: 4, correct: 3, wrong: 1, skipped: 1, pct: 75 });
    expect(s.wrongIdx).toEqual([1]);
    expect(s.skippedIdx).toEqual([4]);
  });

  it('per-topic covers checked questions only, weakest first', () => {
    const s = sessionSummary(list, { '1': true, '2': false, '3': true, '4': true });
    expect(s.byTopic).toEqual([
      { topic: 'sql', correct: 1, checked: 2 },
      { topic: 'backup', correct: 2, checked: 2 },
    ]);
  });

  it('handles an empty session without dividing by zero', () => {
    const s = sessionSummary(list, {});
    expect(s).toMatchObject({ checked: 0, correct: 0, pct: 0, skipped: 5, byTopic: [] });
  });
});
