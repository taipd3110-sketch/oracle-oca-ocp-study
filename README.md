# Oracle DBA Study (OCA/OCP 19c)

Web học tập và ôn thi Oracle OCA/OCP: lộ trình 30 ngày, bài học, lab, sổ tay lệnh, mô hình triển khai, tuning, luyện đề và thi mô phỏng.

- Chạy local: `npm install && npm run dev`. Không đặt biến `PUBLIC_SUPABASE_*` thì trang luyện đề đọc `public/dump/1z0-*.json` (gitignored, tự xoá khỏi `dist/` khi build) và không cần đăng nhập.
- Test: `npm test`. Kiểu: `npx tsc --noEmit`. Build: `npm run build`.
- Deploy: GitHub Actions (`.github/workflows/deploy.yml`) → GitHub Pages khi push `main`. Biến repo (Settings → Secrets and variables → Actions → Variables): `PUBLIC_SUPABASE_URL`, `PUBLIC_SUPABASE_ANON_KEY`.
- Backend: Supabase, chạy `supabase/schema.sql` một lần, thêm email vào `allowed_emails`, rồi nhập câu hỏi ở trang "Nhập ngân hàng câu hỏi".
- Ngân hàng câu hỏi không bao giờ nằm trong repo hay bản build công khai. Xem `docs/` cho thiết kế, `.claude/` cho skill và agent.

## Thiết lập Supabase

1. SQL Editor: chạy toàn bộ `supabase/schema.sql` (chạy lại được nhiều lần).
2. Thêm email owner: `insert into public.allowed_emails (email) values ('you@example.com');` (chữ thường).
3. Authentication → Sign In / Providers → Email: bật **Confirm email** (bắt buộc, `is_allowed()` yêu cầu email đã xác minh).
4. Authentication → Emails → Templates: thêm `{{ .Token }}` vào template **Magic Link** và **Confirm signup** để nhận mã đăng nhập.
5. Authentication → URL Configuration: Site URL `https://taipd3110-sketch.github.io/oracle-oca-ocp-study/`; Redirect URLs `https://taipd3110-sketch.github.io/oracle-oca-ocp-study/**` và `http://localhost:4321/**`.
6. Lần đăng nhập đầu: build/chạy với `PUBLIC_ALLOW_SIGNUP=true` để tạo user, xác nhận email; sau đó bỏ biến này (mặc định `false`) và tắt **Allow new users to sign up** trong Authentication → Sign In / Providers.
