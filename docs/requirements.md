# Yêu cầu sản phẩm: Oracle DBA Study (OCA/OCP 19c)

Người viết: BA agent · Ngày: 2026-12-05 · Nguồn: `docs/decisions.md`, mã nguồn hiện tại (`src/`, `supabase/schema.sql`, `.github/workflows/deploy.yml`).

## 1. Mục tiêu

| # | Mục tiêu | Thước đo |
| --- | --- | --- |
| G1 | Tai thi đậu OCA 1Z0-082 và OCP 1Z0-083 (Oracle 19c) | Điểm thi mô phỏng ổn định trên điểm đạt + 10% trong 3 lần liên tiếp trước ngày thi thật |
| G2 | Học theo lộ trình 30 ngày, tốc độ linh hoạt, không gắn ngày lịch | Đánh dấu đủ 30/30 ngày; trang chủ luôn chỉ ra ngày tiếp theo |
| G3 | Luyện đề nhanh, biết ngay đúng/sai, hiểu vì sao | Mỗi câu có đáp án, cờ nghi ngờ, giải thích tiếng Việt (nhãn AI) |
| G4 | Làm quen giao diện phòng thi thật | Thi mô phỏng có đồng hồ, Mark for Review, Review Screen, End Exam, Score Report |
| G5 | Có sổ tay dùng tiếp khi đi làm DBA | Sổ tay lệnh, mô hình triển khai, tuning, thuật ngữ đọc được công khai |
| G6 | Học trên nhiều thiết bị không mất tiến độ | Đăng nhập email, tiến độ đồng bộ qua Supabase |

## 2. Phạm vi

Trong phạm vi:
- Trang học tập công khai: lộ trình 30 ngày, 12 bài OCA (ngày 1-12), 11 bài OCP (ngày 15-26), lab, sổ tay lệnh, mô hình triển khai, tuning, thuật ngữ.
- Khu luyện đề cần đăng nhập: luyện tập theo mã thi/chủ đề, thi mô phỏng, ôn câu sai, ôn câu gắn sao, lịch sử thi thử.
- Sáu mã thi: trọng tâm 1Z0-082, 1Z0-083; phụ 1Z0-071, 1Z0-062, 1Z0-061, 1Z0-053.
- Đăng nhập bằng mã OTP/link qua email (Supabase Auth); chỉ email trong `allowed_emails` đọc được ngân hàng câu hỏi.
- Trang nhập ngân hàng câu hỏi (JSON) lên Supabase.
- Hosting: GitHub Pages (`taipd3110-sketch.github.io/oracle-oca-ocp-study/`) + Supabase gói free. Không dùng Cloudflare, không mua tên miền.

## 3. Persona

| Persona | Mô tả | Nhu cầu chính |
| --- | --- | --- |
| P1 Tai, người ôn thi (chính) | Người Việt, đã có môi trường lab, học buổi tối/cuối tuần, dùng laptop và điện thoại | Biết hôm nay học gì; luyện câu hỏi theo chủ đề vừa học; thi thử như thật; ôn câu sai; không mất tiến độ khi đổi máy |
| P2 Tai, quản trị nội dung | Cùng người, nhưng ở vai nạp và sửa ngân hàng câu hỏi | Tải JSON lên an toàn, biết file hợp lệ trước khi ghi đè, dump không bao giờ lộ ra công khai |
| P3 Khách đọc công khai | Người khác vào xem bài học/sổ tay qua link Tai chia sẻ | Đọc bài, lab, sổ tay lệnh; không thấy và không cần thấy dump |
| P4 Tai, DBA đi làm (sau kỳ thi) | Dùng site như sổ tay tra cứu | Tìm nhanh lệnh, copy một nút, đọc mô hình triển khai |

## 4. Yêu cầu chức năng

Mã FR dùng trong `docs/backlog.md` (cột "FR"). Trạng thái chi tiết xem backlog.

### FR-1 Lộ trình và học hằng ngày
- FR-1.1 Hiển thị 30 ngày chia 2 chặng: OCA (ngày 1-14), OCP (ngày 15-30); mỗi ngày có tiêu đề, trọng tâm, link bài học, lab, bộ câu luyện tập.
- FR-1.2 Đánh dấu ngày hoàn thành; thanh tiến độ X/30; không ràng buộc ngày lịch.
- FR-1.3 Trang chủ có thẻ "Hôm nay học gì" chỉ ngày đầu tiên chưa xong.
- FR-1.4 Link luyện tập của ngày mở trang luyện đề với đúng mã thi, chủ đề, chế độ.
- FR-1.5 Sau thi mô phỏng, gợi ý chủ đề yếu kèm link bài học và bộ câu của chủ đề đó.

### FR-2 Nội dung học tập (công khai)
- FR-2.1 Bài học tiếng Việt, thuật ngữ Oracle giữ tiếng Anh, bám đề 19c.
- FR-2.2 Lab từng bước, ghi chú khác biệt 12c/19c; không có bài cài môi trường lab.
- FR-2.3 Sổ tay lệnh có nút copy; mô hình triển khai; tuning; thuật ngữ.
- FR-2.4 Tìm kiếm toàn site.
- FR-2.5 Không đưa nội dung dump (`public/dump/`, `raw/`) vào trang công khai, docs hay git.

### FR-3 Luyện tập
- FR-3.1 Chọn mã thi (6 mã) và chủ đề (kèm số câu mỗi chủ đề).
- FR-3.2 Chọn đáp án, bấm "Kiểm tra" để xem đúng/sai, đáp án, giải thích, nguồn.
- FR-3.3 Câu nhiều đáp án báo số đáp án cần chọn.
- FR-3.4 Câu có cờ nghi ngờ hiện cảnh báo ⚠ và đáp án của nguồn khác; có tùy chọn bỏ qua câu nghi ngờ.
- FR-3.5 Câu hỏi giữ tiếng Anh; giải thích tiếng Việt do AI viết, gắn nhãn "AI"; câu đã được rà soát có dấu "đã rà soát".
- FR-3.6 Gắn sao câu hỏi.
- FR-3.7 Kết thúc phiên luyện tập có bảng tổng kết.

### FR-4 Thi mô phỏng
- FR-4.1 Màn giới thiệu: số câu, thời gian, điểm đạt theo mã thi.
- FR-4.2 Đồng hồ đếm ngược, hết giờ tự nộp.
- FR-4.3 "Question N of M", Previous/Next, Mark for Review, Review Screen (All / Marked / Incomplete).
- FR-4.4 End Exam có hộp xác nhận, báo số câu chưa trả lời.
- FR-4.5 Không hiện đáp án trong lúc thi.
- FR-4.6 Score Report: PASS/FAIL, %, theo chủ đề (yếu nhất trước), chi tiết từng câu và giải thích.
- FR-4.7 Lưu lịch sử thi thử (ngày, %, số câu đúng).
- FR-4.8 Đề lấy ngẫu nhiên, phân bổ theo chủ đề gần với đề thật.
- FR-4.9 Không mất bài đang thi khi lỡ tải lại trang.

### FR-5 Ôn câu sai và câu gắn sao
- FR-5.1 Chế độ "Câu sai" chỉ gồm câu từng trả lời sai (cả trong luyện tập và thi mô phỏng), có số đếm.
- FR-5.2 Câu sai rời danh sách khi trả lời đúng (quy tắc số lần đúng: câu hỏi mở Q1).
- FR-5.3 Chế độ "Đánh dấu" gồm các câu gắn sao.

### FR-6 Đăng nhập và đồng bộ
- FR-6.1 Đăng nhập bằng email: nhận mã OTP hoặc link; đăng xuất.
- FR-6.2 Chỉ email trong `allowed_emails` đọc/ghi ngân hàng câu hỏi và tiến độ (RLS phía Supabase).
- FR-6.3 Email chưa được cấp quyền nhận thông báo rõ ràng.
- FR-6.4 Tiến độ (đúng/sai, sao, lịch sử thi, ngày lộ trình) lưu cục bộ và đồng bộ lên Supabase; gộp khi đăng nhập ở máy khác.
- FR-6.5 Mọi trang có tiến độ (lộ trình, thẻ hôm nay, luyện đề) đều lấy dữ liệu đã đồng bộ.
- FR-6.6 Hiện trạng thái đồng bộ và lỗi đồng bộ.

### FR-7 Quản trị ngân hàng câu hỏi
- FR-7.1 Tải file `<mã thi>.json` lên bảng `question_banks` (chỉ email được cấp quyền).
- FR-7.2 Kiểm tra cấu trúc file và cho xem trước (số câu, số cờ, số câu thiếu đáp án) trước khi ghi.
- FR-7.3 Xác nhận trước khi ghi đè bộ cũ.
- FR-7.4 Bản build công khai không chứa file dump (chặn ở CI).

## 5. Yêu cầu phi chức năng

| Mã | Yêu cầu |
| --- | --- |
| NFR-1 Bảo mật | Dump chỉ đọc được qua Supabase với RLS `is_allowed()`; không có trong repo, `dist/`, docs. Khóa anon Supabase là public by design, mọi bảo vệ dựa vào RLS. |
| NFR-2 Chi phí | 0 đồng: GitHub Pages + Supabase free. Không Cloudflare, không tên miền trả phí. |
| NFR-3 Hiệu năng | Trang tĩnh tải nhanh; ngân hàng câu hỏi (200-800 KB/mã thi) tải một lần mỗi phiên, nên lưu cache trình duyệt. |
| NFR-4 Ngôn ngữ | Giao diện và bài học tiếng Việt; câu hỏi tiếng Anh; giao diện thi mô phỏng dùng nhãn tiếng Anh như phòng thi thật. |
| NFR-5 Thiết bị | Dùng tốt trên laptop và điện thoại (luyện tập); thi mô phỏng ưu tiên màn hình lớn. |
| NFR-6 Truy cập | Dùng được bằng bàn phím, có nhãn aria, độ tương phản đạt WCAG AA. |
| NFR-7 Độ tin cậy dữ liệu | Không mất tiến độ khi mất mạng: lưu localStorage trước, đẩy lên server sau; gộp không ghi đè (hợp tập hợp, max bộ đếm). |
| NFR-8 Minh bạch nội dung | Nội dung do AI viết gắn nhãn "AI"; câu có đáp án nghi ngờ luôn có cảnh báo. |
| NFR-9 Bảo trì | Có test đơn vị cho logic chấm điểm/gộp tiến độ; CI chạy test trước khi deploy. |

## 6. Ngoài phạm vi
- Bài hướng dẫn cài môi trường lab (Tai đã có lab).
- Nhiều người dùng, phân quyền theo nhóm, bảng xếp hạng, thanh toán.
- Gắn ngày lịch cố định, nhắc lịch qua email/thông báo đẩy.
- Cloudflare, tên miền riêng trả phí, máy chủ backend riêng.
- Dịch câu hỏi sang tiếng Việt.
- Ứng dụng di động gốc.

## 7. Ràng buộc và giả định
- Repo `oracle-oca-ocp-study` private; GitHub Pages của repo private cần gói GitHub hỗ trợ (giả định đã có, xem câu hỏi mở Q8).
- Thông số đề (số câu, phút, % đạt) trong `src/data/exams.ts` chỉ để luyện tập, cần đối chiếu trang Oracle.
- Tài liệu gốc chỉ đọc; agent làm việc trong thư mục Project.

## 8. Câu hỏi mở cho chủ dự án
Xem cuối `docs/backlog.md` (Q1-Q10).
