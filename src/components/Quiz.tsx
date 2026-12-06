import { useEffect, useMemo, useRef, useState } from 'react';
import {
  type Question, isCorrect, buildExam, score, shuffle,
  loadProgress, saveProgress, recordAnswer, toggleStarred, type Progress, emptyProgress,
} from './quiz-logic';
import { EXAMS, TOPIC_LABELS, type ExamCode } from '../data/exams';
import { topicLessons } from '../data/topic-lessons';
import ExamSim from './ExamSim';
import { syncProgress, pushProgress, subscribeSyncStatus, type SyncStatus } from './sync';
import { loadBank, BankError } from './banks';
import { url } from '../lib/base';
import { sessionSummary } from './session-summary';
import { type ExamState, loadExamState, clearExamState, secondsLeft, isExpired, rebuildQuestions } from './exam-state';
import { saveAttempt, resultMap, newAttemptId } from './exam-history';

type Mode = 'practice' | 'exam' | 'wrong' | 'starred';

interface Props { initialExam?: ExamCode; initialTopic?: string }

const FLAG_LABEL: Record<string, string> = {
  'answer-conflict': 'Các nguồn dump cho đáp án khác nhau',
  'answer-count-mismatch': 'Số đáp án không khớp đề ("chọn N")',
  'no-answer': 'Nguồn không có đáp án',
  'possible-missing-exhibit': 'Có thể thiếu hình/bảng minh họa của đề gốc',
  'answer-not-in-options': 'Đáp án không khớp với lựa chọn',
  'few-options': 'Thiếu lựa chọn',
};
const DOUBT = new Set(['answer-conflict', 'answer-count-mismatch', 'no-answer', 'answer-not-in-options']);
const LESSON_BY_TOPIC = topicLessons();

function fmt(sec: number) {
  const m = Math.floor(sec / 60), s = sec % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

export default function Quiz({ initialExam = '1z0-082', initialTopic = '' }: Props) {
  const [banks, setBanks] = useState<Record<string, Question[]>>({});
  const [loadError, setLoadError] = useState<BankError | null>(null);
  const [retry, setRetry] = useState(0);
  const [syncState, setSyncState] = useState<SyncStatus>({ state: 'syncing' });
  const [simQs, setSimQs] = useState<Question[] | null>(null);
  const [simResume, setSimResume] = useState<ExamState | null>(null);
  const [savedExam, setSavedExam] = useState<ExamState | null>(null);
  const [exam, setExam] = useState<ExamCode>(initialExam);
  const [mode, setMode] = useState<Mode>('practice');
  const [topic, setTopic] = useState(initialTopic);
  const [hideDoubt, setHideDoubt] = useState(false);
  const [progress, setProgress] = useState<Progress>(emptyProgress());
  const [list, setList] = useState<Question[]>([]);
  const [idx, setIdx] = useState(0);
  const [answers, setAnswers] = useState<Record<string, string[]>>({});
  const [revealed, setRevealed] = useState<Record<string, boolean>>({});
  const [started, setStarted] = useState(false);
  /** Inline confirmation before discarding a saved (unsubmitted) mock exam. */
  const [confirmDiscard, setConfirmDiscard] = useState(false);
  const discardBtnRef = useRef<HTMLButtonElement>(null);
  const startBtnRef = useRef<HTMLButtonElement>(null);
  /** Practice-session results: id -> correct, set when the learner presses "Kiểm tra". */
  const [results, setResults] = useState<Record<string, boolean>>({});
  const [showSummary, setShowSummary] = useState(false);

  useEffect(() => {
    setProgress(loadProgress());
    syncProgress().then(r => setProgress(r.progress));
    const unsub = subscribeSyncStatus(setSyncState);
    const p = new URLSearchParams(location.search);
    const e = p.get('exam'); if (e && e in EXAMS) setExam(e as ExamCode);
    const t = p.get('topic'); if (t) setTopic(t);
    const m = p.get('mode'); if (m && ['practice', 'exam', 'wrong', 'starred'].includes(m)) setMode(m as Mode);
    const saved = loadExamState();
    if (saved && saved.exam in EXAMS) { setSavedExam(saved); setExam(saved.exam as ExamCode); }
    return unsub;
  }, []);
  useEffect(() => {
    if (banks[exam]) return;
    loadBank(exam)
      .then((qs: Question[]) => { setBanks(b => ({ ...b, [exam]: qs })); setLoadError(null); })
      .catch(e => setLoadError(e instanceof BankError ? e : new BankError('network', String(e?.message ?? e))));
  }, [exam, retry]);

  function persist(p: Progress) { setProgress(p); saveProgress(p); pushProgress(p, 1500); }

  const bank = banks[exam] ?? [];
  const topics = useMemo(() => {
    const c: Record<string, number> = {};
    bank.forEach(q => { c[q.topic] = (c[q.topic] ?? 0) + 1; });
    return Object.entries(c).sort((a, b) => b[1] - a[1]);
  }, [bank]);

  function start() {
    let qs = bank;
    if (hideDoubt) qs = qs.filter(q => !q.flags.some(f => DOUBT.has(f)));
    if (mode === 'practice' && topic) qs = qs.filter(q => q.topic === topic);
    if (mode === 'wrong') qs = qs.filter(q => progress.wrong[q.id]);
    if (mode === 'starred') qs = qs.filter(q => progress.starred[q.id]);
    if (mode === 'exam') {
      // Mock exams run in ExamSim; Quiz only hosts practice / wrong / starred sessions.
      clearExamState(); setSavedExam(null); setSimResume(null); setConfirmDiscard(false);
      setSimQs(buildExam(qs, EXAMS[exam].questions));
      return;
    }
    beginSession(shuffle(qs));
  }

  function beginSession(qs: Question[]) {
    setList(qs); setIdx(0); setAnswers({}); setRevealed({}); setResults({}); setShowSummary(false); setStarted(true);
  }

  function pick(q: Question, key: string) {
    if (revealed[q.id]) return;
    const cur = answers[q.id] ?? [];
    const next = q.multi ? (cur.includes(key) ? cur.filter(k => k !== key) : [...cur, key]) : [key];
    setAnswers({ ...answers, [q.id]: next });
  }

  function check(q: Question) {
    setRevealed({ ...revealed, [q.id]: true });
    const ok = isCorrect(q, answers[q.id] ?? []);
    setResults(r => ({ ...r, [q.id]: ok }));
    const p = recordAnswer(progress, q.id, ok);
    persist(p);
  }

  function finishSim(ans: Record<string, string[]>, durationSec?: number) {
    if (!simQs) return;
    let p = progress;
    for (const q of simQs) p = recordAnswer(p, q.id, isCorrect(q, ans[q.id] ?? []));
    const s = score(simQs, ans);
    persist({ ...p, exams: [...p.exams, { exam, date: new Date().toISOString(), pct: s.pct, correct: s.correct, total: s.total }] });
    // Local-only rich history with per-question detail for later review (no Supabase sync by design).
    saveAttempt({
      id: newAttemptId(), exam, at: Date.now(), total: s.total, correct: s.correct, pct: s.pct,
      pass: s.pct >= EXAMS[exam].passPct, durationSec, ids: simQs.map(q => q.id),
      answers: ans, result: resultMap(simQs, ans, isCorrect),
    });
  }

  function resumeSaved() {
    if (!savedExam) return;
    const qs = rebuildQuestions(savedExam.ids, banks[savedExam.exam] ?? []);
    if (!qs) { discardSaved(); return; }
    setExam(savedExam.exam as ExamCode); setSimResume(savedExam); setSimQs(qs); setSavedExam(null); setConfirmDiscard(false);
  }
  function discardSaved() { clearExamState(); setSavedExam(null); setConfirmDiscard(false); }
  function cancelDiscard() {
    setConfirmDiscard(false);
    requestAnimationFrame(() => discardBtnRef.current?.focus());
  }
  function confirmDiscardSaved() {
    discardSaved();
    requestAnimationFrame(() => startBtnRef.current?.focus());
  }

  function toggleStar(q: Question) {
    persist(toggleStarred(progress, q.id));
  }

  if (simQs) {
    return <ExamSim exam={exam} questions={simQs} resume={simResume} onFinish={finishSim} onExit={() => { clearExamState(); setSimQs(null); setSimResume(null); setStarted(false); }}
      onReviewWrong={qs => { clearExamState(); setSimQs(null); setSimResume(null); setMode('practice'); beginSession(qs); }} />;
  }

  if (!bank.length) {
    const k = loadError?.kind;
    return <div className="quiz-card" role="status">
      {!loadError && <p>Đang tải câu hỏi…</p>}
      {k === 'not-allowed' && <p className="hint">{loadError!.email ? <>Email <strong>{loadError!.email}</strong></> : 'Email của bạn'} chưa được cấp quyền luyện đề. Liên hệ chủ trang để được thêm vào danh sách.</p>}
      {k === 'not-imported' && <p className="hint">Mã thi này chưa có câu hỏi. Vào trang <a href={url('/luyen-thi/admin/')}>Nhập ngân hàng câu hỏi</a> để tải lên.</p>}
      {k === 'network' && <p className="hint">Không tải được ngân hàng câu hỏi ({loadError!.message}). Kiểm tra kết nối mạng rồi thử lại.</p>}
      {k === 'local-missing' && <p className="hint">{loadError!.message}. Chưa cấu hình Supabase: đặt file JSON ngân hàng câu hỏi vào <code>public/dump/{exam}.json</code> rồi tải lại trang.</p>}
      {k === 'network' && <button type="button" onClick={() => { setLoadError(null); setRetry(n => n + 1); }}>Thử lại</button>}
      {loadError && k !== 'not-allowed' && <button type="button" onClick={() => setExam(exam === '1z0-082' ? '1z0-083' : '1z0-082')}>Thử mã thi khác</button>}
    </div>;
  }

  if (!started) {
    const wrongCount = bank.filter(q => progress.wrong[q.id]).length;
    const starCount = bank.filter(q => progress.starred[q.id]).length;
    return (
      <div className="quiz-card quiz-setup">
        {savedExam && banks[savedExam.exam] && (
          <div className="resume-exam" role="status">
            <p>Bạn có bài thi mô phỏng {EXAMS[savedExam.exam as ExamCode].title} chưa nộp.</p>
            <div className="btn-row">
              <button type="button" className="primary" onClick={resumeSaved}>{isExpired(savedExam)
                ? 'Tiếp tục bài thi đang làm (đã hết giờ, xem kết quả)'
                : `Tiếp tục bài thi đang làm (còn ${fmt(secondsLeft(savedExam))})`}</button>
              <button type="button" ref={discardBtnRef} aria-expanded={confirmDiscard} aria-controls="discard-exam-confirm"
                onClick={() => setConfirmDiscard(true)}>Bỏ bài thi này</button>
            </div>
            {confirmDiscard && (
              <div id="discard-exam-confirm" className="confirm" role="alertdialog"
                aria-labelledby="discard-exam-q" aria-describedby="discard-exam-desc"
                onKeyDown={e => { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); cancelDiscard(); } }}
                style={{ marginTop: 'var(--space-3)', padding: 'var(--space-3)', border: '1px solid var(--border)', borderRadius: '0.5rem' }}>
                <p id="discard-exam-q"><strong>Bỏ bài thi mô phỏng đang làm?</strong></p>
                <p id="discard-exam-desc" className="hint">Các câu đã trả lời sẽ bị xóa và không khôi phục được. Nhấn Esc để hủy.</p>
                <div className="btn-row">
                  <button type="button" className="danger" onClick={confirmDiscardSaved}>Bỏ bài thi</button>
                  <button type="button" autoFocus onClick={cancelDiscard}>Giữ lại</button>
                </div>
              </div>
            )}
          </div>
        )}
        <label>Mã thi
          <select value={exam} onChange={e => setExam(e.target.value as ExamCode)}>
            {Object.entries(EXAMS).map(([k, v]) => <option key={k} value={k}>[{v.track}] {v.title}{banks[k] ? ` · ${banks[k].length} câu` : ''}</option>)}
          </select>
        </label>
        <div className="mode-row" role="radiogroup" aria-label="Chế độ">
          {([
            ['practice', 'Luyện tập', 'Xem đáp án và giải thích ngay sau mỗi câu'],
            ['exam', 'Thi mô phỏng', `Như phòng thi thật: ${EXAMS[exam].questions} câu · ${EXAMS[exam].minutes} phút · đạt ${EXAMS[exam].passPct}%`],
            ['wrong', `Câu sai (${wrongCount})`, 'Làm lại các câu bạn từng sai'],
            ['starred', `Đánh dấu (${starCount})`, 'Các câu bạn đã gắn sao'],
          ] as [Mode, string, string][]).map(([m, label, hint]) => (
            <button key={m} type="button" role="radio" aria-checked={mode === m} title={hint}
              className={`chip ${mode === m ? 'active' : ''}`} onClick={() => setMode(m)}>{label}</button>
          ))}
        </div>
        <p className="hint mode-hint">{mode === 'practice' ? 'Xem đáp án và giải thích ngay sau mỗi câu.'
          : mode === 'exam' ? 'Như phòng thi thật: không hiện đáp án đến khi nộp.'
          : mode === 'wrong' ? 'Làm lại các câu bạn từng trả lời sai.'
          : 'Các câu bạn đã gắn sao.'}</p>
        {mode === 'exam' && (
          <div className="sim-facts" aria-label="Thông tin thi mô phỏng">
            <div><b>{EXAMS[exam].questions}</b><span>câu hỏi</span></div>
            <div><b>{EXAMS[exam].minutes}</b><span>phút</span></div>
            <div><b>{EXAMS[exam].passPct}%</b><span>điểm đạt</span></div>
          </div>
        )}
        {mode === 'practice' && (
          <label>Chủ đề
            <select value={topic} onChange={e => setTopic(e.target.value)}>
              <option value="">Tất cả chủ đề</option>
              {topics.map(([t, n]) => <option key={t} value={t}>{TOPIC_LABELS[t] ?? t} ({n})</option>)}
            </select>
          </label>
        )}
        <label className="inline"><input type="checkbox" checked={hideDoubt} onChange={e => setHideDoubt(e.target.checked)} /> Bỏ qua câu có đáp án đáng ngờ</label>
        <div className="btn-row">
          <button type="button" ref={startBtnRef} className="primary" onClick={start}>Bắt đầu</button>
        </div>
        <p className="sync" role="status">
          {syncState.state === 'syncing' ? 'Đang đồng bộ…'
            : syncState.state === 'ok' ? 'Đã đồng bộ'
            : syncState.state === 'error' ? `Lỗi đồng bộ: ${syncState.message ?? ''} — tiến độ vẫn lưu trên máy này`
            : 'Tiến độ đang lưu trên máy này'}
          {syncState.state === 'error' && <> <button type="button" onClick={() => syncProgress()}>Thử lại</button></>}
        </p>
        {progress.exams.filter(x => x.exam === exam).length > 0 && (
          <div className="history"><h4>Lịch sử thi thử</h4><ul>
            {progress.exams.filter(x => x.exam === exam).slice(-5).reverse().map((x, i) =>
              <li key={i}>{new Date(x.date).toLocaleString('vi-VN')}: <b>{x.pct}%</b> ({x.correct}/{x.total}) {x.pct >= EXAMS[exam].passPct ? <span className="badge ok">Đạt</span> : <span className="badge bad">Chưa đạt</span>}</li>)}
          </ul></div>
        )}
      </div>
    );
  }

  if (!list.length) {
    return <div className="quiz-card"><p>Không có câu nào cho lựa chọn này.</p><div className="btn-row"><button type="button" onClick={() => setStarted(false)}>Quay lại</button></div></div>;
  }

  if (showSummary) {
    const s = sessionSummary(list, results);
    const wrongQs = s.wrongIdx.map(i => list[i]);
    const jump = (i: number) => { setIdx(i); setShowSummary(false); };
    return (
      <div className="quiz-card session-summary">
        <h3>Tổng kết phiên</h3>
        {s.checked > 0
          ? <p className={`verdict ${s.pct >= EXAMS[exam].passPct ? 'pass' : 'fail'}`}><strong>Đúng {s.correct}/{s.checked}</strong> <span>({s.pct}%)</span></p>
          : <p>Bạn chưa kiểm tra câu nào trong phiên này.</p>}
        <p className="src">Đã kiểm tra {s.checked}/{s.total} câu · sai {s.wrong} · chưa làm (bỏ qua, không bấm “Kiểm tra”) {s.skipped}.</p>
        {s.byTopic.length > 0 && <div className="table-wrap"><table><thead><tr><th>Chủ đề</th><th>Đúng</th><th>%</th></tr></thead><tbody>
          {s.byTopic.map(t => { const pct = Math.round(t.correct / t.checked * 100); return (
            <tr key={t.topic}><td>{TOPIC_LABELS[t.topic] ?? t.topic}</td><td>{t.correct}/{t.checked}</td><td><span className="meter" aria-hidden="true"><i style={{ width: `${pct}%` }} /></span>{pct}%</td></tr>); })}
        </tbody></table></div>}
        {wrongQs.length > 0 && <>
          <h4>Câu sai ({wrongQs.length}) — bấm để xem lại</h4>
          <ol className="review">{s.wrongIdx.map(i => <li key={list[i].id} className="bad"><button type="button" className="link" onClick={() => jump(i)}>
            <span className="badge bad">Câu {i + 1}</span> {list[i].stem.slice(0, 90)}…</button></li>)}</ol>
        </>}
        {s.skippedIdx.length > 0 && <details><summary>Câu chưa làm ({s.skippedIdx.length})</summary>
          <ol className="review">{s.skippedIdx.map(i => <li key={list[i].id}><button type="button" className="link" onClick={() => jump(i)}>
            <span className="badge">Câu {i + 1}</span> {list[i].stem.slice(0, 90)}…</button></li>)}</ol>
        </details>}
        <div className="btn-row">
          {wrongQs.length > 0 && <button type="button" className="primary" onClick={() => beginSession(shuffle(wrongQs))}>Luyện lại các câu sai của phiên</button>}
          <button type="button" onClick={() => setStarted(false)}>Về màn hình chọn</button>
        </div>
      </div>
    );
  }

  const q = list[idx];
  const picked = answers[q.id] ?? [];
  const show = !!revealed[q.id];
  const doubt = q.flags.filter(f => DOUBT.has(f) || f === 'possible-missing-exhibit');
  const ok = isCorrect(q, picked);
  const lesson = LESSON_BY_TOPIC[q.topic];
  return (
    <div className="quiz-card">
      <div className="quiz-top">
        <span>Câu <b>{idx + 1}</b>/{list.length} · {TOPIC_LABELS[q.topic] ?? q.topic}</span>
        <div className="progress" aria-hidden="true"><div style={{ width: `${((idx + 1) / list.length) * 100}%` }} /></div>
        <button type="button" className="star" aria-pressed={!!progress.starred[q.id]} onClick={() => toggleStar(q)} title="Đánh dấu" aria-label="Gắn sao câu này">
          {progress.starred[q.id] ? '★' : '☆'}</button>
      </div>
      <div className="stem">{q.stem}</div>
      {q.multi && <p className="hint">Chọn {q.answer.length || 'nhiều'} đáp án</p>}
      <ul className="options">
        {q.options.map(o => {
          const sel = picked.includes(o.key);
          const cls = show ? (q.answer.includes(o.key) ? 'correct' : sel ? 'wrong' : '') : sel ? 'selected' : '';
          return <li key={o.key}><button type="button" className={`opt ${cls}`} aria-pressed={sel} onClick={() => pick(q, o.key)}>
            <span className="key" aria-hidden="true">{o.key}</span><span className="txt"><span className="sr-only">{o.key}. </span>{o.text}</span>
            {cls === 'correct' && <span className="state">{sel ? 'Đúng' : 'Đáp án đúng'}</span>}
            {cls === 'wrong' && <span className="state">Sai</span>}</button></li>;
        })}
      </ul>
      {show && (
        <div role="status">
          <p className={`verdict ${ok ? 'ok' : 'bad'}`}>
            <span aria-hidden="true">{ok ? '✓' : '✗'}</span> {ok ? 'Chính xác' : 'Chưa đúng'}. Đáp án: {q.answer.join(', ') || 'không có'}
          </p>
          <section className="explain" aria-label="Giải thích">
            <div className="explain-head">
              <h3>Giải thích</h3>
              {q.noteBy === 'ai' && <span className="badge badge-ai" title="Giải thích do AI viết, có thể sai" aria-label="Giải thích do AI viết, có thể sai">AI</span>}
              {q.reviewed && <span className="badge badge-reviewed">Đã rà soát</span>}
              {q.noteBy === 'ai' && <span className="ai-note">Do AI soạn, có thể sai. Báo lỗi nếu thấy sai.</span>}
            </div>
            <div className="explain-body">
              {doubt.length > 0 && <p className="flag"><span aria-hidden="true">⚠</span> {doubt.map(f => FLAG_LABEL[f] ?? f).join('; ')}
                {q.altAnswers?.length ? ` (nguồn khác: ${q.altAnswers.map(a => a.answer.join(',')).join(' / ')})` : ''}</p>}
              {q.note && <div className="note-vi">{q.note}</div>}
              {!q.note && !q.explanation && <p className="src">Chưa có giải thích cho câu này.</p>}
              {q.explanation && <details><summary>Tham khảo từ nguồn</summary><pre className="expl">{q.explanation}</pre></details>}
              <p className="src">
                {lesson && <>Xem lại bài học: <a href={url(lesson)}>{TOPIC_LABELS[q.topic] ?? q.topic}</a> · </>}
                Nguồn: {q.sources.map(s => `${s.source} #${s.num}`).join(', ')}
              </p>
            </div>
          </section>
        </div>
      )}
      <div className="nav">
        <button type="button" disabled={idx === 0} onClick={() => setIdx(idx - 1)}><span aria-hidden="true">←</span> Trước</button>
        {!show && <button type="button" className="primary" disabled={!picked.length} onClick={() => check(q)}>Kiểm tra</button>}
        {idx < list.length - 1
          ? <button type="button" onClick={() => setIdx(idx + 1)}>Tiếp <span aria-hidden="true">→</span></button>
          : <button type="button" onClick={() => setShowSummary(true)}>Kết thúc</button>}
      </div>
      {idx < list.length - 1 && (
        <div className="btn-row session-end">
          <button type="button" onClick={() => setShowSummary(true)}>Kết thúc phiên</button>
        </div>
      )}
      {list.length > 1 && (
        <div className="session-grid">
          <h4>Phiên luyện hiện tại</h4>
          <div className="grid" role="group" aria-label="Chuyển nhanh giữa các câu">
            {list.map((qq, i) => {
              const r = results[qq.id];
              const cls = i === idx ? 'cur' : revealed[qq.id] ? (r ? 'done' : 'bad') : 'todo';
              return <button type="button" key={qq.id} className={`cell ${cls}`}
                aria-current={i === idx ? 'step' : undefined}
                aria-label={`Câu ${i + 1}${revealed[qq.id] ? (r ? ', đúng' : ', sai') : ''}`}
                onClick={() => setIdx(i)}>{i + 1}</button>;
            })}
          </div>
          <p className="legend"><span className="badge ok">Đúng</span> <span className="badge bad">Sai</span> <span>Viền xanh: câu đang làm</span></p>
        </div>
      )}
    </div>
  );
}
