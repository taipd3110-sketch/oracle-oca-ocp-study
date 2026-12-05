import type { Question } from './quiz-logic';
import { supabase } from '../lib/supabase';
import { url } from '../lib/base';

/** Load one exam's question bank: from Supabase when configured (RLS: allowed emails only), else from local public/dump/. */
export async function loadBank(exam: string): Promise<Question[]> {
  if (supabase) {
    const { data, error } = await supabase.from('question_banks').select('questions').eq('exam', exam).maybeSingle();
    if (error) throw new Error(error.message);
    if (!data) throw new Error('Chưa có dữ liệu cho mã thi này, hoặc email chưa được cấp quyền');
    return data.questions as Question[];
  }
  const r = await fetch(url(`/dump/${exam}.json`));
  if (!r.ok) throw new Error(`Không có file dump/${exam}.json (${r.status})`);
  return r.json();
}
