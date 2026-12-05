import { describe, it, expect, vi, beforeEach } from 'vitest';

// Controllable fake Supabase: select/upsert can be held open to simulate a slow network (SYNC-07).
const db = vi.hoisted(() => ({
  remote: null as unknown,
  upserted: [] as unknown[],
  holdSelect: null as Promise<void> | null,
  holdUpsert: null as Promise<void> | null,
  onSelect: () => {},
  onUpsert: () => {},
}));
vi.mock('../lib/supabase', () => ({
  supabase: {
    auth: { getSession: async () => ({ data: { session: { user: { id: 'u1' } } } }) },
    from: () => ({
      select: () => ({ eq: () => ({ maybeSingle: async () => {
        db.onSelect(); if (db.holdSelect) await db.holdSelect;
        return { data: db.remote ? { data: db.remote } : null, error: null };
      } }) }),
      upsert: async (row: { data: unknown }) => {
        db.upserted.push(structuredClone(row.data));
        db.onUpsert(); if (db.holdUpsert) await db.holdUpsert;
        return { error: null };
      },
    }),
  },
}));
const store = new Map<string, string>();
vi.stubGlobal('localStorage', {
  getItem: (k: string) => store.get(k) ?? null,
  setItem: (k: string, v: string) => { store.set(k, v); },
  removeItem: (k: string) => { store.delete(k); },
});

import { mergeProgress, syncProgress } from './sync';
import { emptyProgress, recordAnswer, toggleStarred, toggleDay, toggleItem, loadProgress, saveProgress, type Progress } from './quiz-logic';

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

  it('untick of a lesson/lab item survives merge, and a newer re-tick wins', () => {
    const other = toggleItem(emptyProgress(), 'sql/select', 100);
    const mine = toggleItem(other, 'sql/select', 200);   // unticked later
    expect(mergeProgress(other, mine).items['sql/select']).toBeUndefined();
    expect(mergeProgress(mine, other).items['sql/select']).toBeUndefined();
    expect(mergeProgress(mine, other).updated?.['items:sql/select']).toBe(200);
    // a later re-tick elsewhere beats the tombstone
    expect(mergeProgress(mine, toggleItem(emptyProgress(), 'sql/select', 300)).items['sql/select']).toBe(true);
  });

  it('merges items from two devices by newest per-key timestamp', () => {
    const a = toggleItem(toggleItem(emptyProgress(), 'x', 10), 'y', 10);
    const b = toggleItem(emptyProgress(), 'z', 20);
    expect(mergeProgress(a, b).items).toEqual({ x: true, y: true, z: true });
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
    const old = { wrong: { a: 2 }, right: { a: 1 }, starred: { s: true }, exams: [], days: { '1': true } } as unknown as Progress;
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

describe('syncProgress race with local writes (SYNC-07)', () => {
  /** A gate: `wait` resolves once `open()` is called; `reached` resolves when the network call starts. */
  function gate() {
    let open!: () => void, hit!: () => void;
    const wait = new Promise<void>(r => { open = r; });
    const reached = new Promise<void>(r => { hit = r; });
    return { wait, open, reached, hit };
  }
  let local: Progress, remote: Progress;
  beforeEach(() => {
    store.clear(); db.upserted = []; db.holdSelect = db.holdUpsert = null; db.onSelect = db.onUpsert = () => {};
    local = toggleStarred(emptyProgress(), 'q0', 10);                 // only on this device
    remote = recordAnswer(emptyProgress(), 'q9', false, 20);          // only on the server
    db.remote = remote;
    saveProgress(local);
  });

  it('keeps an answer saved while the first sync is uploading (upsert in flight)', async () => {
    const g = gate(); db.holdUpsert = g.wait; db.onUpsert = g.hit;
    // Quiz mount: state = loadProgress(); syncProgress() starts.
    let state = loadProgress();
    const pending = syncProgress();
    await g.reached;
    // The learner answers q1 before the sync resolves: Quiz.persist() = setProgress + saveProgress (state is still pre-merge).
    state = recordAnswer(state, 'q1', true, 30); saveProgress(state);
    g.open();
    const r = await pending;
    state = r.progress;                                               // Quiz: setProgress(r.progress)
    expect(r.synced).toBe(true);
    expect(state.right.q1).toBe(1);                                   // the answer is not overwritten
    expect(state.updated?.['wrong:q1']).toBe(30);
    expect(state.wrong.q9).toBe(1);                                   // remote data still merged in
    expect(state.starred.q0).toBe(true);
    expect(loadProgress()).toEqual(state);                            // storage = component state
    // The next answer builds on the refreshed state, so storage keeps both answers.
    state = recordAnswer(state, 'q2', false, 40); saveProgress(state);
    expect(loadProgress().right.q1).toBe(1);
    expect(loadProgress().wrong.q2).toBe(1);
  });

  it('keeps an answer saved while the first sync is downloading (select in flight) and uploads it', async () => {
    const g = gate(); db.holdSelect = g.wait; db.onSelect = g.hit;
    let state = loadProgress();
    const pending = syncProgress();
    await g.reached;
    state = toggleStarred(state, 'q3', 30); saveProgress(state);
    g.open();
    const r = await pending;
    expect(r.progress.starred).toEqual({ q0: true, q3: true });
    expect(r.progress.wrong.q9).toBe(1);
    expect((db.upserted[0] as Progress).starred.q3).toBe(true);
    expect(loadProgress()).toEqual(r.progress);
  });

  it('keeps a lesson item ticked while the first sync is uploading, and uploads it next (D-17)', async () => {
    const g = gate(); db.holdUpsert = g.wait; db.onUpsert = g.hit;
    let state = loadProgress();
    const pending = syncProgress();
    await g.reached;
    // Learner ticks a lesson checkbox before the sync resolves.
    state = toggleItem(state, 'sql/joins', 30); saveProgress(state);
    g.open();
    const r = await pending;
    state = r.progress;
    expect(r.synced).toBe(true);
    expect(state.items['sql/joins']).toBe(true);          // the tick is not overwritten by the older merged snapshot
    expect(state.updated?.['items:sql/joins']).toBe(30);
    expect(state.wrong.q9).toBe(1);                        // remote data still merged in
    expect(state.starred.q0).toBe(true);
    expect(loadProgress()).toEqual(state);
  });

  it('an untick of a lesson item made during the upload beats the merged snapshot', async () => {
    const g = gate(); db.holdUpsert = g.wait; db.onUpsert = g.hit;
    saveProgress(toggleItem(loadProgress(), 'db/rman', 15));   // item ticked before the sync
    let state = loadProgress();
    const pending = syncProgress();
    await g.reached;
    state = toggleItem(state, 'db/rman', 30); saveProgress(state);   // untick = tombstone, newer than merged
    g.open();
    const r = await pending;
    expect(r.progress.items['db/rman']).toBeUndefined();
    expect(r.progress.wrong.q9).toBe(1);
  });

  it('a later local change (unstar) made during the upload beats the merged snapshot', async () => {
    const g = gate(); db.holdUpsert = g.wait; db.onUpsert = g.hit;
    let state = loadProgress();
    const pending = syncProgress();
    await g.reached;
    state = toggleStarred(state, 'q0', 30); saveProgress(state);     // unstar = tombstone, newer than merged
    g.open();
    const r = await pending;
    expect(r.progress.starred.q0).toBeUndefined();
    expect(r.progress.wrong.q9).toBe(1);
  });
});
