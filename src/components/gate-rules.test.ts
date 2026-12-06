import { describe, it, expect } from 'vitest';
import { relSlug, isPreviewSlug, isHomeSlug } from './gate-rules';

describe('relSlug', () => {
  it('maps the base root to the empty (home) slug', () => {
    expect(relSlug('/', '/')).toBe('');
    expect(relSlug('/oracle-oca-ocp-study/', '/oracle-oca-ocp-study/')).toBe('');
    expect(relSlug('/oracle-oca-ocp-study', '/oracle-oca-ocp-study/')).toBe('');
  });
  it('strips the base and surrounding slashes', () => {
    expect(relSlug('/roadmap/', '/')).toBe('roadmap');
    expect(relSlug('/oracle-oca-ocp-study/roadmap/', '/oracle-oca-ocp-study/')).toBe('roadmap');
    expect(relSlug('/oracle-oca-ocp-study/lessons/oca/01-kien-truc/', '/oracle-oca-ocp-study/'))
      .toBe('lessons/oca/01-kien-truc');
  });
});

describe('isPreviewSlug', () => {
  it('allows the exact preview pages', () => {
    for (const s of ['', 'roadmap', 'khoa-hoc/oca', 'khoa-hoc/ocp', 'login', '404'])
      expect(isPreviewSlug(s)).toBe(true);
  });
  it('allows the day-1 sample lesson of each exam', () => {
    expect(isPreviewSlug('lessons/oca/01-kien-truc')).toBe(true);
    expect(isPreviewSlug('lessons/ocp/01-backup-recovery-khai-niem')).toBe(true);
  });
  it('locks other lessons, labs, commands, glossary and luyen-thi', () => {
    for (const s of [
      'lessons/oca/02-cong-cu-quan-tri', 'lessons/oca/10-audit',
      'lessons/ocp/02-cau-hinh-rman', 'labs/lab-01', 'commands/rman',
      'architectures/rac', 'tuning/awr-ash-addm', 'glossary',
      'luyen-thi', 'luyen-thi/admin', 'khoa-hoc',
    ])
      expect(isPreviewSlug(s)).toBe(false);
  });
});

describe('isHomeSlug', () => {
  it('is true only for the empty slug', () => {
    expect(isHomeSlug('')).toBe(true);
    expect(isHomeSlug('roadmap')).toBe(false);
  });
});
