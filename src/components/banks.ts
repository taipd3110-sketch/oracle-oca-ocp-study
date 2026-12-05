import type { Question } from './quiz-logic';
import { supabase } from '../lib/supabase';
import { url } from '../lib/base';

/**
 * Why a bank could not be loaded:
 * - not-allowed: signed in, but RLS hides every bank (email not in allowlist)
 * - not-imported: some bank is readable, just not this exam
 * - network: Supabase/fetch error
 * - local-missing: no Supabase config and public/dump/<exam>.json is absent
 */
export type BankErrorKind = 'not-allowed' | 'not-imported' | 'network' | 'local-missing';

export class BankError extends Error {
  constructor(public kind: BankErrorKind, message: string, public email = '') {
    super(message);
    this.name = 'BankError';
  }
}

type Client = NonNullable<typeof supabase>;
type Fetch = (input: string) => Promise<{ ok: boolean; status: number; json(): Promise<unknown> }>;

function msg(e: unknown): string {
  return e instanceof Error ? e.message : String((e as { message?: unknown })?.message ?? e);
}

/** Load one exam's question bank: from Supabase when configured (RLS: allowed emails only), else from local public/dump/. */
export async function loadBank(exam: string, client: Client | null = supabase, fetchFn: Fetch = fetch): Promise<Question[]> {
  if (client) {
    let data: { questions: unknown } | null;
    try {
      const r = await client.from('question_banks').select('questions').eq('exam', exam).maybeSingle();
      if (r.error) throw new BankError('network', r.error.message);
      data = r.data as { questions: unknown } | null;
    } catch (e) {
      throw e instanceof BankError ? e : new BankError('network', msg(e));
    }
    if (data) return data.questions as Question[];
    // Zero rows: with RLS a non-allowed user sees nothing at all, so probe whether ANY bank is readable.
    let anyReadable: boolean;
    try {
      const p = await client.from('question_banks').select('exam').limit(1);
      if (p.error) throw new BankError('network', p.error.message);
      anyReadable = (p.data?.length ?? 0) > 0;
    } catch (e) {
      throw e instanceof BankError ? e : new BankError('network', msg(e));
    }
    if (anyReadable) throw new BankError('not-imported', `Mã thi ${exam} chưa có câu hỏi`);
    let email = '';
    try { email = (await client.auth.getSession()).data.session?.user?.email ?? ''; } catch { /* keep empty */ }
    throw new BankError('not-allowed', 'Email chưa được cấp quyền', email);
  }
  let r: Awaited<ReturnType<Fetch>>;
  try {
    r = await fetchFn(url(`/dump/${exam}.json`));
  } catch (e) {
    throw new BankError('network', msg(e));
  }
  if (r.status === 404) throw new BankError('local-missing', `Không có file dump/${exam}.json`);
  if (!r.ok) throw new BankError('network', `Lỗi tải dump/${exam}.json (${r.status})`);
  return r.json() as Promise<Question[]>;
}
