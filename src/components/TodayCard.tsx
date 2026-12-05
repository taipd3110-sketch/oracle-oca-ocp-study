import { useEffect, useState } from 'react';
import { url } from '../lib/base';
import { loadProgress } from './quiz-logic';
import { ROADMAP } from '../data/roadmap';

/** Home-page card: next roadmap day not yet completed, and overall progress. */
export default function TodayCard() {
  const [done, setDone] = useState<Record<string, true>>({});
  useEffect(() => setDone(loadProgress().days), []);
  const next = ROADMAP.find(d => !done[String(d.day)]) ?? ROADMAP[ROADMAP.length - 1];
  const count = ROADMAP.filter(d => done[String(d.day)]).length;
  const pct = Math.round((count / ROADMAP.length) * 100);
  return (
    <div className="today-card">
      <div>
        <p className="eyebrow">Hôm nay học gì</p>
        <h3>Ngày {next.day}: {next.title}</h3>
        <p>{next.focus}</p>
        <a className="btn" href={url(`/roadmap/#ngay-${next.day}`)}>Mở ngày {next.day} →</a>
      </div>
      <div className="ring" style={{ ['--p' as string]: `${pct}` }} aria-label={`Hoàn thành ${count}/${ROADMAP.length} ngày`}>
        <span>{count}/{ROADMAP.length}</span>
      </div>
    </div>
  );
}
