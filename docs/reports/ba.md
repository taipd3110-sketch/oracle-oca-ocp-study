# Báo cáo BA, đợt 1 (2026-12-05)

## Đã làm
- `docs/requirements.md`: 6 mục tiêu, phạm vi, 4 persona, FR-1 đến FR-7, NFR-1 đến NFR-9, ngoài phạm vi, ràng buộc.
- `docs/user-flows.md`: 6 luồng (học hằng ngày, luyện chủ đề, thi mô phỏng, ôn câu sai/sao, đăng nhập và đồng bộ, nhập ngân hàng câu hỏi), mỗi bước có đánh dấu ✔/◐/✘ theo code.
- `docs/backlog.md`: 55 user story ("Là… tôi muốn… để…", Given/When/Then, MoSCoW). Đối chiếu code: 28 Done, 9 Partly, 18 Todo. Có mục nợ kỹ thuật và 10 câu hỏi mở.
- Không sửa code, không commit.

## 10 khoảng trống ưu tiên cho Dev (xếp hạng)
1. US-26 (M): hiển thị giải thích tiếng Việt (`note`) có nhãn "AI" và dấu "Đã rà soát" (`reviewed`). Hiện 0 câu có giải thích tiếng Việt, UI không đọc các trường này. Phần nội dung giao DBA và pipeline override.
2. US-54 (M): `RoadmapTracker` và `TodayCard` chỉ đọc localStorage; máy mới hiện ngày 1 cho tới khi mở trang luyện đề. Cần gọi `syncProgress` khi tải trang.
3. US-38 (S): đang thi mà tải lại trang thì mất bài. Cần lưu tạm (đề, đáp án, đánh dấu, giờ kết thúc) và cảnh báo `beforeunload`.
4. US-37 (S): `buildExam` chỉ xáo trộn, comment nói phân bổ theo chủ đề nhưng code không làm. Cần phân bổ theo chủ đề, thêm test.
5. US-39 + US-05 (S): Score Report của `ExamSim` cần nút "Ôn câu sai của đề này" và link chủ đề yếu tới bài học/bộ câu. Nút cũ nằm ở nhánh code không còn chạy trong `Quiz.tsx`.
6. US-27 (S): luyện tập xong chưa có bảng tổng kết phiên (đúng/sai, theo chủ đề).
7. US-52 (S): email chưa được cấp quyền chỉ thấy lỗi chung. Cần thông báo riêng, tách khỏi trường hợp "chưa nhập ngân hàng câu hỏi".
8. US-61 + US-62 (S): trang nhập chỉ kiểm tra "là mảng" rồi ghi đè ngay. Cần kiểm tra cấu trúc, xem trước, hỏi xác nhận trước khi ghi đè.
9. US-56 + US-72 (S): lỗi `upsert` tiến độ bị bỏ qua im lặng, chưa thử lại. Ngân hàng câu hỏi (tới 800 KB) tải lại mỗi lần, chưa có cache.
10. Nợ kỹ thuật: xóa nhánh thi cũ trong `Quiz.tsx`, thêm test `mergeProgress`/`buildExam` (US-70), chặn `public/dump/` khi build local (US-64).

## Ghi chú bàn giao
- Cho SA: `.claude/skills/question-bank/SKILL.md` dòng 13 vẫn ghi dump được "Cloudflare Access" bảo vệ, trái quyết định 2 (GitHub Pages + Supabase RLS). Nên cập nhật (BA không sửa file ngoài phạm vi).
- Cho SA: GitHub Pages với repo private cần gói GitHub trả phí (Q8).
- Cho DBA: link bài học/lab trong `roadmap.ts` đang 404 cho tới khi nội dung xong. Slug phải khớp `roadmap.ts`.
- Cho UI/UX: US-71 (điện thoại 375 px), US-73 (bàn phím/aria), US-28 (phím tắt).

## Câu hỏi mở cho chủ dự án
Q1 câu sai rời danh sách sau 1 hay 2 lần đúng · Q2 thi mô phỏng có loại câu đáng ngờ không · Q3 phân bổ theo exam topics của Oracle hay theo tỉ lệ trong ngân hàng · Q4 giải thích AI cho cả ~2.150 câu hay 410 câu 082/083 trước · Q5 cấp quyền thêm email nào · Q6 xác nhận số câu/phút/% đạt · Q7 ghi chú cá nhân · Q8 gói GitHub cho Pages repo private · Q9 đồng bộ bỏ tích ngày: bản mới nhất thắng hay đã tích là giữ · Q10 ẩn mục nhập ngân hàng câu hỏi khỏi sidebar. Chi tiết ở cuối `docs/backlog.md`.
