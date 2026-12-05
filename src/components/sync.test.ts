import { describe, it, expect } from 'vitest';
import { mergeProgress } from './sync';
import { emptyProgress, recordAnswer, toggleStarred, toggleDay, type Progress } from './quiz-logic';

describe('mergeProgress', () => {
  it('unstar survives merge with a device that still has the star', () => {
    const other = toggleStarred(emptyProgress(), 'q1', 100);
    const mine = toggleStarred(other, 'q1', 200); // unstarred later
    expect(mergeProgress(mine, other).starred.q1).toBeUndefined();
    expect(mergeProgress(other, mine).starred.q1).toBeUndefined();
    // and a later re-star elsewhere wins over the tombstone
    expect(mergeProgress(mine, toggleStarred(emptyProgress(), 'q1', 300)).starred.q1).toBe(true);
  });

  it('untick of a roadmap day survives merge', () => {
    const other = toggleDay(emptyProgress(), 5, 100);
    const mine = toggleDay(other, 5, 200);
    expect(mergeProgress(other, mine).days['5']).toBeUndefined();
    expect(mergeProgress(mine, other).updated?.['days:5']).toBe(200);
  });

  it('a wrong answer cleared by a later right answer survives merge', () => {
    const other = recordAnswer(emptyProgress(), 'q1', false, 100);
    const mine = recordAnswer(other, 'q1', true, 200);
    const m = mergeProgress(other, mine);
    expect(m.wrong.q1).toBeUndefined();
    expect(m.right.q1).toBe(1);
    // a newer wrong answer on another device brings it back
    expect(mergeProgress(mine, recordAnswer(emptyProgress(), 'q1', false, 300)).wrong.q1).toBe(1);
  });

  it('merges old-format progress without `updated` (union / max)', () => {
    const old = { wrong: { a: 2 }, right: { a: 1 }, starred: { s: true }, exams: [], days: { '1': true } } as Progress;
    const cur = toggleDay(recordAnswer(emptyProgress(), 'b', false, 100), 2, 100);
    const m = mergeProgress(old, cur);
    expect(m.wrong).toEqual({ a: 2, b: 1 });
    expect(m.starred).toEqual({ s: true });
    expect(m.days).toEqual({ '1': true, '2': true });
    // a new-format tombstone beats old untimestamped data
    const unstar = toggleStarred(toggleStarred(emptyProgress(), 's', 1), 's', 2);
    expect(mergeProgress(old, unstar).starred.s).toBeUndefined();
  });

  it('keeps the union of exam history, de-duplicated', () => {
    const e = (exam: string, date: string) => ({ exam, date, pct: 50, correct: 1, total: 2 });
    const a = { ...emptyProgress(), exams: [e('1z0-082', '2026-01-02'), e('1z0-082', '2026-01-01')] };
    const b = { ...emptyProgress(), exams: [e('1z0-082', '2026-01-02'), e('1z0-083', '2026-01-03')] };
    expect(mergeProgress(a, b).exams.map(x => x.date)).toEqual(['2026-01-01', '2026-01-02', '2026-01-03']);
  });
});
