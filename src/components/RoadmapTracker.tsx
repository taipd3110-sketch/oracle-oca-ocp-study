import { useEffect, useState } from 'react';
import { ROADMAP } from '../data/roadmap';
import { url } from '../lib/base';
import { loadProgress, saveProgress } from './quiz-logic';
import { pushProgress } from './sync';

export default function RoadmapTracker() {
  const [days, setDays] = useState<Record<string, true>>({});
  useEffect(() => setDays(loadProgress().days), []);
  function toggle(d: number) {
    const p = loadProgress();
    const next = { ...p.days };
    if (next[d]) delete next[d]; else next[d] = true;
    const np = { ...p, days: next };
    saveProgress(np); pushProgress(np, 1000); setDays(next);
  }
  const done = Object.keys(days).length;
  return (
    <div className="roadmap">
      <div className="bar"><div style={{ width: `${(done / ROADMAP.length) * 100}%` }} /></div>
      <p>Đã xong {done}/{ROADMAP.length} ngày. Học theo tốc độ của bạn, không cần đúng lịch.</p>
      {[['OCA: 1Z0-082', 1, 14], ['OCP: 1Z0-083', 15, 30]].map(([label, a, b]) => (
        <section key={label as string}>
          <h2>{label}</h2>
          <ol className="days">
            {ROADMAP.filter(d => d.day >= (a as number) && d.day <= (b as number)).map(d => (
              <li key={d.day} id={`ngay-${d.day}`} className={days[d.day] ? 'done' : ''}>
                <label className="check"><input type="checkbox" checked={!!days[d.day]} onChange={() => toggle(d.day)} aria-label={`Hoàn thành ngày ${d.day}`} /></label>
                <div>
                  <h3>Ngày {d.day}: {d.title}</h3>
                  <p>{d.focus}</p>
                  <p className="links">
                    {d.lessons.map(l => <a key={l} href={url(l)}>📘 Bài học</a>)}
                    {d.labs.map(l => <a key={l} href={url(l)}>🧪 Lab</a>)}
                    {d.practice && <a href={url(`/luyen-thi/?exam=${d.practice.exam}${d.practice.topic ? `&topic=${d.practice.topic}` : ''}${d.practice.mode ? `&mode=${d.practice.mode}` : ''}`)}>📝 {d.practice.mode === 'exam' ? 'Thi mô phỏng' : d.practice.mode === 'wrong' ? 'Ôn câu sai' : 'Luyện câu hỏi'}</a>}
                  </p>
                </div>
              </li>
            ))}
          </ol>
        </section>
      ))}
    </div>
  );
}
