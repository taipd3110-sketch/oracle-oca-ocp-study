# Product backlog

Người viết: BA agent · 2026-12-05. Trạng thái kiểm tra trực tiếp trên mã nguồn ngày 2026-12-05.

- Ưu tiên MoSCoW: **M** Must, **S** Should, **C** Could, **W** Won't (lần này).
- Trạng thái: **Done** (code đáp ứng đủ tiêu chí), **Partly** (có một phần, ghi rõ thiếu gì), **Todo**.
- Vai phụ trách gợi ý: Dev, DBA (nội dung), UI/UX, SA.

## Tổng hợp

| Epic | Số story | Done | Partly | Todo |
| --- | --- | --- | --- | --- |
| E1 Lộ trình & học hằng ngày | 6 | 4 | 0 | 2 |
| E2 Nội dung học | 6 | 1 | 2 | 3 |
| E3 Luyện tập | 9 | 6 | 0 | 3 |
| E4 Thi mô phỏng | 10 | 7 | 1 | 2 |
| E5 Ôn câu sai & gắn sao | 5 | 3 | 0 | 2 |
| E6 Đăng nhập & đồng bộ | 8 | 4 | 3 | 1 |
| E7 Quản trị ngân hàng câu hỏi | 6 | 2 | 1 | 3 |
| E8 Phi chức năng | 5 | 1 | 2 | 2 |
| **Tổng** | **55** | **28** | **9** | **18** |

---

## E1. Lộ trình và học hằng ngày

| ID | Story | FR | Ưu tiên | Trạng thái | Bằng chứng / còn thiếu |
| --- | --- | --- | --- | --- | --- |
| US-01 | Xem lộ trình 30 ngày chia OCA/OCP | FR-1.1 | M | Done | `src/data/roadmap.ts`, `RoadmapTracker.tsx` |
| US-02 | Đánh dấu ngày hoàn thành, thanh tiến độ | FR-1.2 | M | Done | `RoadmapTracker.tsx` toggle + bar |
| US-03 | Thẻ "Hôm nay học gì" trên trang chủ | FR-1.3 | M | Done | `TodayCard.tsx` (chỉ đọc dữ liệu máy, xem US-54) |
| US-04 | Link luyện tập của ngày mở đúng mã thi/chủ đề/chế độ | FR-1.4 | M | Done | Quiz đọc `?exam=&topic=&mode=` |
| US-05 | Gợi ý chủ đề yếu sau thi, kèm link bài học và bộ câu | FR-1.5 | S | Todo | Score Report chỉ có bảng chủ đề, không có link |
| US-06 | Ghi chú cá nhân theo ngày | — | C | Todo | Chờ câu hỏi mở Q7 |

**US-01** Là người ôn thi, tôi muốn xem lộ trình 30 ngày chia OCA và OCP, để biết tổng khối lượng và thứ tự học.
- Given tôi mở "Lộ trình 30 ngày", When trang tải xong, Then tôi thấy 2 phần "OCA: 1Z0-082" (ngày 1-14) và "OCP: 1Z0-083" (ngày 15-30), mỗi ngày có tiêu đề, trọng tâm và các link bài học/lab/luyện tập.

**US-02** Là người ôn thi, tôi muốn tích ô "đã xong" cho từng ngày, để theo dõi tiến độ mà không bị gắn lịch.
- Given ngày N chưa xong, When tôi tích ô ngày N, Then ngày N đổi kiểu "done", thanh tiến độ và chữ "Đã xong X/30" tăng 1, dữ liệu lưu localStorage và đẩy server nếu đã đăng nhập.
- Given ngày N đã xong, When tôi bỏ tích, Then X giảm 1.

**US-03** Là người ôn thi, tôi muốn trang chủ cho biết hôm nay học gì, để vào học ngay không phải tìm.
- Given tôi đã xong ngày 1-4, When mở trang chủ, Then thẻ hiện "Ngày 5: User và bảo mật", vòng tiến độ 4/30, nút "Mở ngày 5 →" dẫn tới `/roadmap/#ngay-5`.
- Given đã xong cả 30 ngày, Then thẻ hiện ngày 30.

**US-04** Là người ôn thi, tôi muốn bấm link luyện tập của ngày và vào đúng bộ câu, để không phải chọn lại.
- Given ngày 4 có practice `{exam:1z0-082, topic:network}`, When tôi bấm "📝 Luyện câu hỏi", Then trang luyện đề mở với mã thi 1Z0-082, chủ đề "Oracle Net" đã chọn sẵn.
- Given ngày 13 (mode exam), Then chế độ "Thi mô phỏng" được chọn sẵn.

**US-05** Là người ôn thi, tôi muốn sau khi thi thử được chỉ ra chủ đề yếu và link học lại, để ôn đúng chỗ.
- Given Score Report có chủ đề dưới điểm đạt, When tôi xem báo cáo, Then mỗi chủ đề yếu có link "Học lại" tới bài học của chủ đề (ánh xạ topic → bài học từ `roadmap.ts`) và link "Luyện chủ đề này".

**US-06** Là người ôn thi, tôi muốn ghi chú ngắn cho từng ngày, để nhớ điểm khó khi ôn lại.
- Given tôi mở ngày N, When tôi gõ ghi chú và rời ô, Then ghi chú được lưu và đồng bộ như tiến độ.

---

## E2. Nội dung học (công khai)

| ID | Story | FR | Ưu tiên | Trạng thái | Bằng chứng / còn thiếu |
| --- | --- | --- | --- | --- | --- |
| US-10 | 12 bài học OCA tiếng Việt (ngày 1-12) | FR-2.1 | M | Todo | Đang viết song song; `lessons/oca/` chỉ có index.md |
| US-11 | 11 bài học OCP (ngày 15-26) | FR-2.1 | M | Todo | Đang viết; `lessons/ocp/` chỉ có index.md |
| US-12 | Lab từng bước (21 lab + lab PDB) | FR-2.2 | M | Todo | Đang viết; `labs/` chỉ có index.md |
| US-13 | Sổ tay lệnh có nút copy | FR-2.3 | M | Partly | Có trang index; nút copy có sẵn của Starlight; nội dung đang viết |
| US-14 | Mô hình triển khai, tuning, thuật ngữ | FR-2.3 | S | Partly | Có trang index/glossary; nội dung đang viết |
| US-15 | Tìm kiếm toàn site | FR-2.4 | S | Done | Pagefind tích hợp sẵn trong Starlight (cần kiểm tra trên bản build) |

**US-10/US-11** Là người ôn thi, tôi muốn mỗi ngày có bài học tiếng Việt bám đề 19c, để hiểu khái niệm trước khi luyện câu.
- Given ngày N (1-12, 15-26) có link 📘, When tôi bấm, Then trang bài học tồn tại (không 404), có mục tiêu, nội dung, điểm hay ra thi, và slug khớp `roadmap.ts`.
- Nội dung do AI viết có nhãn "AI".

**US-12** Là người ôn thi, tôi muốn lab từng bước chạy được trên môi trường lab của tôi, để thực hành.
- Given link 🧪 của ngày N, When tôi bấm, Then trang lab tồn tại, có bước, lệnh, kết quả mong đợi, ghi chú khác biệt 12c/19c; không có bài cài môi trường lab.

**US-13** Là DBA đi làm, tôi muốn sổ tay lệnh có nút copy, để dán ngay vào SQL*Plus/RMAN.
- Given một khối lệnh, When tôi bấm nút copy, Then lệnh nằm trong clipboard.

**US-14** Là DBA, tôi muốn đọc mô hình triển khai (single, multitenant, ASM, RAC, Data Guard), tuning và thuật ngữ, để tra cứu khi đi làm.
- Given tôi mở mỗi mục trong sidebar, Then có ít nhất một trang nội dung, không chỉ trang index trống.

**US-15** Là người ôn thi, tôi muốn tìm kiếm toàn site, để tìm nhanh lệnh hoặc khái niệm.
- Given bản build, When tôi gõ "RMAN" vào ô tìm kiếm, Then thấy kết quả từ bài học/sổ tay; không có kết quả nào từ dump.

---

## E3. Luyện tập

| ID | Story | FR | Ưu tiên | Trạng thái | Bằng chứng / còn thiếu |
| --- | --- | --- | --- | --- | --- |
| US-20 | Chọn mã thi (6 mã), mặc định 1Z0-082 | FR-3.1 | M | Done | `Quiz.tsx`, `exams.ts` |
| US-21 | Lọc theo chủ đề kèm số câu | FR-3.1 | M | Done | `Quiz.tsx` topics |
| US-22 | Kiểm tra đáp án ngay: đúng/sai, đáp án, giải thích, nguồn | FR-3.2 | M | Done | `Quiz.tsx` check/explain |
| US-23 | Câu nhiều đáp án báo số cần chọn | FR-3.3 | M | Done | "Chọn N đáp án" |
| US-24 | Cờ nghi ngờ ⚠ + tùy chọn bỏ qua câu nghi ngờ | FR-3.4 | M | Done | `FLAG_LABEL`, `hideDoubt` |
| US-25 | Gắn sao câu hỏi | FR-3.6 | M | Done | `toggleStar` |
| US-26 | Giải thích tiếng Việt do AI viết, nhãn "AI", dấu "đã rà soát" | FR-3.5 | M | Todo | 0 câu có giải thích tiếng Việt; UI không đọc `note`/`reviewed` |
| US-27 | Tổng kết phiên luyện tập | FR-3.7 | S | Todo | "Kết thúc" chỉ quay về màn chọn |
| US-28 | Phím tắt bàn phím khi luyện/thi | NFR-6 | C | Todo | |

**US-20** Là người ôn thi, tôi muốn chọn mã thi, để luyện đúng kỳ thi.
- Given trang luyện đề, When tôi mở danh sách "Mã thi", Then thấy 6 mã có nhãn track (19c/SQL/12c/11g), mã đã tải hiện số câu; mặc định 1Z0-082.

**US-21** Là người ôn thi, tôi muốn lọc câu theo chủ đề, để luyện ngay chủ đề vừa học.
- Given chế độ Luyện tập, When tôi mở "Chủ đề", Then thấy các chủ đề (nhãn tiếng Việt) kèm số câu, sắp theo số câu giảm dần; chọn chủ đề X rồi "Bắt đầu" chỉ ra câu chủ đề X.

**US-22** Là người ôn thi, tôi muốn biết ngay đúng/sai sau mỗi câu, để sửa hiểu sai lập tức.
- Given tôi đã chọn ít nhất một đáp án, When bấm "Kiểm tra", Then đáp án đúng tô xanh, đáp án chọn sai tô đỏ, hiện "Đáp án: …", "Bạn trả lời đúng/sai", giải thích (nếu có), nguồn; không đổi được lựa chọn nữa.
- Given chưa chọn đáp án, Then nút "Kiểm tra" bị vô hiệu.

**US-23** Given câu `multi`, When hiển thị, Then có dòng "Chọn N đáp án"; chấm đúng chỉ khi tập đáp án chọn trùng hoàn toàn tập đáp án đúng.

**US-24** Là người ôn thi, tôi muốn biết câu nào đáp án đáng ngờ, để không học thuộc đáp án sai.
- Given câu có cờ `answer-conflict`/`answer-count-mismatch`/`no-answer`/`answer-not-in-options`/`possible-missing-exhibit`, When xem đáp án, Then hiện "⚠ …" và đáp án của nguồn khác nếu có.
- Given tích "Bỏ qua câu có đáp án đáng ngờ", When bắt đầu, Then không có câu mang 4 cờ nghi ngờ đầu.

**US-25** Given một câu, When bấm ☆, Then thành ★, câu vào danh sách "Đánh dấu", lưu và đồng bộ; bấm lại thì bỏ.

**US-26** Là người ôn thi, tôi muốn đọc giải thích tiếng Việt cho mỗi câu, có ghi rõ do AI viết, để hiểu vì sao và biết mức tin cậy.
- Given câu có trường giải thích tiếng Việt (`note`, theo skill question-bank), When xem đáp án, Then hiện khối "Giải thích (AI)" bằng tiếng Việt, đặt trên phần tham khảo tiếng Anh.
- Given câu có `reviewed: true`, Then hiện dấu "Đã rà soát" cạnh đáp án.
- Given câu chưa có giải thích tiếng Việt, Then hiện "Chưa có giải thích tiếng Việt", không để trống.
- Nội dung: ưu tiên toàn bộ 1Z0-082 (201 câu) và 1Z0-083 (209 câu) trước (DBA + pipeline override; câu hỏi mở Q4).

**US-27** Là người ôn thi, tôi muốn xem tổng kết sau một phiên luyện, để biết mình tiến bộ thế nào.
- Given tôi đã kiểm tra ≥1 câu, When bấm "Kết thúc" ở câu cuối (hoặc nút "Dừng" ở bất kỳ câu nào), Then thấy số câu đã làm, đúng, sai, % theo chủ đề, nút "Ôn câu sai của phiên này".

**US-28** Given đang làm một câu, When bấm phím A-F, Then chọn/bỏ lựa chọn tương ứng; Enter = Kiểm tra/Next; ←/→ = câu trước/sau; M = Mark for Review (trong thi).

---

## E4. Thi mô phỏng

| ID | Story | FR | Ưu tiên | Trạng thái | Bằng chứng / còn thiếu |
| --- | --- | --- | --- | --- | --- |
| US-30 | Màn giới thiệu đề | FR-4.1 | M | Done | `ExamSim.tsx` phase intro |
| US-31 | Đồng hồ đếm ngược, hết giờ tự nộp | FR-4.2 | M | Done | `left`, `finish()` |
| US-32 | Mark for Review + Review Screen 3 bộ lọc | FR-4.3 | M | Done | phase review |
| US-33 | End Exam có xác nhận | FR-4.4 | M | Done | phase confirm |
| US-34 | Không hiện đáp án trong lúc thi | FR-4.5 | M | Done | |
| US-35 | Score Report PASS/FAIL, theo chủ đề, chi tiết từng câu | FR-4.6 | M | Done | phase report |
| US-36 | Lưu và xem lịch sử thi thử | FR-4.7 | M | Done | `finishSim`, danh sách 5 lần gần nhất |
| US-37 | Đề phân bổ theo chủ đề như đề thật | FR-4.8 | S | Todo | `buildExam` chỉ xáo trộn (comment nói "proportional" nhưng code không làm) |
| US-38 | Không mất bài thi khi tải lại trang | FR-4.9 | S | Todo | State chỉ trong React |
| US-39 | Từ báo cáo, ôn ngay câu sai của đề vừa thi | FR-5.1 | S | Partly | Câu sai đã vào danh sách chung; ExamSim report không có nút ôn (nút cũ nằm ở nhánh code không còn chạy trong `Quiz.tsx`) |

**US-30** Given chọn "Thi mô phỏng" 1Z0-082 và bấm "Bắt đầu", Then màn giới thiệu hiện tên đề, số câu (72 hoặc ít hơn nếu ngân hàng thiếu), 90 phút, điểm đạt 60%, quy tắc; có "Bắt đầu thi" và "Hủy".

**US-31** Given đang thi, Then "Time Remaining h:mm:ss" giảm mỗi giây, đổi màu khi < 10 phút; When về 0, Then bài tự nộp và hiện Score Report.

**US-32** Given đang ở câu N, When tích "Mark for Review", Then trên Review Screen ô N có ⚑; lọc "Review Marked" chỉ hiện câu đánh dấu, "Review Incomplete" chỉ hiện câu chưa trả lời; bấm ô bất kỳ quay về câu đó.

**US-33** Given Review Screen, When bấm "End Exam", Then hộp xác nhận báo số câu chưa trả lời; "Có, kết thúc" → Score Report; "Không" → về Review Screen.

**US-34** Given đang thi, Then không có nút "Kiểm tra", không tô màu đúng/sai, không hiện giải thích.

**US-35** Given đã nộp, Then thấy PASS/FAIL, %, đúng/tổng, điểm cần; bảng chủ đề xếp từ yếu nhất; "Xem chi tiết từng câu" hiện đề, lựa chọn (đúng xanh, chọn sai đỏ), "Bạn chọn / Đáp án", giải thích.

**US-36** Given đã nộp, Then một bản ghi `{exam, date, pct, correct, total}` được lưu và đồng bộ; màn chọn của mã thi đó hiện 5 lần gần nhất, mới nhất trên cùng, ✅/❌ theo điểm đạt.

**US-37** Là người ôn thi, tôi muốn đề mô phỏng có tỉ lệ chủ đề giống đề thật, để điểm thi thử phản ánh đúng.
- Given ngân hàng 1Z0-082 và bảng tỉ lệ chủ đề (theo exam topics của Oracle, hoặc theo tỉ lệ trong ngân hàng nếu chưa có), When tạo đề, Then số câu mỗi chủ đề lệch không quá ±1 so với tỉ lệ mục tiêu; không trùng câu; cùng seed thì cùng đề (để test).

**US-38** Là người ôn thi, tôi muốn không mất bài khi lỡ tải lại trang, để không phải thi lại từ đầu.
- Given đang thi, When tôi bấm đóng tab/tải lại, Then trình duyệt hỏi xác nhận (`beforeunload`).
- Given đã tải lại, When mở lại trang luyện đề, Then thấy "Tiếp tục bài thi đang dở" với đề, đáp án, đánh dấu và giờ kết thúc cũ; nếu giờ đã hết thì tự nộp.

**US-39** Là người ôn thi, tôi muốn từ Score Report bấm "Ôn câu sai của đề này", để sửa ngay khi còn nhớ.
- Given Score Report có câu sai, When bấm nút, Then mở phiên luyện tập (có đáp án ngay) chỉ gồm các câu sai/bỏ trống của đề vừa thi.

---

## E5. Ôn câu sai và câu gắn sao

| ID | Story | FR | Ưu tiên | Trạng thái | Bằng chứng / còn thiếu |
| --- | --- | --- | --- | --- | --- |
| US-40 | Chế độ "Câu sai" có số đếm | FR-5.1 | M | Done | mode `wrong`, `progress.wrong` |
| US-41 | Câu sai rời danh sách khi trả lời đúng | FR-5.2 | M | Done | `recordAnswer` (1 lần đúng là rời) |
| US-42 | Chế độ "Đánh dấu" | FR-5.3 | M | Done | mode `starred` |
| US-43 | Ưu tiên câu sai nhiều lần | — | S | Todo | Hiện xáo trộn ngẫu nhiên |
| US-44 | Lọc câu sai/đánh dấu theo chủ đề | — | C | Todo | Bộ lọc chủ đề chỉ hiện ở chế độ Luyện tập |

**US-40** Given tôi từng sai 12 câu 1Z0-082, When ở màn chọn với mã 1Z0-082, Then nút hiện "Câu sai (12)"; bắt đầu chỉ gồm 12 câu đó.

**US-41** Given câu X trong danh sách sai, When tôi trả lời đúng X (luyện tập hoặc thi), Then X rời danh sách; When trả lời sai, Then bộ đếm sai của X tăng 1. (Quy tắc số lần đúng: Q1.)

**US-42** Given đã gắn sao 5 câu, Then nút "Đánh dấu (5)"; bắt đầu chỉ gồm 5 câu đó.

**US-43** Given danh sách sai, When bắt đầu, Then câu sai nhiều lần hơn xuất hiện trước (cùng số lần thì ngẫu nhiên).

**US-44** Given chế độ Câu sai hoặc Đánh dấu, Then có bộ lọc chủ đề kèm số câu của danh sách đó.

---

## E6. Đăng nhập và đồng bộ

| ID | Story | FR | Ưu tiên | Trạng thái | Bằng chứng / còn thiếu |
| --- | --- | --- | --- | --- | --- |
| US-50 | Đăng nhập email bằng mã OTP hoặc link | FR-6.1 | M | Done | `AuthGate.tsx` |
| US-51 | Chỉ email được cấp quyền đọc dump/tiến độ (RLS) | FR-6.2 | M | Done | `supabase/schema.sql` `is_allowed()` |
| US-52 | Thông báo rõ khi email chưa được cấp quyền | FR-6.3 | S | Partly | Chỉ có thông báo chung khi tải ngân hàng lỗi |
| US-53 | Đăng xuất, phiên được nhớ | FR-6.1 | M | Done | `persistSession`, nút Đăng xuất |
| US-54 | Đồng bộ tiến độ trên mọi trang (lộ trình, trang chủ, luyện đề) | FR-6.4, 6.5 | M | Partly | `syncProgress` chỉ gọi trong `Quiz.tsx`; `RoadmapTracker`/`TodayCard` chỉ đọc localStorage |
| US-55 | Phần học tập công khai, không cần đăng nhập | Phạm vi | M | Done | Chỉ `PracticePage`/`AdminImport` bọc `AuthGate` |
| US-56 | Báo trạng thái và lỗi đồng bộ, tự thử lại | FR-6.6 | S | Partly | Có dòng trạng thái ở trang luyện đề; lỗi `upsert` bị bỏ qua |
| US-57 | Xuất / nhập / đặt lại tiến độ | — | C | Todo | |

**US-50** Given chưa đăng nhập ở trang luyện đề, When nhập email và bấm "Gửi mã đăng nhập", Then nhận email có mã và link; When nhập đúng mã (hoặc bấm link), Then thấy "Đăng nhập: email · Đăng xuất" và nội dung luyện đề. Mã sai → "Mã không đúng hoặc đã hết hạn".

**US-51** Given user đăng nhập với email không có trong `allowed_emails`, When gọi `question_banks` hoặc `progress`, Then Supabase trả rỗng/lỗi (RLS); bảng `allowed_emails` không đọc được từ client.

**US-52** Là người dùng, tôi muốn biết rõ email của mình chưa được cấp quyền, để không nghĩ là site lỗi.
- Given email không được cấp quyền, When đăng nhập xong, Then thấy "Email này chưa được cấp quyền luyện đề. Phần bài học vẫn mở công khai." kèm link về trang chủ và nút đăng xuất (phân biệt với trường hợp "chưa nhập ngân hàng câu hỏi").

**US-53** Given đã đăng nhập, When đóng và mở lại trình duyệt, Then vẫn đăng nhập; When bấm "Đăng xuất", Then quay về form đăng nhập.

**US-54** Là người ôn thi, tôi muốn tiến độ giống nhau trên laptop và điện thoại ở mọi trang, để không phải nhớ đã học tới đâu.
- Given máy A đã tích ngày 1-5 và đồng bộ, When đăng nhập ở máy B và mở trang chủ (chưa vào trang luyện đề), Then thẻ "Hôm nay" hiện ngày 6 và lộ trình hiện 5/30.
- Given máy B ngoại tuyến tích ngày 6, When có mạng lại, Then dữ liệu được gộp, không mất ngày nào.

**US-55** Given chưa đăng nhập, When mở trang chủ, lộ trình, bài học, lab, sổ tay, Then đọc được đầy đủ; chỉ "Luyện đề" và "Nhập ngân hàng câu hỏi" yêu cầu đăng nhập.

**US-56** Given đã đăng nhập, When đẩy tiến độ thất bại, Then thấy "Chưa đồng bộ được, sẽ thử lại" và hệ thống thử lại khi có mạng/khi thay đổi tiếp theo; khi thành công hiện "Đã đồng bộ lúc hh:mm".

**US-57** Given trang tiến độ, When bấm "Xuất", Then tải về file JSON tiến độ; "Nhập" gộp file vào; "Đặt lại" (có xác nhận) xóa tiến độ máy và server.

---

## E7. Quản trị ngân hàng câu hỏi

| ID | Story | FR | Ưu tiên | Trạng thái | Bằng chứng / còn thiếu |
| --- | --- | --- | --- | --- | --- |
| US-60 | Tải file JSON theo mã thi lên Supabase | FR-7.1 | M | Done | `AdminImport.tsx` |
| US-61 | Kiểm tra cấu trúc và xem trước trước khi ghi | FR-7.2 | S | Todo | Chỉ kiểm tra "là mảng" |
| US-62 | Xác nhận trước khi ghi đè, so số câu cũ/mới | FR-7.3 | S | Todo | Ghi đè ngay |
| US-63 | Ẩn trang nhập khỏi người không phải chủ | — | C | Partly | Có cổng đăng nhập + RLS, nhưng link vẫn ở sidebar công khai |
| US-64 | Dump không bao giờ vào bản build công khai | FR-7.4 | M | Done | CI guard trong `deploy.yml`, `.gitignore`. Rủi ro: build local vẫn chép `public/dump/` |
| US-65 | Sửa đáp án / thêm giải thích một câu ngay trên web | — | C | Todo | Hiện sửa qua `scripts/parse-dumps/overrides/` |

**US-60** Given đã đăng nhập với email được cấp quyền, When chọn `1z0-082.json` hợp lệ, Then bộ được ghi vào `question_banks` và nhật ký hiện "✅ 1z0-082: 201 câu". Tên file sai → "Bỏ qua …".

**US-61** Là quản trị nội dung, tôi muốn biết file có hợp lệ trước khi ghi, để không làm hỏng ngân hàng đang dùng.
- Given chọn file, When hệ thống đọc xong, Then hiện bảng: số câu, số câu thiếu đáp án, số câu mỗi cờ, số chủ đề, số câu có giải thích tiếng Việt, danh sách lỗi cấu trúc (thiếu `id/stem/options/answer/topic`, `id` trùng, đáp án không thuộc lựa chọn); có lỗi nghiêm trọng thì nút "Ghi" bị khóa.

**US-62** Given mã thi đã có bộ cũ N câu, When chuẩn bị ghi bộ mới M câu, Then hộp xác nhận "Ghi đè 1z0-082: N → M câu?"; chỉ ghi khi bấm "Đồng ý".

**US-63** Given chưa đăng nhập hoặc không được cấp quyền, Then mục "Nhập ngân hàng câu hỏi" không hiện trong sidebar (hoặc trang hiện "Không có quyền").

**US-64** Given CI build, When `dist/` có file `1z0-*.json`, Then build thất bại. Given build local, Then có cảnh báo hoặc bước loại `public/dump/` khỏi `dist/`.

**US-65** Given đang xem đáp án một câu (đã đăng nhập, được cấp quyền), When bấm "Sửa", Then sửa được `answer`, `note`, `topic`, đặt `reviewed`; lưu vào Supabase và xuất được file override.

---

## E8. Phi chức năng

| ID | Story | NFR | Ưu tiên | Trạng thái | Bằng chứng / còn thiếu |
| --- | --- | --- | --- | --- | --- |
| US-70 | Test tự động cho logic chấm điểm, tạo đề, gộp tiến độ | NFR-9 | M | Partly | `quiz-logic.test.ts` có; chưa test `mergeProgress`, `buildExam` theo chủ đề |
| US-71 | Dùng tốt trên điện thoại | NFR-5 | S | Partly | Chờ UI/UX rà soát `theme.css` |
| US-72 | Cache ngân hàng câu hỏi trên trình duyệt | NFR-3 | S | Todo | Mỗi lần mở trang tải lại toàn bộ jsonb từ Supabase |
| US-73 | Truy cập bằng bàn phím, aria, tương phản AA | NFR-6 | S | Todo | Có aria cơ bản; chưa kiểm tra tổng thể |
| US-74 | Chi phí 0 đồng: GitHub Pages + Supabase free, không Cloudflare | NFR-2 | M | Done | `deploy.yml`; lưu ý skill `question-bank` còn nhắc Cloudflare Access (lỗi thời) |

**US-70** Given chạy `npm test`, Then có test cho `isCorrect`, `score`, `buildExam` (phân bổ chủ đề, không trùng), `recordAnswer`, `mergeProgress` (hợp tập, max bộ đếm, khử trùng lịch sử thi); CI chặn deploy khi test đỏ.

**US-71** Given màn hình rộng 375 px, Then trang luyện tập không cuộn ngang, nút bấm ≥ 44 px, thi mô phỏng dùng được (thanh trên và chân trang không che nội dung).

**US-72** Given đã tải 1Z0-082 trong phiên trước, When mở lại trang luyện đề, Then dùng bản cache (IndexedDB/localStorage) và chỉ tải lại khi `updated_at` trên server mới hơn.

**US-73** Given chỉ dùng bàn phím, Then làm trọn một phiên luyện tập và một bài thi mô phỏng được; trình đọc màn hình đọc được trạng thái đúng/sai và thời gian còn lại.

**US-74** Given deploy, Then site chạy ở `taipd3110-sketch.github.io/oracle-oca-ocp-study/`, Supabase gói free, không dịch vụ trả phí nào.

---

## Nợ kỹ thuật ghi nhận khi rà code (cho Dev, không phải story)
- `Quiz.tsx` còn nhánh thi cũ không chạy được (`submitted && mode === 'exam'`, `deadline`, lưới câu, nút "Nộp bài") vì chế độ thi đã chuyển sang `ExamSim`. Nên xóa, giữ lại ý "Ôn câu sai" cho US-39.
- Comment của `buildExam` nói phân bổ theo chủ đề nhưng code chỉ xáo trộn (US-37).
- `pushProgress` dùng một timer chung: hai trang/component gọi gần nhau thì lần gọi trước bị hủy (chấp nhận được vì cùng dữ liệu, nhưng cần lưu ý khi thêm US-54).

---

## Câu hỏi mở cho chủ dự án (Tai)

| # | Câu hỏi | Ảnh hưởng |
| --- | --- | --- |
| Q1 | Câu sai rời danh sách sau **1 lần** trả lời đúng (như hiện tại) hay **2 lần đúng liên tiếp**? | US-41 |
| Q2 | Thi mô phỏng có **mặc định loại** câu có đáp án đáng ngờ không? Báo cáo có tách riêng các câu này không? | US-37, US-35 |
| Q3 | Đề mô phỏng phân bổ chủ đề theo **exam topics chính thức của Oracle** (cần bảng %) hay theo **tỉ lệ trong ngân hàng câu hỏi**? | US-37 |
| Q4 | Giải thích tiếng Việt (AI): viết cho **tất cả ~2.150 câu** hay chỉ **1Z0-082 + 1Z0-083 (410 câu)** trước? | US-26, khối lượng DBA |
| Q5 | Ngoài email của anh, có cấp quyền cho ai khác không? Email nào cần thêm vào `allowed_emails`? | US-51, US-52 |
| Q6 | Số câu / thời gian / % đạt trong `src/data/exams.ts` đã khớp trang Oracle hiện tại chưa (1Z0-082: 72 câu, 90 phút, 60%; 1Z0-083: 68 câu, 120 phút, 57%)? | US-30, US-35 |
| Q7 | Có cần ghi chú cá nhân theo ngày hoặc theo câu hỏi không? | US-06 |
| Q8 | Repo private: tài khoản GitHub có gói hỗ trợ GitHub Pages cho repo private không (gói Free không hỗ trợ)? Nếu không, chấp nhận repo public (dump vẫn chỉ nằm trên Supabase)? | Hosting |
| Q9 | Bỏ tích một ngày ở máy A, nhưng máy B vẫn tích: muốn bản **mới nhất thắng** hay **đã tích là giữ** (như hiện tại)? | US-54 |
| Q10 | Ẩn mục "Nhập ngân hàng câu hỏi" khỏi sidebar công khai không? | US-63 |
