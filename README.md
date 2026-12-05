# Oracle DBA Study (OCA/OCP 19c)

Web học tập và ôn thi Oracle OCA/OCP: lộ trình 30 ngày, bài học, lab, sổ tay lệnh, mô hình triển khai, tuning, luyện đề và thi mô phỏng.

- Chạy local: `npm install && npm run dev` (đặt các file `1z0-*.json` vào `public/dump/` để luyện đề không cần đăng nhập).
- Test: `npm test`. Build: `npm run build`.
- Deploy: GitHub Actions → GitHub Pages. Biến repo: `PUBLIC_SUPABASE_URL`, `PUBLIC_SUPABASE_ANON_KEY`.
- Backend: Supabase, chạy `supabase/schema.sql` một lần, thêm email vào `allowed_emails`, rồi nhập câu hỏi ở trang "Nhập ngân hàng câu hỏi".
- Ngân hàng câu hỏi không bao giờ nằm trong repo hay bản build công khai. Xem `docs/` cho thiết kế, `.claude/` cho skill và agent.
