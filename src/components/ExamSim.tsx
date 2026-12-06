import { useEffect, useMemo, useRef, useState } from 'react';
import { type Question, isCorrect, score } from './quiz-logic';
import { EXAMS, TOPIC_LABELS } from '../data/exams';
import { type ExamState, saveExamState, clearExamState } from './exam-state';
import { topicLessons } from '../data/topic-lessons';
import { url } from '../lib/base';

const LESSON_BY_TOPIC = topicLessons();

/** Full-screen exam simulation modelled on a test-centre UI:
 *  timer, question N of M, Mark for Review, review screen, end-exam confirmation,
 *  no feedback until the end, then a score report by topic. */
interface Props {
  exam: keyof typeof EXAMS;
  questions: Question[];
  onFinish: (answers: Record<string, string[]>, durationSec?: number) => void;
  onExit: () => void;
  /** Saved in-progress exam to continue (same questions, original end time). */
  resume?: ExamState | null;
  /** Leave the simulation and practise the given (wrong/blank) questions (US-39). */
  onReviewWrong?: (questions: Question[]) => void;
}

function fmt(sec: number) {
  const h = Math.floor(sec / 3600), m = Math.floor((sec % 3600) / 60), s = sec % 60;
  return `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export default function ExamSim({ exam, questions, onFinish, onExit, resume, onReviewWrong }: Props) {
  const cfg = EXAMS[exam];
  const [phase, setPhase] = useState<'intro' | 'test' | 'review' | 'confirm' | 'report'>(resume?.phase ?? 'intro');
  const [idx, setIdx] = useState(resume?.idx ?? 0);
  const [answers, setAnswers] = useState<Record<string, string[]>>(resume?.answers ?? {});
  const [marked, setMarked] = useState<Record<string, boolean>>(resume?.marked ?? {});
  const [end, setEnd] = useState(resume?.end ?? 0);
  const [now, setNow] = useState(Date.now());
  const [reviewFilter, setReviewFilter] = useState<'all' | 'marked' | 'unanswered'>('all');
  const [detail, setDetail] = useState(false);
  const [navOpen, setNavOpen] = useState(false);
  const bodyRef = useRef<HTMLDivElement>(null);
  const stemRef = useRef<HTMLDivElement>(null);
  const endBtnRef = useRef<HTMLButtonElement>(null);
  const dialogRef = useRef<HTMLDivElement>(null);
  const prevPhase = useRef(phase);
  const keyHandler = useRef<(e: KeyboardEvent) => void>(() => {});

  useEffect(() => {
    if (phase === 'intro' || phase === 'report') return;
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, [phase]);
  const left = Math.max(0, Math.round((end - now) / 1000));
  useEffect(() => { if (end && left === 0 && phase !== 'report') finish(); }, [left]);
  // Persist the running exam on every change so a reload can resume it (US-38).
  useEffect(() => {
    if (phase === 'report') { clearExamState(); return; }
    if (phase === 'intro' || !end || left === 0) return;
    saveExamState({ exam, ids: questions.map(x => x.id), answers, marked, end, idx, phase: phase === 'test' ? 'test' : 'review' });
  }, [phase, idx, answers, marked, end]);

  function begin() { setEnd(Date.now() + cfg.minutes * 60_000); setNow(Date.now()); setPhase('test'); }
  function finish() {
    clearExamState(); setPhase('report');
    // Elapsed time from the original start (end = start + minutes); clamped to the exam length.
    const full = cfg.minutes * 60;
    const durationSec = end ? Math.min(full, Math.max(0, Math.round((Date.now() - (end - cfg.minutes * 60_000)) / 1000))) : undefined;
    onFinish(answers, durationSec);
  }
  function exit() { clearExamState(); onExit(); }

  const q = questions[idx];
  const need = (q: Question) => Math.max(1, q.answer.length);
  function pick(key: string) {
    const cur = answers[q.id] ?? [];
    let next: string[];
    if (need(q) === 1) next = [key];
    else next = cur.includes(key) ? cur.filter(k => k !== key) : [...cur, key];
    setAnswers({ ...answers, [q.id]: next });
  }
  const answered = (x: Question) => (answers[x.id]?.length ?? 0) > 0;
  const unanswered = questions.filter(x => !answered(x)).length;
  const markedCount = questions.filter(x => marked[x.id]).length;

  // Moving between questions: scroll the body to top and focus the stem for screen readers.
  useEffect(() => {
    if (phase !== 'test') return;
    if (bodyRef.current) bodyRef.current.scrollTop = 0;
    stemRef.current?.focus({ preventScroll: true });
  }, [idx, phase]);
  // Closing the End Exam dialog returns focus to the End Exam button.
  useEffect(() => {
    if (prevPhase.current === 'confirm' && phase === 'review') endBtnRef.current?.focus();
    prevPhase.current = phase;
  }, [phase]);

  // Keyboard: focus trap + Esc in the dialog; shortcuts in the test phase.
  keyHandler.current = (e: KeyboardEvent) => {
    if (phase === 'confirm') {
      if (e.key === 'Escape') { e.preventDefault(); setPhase('review'); return; }
      if (e.key !== 'Tab' || !dialogRef.current) return;
      const els = Array.from(dialogRef.current.querySelectorAll<HTMLElement>('button:not(:disabled)'));
      if (!els.length) return;
      const first = els[0], last = els[els.length - 1], cur = document.activeElement;
      const inside = dialogRef.current.contains(cur);
      if (e.shiftKey && (cur === first || !inside)) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && (cur === last || !inside)) { e.preventDefault(); first.focus(); }
      return;
    }
    if (phase !== 'test' || e.ctrlKey || e.metaKey || e.altKey) return;
    const t = e.target as HTMLElement | null;
    if (t && (t.isContentEditable || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT' ||
      (t.tagName === 'INPUT' && !['radio', 'checkbox'].includes((t as HTMLInputElement).type)))) return;
    const k = e.key.toUpperCase();
    if (k === 'N') { if (idx < questions.length - 1) setIdx(idx + 1); }
    else if (k === 'P') { if (idx > 0) setIdx(idx - 1); }
    else if (k === 'M') setMarked({ ...marked, [q.id]: !marked[q.id] });
    else if (k === 'R') setPhase('review');
    else if (k.length === 1 && k >= 'A' && k <= 'H' && q.options.some(o => o.key.toUpperCase() === k)) pick(q.options.find(o => o.key.toUpperCase() === k)!.key);
    else return;
    e.preventDefault();
  };
  useEffect(() => {
    if (phase !== 'test' && phase !== 'confirm') return;
    const h = (e: KeyboardEvent) => keyHandler.current(e);
    document.addEventListener('keydown', h);
    return () => document.removeEventListener('keydown', h);
  }, [phase]);

  const report = useMemo(() => phase === 'report' ? score(questions, answers) : null, [phase]);

  if (phase === 'intro') return (
    <div className="sim-page sim-intro">
      <h2>{cfg.title}</h2>
      <ul>
        <li>Số câu: <b>{questions.length}</b></li>
        <li>Thời gian: <b>{cfg.minutes} phút</b>, đồng hồ đếm ngược, hết giờ tự nộp</li>
        <li>Điểm đạt (tham khảo): <b>{cfg.passPct}%</b></li>
        <li>Không hiện đáp án trong lúc thi. Dùng “Mark for Review” để đánh dấu và xem lại ở Review Screen.</li>
        <li>Câu nhiều đáp án phải chọn đúng số lượng đề yêu cầu.</li>
      </ul>
      <div className="btn-row">
        <button type="button" className="primary" onClick={begin}>Bắt đầu thi</button>
        <button type="button" onClick={exit}>Hủy</button>
      </div>
    </div>
  );

  if (phase === 'report' && report) {
    const pass = report.pct >= cfg.passPct;
    const wrong = questions.filter(x => !isCorrect(x, answers[x.id] ?? []));
    return (
      <div className="sim-page sim-report">
        <h2>Score Report</h2>
        <p className={`verdict ${pass ? 'pass' : 'fail'}`}><strong>{pass ? 'PASS' : 'FAIL'}</strong> <span>{report.pct}% ({report.correct}/{report.total}), cần {cfg.passPct}%</span></p>
        <h3>Theo chủ đề (yếu nhất trước)</h3>
        <div className="table-wrap"><table><thead><tr><th>Chủ đề</th><th>Đúng</th><th>%</th></tr></thead><tbody>
          {Object.entries(report.byTopic).sort((a, b) => a[1].correct / a[1].total - b[1].correct / b[1].total).map(([t, v]) =>
            <tr key={t}><td>{TOPIC_LABELS[t] ?? t}{v.correct / v.total * 100 < cfg.passPct && LESSON_BY_TOPIC[t] && <> · <a href={url(LESSON_BY_TOPIC[t])}>Học lại</a></>}</td><td>{v.correct}/{v.total}</td><td><span className="meter" aria-hidden="true"><i style={{ width: `${Math.round(v.correct / v.total * 100)}%` }} /></span>{Math.round(v.correct / v.total * 100)}%</td></tr>)}
        </tbody></table></div>
        <div className="btn-row">
          <button type="button" aria-expanded={detail} onClick={() => setDetail(!detail)}>{detail ? 'Ẩn' : 'Xem'} chi tiết từng câu</button>
          {onReviewWrong && wrong.length > 0 && <button type="button" onClick={() => onReviewWrong(wrong)}>Ôn các câu sai của bài này ({wrong.length})</button>}
          <button type="button" className="primary" onClick={exit}>Về màn hình chọn</button>
        </div>
        {detail && <ol className="review">{questions.map(x => {
          const ok = isCorrect(x, answers[x.id] ?? []);
          return <li key={x.id} className={ok ? 'ok' : 'bad'}>
            <div className="stem">{x.stem}</div>
            <ul>{x.options.map(o => <li key={o.key} className={x.answer.includes(o.key) ? 'correct' : (answers[x.id] ?? []).includes(o.key) ? 'wrong' : ''}>{o.key}. {o.text}</li>)}</ul>
            <p><span className={`badge ${ok ? 'ok' : 'bad'}`}>{ok ? 'Đúng' : 'Sai'}</span> Bạn chọn: {(answers[x.id] ?? []).join(', ') || '(bỏ trống)'} · Đáp án: {x.answer.join(', ')}</p>
            {x.note && <details><summary>Giải thích (tiếng Việt){x.noteBy === 'ai' && <> <span className="badge badge-ai" title="Giải thích do AI viết, có thể sai" aria-label="Giải thích do AI viết, có thể sai">AI</span></>}{x.reviewed && <> <span className="badge badge-reviewed">Đã rà soát</span></>}</summary><div className="note-vi">{x.note}</div></details>}
            {x.explanation && <details><summary>Giải thích / tham khảo từ nguồn</summary><pre className="expl">{x.explanation}</pre></details>}
          </li>;
        })}</ol>}
      </div>
    );
  }

  const header = (
    <header className="sim-bar">
      <span className="sim-title">{cfg.title}</span>
      <span className={`sim-time ${left < 600 ? 'low' : ''}`} aria-live="off">Time Remaining: {fmt(left)}</span>
      <span className="sim-count">{phase === 'test' ? `Câu ${idx + 1}/${questions.length}` : 'Xem lại'}</span>
    </header>
  );

  if (phase === 'review' || phase === 'confirm') {
    const rows = questions.map((x, i) => ({ x, i })).filter(({ x }) =>
      reviewFilter === 'all' || (reviewFilter === 'marked' ? marked[x.id] : !answered(x)));
    return (
      <div className="sim">
        {header}
        <div className="sim-body">
          <h3>Review Screen</h3>
          <p className="sim-stats">{questions.length - unanswered} đã trả lời · {unanswered} chưa trả lời · {markedCount} đánh dấu</p>
          <div className="sim-filters" role="group" aria-label="Lọc câu hỏi">
            {(['all', 'marked', 'unanswered'] as const).map(f =>
              <button type="button" key={f} className={reviewFilter === f ? 'active' : ''} aria-pressed={reviewFilter === f} onClick={() => setReviewFilter(f)}>
                {f === 'all' ? 'Review All' : f === 'marked' ? 'Review Marked' : 'Review Incomplete'}</button>)}
          </div>
          <ul className="sim-legend" aria-hidden="true">
            <li><i className="done" />Đã trả lời</li>
            <li><i />Chưa trả lời ·</li>
            <li><i className="marked" />Đánh dấu ⚑</li>
          </ul>
          <div className="sim-grid">{rows.map(({ x, i }) =>
            <button type="button" key={x.id} onClick={() => { setIdx(i); setPhase('test'); }}
              className={`cell ${answered(x) ? 'done' : 'todo'} ${marked[x.id] ? 'marked' : ''}`}
              aria-label={`Câu ${i + 1}${answered(x) ? ', đã trả lời' : ', chưa trả lời'}${marked[x.id] ? ', đã đánh dấu' : ''}`}>
              {i + 1}{marked[x.id] ? ' ⚑' : ''}{!answered(x) ? ' ·' : ''}</button>)}
          </div>
        </div>
        <div className="sim-foot">
          <button type="button" onClick={() => setPhase('test')}>Quay lại câu {idx + 1}</button>
          <button type="button" ref={endBtnRef} className="danger" onClick={() => setPhase('confirm')}>End Exam</button>
        </div>
        {phase === 'confirm' && (
          <div className="sim-modal" role="dialog" aria-modal="true" aria-labelledby="sim-end-title" aria-describedby="sim-end-desc">
            <div ref={dialogRef}>
              <h3 id="sim-end-title">End Exam</h3>
              <p id="sim-end-desc">Kết thúc bài thi? {unanswered > 0 ? `Còn ${unanswered} câu chưa trả lời. ` : ''}Bạn sẽ không quay lại được.</p>
              <div className="btn-row">
                <button type="button" autoFocus onClick={() => setPhase('review')}>Không</button>
                <button type="button" className="danger" onClick={finish}>Có, kết thúc</button>
              </div>
            </div>
          </div>
        )}
      </div>
    );
  }

  const picked = answers[q.id] ?? [];
  const n = need(q);
  const answeredCount = questions.length - unanswered;
  return (
    <div className="sim">
      {header}
      <div className="sim-nav">
        <div className="sim-nav-head">
          <button type="button" className="sim-nav-toggle" aria-expanded={navOpen} aria-controls="sim-nav-grid"
            onClick={() => setNavOpen(o => !o)}>
            {navOpen ? 'Ẩn danh sách câu' : 'Danh sách câu'} ({answeredCount}/{questions.length})
          </button>
          <span className="sim-progress" role="progressbar" aria-valuemin={0} aria-valuemax={questions.length}
            aria-valuenow={answeredCount} aria-label={`Đã trả lời ${answeredCount} trên ${questions.length} câu`}>
            <i style={{ width: `${questions.length ? (answeredCount / questions.length) * 100 : 0}%` }} />
          </span>
        </div>
        {navOpen && (
          <div id="sim-nav-grid" className="sim-grid sim-nav-grid">
            {questions.map((x, i) => (
              <button type="button" key={x.id} onClick={() => setIdx(i)}
                className={`cell ${answered(x) ? 'done' : 'todo'} ${marked[x.id] ? 'marked' : ''} ${i === idx ? 'current' : ''}`}
                aria-current={i === idx ? 'true' : undefined}
                aria-label={`Câu ${i + 1}${answered(x) ? ', đã trả lời' : ', chưa trả lời'}${marked[x.id] ? ', đã đánh dấu' : ''}${i === idx ? ', câu hiện tại' : ''}`}>
                {i + 1}{marked[x.id] ? ' ⚑' : ''}{!answered(x) ? ' ·' : ''}</button>
            ))}
          </div>
        )}
      </div>
      <div className="sim-body" ref={bodyRef}>
        <label className="mark"><input type="checkbox" checked={!!marked[q.id]} onChange={e => setMarked({ ...marked, [q.id]: e.target.checked })} /> <span aria-hidden="true">⚑</span> Mark for Review</label>
        <div className="stem" ref={stemRef} tabIndex={-1}>{q.stem}</div>
        <ul className="options sim-options">
          {q.options.map(o => (
            <li key={o.key}>
              <label className={picked.includes(o.key) ? 'selected' : ''}>
                <input type={n > 1 ? 'checkbox' : 'radio'} name={q.id} checked={picked.includes(o.key)} onChange={() => pick(o.key)} />
                <span><b>{o.key}.</b> {o.text}</span>
              </label>
            </li>
          ))}
        </ul>
        {n > 1 && picked.length !== n && picked.length > 0 && <p className="hint" role="status">Câu này cần chọn đúng {n} đáp án (đang chọn {picked.length}).</p>}
      </div>
      <div className="sim-foot">
        <button type="button" disabled={idx === 0} onClick={() => setIdx(idx - 1)}>« Previous</button>
        <button type="button" onClick={() => setPhase('review')}>Review Screen</button>
        {idx < questions.length - 1
          ? <button type="button" className="primary" onClick={() => setIdx(idx + 1)}>Next »</button>
          : <button type="button" className="primary" onClick={() => setPhase('review')}>Finish »</button>}
      </div>
      <p className="sim-keys">Phím tắt: A–H chọn · N/P câu sau/trước · M đánh dấu · R xem lại</p>
    </div>
  );
}
