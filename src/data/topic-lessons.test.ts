import { describe, it, expect } from 'vitest';
import { topicLessons } from './topic-lessons';
import type { Day } from './roadmap';

const d = (day: number, topic: string | undefined, lessons: string[]): Day =>
  ({ day, title: '', focus: '', lessons, labs: [], practice: { exam: 'x', topic } });

describe('topicLessons', () => {
  it('uses the first day with a lesson for each topic', () => {
    const m = topicLessons([d(1, 'a', []), d(2, 'a', ['/l/a2/']), d(3, 'a', ['/l/a3/']), d(4, 'b', ['/l/b/'])]);
    expect(m).toEqual({ a: '/l/a2/', b: '/l/b/' });
  });
  it('omits topics with no lesson and days without a topic', () => {
    expect(topicLessons([d(1, 'c', []), d(2, undefined, ['/l/x/'])])).toEqual({});
  });
  it('maps real roadmap topics to lesson paths', () => {
    expect(topicLessons().instance).toBe('/lessons/oca/01-kien-truc/');
  });
});
