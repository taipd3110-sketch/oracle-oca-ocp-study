import { useEffect, useState } from 'react';
import { url } from '../lib/base';
import { loadProgress } from './quiz-logic';
import { roadmapStatus } from '../data/roadmap';
import { syncProgress } from './sync';

/** Home-page card: next roadmap day not yet completed, and overall progress. */
export default function TodayCard() {
  const [done, setDone] = useState<Record<string, true>>({});
  useEffect(() => {
    setDone(loadProgress().days);
    syncProgress().then(r => setDone(r.progress.days));
  }, []);
  const { finished, next, count, total, pct } = roadmapStatus(done);
  return (
    <section className="today-card" aria-labelledby="today-title">
      <div>
        <p className="eyebrow">Hôm nay học gì</p>
        {finished || !next ? (
          <>
            <h3 id="today-title">Bạn đã hoàn thành lộ trình 🎉</h3>
            <p>Bạn đã tích đủ cả {total} ngày. Chúc mừng! Hãy ôn lại những phần còn yếu trước ngày thi.</p>
            <a className="btn" href={url('/roadmap/')}>Xem lại lộ trình <span aria-hidden="true">→</span></a>
          </>
        ) : (
          <>
            <h3 id="today-title">Ngày {next.day}: {next.title}</h3>
            <p>{next.focus}</p>
            <a className="btn" href={url(`/roadmap/#ngay-${next.day}`)}>Mở ngày {next.day} <span aria-hidden="true">→</span></a>
          </>
        )}
      </div>
      <div className="ring" role="img" style={{ ['--p' as string]: `${pct}` }} aria-label={`Hoàn thành ${count}/${total} ngày`}>
        <span aria-hidden="true">{count}/{total}<small>ngày</small></span>
      </div>
    </section>
  );
}
