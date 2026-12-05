// Course-overview data derived from the 30-day ROADMAP, grouped into 4 weeks per course.
// Used by the /khoa-hoc/oca|ocp pages (CoursePage island). Pure: no DOM, no base-path.
import { ROADMAP, type Day } from './roadmap';
import { EXAMS, type ExamCode } from './exams';

/** A lesson/lab completion key, matching what LessonFooter stores in progress.items
 * (the Starlight route id: no leading or trailing slash). ROADMAP slugs are `/lessons/.../`. */
export const itemKey = (slug: string): string => slug.replace(/^\/+|\/+$/g, '');

export interface CourseDef { slug: 'oca' | 'ocp'; exam: ExamCode; name: string; lead: string; from: number; to: number }
export const COURSES: CourseDef[] = [
  {
    slug: 'oca', exam: '1z0-082', from: 1, to: 14,
    name: 'Quản trị Oracle Database 19c (OCA 1Z0-082)',
    lead: 'Kiến trúc, instance, Oracle Net, bảo mật, lưu trữ, undo, lock, audit, di chuyển dữ liệu và SQL cho DBA. Kết thúc bằng thi mô phỏng.',
  },
  {
    slug: 'ocp', exam: '1z0-083', from: 15, to: 30,
    name: 'Backup, Recovery, Multitenant và Tuning (OCP 1Z0-083)',
    lead: 'Backup & Recovery với RMAN, Flashback, Multitenant, hiệu năng và tuning, Resource Manager, cài đặt – nâng cấp và tổng quan HA. Kết thúc bằng thi mô phỏng.',
  },
];

// Estimates: ROADMAP has no per-item duration. shortcut: fixed per-type estimate; refine if real durations are added to ROADMAP.
const EST_LESSON = 30, EST_LAB = 40, EST_PRACTICE = 20, EST_WRONG = 30;
const practiceMin = (exam: ExamCode, mode?: string): number =>
  mode === 'exam' ? EXAMS[exam].minutes : mode === 'wrong' ? EST_WRONG : EST_PRACTICE;

const practiceHref = (p: NonNullable<Day['practice']>): string =>
  `/luyen-thi/?exam=${p.exam}${p.topic ? `&topic=${p.topic}` : ''}${p.mode ? `&mode=${p.mode}` : ''}`;

export type RowKind = 'lesson' | 'lab' | 'quiz';
export interface Row { kind: RowKind; title: string; href: string; min: number; key?: string }
export interface Week { n: number; label: string; rows: Row[] }
export interface CourseOutline {
  slug: string; exam: ExamCode; name: string; lead: string;
  weeks: Week[];
  lessonKeys: string[]; labKeys: string[];
  counts: { lessons: number; labs: number; quizzes: number; minutes: number };
}

/** Split a list into n consecutive, as-even-as-possible chunks (earlier chunks get the remainder). */
function chunk<T>(arr: T[], n: number): T[][] {
  const base = Math.floor(arr.length / n), rem = arr.length % n, out: T[][] = [];
  let i = 0;
  for (let w = 0; w < n; w++) { const size = base + (w < rem ? 1 : 0); out.push(arr.slice(i, i + size)); i += size; }
  return out.filter(c => c.length);
}

const labTitle = (key: string): string => {
  const m = key.match(/lab-(\d+)/);
  return m ? `Lab ${m[1]}` : 'Lab';
};

/** Build the 4-week outline for a course. Lessons/labs are de-duplicated across the whole course
 * (a slug reused on a later day is listed once, in the week it first appears). */
export function courseOutline(def: CourseDef = COURSES[0]): CourseOutline {
  const days = ROADMAP.filter(d => d.day >= def.from && d.day <= def.to);
  const seen = new Set<string>();
  const lessonKeys: string[] = [], labKeys: string[] = [];
  let quizzes = 0, minutes = 0;

  const weeks: Week[] = chunk(days, 4).map((wdays, wi) => {
    const rows: Row[] = [];
    for (const d of wdays) {
      for (const slug of d.lessons) {
        const key = itemKey(slug);
        if (seen.has(key)) continue;
        seen.add(key); lessonKeys.push(key); minutes += EST_LESSON;
        rows.push({ kind: 'lesson', title: d.title, href: slug, min: EST_LESSON, key });
      }
      for (const slug of d.labs) {
        const key = itemKey(slug);
        if (seen.has(key)) continue;
        seen.add(key); labKeys.push(key); minutes += EST_LAB;
        rows.push({ kind: 'lab', title: labTitle(key), href: slug, min: EST_LAB, key });
      }
      if (d.practice) {
        quizzes++; minutes += practiceMin(def.exam, d.practice.mode);
        // Only the dedicated exam/review days become their own accordion row; daily topic
        // practice is reached from the "Luyện đề" link in the right column.
        if (d.practice.mode === 'exam' || d.practice.mode === 'wrong')
          rows.push({ kind: 'quiz', title: d.title, href: practiceHref(d.practice), min: practiceMin(def.exam, d.practice.mode) });
      }
    }
    const first = wdays[0]?.day, last = wdays[wdays.length - 1]?.day;
    return { n: wi + 1, label: `Tuần ${wi + 1} · Ngày ${first}${last !== first ? `–${last}` : ''}`, rows };
  });

  return { slug: def.slug, exam: def.exam, name: def.name, lead: def.lead, weeks, lessonKeys, labKeys, counts: { lessons: lessonKeys.length, labs: labKeys.length, quizzes, minutes } };
}

/** First lesson/lab row whose key is not marked done, for "Tiếp tục học". Falls back to the first item. */
export function firstUnfinished(outline: CourseOutline, items: Record<string, true>): Row | undefined {
  let firstItem: Row | undefined;
  for (const w of outline.weeks) for (const r of w.rows) {
    if (!r.key) continue;
    if (!firstItem) firstItem = r;
    if (!items[r.key]) return r;
  }
  return firstItem;
}
