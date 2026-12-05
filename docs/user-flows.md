# Luồng người dùng

Người viết: BA agent · 2026-12-05. Mỗi luồng ghi: bước chính, nhánh phụ/lỗi, và "Hiện trạng" (đối chiếu mã nguồn). Mã US-xx trỏ tới `docs/backlog.md`.

Ký hiệu: ✔ đã có trong code · ◐ có một phần · ✘ chưa có.

---

## L1. Học hằng ngày (lộ trình 30 ngày)

Tác nhân: Tai (P1). Điểm vào: trang chủ hoặc menu "Lộ trình 30 ngày".

1. Tai mở trang chủ. Thẻ "Hôm nay học gì" hiện ngày đầu tiên chưa xong, tiêu đề, trọng tâm và vòng tiến độ X/30. ✔ (`TodayCard.tsx`)
2. Tai bấm "Mở ngày N →", trang lộ trình cuộn tới mục `#ngay-N`. ✔
3. Tai đọc bài học (link 📘). ◐ link có sẵn, nội dung bài đang được viết; hiện link 404.
4. Tai làm lab (link 🧪) trên môi trường lab của mình. ◐ như trên.
5. Tai bấm link 📝 luyện câu: trang luyện đề mở với `?exam=&topic=&mode=` đã chọn sẵn. ✔ (Quiz đọc tham số URL, Tai vẫn bấm "Bắt đầu").
6. Luyện xong, Tai quay lại lộ trình, tích ô ngày N. Thanh tiến độ tăng; tiến độ lưu máy và đẩy lên Supabase nếu đã đăng nhập. ✔
7. Lần sau mở trang chủ, thẻ "Hôm nay" chuyển sang ngày N+1. ✔ trên cùng máy.

Nhánh phụ:
- 1a. Tai dùng máy khác: thẻ "Hôm nay" và lộ trình phải lấy tiến độ từ server. ◐ Hiện chỉ đọc localStorage; chỉ khi mở trang Luyện thi mới kéo dữ liệu server về (US-54).
- 6a. Tai bỏ tích một ngày: ngày đó trở lại chưa xong. ✔ Lưu ý: gộp tiến độ là hợp tập hợp, nên bỏ tích ở máy A có thể bị máy B tích lại khi đồng bộ (câu hỏi mở Q9).
- Ngày 13, 27, 28: link mở chế độ thi mô phỏng → chuyển sang L3. Ngày 14, 29: chế độ câu sai → L4.
- Ngày 30: không có link luyện tập (đi thi).

---

## L2. Luyện tập theo chủ đề

Tác nhân: Tai. Điều kiện: đã đăng nhập (L5), email được cấp quyền.

1. Tai mở "Luyện đề & thi mô phỏng". Hệ thống kéo tiến độ từ server, hiện "Tiến độ đã đồng bộ lên tài khoản". ✔
2. Hệ thống tải ngân hàng câu hỏi của mã thi mặc định 1Z0-082 từ Supabase. ✔
3. Tai chọn mã thi (6 mã, hiển thị số câu khi đã tải), chế độ "Luyện tập", chủ đề (kèm số câu). ✔
4. (Tùy chọn) Tai tích "Bỏ qua câu có đáp án đáng ngờ". ✔
5. Tai bấm "Bắt đầu". Câu hỏi được xáo trộn. ✔
6. Với mỗi câu: đọc đề (tiếng Anh), chọn đáp án (câu nhiều đáp án có gợi ý "Chọn N đáp án"), bấm "Kiểm tra". ✔
7. Hệ thống tô xanh đáp án đúng, đỏ đáp án chọn sai, hiện "Bạn trả lời đúng/sai", cảnh báo ⚠ nếu câu có cờ nghi ngờ, giải thích, nguồn. ✔
   - Giải thích tiếng Việt có nhãn "AI" và dấu "đã rà soát". ✘ (dữ liệu hiện chỉ có giải thích tiếng Anh từ nguồn dump, ~27-95% câu tùy mã thi; UI chưa đọc trường `note`/`reviewed`) (US-26).
8. Kết quả ghi vào tiến độ: sai → vào danh sách "Câu sai"; đúng → rời danh sách. Đẩy lên server sau 1,5 giây. ✔
9. Tai có thể gắn sao ☆/★ bất cứ lúc nào. ✔
10. Ở câu cuối, Tai bấm "Kết thúc" và quay về màn chọn. ✔ Bảng tổng kết phiên (đúng/sai, theo chủ đề, link bài học chủ đề yếu). ✘ (US-27, US-16)

Nhánh lỗi:
- 2a. Không tải được ngân hàng câu hỏi: hiện thông báo lỗi và nút "Thử mã thi khác". ✔
- 2b. Email đăng nhập nhưng chưa được cấp quyền: hiện thông báo chung "chưa có dữ liệu hoặc chưa được cấp quyền". ◐ (US-52)
- 5a. Bộ lọc không còn câu nào: "Không có câu nào cho lựa chọn này" + nút "Quay lại". ✔
- 6a. Tải lại trang giữa chừng: mất phiên đang làm (đáp án đã "Kiểm tra" vẫn được ghi). ◐ (US-29)

---

## L3. Thi mô phỏng (giống phòng thi)

Tác nhân: Tai. Điều kiện: như L2.

1. Ở màn chọn, Tai chọn mã thi, chế độ "Thi mô phỏng" (hiện số câu · phút · % đạt), bấm "Bắt đầu". ✔
2. Hệ thống tạo đề: lấy câu có đáp án và ≥2 lựa chọn, xáo trộn, cắt theo số câu của đề thật. ✔ Phân bổ theo chủ đề như đề thật. ✘ (US-37)
3. Màn giới thiệu: số câu, thời gian, điểm đạt, quy tắc. Tai bấm "Bắt đầu thi" (hoặc "Hủy"). ✔
4. Màn thi: thanh trên có tên đề, "Time Remaining h:mm:ss" (đỏ khi < 10 phút), "Question N of M". ✔
5. Tai chọn đáp án (radio cho câu 1 đáp án, checkbox cho câu nhiều đáp án, cảnh báo nếu chọn sai số lượng), tích "Mark for Review" nếu muốn xem lại, dùng « Previous / Next ». ✔ Không hiện đáp án. ✔
6. Tai mở "Review Screen" bất kỳ lúc nào hoặc bấm "Finish »" ở câu cuối: lưới câu với trạng thái đã làm/chưa làm/⚑ đánh dấu; lọc Review All / Review Marked / Review Incomplete; bấm số câu để quay lại câu đó. ✔
7. Tai bấm "End Exam" → hộp xác nhận "Còn X câu chưa trả lời. Bạn sẽ không quay lại được." → "Có, kết thúc". ✔
8. Hết giờ: hệ thống tự nộp. ✔
9. Score Report: PASS/FAIL, %, số câu đúng, điểm cần đạt; bảng theo chủ đề (yếu nhất trước); "Xem chi tiết từng câu" có đáp án đã chọn, đáp án đúng, giải thích. ✔
10. Hệ thống ghi mọi câu sai vào danh sách "Câu sai", lưu lịch sử thi (ngày, %, đúng/tổng), đồng bộ lên server. ✔
11. Tai bấm "Về màn hình chọn"; lịch sử 5 lần thi gần nhất của mã thi hiện ở màn chọn kèm ✅/❌. ✔
12. Từ báo cáo, Tai bấm "Ôn câu sai của đề này" hoặc link "Học lại chủ đề X". ✘ (US-39, US-07)

Nhánh lỗi:
- 4a. Tải lại trang / đóng tab nhầm khi đang thi: mất toàn bộ bài thi, không cảnh báo. ✘ (US-38)
- 2a. Ngân hàng ít câu hơn số câu đề thật: đề ngắn hơn, không báo. ◐
- 2b. Câu có cờ nghi ngờ vẫn vào đề nếu không tích "Bỏ qua câu đáng ngờ"; báo cáo không đánh dấu câu nghi ngờ. ◐ (câu hỏi mở Q2)

---

## L4. Ôn câu sai và câu gắn sao

1. Ở màn chọn, nút chế độ hiện "Câu sai (N)" và "Đánh dấu (M)" theo mã thi đang chọn. ✔
2. Tai chọn "Câu sai", bấm "Bắt đầu". Danh sách gồm các câu từng sai (từ luyện tập và thi mô phỏng), xáo trộn. ✔ Ưu tiên câu sai nhiều lần. ✘ (US-43)
3. Tai làm như L2 bước 6-8. Trả lời đúng một lần → câu rời danh sách. ✔ (quy tắc: câu hỏi mở Q1)
4. Chế độ "Đánh dấu" tương tự, câu chỉ rời danh sách khi Tai bỏ sao. ✔
5. Lọc câu sai theo chủ đề. ✘ (US-44; bộ lọc chủ đề chỉ hiện ở chế độ Luyện tập)

Nhánh phụ:
- 1a. N = 0: bấm "Bắt đầu" hiện "Không có câu nào". ✔
- Ngày 14 và 29 của lộ trình dẫn thẳng vào chế độ này. ✔

---

## L5. Đăng nhập và đồng bộ

1. Khách (P3) đọc mọi trang học tập không cần đăng nhập. ✔
2. Tai mở trang Luyện thi hoặc Nhập ngân hàng câu hỏi → thấy form "Đăng nhập để luyện đề". ✔
3. Tai nhập email, bấm "Gửi mã đăng nhập". Supabase gửi email có mã OTP và link. ✔
4a. Tai nhập mã → "Đăng nhập". ✔
4b. Hoặc bấm link trong email → quay về đúng trang, tự đăng nhập (PKCE). ✔
5. Sau đăng nhập: dòng "Đăng nhập: email · Đăng xuất", nội dung hiện ra. Phiên được lưu, lần sau không phải đăng nhập lại. ✔
6. Đồng bộ: trang Luyện thi kéo tiến độ server → gộp với máy (hợp tập hợp, max bộ đếm, lịch sử thi khử trùng theo thời điểm) → lưu máy → đẩy lại server. ✔
7. Mỗi thay đổi (trả lời, gắn sao, tích ngày) lưu máy ngay, đẩy server sau 1-1,5 giây. ✔
8. Tai bấm "Đăng xuất". ✔

Nhánh lỗi:
- 3a. Supabase lỗi gửi mail (giới hạn gói free): hiện "Lỗi: …". ✔
- 4a'. Mã sai/hết hạn: "Mã không đúng hoặc đã hết hạn". ✔
- 5a. Email không nằm trong `allowed_emails`: vẫn đăng nhập được (tạo user), nhưng RLS chặn dữ liệu; thông báo chưa rõ. ◐ (US-52)
- 6a. Mất mạng / đẩy lên server lỗi: lỗi bị bỏ qua im lặng, không báo, không thử lại. ◐ (US-56)
- 6b. Mở Lộ trình / Trang chủ ở máy mới: không kéo dữ liệu server. ◐ (US-54)
- Bản local không cấu hình Supabase: bỏ qua đăng nhập, đọc `public/dump/` (chỉ dev). ✔

---

## L6. Nhập ngân hàng câu hỏi (quản trị)

Tác nhân: Tai (P2).

1. Tai chạy pipeline `scripts/parse-dumps` trên máy, ra file `1z0-0xx.json` (ngoài git). ✔ (ngoài phạm vi site)
2. Tai mở "Nhập ngân hàng câu hỏi", đăng nhập (L5). ✔
3. Tai chọn một hoặc nhiều file JSON. Tên file phải là mã thi. ✔
4. Hệ thống kiểm tra: tên file thuộc 6 mã thi; nội dung là mảng. ✔ Kiểm tra cấu trúc từng câu, thống kê (số câu, câu thiếu đáp án, số cờ) và xem trước. ✘ (US-61)
5. Hệ thống ghi đè bộ cũ cùng mã thi trong `question_banks`. ✔ Hỏi xác nhận trước khi ghi đè, so sánh số câu cũ/mới. ✘ (US-62)
6. Nhật ký mỗi file: "✅ 1z0-082: 201 câu" hoặc "❌ lỗi". ✔
7. Lần sau mở Luyện thi, bộ mới được dùng. ✔ (cache trình duyệt: chưa có, mỗi lần mở trang tải lại toàn bộ)

Nhánh lỗi:
- 3a. Tên file sai: "Bỏ qua …: tên file phải là mã thi". ✔
- 4a. JSON hỏng: "❌ tên file: lỗi parse". ✔
- 5a. Email không được cấp quyền: RLS chặn, hiện lỗi Supabase thô. ◐
- Bảo vệ: CI chặn build nếu `dist/` có file `1z0-*.json`; `public/dump/` và `raw/` trong `.gitignore`. ✔ Rủi ro: `npm run build` ở máy local sẽ chép `public/dump/` vào `dist/` (bước chặn chỉ chạy trên CI).
