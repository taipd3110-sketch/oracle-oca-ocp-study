# UX-04b — Entry login screen + site-wide content gate

Client-side gate (study content isn't secret; question dumps stay server-gated by Supabase RLS). Admin = `isAdmin()` true (allowlisted). Builds on UX-04a auth (email+password, `idToEmail`).

## Files
- **`src/components/gate-rules.ts`** (new) — pure helpers `relSlug(pathname, base)`, `isPreviewSlug(rel)`, `isHomeSlug(rel)`. Single source of truth for preview-vs-locked.
- **`src/components/gate-rules.test.ts`** (new) — Vitest for the rules (exact previews, day-1 samples, locked set, slug stripping).
- **`src/components/LoginScreen.tsx`** (new) — React island for `/login/`: email+password sign-in + "Tạo tài khoản" sign-up (reuses AuthGate pattern), prominent **"Vào xem thử (khách)"** (sets `localStorage['guest']='1'`, goes to `url('/')`). On session: admin → `?next=` or `url('/')`, non-admin → `url('/')` (avoids a locked-page bounce loop). No backend → renders form, submit shows a notice.
- **`src/components/overrides/Head.astro`** (new) — wraps Starlight default `<Head>`; computes `locked`/`home` at build time from `Astro.url.pathname` + `BASE_URL` (reliable for the 404 route), passes them to the browser via `window.__gate`. Inline script hides locked content immediately; module script runs the async gate + the header auth control.
- **`src/content/docs/login.mdx`** (new) — `template: splash`, renders `<LoginScreen client:only="react" />`.
- **`src/styles/gate.css`** (new) — `gate-checking` visibility rules, `.gate-login` centering, guest block, header `.gate-auth`. Reuses existing `.quiz-card.auth`/`.btn-row`/`.primary`/`.link`/`.hint`/`.src` from theme.css (not edited).
- **`astro.config.mjs`** — appended `gate.css` to `customCss` (order theme,practice,home,lesson,course,gate); added `Head` override to `components`.

Not touched: theme.css + other token files, any lesson/lab content, AuthGate/dump RLS.

## Preview vs locked
- **Preview (everyone incl. guest):** slugs `` (home), `roadmap`, `khoa-hoc/oca`, `khoa-hoc/ocp`, `login`, `404`, and the day-1 sample of each exam (slug starting `lessons/oca/01` / `lessons/ocp/01`).
- **Locked (admin only):** everything else — other lessons, all labs, commands, architectures, tuning, glossary, `luyen-thi*`.

## How entry + gate work (per page, via Head override)
1. Build time: Head computes `locked`/`home` for the page's own URL.
2. Inline `<head>` script: sets `window.__gate`; on a locked page adds `html.gate-checking` so content is hidden before paint (CSS hides `.sl-markdown-content, main`). Preview pages never hide.
3. Module script: if no Supabase backend (local dev) → reveal, no gate. Locked → `await isAdmin()`; true reveals, false `location.replace('/login?next=<path>')`. Home → if no session AND no guest flag, redirect to `/login` once (entry screen). After a guest flag or login, home shows normally.
4. Header control (site-wide): injected into `.header .right-group` — "Đăng nhập" link when signed out, "Đăng xuất (email)" button when signed in (sign-out clears the guest flag and returns to login). Re-rendered on auth change + `astro:page-load`.

All base-aware (login/next URLs built from `window.__gate.base`; links checked clean under `BASE_PATH`).

## Verify
- `npm test` → 12 files, 74 tests pass. `npx tsc --noEmit` clean.
- `npm run build -- --outDir /tmp/gateB` and `BASE_PATH=/oracle-oca-ocp-study/ … /tmp/gateB_base` → both 83 pages. No dump in output.
- `npm run check:links` on fresh `dist` → 83 pages, 10600 links OK.
- Spot-checked built HTML `window.__gate`: home `locked=false,home=true`; roadmap/oca01/ocp01/login/khoa-hoc `locked=false`; oca02/glossary/luyen-thi `locked=true`; **404 `locked=false`** (preview). Base build injects `base="/oracle-oca-ocp-study/"`.
- `graphify update .` run.

## Limitations / notes
- **Client-side only.** Locked pages ship in `dist` (HTML present); the gate hides/redirects in the browser. Acceptable per task (content not secret; dumps are the only sensitive data and remain RLS-gated). Not a security boundary.
- **Flash:** locked pages use `gate-checking` to avoid a content flash. Non-home preview pages never hide (no flash). The `/` entry redirect for a brand-new visitor is async, so home can show a brief frame before redirecting to `/login`.
- **No-JS:** a `<noscript>` reveals locked content (so a no-JS page is never permanently blank); this means no-JS users see locked content — intentional, as content isn't secret.
- **Header control** lives in `.header .right-group`, which Starlight hides below ~50rem, so it is not shown on narrow mobile. Can be moved if mobile visibility is wanted.
- No browser screenshots: no Supabase env configured here, so the gate is a no-op at runtime and locked/guest states can't be demonstrated live; the login UI and gate wiring were verified from built HTML instead.
- Needs the UX-04a Supabase ops (admin user in `allowed_emails`, email confirmation off) for the gate to admit anyone.
