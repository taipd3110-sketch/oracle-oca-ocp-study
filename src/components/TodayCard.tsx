import { useEffect, useState } from 'react';
import { url } from '../lib/base';
import { loadProgress } from './quiz-logic';
import { ROADMAP } from '../data/roadmap';
import { syncProgress } from './sync';

/** Home-page card: next roadmap day not yet completed, and overall progress. */
export default function TodayCard() {
  const [done, setDone] = useState<Record<string, true>>({});
  useEffect(() => {
    setDone(loadProgress().days);
    syncProgress().then(r => setDone(r.progress.days));
  }, []);
  const next = ROADMAP.find(d => !done[String(d.day)]) ?? ROADMAP[ROADMAP.length - 1];
  const count = ROADMAP.filter(d => done[String(d.day)]).length;
  const pct = Math.round((count / ROADMAP.length) * 100);
  return (
    <section className="today-card" aria-labelledby="today-title">
      <div>
        <p className="eyebrow">Hôm nay học gì</p>
        <h3 id="today-title">Ngày {next.day}: {next.title}</h3>
        <p>{next.focus}</p>
        <a className="btn" href={url(`/roadmap/#ngay-${next.day}`)}>Mở ngày {next.day} <span aria-hidden="true">→</span></a>
      </div>
      <div className="ring" role="img" style={{ ['--p' as string]: `${pct}` }} aria-label={`Hoàn thành ${count}/${ROADMAP.length} ngày`}>
        <span aria-hidden="true">{count}/{ROADMAP.length}<small>ngày</small></span>
      </div>
    </section>
  );
}
