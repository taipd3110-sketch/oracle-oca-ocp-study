# Oracle DBA Study (OCA/OCP 19c)

Web học tập và ôn thi Oracle OCA/OCP: lộ trình 30 ngày, bài học, lab, sổ tay lệnh, mô hình triển khai, tuning, luyện đề và thi mô phỏng.

- Chạy local: `npm install && npm run dev` (đặt các file `1z0-*.json` vào `public/dump/` để luyện đề không cần đăng nhập).
- Test: `npm test`. Build: `npm run build`.
- Deploy: GitHub Actions → GitHub Pages. Biến repo: `PUBLIC_SUPABASE_URL`, `PUBLIC_SUPABASE_ANON_KEY`.
- Backend: Supabase, chạy `supabase/schema.sql` một lần, thêm email vào `allowed_emails`, rồi nhập câu hỏi ở trang "Nhập ngân hàng câu hỏi".
- Ngân hàng câu hỏi không bao giờ nằm trong repo hay bản build công khai. Xem `docs/` cho thiết kế, `.claude/` cho skill và agent.

## Thiết lập Supabase

1. SQL Editor: chạy toàn bộ `supabase/schema.sql` (chạy lại được nhiều lần).
2. Thêm email owner: `insert into public.allowed_emails (email) values ('you@example.com');` (chữ thường).
3. Authentication → Sign In / Providers → Email: bật **Confirm email** (bắt buộc, `is_allowed()` yêu cầu email đã xác minh).
4. Authentication → Emails → Templates: thêm `{{ .Token }}` vào template **Magic Link** và **Confirm signup** để nhận mã đăng nhập.
5. Authentication → URL Configuration: Site URL `https://taipd3110-sketch.github.io/oracle-oca-ocp-study/`; Redirect URLs `https://taipd3110-sketch.github.io/oracle-oca-ocp-study/**` và `http://localhost:4321/**`.
6. Lần đăng nhập đầu: build/chạy với `PUBLIC_ALLOW_SIGNUP=true` để tạo user, xác nhận email; sau đó bỏ biến này (mặc định `false`) và tắt **Allow new users to sign up** trong Authentication → Sign In / Providers.
