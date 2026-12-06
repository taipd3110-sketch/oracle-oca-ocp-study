/** Content-gate rules shared by the server-side Head override and the client
 *  gate script. Pure functions only, so they are unit-testable (gate-rules.test.ts).
 *
 *  Preview pages are open to everyone (guest + signed-in non-admin). Everything
 *  else is "locked" = admin-only. The gate is client-side on purpose: study
 *  content is not secret; the question dumps stay server-gated by Supabase RLS. */

/** Slug of a site path relative to the deploy base, with no leading/trailing
 *  slash. `/oracle-oca-ocp-study/roadmap/` with base `/oracle-oca-ocp-study/`
 *  → `roadmap`; the base root → `` (empty = home). */
export function relSlug(pathname: string, base: string): string {
  const b = base.endsWith('/') ? base : base + '/';
  let rel = pathname;
  if (rel.startsWith(b)) rel = rel.slice(b.length);
  else if (rel === b.replace(/\/$/, '')) rel = '';
  return rel.replace(/^\/+/, '').replace(/\/+$/, '');
}

/** Exact preview slugs (open to everyone). */
const PREVIEW_EXACT = new Set(['', 'roadmap', 'khoa-hoc/oca', 'khoa-hoc/ocp', 'login', '404']);

/** True when the slug is a preview page. Besides the exact set, the day-1 sample
 *  lesson of each exam is preview: the first lesson under lessons/oca/ and
 *  lessons/ocp/, i.e. a slug starting `lessons/oca/01` / `lessons/ocp/01`. */
export function isPreviewSlug(rel: string): boolean {
  if (PREVIEW_EXACT.has(rel)) return true;
  return rel.startsWith('lessons/oca/01') || rel.startsWith('lessons/ocp/01');
}

/** True when the slug is the home/index page (the entry-screen redirect applies here). */
export function isHomeSlug(rel: string): boolean {
  return rel === '';
}
