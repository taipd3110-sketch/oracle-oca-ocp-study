import { useEffect, useMemo, useState } from 'react';
import { url } from '../lib/base';
import { EXAMS } from '../data/exams';
import { COURSES, courseOutline, firstUnfinished, type Row } from '../data/course';
import { loadProgress, saveProgress, toggleItem, countDoneItems, emptyProgress, type Progress } from './quiz-logic';
import { pushProgress, syncProgress } from './sync';

const ICON: Record<Row['kind'], string> = { lesson: '📘', lab: '🧪', quiz: '📝' };
const KIND: Record<Row['kind'], string> = { lesson: 'Bài học', lab: 'Lab', quiz: 'Quiz / thi thử' };
const hours = (min: number) => Math.round((min / 60) * 10) / 10;

type Props = { course: 'oca' | 'ocp' };

export default function CoursePage({ course }: Props) {
  const outline = useMemo(() => courseOutline(COURSES.find(c => c.slug === course) ?? COURSES[0]), [course]);
  const [prog, setProg] = useState<Progress>(emptyProgress);
  const items = prog.items;
  const [open, setOpen] = useState<Record<number, boolean>>({ 1: true });

  useEffect(() => {
    const read = () => setProg(loadProgress());
    read();
    syncProgress().then(r => setProg(r.progress));
    // Open the week that holds the first unfinished item.
    const cont = firstUnfinished(outline, loadProgress().items);
    if (cont) {
      const wk = outline.weeks.find(w => w.rows.some(r => r.key && r.key === cont.key));
      if (wk) setOpen(o => ({ ...o, [wk.n]: true }));
    }
    window.addEventListener('oracle-items-changed', read);
    return () => window.removeEventListener('oracle-items-changed', read);
  }, [outline]);

  function toggle(key: string) {
    const np = toggleItem(loadProgress(), key);
    saveProgress(np);
    pushProgress(np, 1000);
    setProg(np);
    window.dispatchEvent(new CustomEvent('oracle-items-changed'));
  }

  function toggleWeek(n: number) { setOpen(o => ({ ...o, [n]: !o[n] })); }
  const allOpen = outline.weeks.every(w => open[w.n]);
  function toggleAll() {
    const next = !allOpen;
    setOpen(Object.fromEntries(outline.weeks.map(w => [w.n, next])));
  }

  const { counts, lessonKeys, labKeys } = outline;
  const lessonsDone = countDoneItems(prog, lessonKeys);
  const labsDone = countDoneItems(prog, labKeys);
  const totalItems = lessonKeys.length + labKeys.length;
  const pct = totalItems ? Math.round(((lessonsDone + labsDone) / totalItems) * 100) : 0;

  const cont = firstUnfinished(outline, items);
  const started = lessonsDone + labsDone > 0;
  const contLabel = pct >= 100 ? 'Ôn lại từ đầu' : started ? 'Tiếp tục học' : 'Bắt đầu học';
  const code = outline.exam.toUpperCase();
  const exam = EXAMS[outline.exam];

  return (
    <div className="course-overview">
      <div className="course-head">
        <div className="course-head-main">
          <nav className="crumbs" aria-label="Breadcrumb">
            <a href={url('/')}>Khóa học</a> <span aria-hidden="true">/</span> {code}
          </nav>
          <p className="lead">{outline.lead}</p>
          <ul className="course-meta" aria-label="Tóm tắt khóa học">
            <li><span aria-hidden="true">📘</span> {counts.lessons} bài học</li>
            <li><span aria-hidden="true">🧪</span> {counts.labs} lab</li>
            <li><span aria-hidden="true">📝</span> {counts.quizzes} buổi luyện / thi</li>
            <li><span aria-hidden="true">⏱</span> ~{hours(counts.minutes)} giờ</li>
          </ul>
        </div>
        <div className="progress-card">
          <div className="pc-row"><span className="muted">Tiến độ của bạn</span><span className="big num">{pct}%</span></div>
          <div className="bar" role="progressbar" aria-label={`Tiến độ khóa ${code}`} aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct}>
            <i style={{ width: `${pct}%` }} />
          </div>
          <div className="pc-split">
            <div><b className="num">{lessonsDone}/{counts.lessons}</b>bài học</div>
            <div><b className="num">{labsDone}/{counts.labs}</b>lab</div>
          </div>
          {cont && <a className="btn primary block" href={url(cont.href)}>{contLabel}</a>}
        </div>
      </div>

      <div className="course-layout">
        <div className="course-main">
          <div className="curr-head">
            <h2>Nội dung khóa học</h2>
            <button type="button" className="btn ghost" aria-expanded={allOpen} onClick={toggleAll}>
              {allOpen ? 'Thu gọn tất cả' : 'Mở tất cả'}
            </button>
          </div>
          <div className="accordion">
            {outline.weeks.map(w => {
              const total = w.rows.filter(r => r.key).length;
              const done = w.rows.filter(r => r.key && items[r.key]).length;
              const panelId = `wk-${outline.slug}-${w.n}`;
              return (
                <div className="acc-sec" key={w.n}>
                  <button type="button" className="acc-btn" aria-expanded={!!open[w.n]} aria-controls={panelId} onClick={() => toggleWeek(w.n)}>
                    <span className="t">
                      <b>{w.label}</b>
                      <span>{total > 0 ? `${done}/${total} mục · ` : ''}{w.rows.length} dòng</span>
                    </span>
                    <span className="chev" aria-hidden="true">▾</span>
                  </button>
                  <ul className="lesson-list" id={panelId} hidden={!open[w.n]}>
                    {w.rows.map((r, i) => {
                      const isDone = !!(r.key && items[r.key]);
                      const isCurrent = !!(r.key && cont && r.key === cont.key);
                      return (
                        <li key={r.key ?? `q${i}`} className={`lesson-row${isDone ? ' done' : ''}${isCurrent ? ' current' : ''}`}>
                          {r.key ? (
                            <span className="check">
                              <input type="checkbox" checked={isDone} onChange={() => toggle(r.key!)} aria-label={`Hoàn thành: ${KIND[r.kind]} – ${r.title}`} />
                            </span>
                          ) : (
                            <span className="check-spacer" aria-hidden="true" />
                          )}
                          <span className={`type-ic ${r.kind}`} aria-hidden="true">{ICON[r.kind]}</span>
                          <a href={url(r.href)}>
                            <span className="title">{r.title}</span>
                            <span className="kind">{KIND[r.kind]}</span>
                          </a>
                          <span className="dur"><span aria-hidden="true">⏱</span> {r.min} phút</span>
                        </li>
                      );
                    })}
                  </ul>
                </div>
              );
            })}
          </div>
        </div>

        <aside className="aside-card" aria-label={`Thông tin kỳ thi ${code}`}>
          <h2>Về kỳ thi {code}</h2>
          <ul>
            <li><span aria-hidden="true">📝</span> {exam.questions} câu, chọn một hoặc nhiều đáp án</li>
            <li><span aria-hidden="true">⏱</span> {exam.minutes} phút</li>
            <li><span aria-hidden="true">✔️</span> Điểm đạt khoảng {exam.passPct}%</li>
            <li><span aria-hidden="true">🗄️</span> Oracle Database {exam.track}</li>
          </ul>
          <a className="btn block" href={url(`/luyen-thi/?exam=${outline.exam}`)}>Luyện đề {code}</a>
          <p className="note">Số câu, thời gian và điểm đạt chỉ để luyện tập. Hãy kiểm tra lại trên trang chính thức của Oracle trước khi thi. Thời lượng bài học và lab là ước tính.</p>
        </aside>
      </div>
    </div>
  );
}
