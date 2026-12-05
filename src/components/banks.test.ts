import { describe, it, expect, vi } from 'vitest';

vi.mock('../lib/supabase', () => ({ supabase: null }));

import { loadBank, BankError } from './banks';

type R = { data: unknown; error: { message: string } | null };

/** Fake client: first query = bank row (maybeSingle), probe = select('exam').limit(1). */
function fake(row: R, probe: R = { data: [], error: null }, email = 'a@b.c') {
  return {
    from: () => ({
      select: (cols: string) => cols === 'questions'
        ? { eq: () => ({ maybeSingle: async () => row }) }
        : { limit: async () => probe },
    }),
    auth: { getSession: async () => ({ data: { session: email ? { user: { email } } : null } }) },
  } as never;
}

async function kindOf(p: Promise<unknown>) {
  try { await p; return 'ok'; } catch (e) { return e instanceof BankError ? e.kind : 'other'; }
}

describe('loadBank classification', () => {
  it('returns questions when the row exists', async () => {
    expect(await loadBank('1z0-082', fake({ data: { questions: [{ id: 'q1' }] }, error: null }))).toEqual([{ id: 'q1' }]);
  });

  it('not-allowed when no bank is readable at all, with the session email', async () => {
    const err = await loadBank('1z0-082', fake({ data: null, error: null })).catch(e => e);
    expect(err).toBeInstanceOf(BankError);
    expect(err.kind).toBe('not-allowed');
    expect(err.email).toBe('a@b.c');
  });

  it('not-imported when another bank is readable', async () => {
    expect(await kindOf(loadBank('1z0-083', fake({ data: null, error: null }, { data: [{ exam: '1z0-082' }], error: null })))).toBe('not-imported');
  });

  it('network on a Supabase error (bank query or probe)', async () => {
    expect(await kindOf(loadBank('x', fake({ data: null, error: { message: 'boom' } })))).toBe('network');
    expect(await kindOf(loadBank('x', fake({ data: null, error: null }, { data: null, error: { message: 'boom' } })))).toBe('network');
  });

  it('local-missing on 404 without Supabase config, network on other failures', async () => {
    const res = (status: number) => async () => ({ ok: status === 200, status, json: async () => [{ id: 'q' }] });
    expect(await kindOf(loadBank('x', null, res(404)))).toBe('local-missing');
    expect(await kindOf(loadBank('x', null, res(500)))).toBe('network');
    expect(await kindOf(loadBank('x', null, async () => { throw new Error('offline'); }))).toBe('network');
    expect(await loadBank('x', null, res(200))).toEqual([{ id: 'q' }]);
  });
});
