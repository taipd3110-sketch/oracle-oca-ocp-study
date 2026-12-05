import { useEffect, useState } from 'react';
import { url } from '../lib/base';
import { loadProgress } from './quiz-logic';
import { roadmapStatus } from '../data/roadmap';
import { EXAMS, type ExamCode } from '../data/exams';
import { syncProgress } from './sync';

/** Home "Đang học" card: the course you're on, overall progress, and a deep link to the next day. */
export default function TodayCard() {
  const [done, setDone] = useState<Record<string, true>>({});
  useEffect(() => {
    setDone(loadProgress().days);
    syncProgress().then(r => setDone(r.progress.days));
  }, []);
  const { finished, next, count, total, pct } = roadmapStatus(done);

  if (finished || !next) {
    return (
      <section className="today-card" aria-labelledby="today-title">
        <span className="eyebrow">Đang học</span>
        <h3 id="today-title">Bạn đã hoàn thành lộ trình 🎉</h3>
        <p className="muted">Bạn đã tích đủ cả {total} ngày. Hãy ôn lại những phần còn yếu trước ngày thi.</p>
        <div className="row"><span>Tiến độ lộ trình</span><b className="num">{pct}%</b></div>
        <div className="bar" role="progressbar" aria-label="Tiến độ lộ trình" aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct}>
          <i style={{ width: `${pct}%` }} />
        </div>
        <a className="btn primary block" href={url('/roadmap/')}>Xem lại lộ trình <span aria-hidden="true">→</span></a>
      </section>
    );
  }

  const exam = next.practice?.exam as ExamCode | undefined;
  const course = exam && EXAMS[exam] ? EXAMS[exam].title : 'Lộ trình 30 ngày OCA/OCP';
  return (
    <section className="today-card" aria-labelledby="today-title">
      <span className="eyebrow">Đang học</span>
      <h3 id="today-title">{course}</h3>
      <div className="row"><span>Tiến độ lộ trình</span><b className="num">{count}/{total} ngày · {pct}%</b></div>
      <div className="bar" role="progressbar" aria-label={`Tiến độ lộ trình ${count}/${total} ngày`} aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct}>
        <i style={{ width: `${pct}%` }} />
      </div>
      <div className="next">
        <div>
          <b>Ngày {next.day}: {next.title}</b>
          <br /><span className="muted">{next.focus}</span>
        </div>
      </div>
      <a className="btn primary block" href={url(`/roadmap/#ngay-${next.day}`)}>Học tiếp bài này <span aria-hidden="true">→</span></a>
    </section>
  );
}
