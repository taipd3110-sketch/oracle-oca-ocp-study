import { describe, it, expect } from 'vitest';
import { courseOutline, firstUnfinished, itemKey, COURSES } from './course';

describe('itemKey', () => {
  it('strips leading/trailing slashes to match LessonFooter progress keys', () => {
    expect(itemKey('/lessons/oca/01-kien-truc/')).toBe('lessons/oca/01-kien-truc');
    expect(itemKey('/labs/lab-02-kien-truc/')).toBe('labs/lab-02-kien-truc');
  });
});

describe('courseOutline', () => {
  const oca = courseOutline(COURSES[0]);
  const ocp = courseOutline(COURSES[1]);

  it('groups each course into 4 weeks', () => {
    expect(oca.weeks).toHaveLength(4);
    expect(ocp.weeks).toHaveLength(4);
    expect(oca.weeks[0].label).toBe('Tuần 1 · Ngày 1–4');
  });

  it('counts unique lessons and labs and keeps keys in LessonFooter form', () => {
    expect(oca.counts.lessons).toBe(oca.lessonKeys.length);
    expect(oca.counts.labs).toBe(oca.labKeys.length);
    expect(oca.lessonKeys).toContain('lessons/oca/01-kien-truc');
    expect(oca.lessonKeys.every(k => !k.startsWith('/') && !k.endsWith('/'))).toBe(true);
  });

  it('de-duplicates a slug reused across days (one row, one key)', () => {
    // OCP day 17 and 18 share ocp/03-thuc-hien-backup; day 19 and 20 share lab-15-recovery.
    expect(ocp.lessonKeys.filter(k => k === 'lessons/ocp/03-thuc-hien-backup')).toHaveLength(1);
    expect(ocp.labKeys.filter(k => k === 'labs/lab-15-recovery')).toHaveLength(1);
  });

  it('turns exam/review days into quiz rows that link to the practice page', () => {
    const quiz = oca.weeks.flatMap(w => w.rows).filter(r => r.kind === 'quiz');
    expect(quiz.length).toBeGreaterThan(0);
    expect(quiz.every(r => r.href.includes('/luyen-thi/?exam=1z0-082'))).toBe(true);
    expect(quiz.every(r => r.key === undefined)).toBe(true);
  });

  it('estimates a positive total duration', () => {
    expect(oca.counts.minutes).toBeGreaterThan(0);
  });
});

describe('firstUnfinished', () => {
  const oca = courseOutline(COURSES[0]);
  it('returns the very first item when nothing is done', () => {
    expect(firstUnfinished(oca, {})?.key).toBe('lessons/oca/01-kien-truc');
  });
  it('skips done items', () => {
    const r = firstUnfinished(oca, { 'lessons/oca/01-kien-truc': true });
    expect(r?.key).not.toBe('lessons/oca/01-kien-truc');
    expect(r?.key).toBeDefined();
  });
  it('falls back to the first item when all are done', () => {
    const all = Object.fromEntries([...oca.lessonKeys, ...oca.labKeys].map(k => [k, true as const]));
    expect(firstUnfinished(oca, all)?.key).toBe('lessons/oca/01-kien-truc');
  });
});
