# Kiến trúc tổng quan: Oracle DBA Study (OCA/OCP 19c)

Tác giả: SA · Cập nhật: 2026-12-05 · Trạng thái: bản 1 (đợt 1)
Liên quan: `docs/decisions.md`, `docs/design-detail.md`, `docs/adr/`, `docs/security-review.md`.

## 1. Bối cảnh (context)

Website học tập cá nhân cho một người dùng chính (chủ dự án) ôn thi Oracle OCA/OCP 19c (1Z0-082, 1Z0-083) và một số mã cũ (1Z0-071, 1Z0-062, 1Z0-061, 1Z0-053).

- Phần **học tập công khai**: lộ trình 30 ngày, bài học, lab, sổ tay lệnh, mô hình triển khai, tuning, thuật ngữ.
- Phần **luyện dump** (practice + exam simulation): chỉ mở sau khi đăng nhập bằng email nằm trong allowlist.
- Ràng buộc: không Cloudflare, chỉ dùng tên miền miễn phí, chi phí 0 đồng (GitHub Pages + Supabase free tier), repo `private` (xem ADR-0005 về mâu thuẫn với GitHub Pages).

```
                +-------------------------------------------------------------+
                |                     Trình duyệt (owner)                     |
                |  Starlight pages (HTML tĩnh)  +  React islands (client:only)|
                |  localStorage: progress, Supabase session (PKCE)            |
                +----------+-------------------------------+------------------+
                           | HTTPS GET (HTML/JS/CSS)       | HTTPS (supabase-js)
                           v                               v
        +----------------------------------+   +------------------------------------+
        | GitHub Pages (static hosting)    |   | Supabase (free tier)               |
        | taipd3110-sketch.github.io/      |   |  Auth: email OTP / magic link      |
        |   oracle-oca-ocp-study/          |   |  PostgREST + Postgres + RLS        |
        | Không chứa ngân hàng câu hỏi     |   |  tables: allowed_emails,           |
        +----------------^-----------------+   |    question_banks, progress        |
                         | deploy artifact     +------------------^-----------------+
        +----------------+-----------------+                      | upsert JSON (AdminImport,
        | GitHub Actions (deploy.yml)      |                      |  chỉ email allowlist)
        | npm ci → test → build → guard    |   +------------------+-----------------+
        +----------------^-----------------+   | Máy local của owner                |
                         | git push main       |  scripts/parse-dumps (parse/merge) |
        +----------------+-----------------+   |  → public/dump/*.json (gitignored) |
        | Repo GitHub (private)            |   |  tài liệu gốc chỉ đọc              |
        | src/, docs/, scripts/ (no dumps) |   +------------------------------------+
        +----------------------------------+
```

## 2. Thành phần (components)

| Thành phần | Công nghệ | Trách nhiệm | Vị trí |
| --- | --- | --- | --- |
| Static site | Astro 7 + Starlight 0.43 | Render Markdown/MDX thành HTML, sidebar, search (Pagefind), theme | `astro.config.mjs`, `src/content/docs/**` |
| Base-path layer | rehype plugin + helper | Thêm `/oracle-oca-ocp-study` vào link tuyệt đối trong Markdown và trong React | `src/plugins/rehype-base.mjs`, `src/lib/base.ts` |
| React islands | React 19, `client:only="react"` | Quiz, ExamSim, AuthGate, AdminImport, RoadmapTracker, TodayCard | `src/components/*.tsx` |
| Pure logic | TypeScript | Chấm điểm, shuffle, buildExam, progress local | `src/components/quiz-logic.ts` (+ Vitest) |
| Data access | supabase-js 2 | Client Supabase (PKCE, persistSession), load bank, sync progress | `src/lib/supabase.ts`, `src/components/banks.ts`, `src/components/sync.ts` |
| Static data | TS modules | Cấu hình đề thi, nhãn topic, lộ trình 30 ngày | `src/data/exams.ts`, `src/data/roadmap.ts` |
| Backend | Supabase Auth + Postgres + RLS | Đăng nhập email, kiểm soát truy cập bank, lưu progress | `supabase/schema.sql` |
| Question pipeline | Python 3 (offline) | Parse text dump → JSON chuẩn → merge/dedupe/flag/topic | `scripts/parse-dumps/` |
| CI/CD | GitHub Actions | Test, build, chặn rò rỉ bank, deploy Pages | `.github/workflows/deploy.yml` |

## 3. Luồng dữ liệu chính (data flow)

### 3.1 Đọc nội dung công khai
```
User → GET /oracle-oca-ocp-study/<page>/ → GitHub Pages trả HTML tĩnh (+ JS island nếu có)
```
Không cần backend. TodayCard/RoadmapTracker đọc progress từ localStorage.

### 3.2 Đăng nhập và tải bank (gated)
```
/luyen-thi/ → AuthGate
  ├─ chưa có session → signInWithOtp(email) → Supabase gửi email (mã OTP + link)
  │     ├─ nhập mã → verifyOtp(type 'email') → session (localStorage)
  │     └─ bấm link → redirect về location.href?code=... → PKCE exchange (cùng trình duyệt)
  └─ có session → Quiz → loadBank(exam)
        → GET /rest/v1/question_banks?exam=eq.<exam>  (JWT)
        → RLS banks_read: is_allowed() → trả 1 row {questions: jsonb} hoặc 0 row
```

### 3.3 Nhập bank (owner)
```
local: parse.py → merge.py → public/dump/<exam>.json   (không commit)
/luyen-thi/admin/ → AuthGate → chọn file → upsert question_banks(exam, questions)
  → RLS banks_write: is_allowed()
```

### 3.4 Đồng bộ tiến độ
```
mỗi câu trả lời → recordAnswer → localStorage (ngay) → pushProgress (debounce 1.5s) → upsert progress
mở Quiz → syncProgress: pull row → mergeProgress(local, remote) → lưu local → push
```
Chi tiết thuật toán và các edge case: `design-detail.md` §6.

## 4. Deployment view

```
 Developer/agents ──PR──> GitHub repo (main)
                               │ push main / workflow_dispatch
                               v
                ┌──────────── job build (ubuntu, Node 22) ─────────────┐
                │ npm ci → npm test (Vitest) → astro check (không chặn) │
                │ astro build (SITE_URL, BASE_PATH, PUBLIC_SUPABASE_*)  │
                │ guard: fail nếu dist/ có 1z0-*.json                    │
                │ upload-pages-artifact(dist)                            │
                └──────────────────────────┬────────────────────────────┘
                                           v
                          job deploy → actions/deploy-pages → GitHub Pages
```

- Biến build (`vars`, không phải secret): `PUBLIC_SUPABASE_URL`, `PUBLIC_SUPABASE_ANON_KEY`. Anon/publishable key được thiết kế để công khai; bảo vệ dữ liệu dựa hoàn toàn vào RLS.
- Không có server code, không có secret phía client. `service_role` key **không bao giờ** xuất hiện trong repo/CI (đã kiểm tra: không có).
- Supabase project cấu hình tay qua Dashboard (SQL Editor chạy `supabase/schema.sql`; Auth settings; email template). Checklist ở `design-detail.md` §4.4.

## 5. Thuộc tính chất lượng

| Thuộc tính | Cách đạt được | Rủi ro còn lại |
| --- | --- | --- |
| Bảo mật bank | Bank chỉ ở Supabase sau RLS; không trong git/dist; CI guard | Build local copy `public/dump` vào `dist/` (SEC-01) |
| Chi phí 0 | GitHub Pages + Supabase free | Pages cho repo private cần gói trả phí (ADR-0005); Supabase pause sau 7 ngày không hoạt động |
| Offline/độ bền tiến độ | localStorage-first, sync khi có mạng | Merge chỉ cộng dồn, xoá không lan truyền (SYNC-01) |
| Hiệu năng | HTML tĩnh, island `client:only`, bank tải 1 lần/mã thi | Bank lớn nhất ~0.8 MB JSON (1Z0-053) |
| Bảo trì | Logic thuần tách riêng + Vitest; ADR | Skill `site-dev`/`question-bank` còn mô tả Cloudflare cũ (DOC-01) |

## 6. Quyết định kiến trúc (ADR)

| ADR | Tiêu đề | Trạng thái |
| --- | --- | --- |
| [0001](adr/0001-static-site-github-pages.md) | Static site trên GitHub Pages (base path) | Accepted |
| [0002](adr/0002-supabase-auth-sync-gated-banks.md) | Supabase cho auth, sync, gated question banks | Accepted |
| [0003](adr/0003-astro-starlight-react-islands.md) | Astro + Starlight + React islands | Accepted |
| [0004](adr/0004-question-pipeline.md) | Question pipeline offline, bank không vào git | Accepted |
| [0005](adr/0005-private-repo-vs-github-pages.md) | Repo private vs GitHub Pages free | Proposed, cần owner chọn |
| [0006](adr/0006-progress-local-first-sync.md) | Progress local-first + merge sync | Accepted, cần cải tiến |
