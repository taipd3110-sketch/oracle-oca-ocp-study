/** Shape check for an uploaded question bank before it is written to Supabase. Never echoes question text. */
export interface BankCheck { ok: boolean; total: number; invalid: number; problems: string[] }

const isStr = (v: unknown): v is string => typeof v === 'string';
const isStrArr = (v: unknown) => Array.isArray(v) && v.every(isStr);

function itemProblem(q: unknown, seen: Set<string>): string | null {
  if (!q || typeof q !== 'object' || Array.isArray(q)) return 'không phải object';
  const o = q as Record<string, unknown>;
  for (const k of ['id', 'stem', 'topic'] as const) if (!isStr(o[k])) return `${k} không phải chuỗi`;
  if (!Array.isArray(o.options) || !o.options.every(x => x && typeof x === 'object' && isStr((x as any).key) && isStr((x as any).text)))
    return 'options phải là mảng {key,text}';
  if (!isStrArr(o.answer)) return 'answer phải là mảng chuỗi';
  if (!isStrArr(o.flags)) return 'flags phải là mảng chuỗi';
  if (seen.has(o.id as string)) return 'id trùng';
  seen.add(o.id as string);
  return null;
}

export function validateBank(data: unknown, maxProblems = 3): BankCheck {
  if (!Array.isArray(data)) return { ok: false, total: 0, invalid: 0, problems: ['file không phải mảng câu hỏi'] };
  const seen = new Set<string>();
  const problems: string[] = [];
  let invalid = 0;
  data.forEach((q, i) => {
    const p = itemProblem(q, seen);
    if (p) { invalid++; if (problems.length < maxProblems) problems.push(`#${i}: ${p}`); }
  });
  return { ok: invalid === 0, total: data.length, invalid, problems };
}
