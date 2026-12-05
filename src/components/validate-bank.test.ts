import { describe, it, expect } from 'vitest';
import { validateBank } from './validate-bank';

const q = (id: string, extra: Record<string, unknown> = {}) => ({
  id, stem: 'SECRET STEM', topic: 't', options: [{ key: 'A', text: 'a' }, { key: 'B', text: 'b' }], answer: ['A'], flags: [], ...extra,
});

describe('validateBank', () => {
  it('accepts a valid bank', () => {
    expect(validateBank([q('1'), q('2')])).toEqual({ ok: true, total: 2, invalid: 0, problems: [] });
  });
  it('rejects non-array', () => {
    const r = validateBank({ a: 1 });
    expect(r.ok).toBe(false);
    expect(r.problems[0]).toMatch(/mảng/);
  });
  it('reports field problems by index, max 3, without question text', () => {
    const r = validateBank([q('1'), q('2', { stem: 5 }), q('3', { options: [{ key: 'A' }] }), q('4', { answer: 'A' }), q('5', { flags: null }), 'x']);
    expect(r.ok).toBe(false);
    expect(r.invalid).toBe(5);
    expect(r.problems).toEqual(['#1: stem không phải chuỗi', '#2: options phải là mảng {key,text}', '#3: answer phải là mảng chuỗi']);
    expect(r.problems.join(' ')).not.toContain('SECRET');
  });
  it('flags duplicate ids', () => {
    const r = validateBank([q('1'), q('1')]);
    expect(r).toMatchObject({ ok: false, invalid: 1, problems: ['#1: id trùng'] });
  });
});
