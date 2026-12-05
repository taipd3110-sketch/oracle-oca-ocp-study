import { describe, it, expect, vi, beforeEach } from 'vitest';

const db = vi.hoisted(() => ({ selectError: null as unknown, upsertError: null as unknown, upserts: 0 }));
vi.mock('../lib/supabase', () => ({
  supabase: {
    auth: { getSession: async () => ({ data: { session: { user: { id: 'u1' } } } }) },
    from: () => ({
      select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: null, error: db.selectError }) }) }),
      upsert: async () => { db.upserts++; return { error: db.upsertError }; },
    }),
  },
}));

import { syncProgress, pushProgress, flushPendingPush, subscribeSyncStatus, getSyncStatus, type SyncStatus } from './sync';

beforeEach(() => { db.selectError = null; db.upsertError = null; db.upserts = 0; });

describe('sync status store', () => {
  it('reports syncing then ok, and stops after unsubscribe', async () => {
    const seen: SyncStatus['state'][] = [];
    const unsub = subscribeSyncStatus(s => seen.push(s.state));
    const r = await syncProgress();
    expect(r.synced).toBe(true);
    expect(seen.slice(-2)).toEqual(['syncing', 'ok']);
    unsub();
    db.upsertError = { message: 'x' };
    await syncProgress();
    expect(seen.at(-1)).toBe('ok');
  });

  it('upsert error (e.g. RLS) is reported, not shown as synced', async () => {
    db.upsertError = { message: 'new row violates row-level security policy' };
    const r = await syncProgress();
    expect(r.synced).toBe(false);
    expect(getSyncStatus()).toEqual({ state: 'error', message: 'new row violates row-level security policy' });
  });

  it('select error is reported', async () => {
    db.selectError = { message: 'offline' };
    await syncProgress();
    expect(getSyncStatus().state).toBe('error');
    expect(db.upserts).toBe(0);
  });
});

describe('flushPendingPush', () => {
  it('runs a pending debounced push immediately and resolves every waiter', async () => {
    const a = pushProgress(undefined, 60_000);
    const b = pushProgress(undefined, 60_000);
    flushPendingPush();
    await Promise.all([a, b]);
    expect(db.upserts).toBe(1);
    flushPendingPush(); // no-op when nothing pending
    expect(db.upserts).toBe(1);
  });
});
