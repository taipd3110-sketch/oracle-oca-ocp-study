# Security review

Tác giả: SA · Ngày: 2026-12-05 · Phạm vi: code tại commit `34e72f3`, `supabase/schema.sql`, `.github/workflows/deploy.yml`, `.gitignore`, `.graphifyignore`, build thử với `BASE_PATH=/oracle-oca-ocp-study/`.
Tài sản cần bảo vệ: (1) ngân hàng câu hỏi (bản quyền/không công khai), (2) session của owner, (3) progress, (4) quota email/Supabase.
Trạng thái: **Open** = Dev cần sửa · **Config** = owner cấu hình Dashboard/GitHub · **Mitigated** = đã ổn · **Accepted** = chấp nhận rủi ro.

## Tóm tắt

| ID | Threat | Mức | Trạng thái |
| --- | --- | --- | --- |
| SEC-01 | Build local copy `public/dump/` vào `dist/` | High | Open |
| SEC-02 | CI guard chỉ dựa trên tên file | Medium | Open |
| SEC-03 | Bank lọt vào git (force add, overrides, graphify, docs) | Medium | Mitigated một phần |
| SEC-04 | Bank bundle vào JS (import JSON) | High nếu xảy ra | Mitigated |
| RLS-01 | Chiếm email owner khi “Confirm email” tắt | High nếu cấu hình sai | Config + Open (hardening) |
| RLS-02 | Mọi email allowlist ghi/xoá được bank | Low | Accepted |
| RLS-03 | So khớp email phân biệt hoa/thường | Low | Open |
| RLS-04 | User đã đăng ký nhưng không thuộc allowlist | — | Mitigated (đã kiểm chứng) |
| AUTH-01 | Template email thiếu `{{ .Token }}` | High (chức năng) | Config |
| AUTH-02 | Redirect URL magic link sai base path | High (chức năng) | Config |
| AUTH-04 | Signup mở, lạm dụng gửi OTP | Medium | Config + Open |
| XSS-01 | XSS từ văn bản dump/import | Low | Mitigated |
| XSS-02 | Không có CSP | Low | Open (tuỳ chọn) |
| SECRET-01 | Lộ key | Low | Mitigated |
| CI-01 | Deploy thiếu env Supabase ⇒ bỏ qua AuthGate | Medium | Open |
| HOST-01 | Pages trên repo private cần gói trả phí | — | Chờ owner (ADR-0005) |
| OPS-01 | Supabase free pause / SMTP giới hạn | Medium (khả dụng) | Config |

## T1. Rò rỉ bank vào build công khai hoặc repo

**SEC-01 (High, Open).** Astro copy nguyên `public/` vào output. `banks.ts` dùng `public/dump/` cho local dev, nên mọi `npm run build` trên máy có dump đều sinh `dist/dump/1z0-*.json`. Đã kiểm chứng: `dist/dump/` hiện có 6 file; build thử ra thư mục tạm cũng chứa `dump/`. Rủi ro: owner/agent deploy thủ công `dist/` (gh-pages CLI, kéo thả Netlify, phương án C của ADR-0005 nếu build local) ⇒ công khai toàn bộ bank.
Mitigation đề xuất (Dev):
- Chuyển dữ liệu dev ra ngoài `public/` (ví dụ `.local-data/dump/`, gitignored) và phục vụ bằng Vite dev middleware chỉ khi `astro dev`; hoặc
- Thêm integration nhỏ trong `astro.config.mjs` hook `astro:build:done` xoá `dist/dump` và in cảnh báo (fail build nếu `CI=true` mà thư mục tồn tại).
- README: bỏ câu hướng dẫn đặt dump vào `public/dump/` sau khi đổi.

**SEC-02 (Medium, Open).** Guard CI `find dist -name '1z0-*.json'` bỏ sót file đổi tên hoặc nội dung nhúng vào HTML/JS. Thêm kiểm tra nội dung: `grep -rlE '"altAnswers"|"stem" *:' dist && exit 1`, và `git ls-files | grep -E '^(public/dump|raw)/' && exit 1`.

**SEC-03 (Medium, Mitigated một phần).**
- `.gitignore` có `public/dump/`, `raw/`, các định dạng dump; `git ls-files` hiện không chứa file bank. OK.
- `graphify-out/graph.json` được commit; `.graphifyignore` loại `public/dump/`, `raw/`; đã kiểm tra graph không chứa `"stem"`. OK, giữ `.graphifyignore` khi thêm thư mục dữ liệu mới.
- `scripts/parse-dumps/overrides/<exam>.json` (theo skill) sẽ chứa đáp án/note gắn id; nếu chứa trích đoạn câu hỏi thì phải gitignored. Quyết định: chỉ cho phép `{id: {answer, note, topic}}`, không chép stem.
- Rủi ro quy trình: agent DBA trích nguyên văn câu dump vào bài học công khai. CLAUDE.md đã cấm; Tester nên thêm kiểm tra so khớp chuỗi stem với `src/content` (script local đọc `public/dump`).
- Chưa có pre-commit hook. Khuyến nghị thêm hook (hoặc bước CI) chặn path `public/dump/`, `raw/`, `*.vce`.

**SEC-04 (Mitigated).** Không có `import ... from '*.json'` nào trỏ tới dump; bank chỉ tải runtime qua Supabase hoặc `fetch`. Build thử: chuỗi stem mẫu không xuất hiện trong `_astro/*.js` hay HTML; Pagefind chỉ index HTML tĩnh (quiz là `client:only`). Quy tắc giữ: không đọc bank trong `.astro`/MDX lúc build, không `import.meta.glob` vào `public/dump`.

## T2. RLS bypass

Đã đọc `supabase/schema.sql` và đối chiếu từng đường truy cập (chi tiết design-detail §3):
- **RLS-04 (Mitigated):** anon không có policy ⇒ không truy cập. User đã đăng ký nhưng ngoài allowlist: SELECT bank trả 0 row; INSERT/UPDATE progress bị `with check` chặn. `allowed_emails` RLS bật, không policy ⇒ không đọc/liệt kê được. Upsert bank của allowed user: hợp lệ (policy `for all` gồm INSERT/UPDATE/SELECT).
- **RLS-01 (High nếu cấu hình sai):** `is_allowed()` tin claim `email` trong JWT. Nếu Email provider bật signup bằng password và **tắt Confirm email**, kẻ tấn công đăng ký trước bằng email owner và có JWT mang email đó ⇒ đọc toàn bộ bank. Mitigation: (Config) giữ Confirm email = ON, tắt signup sau lần đăng nhập đầu; (Open, Dev) đổi `is_allowed()` kiểm `auth.users.email_confirmed_at is not null` theo `auth.uid()` (SQL ở design-detail §3).
- **RLS-02 (Low, Accepted):** quyền ghi bank gắn với allowlist; nếu thêm người khác vào allowlist cần tách admin.
- **RLS-03 (Low, Open):** so `email = lower(jwt email)`; insert email có chữ hoa sẽ không khớp. Dùng `lower()` hai phía hoặc check constraint.
- Khác: `is_allowed()` gọi được qua RPC (chỉ trả về quyền của caller), nên `revoke ... from anon`; `security definer` đã đặt `search_path`. Dùng `(select is_allowed())` trong policy.

## T3. Auth flow

- **AUTH-01 (Config):** thêm `{{ .Token }}` vào template *Magic Link* và *Confirm signup*.
- **AUTH-02 (Config):** Site URL và Redirect URLs có base path `/oracle-oca-ocp-study/**` và `http://localhost:4321/**`; Dev nên đổi `emailRedirectTo` thành `location.origin + location.pathname`.
- **AUTH-03 (Medium, Open):** PKCE magic link chỉ dùng được trên cùng trình duyệt; UI cần hướng dẫn dùng mã và hiển thị lỗi exchange.
- **AUTH-04 (Medium, Config + Open):** `shouldCreateUser: true` cho phép người lạ tạo user và tiêu quota email (email bombing tới địa chỉ bất kỳ bị chặn một phần vì SMTP mặc định chỉ gửi cho team members, nhưng vẫn tiêu rate limit của owner). Tắt signup sau lần đầu và đổi `shouldCreateUser: false`; bật CAPTCHA (hCaptcha/Turnstile free) nếu cần, lưu ý Turnstile là Cloudflare nên dùng hCaptcha.
- Session (access + refresh token) nằm trong localStorage ⇒ bất kỳ XSS nào cũng lấy được session và bank. Vì vậy T5 quan trọng.

## T4. Secret handling

**SECRET-01 (Mitigated).** Chỉ `PUBLIC_SUPABASE_URL` và anon/publishable key đi vào bundle (thiết kế công khai). Không tìm thấy `service_role` trong repo. `.env*` gitignored. CI dùng `vars` (không cần secret). Quy tắc: không bao giờ đặt service_role key vào `PUBLIC_*`, `vars`, hay code; nếu cần script admin, chạy local với env riêng.

## T5. XSS từ văn bản import

**XSS-01 (Low, Mitigated).** Không có `dangerouslySetInnerHTML`, `set:html`, `innerHTML`, `eval`, `new Function` trong `src/`. Stem/option/explanation được React render dưới dạng text (escape); explanation trong `<pre>`. Bank JSON do owner upload, RLS chặn người khác ghi. Nội dung Markdown do agent viết, trusted, qua review PR.
Giữ nguyên tắc: nếu sau này render Markdown cho `note`/explanation, dùng renderer có sanitize (ví dụ `marked` + DOMPurify) chứ không nhét HTML thô.
**VAL-01 (Low, Open):** JSON sai cấu trúc làm crash UI (không phải lỗ hổng, nhưng là DoS với chính owner): validate schema trong AdminImport trước khi upsert.
**XSS-02 (Low, Open, tuỳ chọn):** GitHub Pages không set header; có thể thêm CSP qua `<meta http-equiv="Content-Security-Policy">` trong Starlight `head` (`default-src 'self'; connect-src 'self' https://<ref>.supabase.co; img-src 'self' data:; style-src 'self' 'unsafe-inline'; script-src 'self'`). Cần kiểm tra Starlight/Expressive Code có script inline không trước khi bật.

## T6. CI/CD và hosting

- **CI-01 (Medium, Open):** thiếu `PUBLIC_SUPABASE_*` ⇒ `supabase = null` ⇒ AuthGate render thẳng children và `loadBank` fetch `/dump/` (404). Không lộ bank (vì `dist` CI không có dump) nhưng phụ thuộc hoàn toàn vào SEC-01/SEC-02. Thêm bước fail build trên `main` nếu thiếu biến, hoặc ở production (`import.meta.env.PROD`) hiển thị lỗi cấu hình thay vì bỏ qua auth.
- **CI-04 (Low):** thu hẹp `permissions` theo job; pin action bằng SHA.
- **HOST-01:** GitHub Pages trên repo private yêu cầu GitHub Pro/Team/Enterprise; với gói Free bước deploy sẽ fail. Các lựa chọn (public repo, Pro, repo public chỉ chứa build, Netlify/Vercel) ở ADR-0005.

## T7. Vận hành Supabase free

- **OPS-01:** project free bị pause sau ~7 ngày không có request (khôi phục thủ công từ Dashboard, dữ liệu giữ). Thêm workflow cron hằng tuần gọi `GET https://<ref>.supabase.co/rest/v1/` với anon key, hoặc chấp nhận.
- SMTP mặc định: giới hạn vài email/giờ, chỉ gửi tới thành viên team ⇒ email đăng nhập nên trùng email tài khoản Supabase; nếu không, cấu hình SMTP miễn phí (Brevo/Resend).
- Sao lưu: free tier không có backup tự động tải về; bank tái tạo được từ pipeline local, progress có bản local trên từng máy. Chấp nhận.
