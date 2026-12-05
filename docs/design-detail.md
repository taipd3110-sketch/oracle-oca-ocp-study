# Thiết kế chi tiết

Tác giả: SA · Cập nhật: 2026-12-05 · Áp dụng cho code tại commit `34e72f3` (đợt 1).
Mã finding (SEC-xx, SYNC-xx, AUTH-xx, ...) tham chiếu `docs/security-review.md` và `docs/reports/sa.md`.

## 1. Module và trách nhiệm

| Module | Trách nhiệm | Phụ thuộc | Ghi chú |
| --- | --- | --- | --- |
| `src/lib/supabase.ts` | Tạo `SupabaseClient` (PKCE, `persistSession`, `detectSessionInUrl`) hoặc `null` khi thiếu env | env `PUBLIC_SUPABASE_*` | `null` ⇒ chế độ local dev, AuthGate bỏ qua đăng nhập |
| `src/lib/base.ts` `url()` | Thêm `BASE_URL` vào path tuyệt đối dùng trong React | `import.meta.env.BASE_URL` | Không thêm nếu path tương đối hoặc `//` |
| `src/plugins/rehype-base.mjs` | Thêm base vào `href`/`src` tuyệt đối trong Markdown/MDX | unist-util-visit | Chỉ xử lý node `element` (xem §7) |
| `AuthGate.tsx` | UI đăng nhập OTP, theo dõi session, đăng xuất, render-prop children | supabase | |
| `PracticePage.tsx` | `AuthGate` + `Quiz` | | Trang `/luyen-thi/` |
| `Quiz.tsx` | Chọn mã thi/chế độ/topic, luyện tập có đáp án ngay, câu sai, đánh dấu, lịch sử; mode `exam` chuyển sang ExamSim | quiz-logic, banks, sync, exams | Còn code timer cũ của mode exam (dead code, DEBT-01) |
| `ExamSim.tsx` | Mô phỏng phòng thi: intro → test → review → confirm → report; timer theo `Date.now()`; Mark for Review | quiz-logic, exams | Trạng thái chỉ trong memory: reload = mất bài |
| `AdminImport.tsx` | Upload `<exam>.json` → upsert `question_banks` | supabase, exams | Validate tối thiểu (mảng) |
| `RoadmapTracker.tsx`, `TodayCard.tsx` | Đánh dấu ngày học, gợi ý ngày tiếp theo | quiz-logic, sync, roadmap | Không gọi `syncProgress` (SYNC-02) |
| `banks.ts` `loadBank()` | Supabase nếu có client, ngược lại `fetch(url('/dump/<exam>.json'))` | supabase, base | Nhánh fetch chỉ hợp lệ ở local dev |
| `sync.ts` | `mergeProgress`, `syncProgress` (pull-merge-push), `pushProgress` (debounce, upsert) | supabase, quiz-logic | |
| `quiz-logic.ts` | Kiểu dữ liệu, `isCorrect`, `shuffle`, `buildExam`, `score`, progress localStorage | | Có Vitest |
| `src/data/exams.ts` | Số câu, phút, % đạt theo mã thi; `TOPIC_LABELS` | | Số liệu cần BA/DBA đối chiếu trang Oracle |
| `src/data/roadmap.ts` | 30 ngày: bài học, lab, link luyện đề | | Slug phải khớp file trong `src/content/docs` |

## 2. Data model

### 2.1 Question (JSON trong `question_banks.questions`)
```ts
interface Question {
  id: string;            // ổn định qua các lần chạy pipeline (hash), làm khoá cho progress
  exam: string;          // '1z0-082'
  stem: string;          // tiếng Anh, plain text (render như text, không HTML)
  options: { key: string; text: string }[];   // key 'A'..'H'
  answer: string[];      // [] nếu nguồn không có đáp án
  multi: boolean;
  explanation: string;   // từ nguồn dump, plain text
  flags: string[];       // no-answer | answer-count-mismatch | answer-not-in-options | few-options | possible-missing-exhibit | answer-conflict
  topic: string;         // khoá trong TOPIC_LABELS hoặc 'general'
  sources: { source: string; num: number }[];
  altAnswers?: { source: string; answer: string[] }[];
  // Theo skill question-bank nhưng CHƯA có trong type/UI (MODEL-01):
  reviewed?: boolean; note?: string;  // note = giải thích tiếng Việt, gắn nhãn AI (quyết định 7)
}
```
Kích thước thực tế (local): 1Z0-082 201 câu/0.22 MB, 1Z0-083 209/0.30 MB, 1Z0-053 697/0.81 MB.

**Invariant quan trọng:** `id` phải ổn định khi chạy lại pipeline; nếu đổi, progress (`wrong/right/starred`) mồ côi. Pipeline nên sinh id từ hash nội dung chuẩn hoá + exam, không theo số thứ tự.

### 2.2 Progress (localStorage key `oracle-study-progress-v1`, và `progress.data` jsonb)
```ts
interface Progress {
  wrong:   Record<questionId, number>;  // số lần sai; xoá khi trả lời đúng
  right:   Record<questionId, number>;
  starred: Record<questionId, true>;
  exams:   { exam; date /*ISO*/; pct; correct; total }[];
  days:    Record<dayNumber, true>;
}
```
Đề xuất v2 (SYNC-01): mỗi entry mang timestamp/tombstone, ví dụ `starred: Record<id, {v: boolean, t: number}>`, `days` tương tự, `wrong/right` dạng counter per-device hoặc LWW theo `t`. Thêm `version: 2` và hàm migrate từ v1.

### 2.3 Exam config (`src/data/exams.ts`)
`{ title, track, questions, minutes, passPct }`. ExamSim: `buildExam` lọc câu có đáp án và ≥2 option, shuffle, cắt `questions`. Chưa phân bổ theo topic dù comment nói “in proportion” (LOGIC-01, Low).

## 3. Supabase schema và RLS rationale

| Bảng | Cột | RLS policy | Lý do |
| --- | --- | --- | --- |
| `allowed_emails` | `email text PK` | RLS bật, **không policy** | Client (anon/authenticated) không đọc/ghi được; owner sửa qua SQL Editor (role `postgres` bỏ qua RLS) |
| `question_banks` | `exam PK, questions jsonb, updated_at` | `banks_read` SELECT, `banks_write` ALL: `to authenticated using/with check is_allowed()` | Chỉ email allowlist đọc/ghi |
| `progress` | `user_id PK → auth.users, data jsonb, updated_at` | `progress_own` ALL: `auth.uid() = user_id and is_allowed()` | Mỗi user chỉ thấy row của mình, và phải thuộc allowlist |

`is_allowed()`: `security definer`, `search_path = public`, `stable`, so `lower(auth.jwt()->>'email')` với `allowed_emails.email`.

Kiểm chứng từng câu hỏi bảo mật:

1. **User đã sign-up nhưng không thuộc allowlist có đọc bank được không?** Không. `banks_read` trả 0 row; `loadBank` báo “email chưa được cấp quyền”. Có ghi được progress không? Không: INSERT/UPDATE bị `with check` chặn (lỗi 42501). Lưu ý `pushProgress` nuốt lỗi này (SYNC-04).
2. **anon (chưa đăng nhập)?** Không policy nào `to anon` ⇒ 0 row/denied.
3. **Upsert `question_banks` bởi allowed user?** Hợp lệ: `on conflict do update` cần quyền INSERT + UPDATE (+ SELECT khi có `returning`), policy `for all` cung cấp đủ. Hệ quả: mọi email trong allowlist có quyền ghi/xoá toàn bộ bank. Chấp nhận được khi allowlist = 1 người; nếu thêm email khác, tách cột `is_admin` hoặc policy ghi riêng (RLS-02).
4. **Giả mạo email trong JWT?** Claim `email` lấy từ `auth.users`, ký bởi Supabase. Rủi ro chỉ nằm ở cấu hình Auth: nếu bật email+password signup mà **tắt “Confirm email”**, kẻ tấn công có thể đăng ký trước bằng email của owner (chưa xác minh) và nhận JWT có email đó (RLS-01). Hardening: `is_allowed()` kiểm `auth.users.email_confirmed_at is not null` theo `auth.uid()`, hoặc lưu `user_id` vào allowlist sau lần đăng nhập đầu.
5. **So khớp chữ hoa/thường:** chỉ hạ chữ phía JWT; nếu owner insert email có chữ hoa thì không khớp (RLS-03, Low). Sửa: `lower(email)` hai phía hoặc `check (email = lower(email))`.
6. **Hiệu năng:** dùng `(select public.is_allowed())` trong policy để Postgres cache initPlan (khuyến nghị của Supabase advisor). Không đáng kể với vài row.
7. **RPC lộ ra:** `is_allowed()` nằm trong schema `public` nên gọi được qua `/rest/v1/rpc/is_allowed`; chỉ trả true/false cho chính caller. Có thể `revoke execute on function public.is_allowed() from anon, public` (giữ `authenticated`).

SQL đề xuất (Dev áp dụng vào `supabase/schema.sql`, owner chạy lại):
```sql
create or replace function public.is_allowed() returns boolean
language sql stable security definer set search_path = public, auth as $$
  select exists (
    select 1 from auth.users u
    join public.allowed_emails a on lower(a.email) = lower(u.email)
    where u.id = auth.uid() and u.email_confirmed_at is not null);
$$;
revoke execute on function public.is_allowed() from public, anon;
grant execute on function public.is_allowed() to authenticated;
-- policies: using ((select public.is_allowed())) ...
```

## 4. Auth flow

### 4.1 Luồng hiện tại (`AuthGate.tsx`)
1. `signInWithOtp({ email, options: { shouldCreateUser: true, emailRedirectTo: location.href } })`.
2. Supabase gửi email theo template **Magic Link** (user đã tồn tại) hoặc **Confirm signup** (lần đầu, vì `shouldCreateUser: true`).
3a. Nhập mã: `verifyOtp({ email, token, type: 'email' })` → session lưu localStorage (`sb-<ref>-auth-token`).
3b. Bấm link: Supabase verify rồi redirect về `emailRedirectTo` kèm `?code=...` (PKCE). `detectSessionInUrl` đổi code lấy session bằng `code_verifier` đã lưu ở localStorage **của trình duyệt đã gửi yêu cầu**.

### 4.2 Vấn đề và khuyến nghị
- **AUTH-01 (High, cấu hình):** template mặc định của Supabase chỉ có `{{ .ConfirmationURL }}`, không có mã. Phải sửa cả hai template *Magic Link* và *Confirm signup* thêm `{{ .Token }}`, nếu không ô “Mã trong email” vô dụng.
- **AUTH-02 (High, cấu hình):** `emailRedirectTo = location.href` = `https://taipd3110-sketch.github.io/oracle-oca-ocp-study/luyen-thi/...`. Supabase chỉ chấp nhận URL nằm trong *Redirect URLs*; nếu không sẽ về *Site URL* (mặc định `http://localhost:3000`) ⇒ link hỏng. Cấu hình: Site URL = `https://taipd3110-sketch.github.io/oracle-oca-ocp-study/`; Redirect URLs = `https://taipd3110-sketch.github.io/oracle-oca-ocp-study/**`, `http://localhost:4321/**`. Code nên dùng `location.origin + location.pathname` (bỏ query/hash) cho ổn định.
- **AUTH-03 (Medium):** PKCE + magic link mở ở thiết bị khác (mở mail trên điện thoại, site trên PC) sẽ lỗi “code verifier” . UI nên ghi rõ “dùng mã nếu mở email ở thiết bị khác”, và bắt lỗi exchange để hiển thị.
- **AUTH-04 (Medium):** `shouldCreateUser: true` + signup mở cho phép bất kỳ ai tạo user và tiêu quota email. Khuyến nghị: owner đăng nhập lần đầu, sau đó tắt *Allow new users to sign up* và đổi code sang `shouldCreateUser: false`. SMTP mặc định của Supabase chỉ gửi tới email thành viên team của project và giới hạn rất thấp (vài email/giờ); nếu email đăng nhập khác email tài khoản Supabase, cần custom SMTP miễn phí (Brevo/Resend) hoặc thêm làm team member.
- Độ dài OTP theo cấu hình project (6 mặc định, có thể đến 10); input hiện không giới hạn nên ổn.
- Đăng xuất không xoá progress local (chấp nhận: 1 người dùng). Progress không gắn với user id (SYNC-05).

### 4.3 Sequence (OTP)
```
Browser            Supabase Auth            Mailbox
  | signInWithOtp ---> |                         |
  |                    |--- email (token+link) ->|
  | <-- 200 ---------- |                         |
  | verifyOtp(token) ->|                         |
  | <-- session JWT -- |  (access 1h, refresh tự động bởi supabase-js)
  | GET question_banks (Authorization: Bearer JWT) → PostgREST → RLS is_allowed()
```

### 4.4 Checklist cấu hình Supabase (owner, một lần)
1. SQL Editor: chạy `supabase/schema.sql`; `insert into allowed_emails values ('<email-lower-case>')`.
2. Auth → URL Configuration: Site URL + Redirect URLs như AUTH-02.
3. Auth → Email Templates: thêm `{{ .Token }}` vào *Magic Link* và *Confirm signup*.
4. Auth → Providers → Email: giữ *Confirm email* = ON; sau lần đăng nhập đầu tắt *Allow new users to sign up*.
5. Không bật Anonymous sign-ins (nếu bật vẫn an toàn vì không có email, nhưng không cần).
6. GitHub repo → Settings → Variables: `PUBLIC_SUPABASE_URL`, `PUBLIC_SUPABASE_ANON_KEY` (hoặc publishable key `sb_publishable_...`).
7. Free tier tự pause sau ~7 ngày không có request: mở site định kỳ hoặc thêm workflow cron gọi REST 1 lần/tuần (OPS-01).

## 5. Base-path handling

- `astro.config.mjs`: `base = BASE_PATH ?? '/'`, `trailingSlash: 'always'`. CI đặt `BASE_PATH=/<repo>/`.
- HTML do Astro/Starlight sinh (sidebar, asset) tự có base.
- Link trong Markdown dạng `[x](/roadmap/)` được `rehype-base` thêm base (đã kiểm chứng bằng build thử: không còn `href="/…"` thiếu base).
- Link trong React dùng `url('/…')`.
- Giới hạn (BASE-01, Low): `rehype-base` chỉ duyệt node `element`; JSX trong MDX (`<a href="/x">`, `<LinkCard href="/x">`) là node `mdxJsxFlowElement/TextElement` nên **không** được thêm base. Frontmatter hero `link:` cũng không qua rehype; hiện dùng link tương đối (`roadmap/`) nên đúng ở trang chủ. Quy ước cho tác giả nội dung: chỉ dùng link Markdown hoặc link tương đối; Dev có thể mở rộng plugin xử lý `mdxJsx*` attributes.
- `url()` không kiểm tra path đã có base (gọi hai lần sẽ nhân đôi), chấp nhận.

## 6. Sync / merge algorithm

Hiện tại (`sync.ts`):
```
syncProgress():  local = loadProgress(); if no session → return local
                 remote = select data from progress where user_id = uid
                 merged = mergeProgress(local, {...empty, ...remote})
                 save local; upsert merged
mergeProgress(a,b): right/wrong = max per key; starred/days = union; exams = a ∪ (b có date chưa có), sort theo date
pushProgress(p, delay): debounce toàn cục; upsert {user_id, data: p} (ghi đè, không merge)
```
Edge cases phát hiện:

| Mã | Mức | Mô tả | Hệ quả |
| --- | --- | --- | --- |
| SYNC-01 | Medium | Merge là grow-only: bỏ sao, bỏ tick ngày, xoá khỏi `wrong` khi trả lời đúng **không lan truyền**; thiết bị khác (hoặc server cũ do push bị lỡ) sẽ “hồi sinh” lại khi sync | Danh sách “Câu sai” không bao giờ giảm qua các thiết bị |
| SYNC-02 | Medium | `pushProgress` ghi đè row server bằng local mà không pull trước. RoadmapTracker gọi push khi chưa từng sync trong phiên (thiết bị thứ 2 có local cũ) ⇒ ghi đè tiến độ của thiết bị kia trên server | Mất dữ liệu trên server (thiết bị kia khôi phục được nếu còn localStorage) |
| SYNC-03 | Medium | Debounce 1–1.5 s chỉ chạy trong `setTimeout`; rời trang trước khi timer chạy ⇒ không push. Không có flush ở `pagehide`/`visibilitychange` | Server thường xuyên chậm một nhịp, làm SYNC-01 nặng hơn |
| SYNC-04 | Low | Lỗi upsert bị bỏ qua; user không thuộc allowlist vẫn thấy “Tiến độ đã đồng bộ” (select trả 0 row không lỗi) | Thông báo sai |
| SYNC-05 | Low | localStorage không gắn user id: đăng nhập tài khoản khác trên cùng máy sẽ trộn tiến độ | Chấp nhận (1 user) |
| SYNC-06 | Low | `max` cho counter: 2 thiết bị mỗi bên trả lời 3 lần ⇒ 3, không phải 6 | Thống kê thấp hơn thực tế |
| SYNC-07 | Low | Race: user trả lời trước khi `syncProgress()` resolve ⇒ `setProgress(r.progress)` ghi đè state mới | Mất 1 vài thao tác |
| SYNC-08 | Low | `loadProgress` chỉ shallow-merge, không validate kiểu (ví dụ `exams` không phải mảng) ⇒ crash | Hiếm |

Thiết kế đề xuất (Dev, đợt 2):
1. Progress v2 với per-key timestamp + tombstone; merge LWW theo `t` cho `starred/days/wrong`; `exams` giữ union theo `date+exam`.
2. `pushProgress` = pull → merge → upsert (hoặc RPC `merge_progress(p jsonb)` phía DB để atomic). Tối thiểu: RoadmapTracker gọi `syncProgress()` khi mount.
3. Flush khi `visibilitychange === 'hidden'` (`fetch keepalive` hoặc gọi upsert ngay).
4. Kiểm tra `error` của upsert, cập nhật `syncState`.

## 7. Build / CI pipeline

`deploy.yml`: trigger push `main`, PR, manual. Job `build`: checkout → Node 22 + npm cache → `npm ci` → `npm test` → `npx astro check || true` → build với `SITE_URL`, `BASE_PATH`, `PUBLIC_SUPABASE_*` → guard `find dist -name '1z0-*.json'` → upload artifact (không chạy với PR). Job `deploy`: `actions/deploy-pages@v4`.

Nhận xét:
- CI-01 (Medium): build không fail khi thiếu `PUBLIC_SUPABASE_*` ⇒ bản deploy có `supabase = null`, AuthGate bỏ qua đăng nhập, `loadBank` fetch `/dump/*.json` (404). Không rò rỉ, nhưng trang luyện đề hỏng âm thầm. Thêm bước fail nếu thiếu biến trên `main`.
- CI-02 (Low): `astro check || true` vô tác dụng (`@astrojs/check` không có trong devDependencies). Thêm package và bỏ `|| true`, hoặc xoá bước.
- CI-03 (Low): guard chỉ theo tên file. Bổ sung kiểm tra nội dung: `grep -rl '"altAnswers"\|"stem":' dist && exit 1`, và kiểm tra `git ls-files | grep -E '^(public/dump|raw)/'`.
- CI-04 (Low): `permissions: pages/id-token: write` ở cấp workflow; nên chuyển xuống job `deploy`. Pin action theo SHA nếu muốn chặt hơn.
- Xem thêm ADR-0005: trên repo private gói Free, bước deploy sẽ fail.

## 8. Error handling

| Tình huống | Hành vi hiện tại | Khuyến nghị |
| --- | --- | --- |
| Không tải được bank (RLS, chưa import, mạng) | Thông báo + nút “Thử mã thi khác” (chỉ đảo 082/083) | Phân biệt: chưa đăng nhập / không có quyền / chưa có dữ liệu / lỗi mạng |
| Bank JSON sai cấu trúc (thiếu `flags`, `options`) | Crash render (`q.flags.some`) | Validate khi import (AdminImport) và khi load: lọc câu hỏng, đếm cảnh báo (VAL-01) |
| OTP sai/hết hạn | Hiện message lỗi | OK |
| PKCE exchange lỗi | Không hiển thị | Bắt lỗi, gợi ý dùng mã |
| Push progress lỗi | Bỏ qua | Hiển thị “chưa đồng bộ”, retry lần sau |
| Reload giữa bài thi mô phỏng | Mất bài | Lưu tạm state ExamSim vào sessionStorage (nice-to-have) |

## 9. Performance budget

| Hạng mục | Ngân sách | Hiện trạng |
| --- | --- | --- |
| Trang nội dung (HTML + CSS + JS, gzip) | ≤ 150 KB, LCP < 2 s trên 4G | Starlight tĩnh, island nhỏ |
| JS island `/luyen-thi/` (gzip) | ≤ 120 KB (React 19 + supabase-js ~ 60–70 KB gzip) | Cần đo bằng build có env |
| Tải bank | ≤ 1 MB JSON/mã thi, 1 request, cache trong state | 0.22–0.81 MB; cân nhắc gzip tự động của Supabase (có) |
| Tương tác chọn đáp án | < 50 ms | Render 1 câu/lần, OK |
| Supabase free | 5 GB egress/tháng, 500 MB DB | Dư sức cho 1 người dùng |
