import { useEffect, useState } from 'react';
import { EXAMS, type ExamCode } from '../data/exams';
import { type Attempt, loadHistory, deleteAttempt, clearHistory } from './exam-history';
import { loadBank, BankError } from './banks';
import type { Question } from './quiz-logic';
import { url } from '../lib/base';

/** Rich, device-local history of finished mock exams: list every attempt, open one to a
 *  coloured per-question grid (green = correct, red = wrong) and review any question with
 *  its options, verdict and Vietnamese explanation. No Supabase: history lives in localStorage. */
export default function HistoryPage() {
  const [list, setList] = useState<Attempt[]>([]);
  const [openId, setOpenId] = useState<string | null>(null);
  const [selQ, setSelQ] = useState<string | null>(null);
  const [confirmClear, setConfirmClear] = useState(false);
  const [bank, setBank] = useState<Record<string, Question[]>>({});
  const [bankErr, setBankErr] = useState<Record<string, BankError>>({});

  useEffect(() => { setList(loadHistory()); }, []);

  const open = list.find(a => a.id === openId) ?? null;

  // Load the bank for the opened attempt's exam so question content can be shown. The coloured
  // grid never needs it (colours come from attempt.result), so a BankError only hides the panel.
  useEffect(() => {
    if (!open) return;
    const ex = open.exam;
    if (bank[ex] || bankErr[ex]) return;
    loadBank(ex)
      .then(qs => setBank(b => ({ ...b, [ex]: qs })))
      .catch(e => setBankErr(m => ({ ...m, [ex]: e instanceof BankError ? e : new BankError('network', String(e?.message ?? e)) })));
  }, [openId]);

  function remove(id: string) {
    setList(deleteAttempt(id));
    if (openId === id) { setOpenId(null); setSelQ(null); }
  }
  function clearAll() {
    clearHistory(); setList([]); setOpenId(null); setSelQ(null); setConfirmClear(false);
  }

  const examTitle = (e: string) => EXAMS[e as ExamCode]?.title ?? e;
  const fmtDate = (ms: number) => new Date(ms).toLocaleString('vi-VN');
  const fmtDur = (s?: number) => s == null ? '' : `${Math.floor(s / 60)} phút ${s % 60} giây`;

  // ---- Detail view of one attempt ----
  if (open) {
    const qById = new Map((bank[open.exam] ?? []).map(q => [q.id, q]));
    const sel = selQ ? qById.get(selQ) ?? null : null;
    const picked = sel ? (open.answers[sel.id] ?? []) : [];
    const err = bankErr[open.exam];
    const loading = !bank[open.exam] && !err;
    return (
      <div className="quiz-card exam-history">
        <div className="btn-row">
          <button type="button" onClick={() => { setOpenId(null); setSelQ(null); }}>« Danh sách lần thi</button>
        </div>
        <h3>{examTitle(open.exam)}</h3>
        <p className={`verdict ${open.pass ? 'pass' : 'fail'}`}>
          <strong>{open.pass ? 'PASS' : 'FAIL'}</strong>
          <span>{open.pct}% ({open.correct}/{open.total}), cần {EXAMS[open.exam as ExamCode]?.passPct ?? 0}%</span>
        </p>
        <p className="src">{fmtDate(open.at)}{open.durationSec != null ? ` · ${fmtDur(open.durationSec)}` : ''}</p>
        <ul className="sim-legend" aria-hidden="true">
          <li><i className="correct" />Đúng</li>
          <li><i className="wrong" />Sai</li>
        </ul>
        <div className="sim-grid hist-grid">{open.ids.map((id, i) => {
          const ok = open.result[id];
          return (
            <button type="button" key={id} onClick={() => setSelQ(id)}
              className={`cell ${ok ? 'correct' : 'wrong'} ${selQ === id ? 'current' : ''}`}
              aria-current={selQ === id ? 'true' : undefined}
              aria-label={`Câu ${i + 1}, ${ok ? 'đúng' : 'sai'}`}>{i + 1}</button>
          );
        })}</div>

        {err && (
          <p className="hint" role="status">
            Cần <a href={url('/login/')}>đăng nhập</a> để xem nội dung câu hỏi và giải thích. Lưới màu vẫn hiển thị đúng/sai.
          </p>
        )}
        {loading && <p className="hint" role="status">Đang tải nội dung câu hỏi…</p>}

        {sel && (
          <div className="review hist-review">
            <div className="stem">{sel.stem}</div>
            <ul>{sel.options.map(o => (
              <li key={o.key} className={sel.answer.includes(o.key) ? 'correct' : picked.includes(o.key) ? 'wrong' : ''}>
                {o.key}. {o.text}</li>))}
            </ul>
            <p>
              <span className={`badge ${open.result[sel.id] ? 'ok' : 'bad'}`}>{open.result[sel.id] ? 'Đúng' : 'Sai'}</span>
              {' '}Bạn chọn: {picked.join(', ') || '(bỏ trống)'} · Đáp án: {sel.answer.join(', ')}
            </p>
            {sel.note && <details><summary>Giải thích (tiếng Việt){sel.noteBy === 'ai' && <> <span className="badge badge-ai" title="Giải thích do AI viết, có thể sai" aria-label="Giải thích do AI viết, có thể sai">AI</span></>}{sel.reviewed && <> <span className="badge badge-reviewed">Đã rà soát</span></>}</summary><div className="note-vi">{sel.note}</div></details>}
            {sel.explanation && <details><summary>Giải thích / tham khảo từ nguồn</summary><pre className="expl">{sel.explanation}</pre></details>}
          </div>
        )}
        {!sel && !err && !loading && <p className="hint">Bấm vào một câu ở lưới trên để xem nội dung và giải thích.</p>}
      </div>
    );
  }

  // ---- List of attempts ----
  if (!list.length) {
    return (
      <div className="quiz-card exam-history">
        <p>Chưa có lần thi nào. Hãy vào <a href={url('/luyen-thi/')}>Thi mô phỏng</a> để bắt đầu.</p>
      </div>
    );
  }
  return (
    <div className="quiz-card exam-history">
      <div className="btn-row hist-tools">
        {!confirmClear
          ? <button type="button" className="danger" onClick={() => setConfirmClear(true)}>Xoá tất cả</button>
          : <span className="confirm-inline">
              Xoá toàn bộ lịch sử?
              <button type="button" className="danger" onClick={clearAll}>Xoá hết</button>
              <button type="button" onClick={() => setConfirmClear(false)}>Huỷ</button>
            </span>}
      </div>
      <ul className="hist-list">
        {list.map(a => (
          <li key={a.id}>
            <div className="hist-meta">
              <span className="hist-date">{fmtDate(a.at)}</span>
              <span className="hist-exam">{examTitle(a.exam)}</span>
              <span className="hist-score"><b>{a.pct}%</b> ({a.correct}/{a.total})</span>
              <span className={`badge ${a.pass ? 'ok' : 'bad'}`}>{a.pass ? 'PASS' : 'FAIL'}</span>
            </div>
            <div className="btn-row">
              <button type="button" className="primary" onClick={() => { setOpenId(a.id); setSelQ(null); }}>Xem lại</button>
              <button type="button" className="danger" onClick={() => remove(a.id)}>Xoá</button>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
