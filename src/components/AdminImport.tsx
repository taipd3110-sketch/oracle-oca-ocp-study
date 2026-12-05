import { useState } from 'react';
import AuthGate from './AuthGate';
import { supabase } from '../lib/supabase';
import { EXAMS } from '../data/exams';
import { validateBank } from './validate-bank';

interface Pending { exam: string; count: number; updatedAt: string; resolve: (ok: boolean) => void }

/** Upload question-bank JSON files (from scripts/parse-dumps) into Supabase. RLS allows only allowed emails. */
function Importer() {
  const [log, setLog] = useState<string[]>([]);
  const [pending, setPending] = useState<Pending | null>(null);
  const add = (s: string) => setLog(l => [...l, s]);
  const ask = (exam: string, count: number, updatedAt: string) =>
    new Promise<boolean>(resolve => setPending({ exam, count, updatedAt, resolve }));
  function answer(ok: boolean) { pending?.resolve(ok); setPending(null); }

  async function onFiles(files: FileList | null) {
    if (!files || !supabase) return;
    for (const f of Array.from(files)) {
      const exam = f.name.replace(/\.json$/i, '').toLowerCase();
      if (!(exam in EXAMS)) { add(`Bỏ qua ${f.name}: tên file phải là mã thi, ví dụ 1z0-082.json`); continue; }
      try {
        const questions = JSON.parse(await f.text());
        const check = validateBank(questions);
        if (!check.ok) {
          add(`❌ ${exam}: ${check.invalid}/${check.total} câu không hợp lệ${check.problems.length ? ` (${check.problems.join('; ')})` : ''}`);
          continue;
        }
        const { data: existing, error: readErr } = await supabase.from('question_banks').select('exam, updated_at').eq('exam', exam).maybeSingle();
        if (readErr) { add(`❌ ${exam}: ${readErr.message}`); continue; }
        if (existing) {
          const when = existing.updated_at ? new Date(existing.updated_at).toLocaleString('vi-VN') : 'không rõ';
          if (!(await ask(exam, questions.length, when))) { add(`⏭️ ${exam}: đã bỏ qua, giữ bộ cũ`); continue; }
        }
        const { error } = await supabase.from('question_banks').upsert({ exam, questions, updated_at: new Date().toISOString() });
        add(error ? `❌ ${exam}: ${error.message}` : `✅ ${exam}: ${questions.length} câu`);
      } catch (e) { add(`❌ ${f.name}: ${(e as Error).message}`); }
    }
  }
  if (!supabase) return <p>Chưa cấu hình Supabase: bản local đọc trực tiếp file trong <code>public/dump/</code>.</p>;
  return (
    <div className="quiz-card importer">
      <p>Chọn các file <code>1z0-082.json</code>, <code>1z0-083.json</code>… Mỗi file được kiểm tra trước khi tải lên; ghi đè bộ cũ cần xác nhận.</p>
      <input type="file" accept=".json,application/json" multiple disabled={!!pending} aria-label="Chọn file ngân hàng câu hỏi JSON" onChange={e => { onFiles(e.target.files); e.target.value = ''; }} />
      {pending && (
        <div className="confirm" role="alertdialog" aria-labelledby="overwrite-q">
          <p id="overwrite-q">Ghi đè bộ {pending.exam} (đã có, cập nhật lúc {pending.updatedAt}) bằng {pending.count} câu mới?</p>
          <button type="button" onClick={() => answer(true)} autoFocus>Ghi đè</button>{' '}
          <button type="button" onClick={() => answer(false)}>Bỏ qua</button>
        </div>
      )}
      <ul className="log" aria-live="polite">{log.map((x, i) => <li key={i}>{x}</li>)}</ul>
    </div>
  );
}
export default function AdminImport() { return <AuthGate>{() => <Importer />}</AuthGate>; }
