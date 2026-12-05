import { describe, it, expect } from 'vitest';
import { roadmapStatus, ROADMAP, type Day } from './roadmap';

const d = (day: number): Day => ({ day, title: `T${day}`, focus: `F${day}`, lessons: [], labs: [] });
const days = (...ns: number[]): Record<string, true> =>
  Object.fromEntries(ns.map(n => [String(n), true as const]));

describe('roadmapStatus', () => {
  it('suggests day 1 when nothing is done', () => {
    const s = roadmapStatus({}, [d(1), d(2), d(3)]);
    expect(s.finished).toBe(false);
    expect(s.next?.day).toBe(1);
    expect(s).toMatchObject({ count: 0, total: 3, pct: 0 });
  });

  it('suggests the first uncompleted day, skipping gaps', () => {
    const s = roadmapStatus(days(1, 2, 3, 5), [d(1), d(2), d(3), d(4), d(5)]);
    expect(s.finished).toBe(false);
    expect(s.next?.day).toBe(4);
    expect(s.count).toBe(4);
  });

  it('reports finished with no next day when every day is done', () => {
    const s = roadmapStatus(days(1, 2, 3), [d(1), d(2), d(3)]);
    expect(s.finished).toBe(true);
    expect(s.next).toBeUndefined();
    expect(s).toMatchObject({ count: 3, total: 3, pct: 100 });
  });

  it('is finished when all 30 real roadmap days are completed', () => {
    const all = days(...ROADMAP.map(x => x.day));
    const s = roadmapStatus(all);
    expect(s.finished).toBe(true);
    expect(s.next).toBeUndefined();
    expect(s.count).toBe(ROADMAP.length);
    expect(s.pct).toBe(100);
  });

  it('is not finished for an empty roadmap', () => {
    expect(roadmapStatus({}, []).finished).toBe(false);
  });
});
