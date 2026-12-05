import type { Question } from './quiz-logic';

export interface SessionSummary {
  total: number; checked: number; correct: number; wrong: number; skipped: number;
  /** % of checked questions answered correctly (0 when none checked). */
  pct: number;
  /** Per-topic counts over checked questions only, weakest first. */
  byTopic: { topic: string; correct: number; checked: number }[];
  /** Indexes into the session list of questions answered wrong, in order. */
  wrongIdx: number[];
  skippedIdx: number[];
}

/** Summarise a practice session: `results` holds id -> correct for questions the learner pressed "Kiểm tra" on. */
export function sessionSummary(list: Question[], results: Record<string, boolean>): SessionSummary {
  const topics = new Map<string, { correct: number; checked: number }>();
  const wrongIdx: number[] = [], skippedIdx: number[] = [];
  let correct = 0;
  list.forEach((q, i) => {
    const r = results[q.id];
    if (r === undefined) { skippedIdx.push(i); return; }
    const t = topics.get(q.topic) ?? topics.set(q.topic, { correct: 0, checked: 0 }).get(q.topic)!;
    t.checked++;
    if (r) { correct++; t.correct++; } else wrongIdx.push(i);
  });
  const checked = correct + wrongIdx.length;
  return {
    total: list.length, checked, correct, wrong: wrongIdx.length, skipped: skippedIdx.length,
    pct: checked ? Math.round((correct / checked) * 100) : 0,
    byTopic: [...topics].map(([topic, v]) => ({ topic, ...v }))
      .sort((a, b) => a.correct / a.checked - b.correct / b.checked || a.topic.localeCompare(b.topic)),
    wrongIdx, skippedIdx,
  };
}
