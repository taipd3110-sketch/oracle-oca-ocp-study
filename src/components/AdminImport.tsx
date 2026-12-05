import { useState } from 'react';
import AuthGate from './AuthGate';
import { supabase } from '../lib/supabase';
import { EXAMS } from '../data/exams';

/** Upload question-bank JSON files (from scripts/parse-dumps) into Supabase. RLS allows only allowed emails. */
function Importer() {
  const [log, setLog] = useState<string[]>([]);
  async function onFiles(files: FileList | null) {
    if (!files || !supabase) return;
    for (const f of Array.from(files)) {
      const exam = f.name.replace(/\.json$/i, '').toLowerCase();
      if (!(exam in EXAMS)) { setLog(l => [...l, `Bỏ qua ${f.name}: tên file phải là mã thi, ví dụ 1z0-082.json`]); continue; }
      try {
        const questions = JSON.parse(await f.text());
        if (!Array.isArray(questions)) throw new Error('file không phải mảng câu hỏi');
        const { error } = await supabase.from('question_banks').upsert({ exam, questions, updated_at: new Date().toISOString() });
        setLog(l => [...l, error ? `❌ ${exam}: ${error.message}` : `✅ ${exam}: ${questions.length} câu`]);
      } catch (e) { setLog(l => [...l, `❌ ${f.name}: ${(e as Error).message}`]); }
    }
  }
  if (!supabase) return <p>Chưa cấu hình Supabase: bản local đọc trực tiếp file trong <code>public/dump/</code>.</p>;
  return (
    <div className="quiz-card importer">
      <p>Chọn các file <code>1z0-082.json</code>, <code>1z0-083.json</code>… Tải lên sẽ ghi đè bộ cũ cùng mã thi.</p>
      <input type="file" accept=".json,application/json" multiple aria-label="Chọn file ngân hàng câu hỏi JSON" onChange={e => onFiles(e.target.files)} />
      <ul className="log" aria-live="polite">{log.map((x, i) => <li key={i}>{x}</li>)}</ul>
    </div>
  );
}
export default function AdminImport() { return <AuthGate>{() => <Importer />}</AuthGate>; }
