# UX-04a — Auth rework: email + password (+ admin convenience, guest tiers)

## What changed
- **`src/components/AuthGate.tsx`** — rewritten.
  - Primary method is now **email + password**: `supabase.auth.signInWithPassword({ email, password })`.
  - Identifier → email mapping via `idToEmail()`: a value with no `@` (e.g. the literal `admin`) becomes `<id>@oracle-study.app`; anything containing `@` is used as a real email (lower-cased). So typing **admin** signs in as `admin@oracle-study.app`.
  - **"Tạo tài khoản"** sign-up path via `supabase.auth.signUp({ email, password })`, toggled from the form. Sign-up requires a real email (must contain `@`); otherwise shows *"Vui lòng dùng email thật để tạo tài khoản."* Email confirmation is off, so a successful sign-up logs the user in.
  - **Removed** the Google OAuth button and the whole OTP flow (`signInWithOtp` / `verifyOtp`, the email→code two-step, `PUBLIC_ALLOW_SIGNUP`).
  - **Gate now requires admin**, not merely signed-in. Signed-in banner + **Đăng xuất** kept. A signed-in non-allowlisted user sees *"Phần này chỉ dành cho tài khoản được cấp quyền."* While the allowlist check is in flight it shows *"Đang kiểm tra quyền…"*.
  - All Vietnamese. Reuses existing classes only (`.quiz-card.auth`, `.btn-row`, `.primary`, `.link`, `.hint`, `.auth-status`); **no theme.css edits**.
  - Local dev (`supabase === null`) still renders children directly — no gate, as before.
- **`src/components/auth.ts`** — new shared helper module (API below).
- **`src/components/auth.test.ts`** — new Vitest tests for `idToEmail` and `isAdmin` (caching, false-caching, cache-clear on auth change).
- `graphify update .` run; `graphify-out/` regenerated.

AdminImport.tsx / PracticePage.tsx / Quiz import logic were **not** changed — they still wrap content in `<AuthGate>`, which now enforces the admin tier for them automatically.

## auth.ts API (for Task B content gating)
```ts
import type { Session } from '@supabase/supabase-js';

// Map typed identifier → email. "admin" → "admin@oracle-study.app"; "x@y.z" → "x@y.z" (lower-cased).
export function idToEmail(id: string): string;

// Current Supabase session, or null when signed out / backend not configured.
export function currentSession(): Promise<Session | null>;

// true iff signed in AND supabase.rpc('is_allowed') === true.
// Result cached in sessionStorage keyed by user id; cache cleared on every auth change / sign-out.
export function isAdmin(): Promise<boolean>;

// Subscribe to auth changes. Clears the isAdmin cache before each callback and on sign-out.
// Returns an unsubscribe fn. When backend not configured, calls cb(null) once and returns a no-op.
export function onAuthChange(cb: (session: Session | null) => void): () => void;
```
Tier model for Task B: `isAdmin() === true` → full access incl. dump. Everyone else (signed-in non-allowlisted **or** guest, i.e. no session) → limited; dump stays locked. `isAdmin()` returns `false` for both those cases, so a single check gates dump content; use `currentSession()` if Task B needs to distinguish "guest" from "signed-in-but-not-allowed" for messaging.

## Supabase settings needed (ops, not code)
- **Turn OFF email confirmation** (Auth → Providers → Email → "Confirm email"), so `signUp` auto-confirms and logs in with no OTP email. Note: `is_allowed()` requires `email_confirmed_at IS NOT NULL`; with confirmation off, auto-confirmed signups satisfy this.
- Create the admin user **`admin@oracle-study.app`** (with a password) and insert it into `allowed_emails`:
  `insert into public.allowed_emails (email) values ('admin@oracle-study.app');`
- No `schema.sql` change required; `is_allowed()` and RLS are reused as-is.
- The old `PUBLIC_ALLOW_SIGNUP` env var is no longer read by the app and can be dropped.

## Verification
- `npm test` → 11 files, 68 tests pass. `npx tsc --noEmit` → clean. `npm run build -- --outDir /tmp/authA` and with `BASE_PATH=/oracle-oca-ocp-study/` → both complete (82 pages). Not committed.

## Open issues / handoff
- `src/styles/theme.css` still has `.google-btn` and `.auth .code-input` rules now unused by AuthGate — harmless; leave for a later CSS cleanup (did not touch theme.css per task).
- site-dev SKILL.md line 7/13 still describe the OTP flow / `PUBLIC_ALLOW_SIGNUP`; update when docs pass happens.
