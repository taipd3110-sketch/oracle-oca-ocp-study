import { describe, it, expect, vi, beforeEach } from 'vitest';

// Controllable fake Supabase for the auth helpers.
const db = vi.hoisted(() => ({
  session: null as unknown,
  allowed: true,
  rpcCalls: 0,
  authCb: null as null | ((e: string, s: unknown) => void),
}));
vi.mock('../lib/supabase', () => ({
  supabase: {
    auth: {
      getSession: async () => ({ data: { session: db.session } }),
      onAuthStateChange: (cb: (e: string, s: unknown) => void) => {
        db.authCb = cb;
        return { data: { subscription: { unsubscribe: () => { db.authCb = null; } } } };
      },
    },
    rpc: async (_fn: string) => { db.rpcCalls++; return { data: db.allowed, error: null }; },
  },
}));

import { idToEmail, isAdmin, onAuthChange } from './auth';

beforeEach(() => {
  db.session = null; db.allowed = true; db.rpcCalls = 0; db.authCb = null;
  // minimal sessionStorage polyfill (node env)
  const store = new Map<string, string>();
  (globalThis as { sessionStorage: Storage }).sessionStorage = {
    get length() { return store.size; },
    key: (i: number) => [...store.keys()][i] ?? null,
    getItem: (k: string) => (store.has(k) ? store.get(k)! : null),
    setItem: (k: string, v: string) => void store.set(k, String(v)),
    removeItem: (k: string) => void store.delete(k),
    clear: () => store.clear(),
  } as Storage;
});

describe('idToEmail', () => {
  it('maps a bare username to the oracle-study.app domain (so "admin" works)', () => {
    expect(idToEmail('admin')).toBe('admin@oracle-study.app');
    expect(idToEmail('  Admin  ')).toBe('admin@oracle-study.app');
  });
  it('treats any value containing "@" as a real email, lower-cased', () => {
    expect(idToEmail('Me@Example.COM')).toBe('me@example.com');
  });
});

describe('isAdmin', () => {
  it('is false when signed out and does not call the rpc', async () => {
    db.session = null;
    expect(await isAdmin()).toBe(false);
    expect(db.rpcCalls).toBe(0);
  });

  it('is true when is_allowed() returns true, and caches per user id', async () => {
    db.session = { user: { id: 'u1' } };
    expect(await isAdmin()).toBe(true);
    expect(await isAdmin()).toBe(true);
    expect(db.rpcCalls).toBe(1); // second call served from cache
  });

  it('caches a false result too', async () => {
    db.session = { user: { id: 'u2' } }; db.allowed = false;
    expect(await isAdmin()).toBe(false);
    expect(await isAdmin()).toBe(false);
    expect(db.rpcCalls).toBe(1);
  });

  it('clears the cache on an auth change', async () => {
    db.session = { user: { id: 'u3' } };
    const off = onAuthChange(() => {});
    expect(await isAdmin()).toBe(true);
    expect(db.rpcCalls).toBe(1);
    db.authCb?.('SIGNED_IN', db.session); // fires cache clear
    expect(await isAdmin()).toBe(true);
    expect(db.rpcCalls).toBe(2); // re-queried after clear
    off();
  });
});
