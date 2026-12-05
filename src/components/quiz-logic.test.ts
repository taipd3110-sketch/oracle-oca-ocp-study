import { describe, it, expect } from 'vitest';
import { isCorrect, score, buildExam, recordAnswer, emptyProgress, toggleItem, isItemDone, countDoneItems, type Question } from './quiz-logic';

const q = (id: string, answer: string[], topic = 'sql'): Question => ({
  id, exam: '1z0-082', stem: 's', options: ['A', 'B', 'C', 'D'].map(k => ({ key: k, text: k })),
  answer, multi: answer.length > 1, explanation: '', flags: [], topic, sources: [],
});

/** mulberry32: small deterministic PRNG for tests. */
const seeded = (seed: number) => () => {
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};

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
  it('spreads exams across topics in proportion to the bank (±1)', () => {
    const sizes: Record<string, number> = { sql: 50, undo: 33, rman: 17 };
    const bank = Object.entries(sizes).flatMap(([t, n]) => Array.from({ length: n }, (_, i) => q(`${t}${i}`, ['A'], t)));
    for (const count of [7, 40, 61, 100]) {
      const e = buildExam(bank, count, seeded(count));
      expect(e.length).toBe(count);
      expect(new Set(e.map(x => x.id)).size).toBe(count);
      for (const [t, n] of Object.entries(sizes)) {
        const got = e.filter(x => x.topic === t).length;
        expect(Math.abs(got - (count * n) / 100)).toBeLessThanOrEqual(1);
      }
    }
  });
  it('gives every topic at least one question when count >= number of topics', () => {
    const bank = [...Array.from({ length: 97 }, (_, i) => q(`s${i}`, ['A'], 'sql')), q('u1', ['A'], 'undo'), q('u2', ['B'], 'undo'), q('r1', ['C'], 'rman')];
    const e = buildExam(bank, 3, seeded(1));
    expect(e.length).toBe(3);
    expect(new Set(e.map(x => x.topic))).toEqual(new Set(['sql', 'undo', 'rman']));
  });
  it('totals min(count, usable) and never includes unanswerable questions', () => {
    const bad: Question = { ...q('x1', ['A'], 'undo'), options: [{ key: 'A', text: 'A' }] };
    const bank = [q('1', ['A']), q('2', [], 'undo'), q('3', ['B'], 'undo'), bad, q('4', ['C'], 'rman'), q('5', [], 'rman')];
    for (const count of [0, 1, 2, 3, 10]) {
      const e = buildExam(bank, count, seeded(count));
      expect(e.length).toBe(Math.min(count, 3));
      expect(e.every(x => x.answer.length > 0 && x.options.length >= 2)).toBe(true);
    }
  });
  it('is deterministic with a seeded rnd', () => {
    const bank = Array.from({ length: 60 }, (_, i) => q(String(i), ['A'], ['sql', 'undo', 'rman'][i % 3]));
    const ids = (s: number) => buildExam(bank, 20, seeded(s)).map(x => x.id);
    expect(ids(42)).toEqual(ids(42));
    expect(ids(42)).not.toEqual(ids(7));
  });
  it('clears a wrong mark once answered right', () => {
    let p = recordAnswer(emptyProgress(), 'x', false);
    expect(p.wrong.x).toBe(1);
    p = recordAnswer(p, 'x', true);
    expect(p.wrong.x).toBeUndefined(); expect(p.right.x).toBe(1);
  });
});

describe('lesson/lab items', () => {
  it('toggles a slug done then undone, stamping a per-key timestamp', () => {
    let p = toggleItem(emptyProgress(), 'sql/select', 100);
    expect(isItemDone(p, 'sql/select')).toBe(true);
    expect(p.items['sql/select']).toBe(true);
    expect(p.updated?.['items:sql/select']).toBe(100);
    p = toggleItem(p, 'sql/select', 200);                // untick = tombstone (key removed)
    expect(isItemDone(p, 'sql/select')).toBe(false);
    expect(p.items['sql/select']).toBeUndefined();
    expect(p.updated?.['items:sql/select']).toBe(200);
  });

  it('isItemDone is false for unknown slugs and tolerates old data missing `items`', () => {
    expect(isItemDone(emptyProgress(), 'nope')).toBe(false);
    expect(isItemDone({ items: undefined } as never, 'nope')).toBe(false);
  });

  it('counts done items among a given slug list, ignoring others and dupes', () => {
    let p = toggleItem(emptyProgress(), 'a', 1);
    p = toggleItem(p, 'b', 1);
    p = toggleItem(p, 'z', 1);                            // not in the course list below
    expect(countDoneItems(p, ['a', 'b', 'c'])).toBe(2);  // 'z' excluded, 'c' not done
    expect(countDoneItems(p, ['a', 'a', 'b'])).toBe(2);  // duplicate slug counted once
    expect(countDoneItems(emptyProgress(), ['a', 'b'])).toBe(0);
    expect(countDoneItems({ items: undefined } as never, ['a'])).toBe(0);
  });
});
