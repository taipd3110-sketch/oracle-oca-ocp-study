import { ROADMAP, type Day } from './roadmap';

/** Topic key -> first roadmap lesson whose practice.topic matches (US-05). Topics without a lesson are absent. */
export function topicLessons(days: Day[] = ROADMAP): Record<string, string> {
  const map: Record<string, string> = {};
  for (const d of days) {
    const t = d.practice?.topic;
    if (t && !(t in map) && d.lessons.length) map[t] = d.lessons[0];
  }
  return map;
}
