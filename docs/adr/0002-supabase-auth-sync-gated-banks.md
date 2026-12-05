# ADR-0002: Supabase cho auth, đồng bộ tiến độ và gated question banks

- Trạng thái: Accepted (2026-12-05).

## Bối cảnh
Static hosting không bảo vệ được file. Bank câu hỏi phải chỉ owner xem được; cần đăng nhập email và đồng bộ tiến độ giữa thiết bị; chi phí 0.

## Quyết định
Dùng Supabase free tier:
- Auth: email OTP (`signInWithOtp` + `verifyOtp`), client PKCE, session lưu localStorage.
- Postgres + RLS: `allowed_emails` (không policy, ẩn với client), `question_banks` (đọc/ghi khi `is_allowed()`), `progress` (row của chính user và `is_allowed()`).
- Anon/publishable key công khai trong bundle; bảo mật dựa trên RLS.
- Bank lưu nguyên mảng JSON trong 1 row/mã thi (`jsonb`), tải 1 lần.

## Phương án đã cân nhắc
| Phương án | Lý do không chọn |
| --- | --- |
| Mã hoá bank bằng passphrase rồi để trong `dist/` | Không có đăng nhập/sync; lộ bản mã hoá vĩnh viễn, brute-force offline |
| Firebase Auth + Firestore | Tương đương, nhưng rules và SDK nặng hơn; Supabase SQL/RLS minh bạch hơn |
| Supabase Storage (file JSON private) | Khả thi; bảng `jsonb` đơn giản hơn cho upsert từ trình duyệt và RLS đã có |
| Mỗi câu hỏi 1 row | Linh hoạt truy vấn nhưng import và payload phức tạp hơn; chưa cần |

## Hệ quả
- Phải cấu hình tay Dashboard (redirect URLs, email template có `{{ .Token }}`, tắt signup sau lần đầu): design-detail §4.4.
- Free tier pause sau ~7 ngày không hoạt động; SMTP mặc định giới hạn rất thấp và chỉ gửi tới thành viên team.
- `is_allowed()` nên kiểm `email_confirmed_at` (RLS-01) để không phụ thuộc cấu hình “Confirm email”.
- Mọi email trong allowlist đều ghi được bank; nếu mở cho người khác phải tách quyền admin.
