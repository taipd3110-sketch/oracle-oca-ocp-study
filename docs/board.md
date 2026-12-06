# Bảng giao việc (task nhỏ)

Quy tắc: mỗi agent nhận **1 task** một lần; xong task là commit ngay; nếu agent bị ngắt, task giữ trạng thái "Đang làm" và được giao lại từ đầu. Trạng thái: Xong · Đang làm · Chờ · Chờ Tai.

## Skill bắt buộc theo vai (điều phối phải ghi vào mỗi brief)
Mọi subagent đều **query graphify trước** (`graphify query "<câu hỏi>"`, graph ở `graphify-out/`) để chỉ đọc đúng đoạn cần, và viết bàn giao **ngắn gọn kiểu ponytail**. Ngoài ra theo vai:
| Vai | Skill bắt buộc |
| --- | --- |
| DBA-educator | graphify, ponytail, oracle-lesson (bài/lệnh/kiến trúc/tuning) hoặc oracle-lab (lab), question-bank (giải thích câu hỏi) |
| Dev | graphify, ponytail, site-dev, question-bank (khi đụng ngân hàng câu hỏi) |
| Tester | graphify, ponytail, site-dev |
| SA | graphify, ponytail, site-dev, question-bank |
| BA | graphify, ponytail |
| UI/UX | graphify, ponytail, ui-ux-pro-max / frontend-design |

## Đợt 0-1 (đã xong)
| ID | Agent | Task | Trạng thái |
| --- | --- | --- | --- |
| S-01 | Điều phối | Khảo sát tài liệu, plan, chốt yêu cầu | Xong |
| S-02 | Điều phối | Parse 6 ngân hàng câu hỏi (082, 083, 071, 062, 061, 053) | Xong |
| S-03 | Điều phối | Khung web, lộ trình, luyện tập, thi mô phỏng, Supabase | Xong |
| BA-01 | BA | requirements, user-flows, backlog (55 story) | Xong |
| SA-01 | SA | architecture, design-detail, 6 ADR, security-review | Xong |
| UX-01 | UI/UX | ui-ux.md, chỉnh giao diện, sửa lỗi lớp thi mô phỏng | Xong |
| C-OCA-01..12 | DBA-OCA | 12 bài OCA | Xong |
| C-OCP-01..10 | DBA-OCP | 10 bài OCP | Xong |
| C-LAB-02..18 | DBA-Lab | 17 lab | Xong |
| C-CMD-01..11 | DBA-Ref | 11 trang sổ tay lệnh | Xong |
| C-ARC-01..7 | DBA-Ref | 7 trang mô hình triển khai | Xong |
| C-TUN-01 | DBA-Ref | Tuning: SQL tuning | Xong |

## Đợt 2: nội dung còn thiếu (mỗi dòng 1 task)
| ID | Agent | Task | Trạng thái |
| --- | --- | --- | --- |
| C-OCP-11 | DBA | Bài 11 Data Guard, RAC tổng quan | Xong |
| C-LAB-19 | DBA | Lab 19 SQL tuning | Xong |
| C-LAB-20 | DBA | Lab 20 Resource Manager | Xong |
| C-LAB-21 | DBA | Lab 21 Scheduler | Xong |
| C-LAB-22 | DBA | Lab PDB | Xong |
| C-LAB-23 | DBA | Lab monitor hằng ngày | Xong |
| C-TUN-02 | DBA | Tuning tham số bộ nhớ | Xong |
| C-TUN-03 | DBA | Tuning phần cứng & OS | Xong |
| C-TUN-04 | DBA | Đọc AWR/ASH/ADDM | Xong |
| C-TUN-05 | DBA | Wait events | Xong |
| C-GLO-01 | DBA | Thuật ngữ A-M | Xong |
| C-GLO-02 | DBA | Thuật ngữ N-Z | Xong |

## Đợt 2: UI/UX (chờ Tai duyệt)
| ID | Agent | Task | Trạng thái |
| --- | --- | --- | --- |
| UX-02 | UI/UX | Trang demo 3 phương án style để Tai chọn | Xong |
| UX-03 | UI/UX | Tai duyệt giao diện ocean blue kiểu khóa học | Xong |
| UX-03a | UI/UX | Demo giao diện kiểu khóa học (giống Udemy), màu ocean blue | Xong |
| UX-03b-1 | Dev | Áp token ocean vào theme.css (header, link, focus, badge, progress) | Xong |
| UX-03b-6 | Dev | Tiến độ theo từng bài (items) trong localStorage + sync | Xong |
| UX-03b-2 | UI/UX | Trang chủ: hero + TodayCard "Đang học" + CourseCards | Xong |
| UX-03b-3 | UI/UX | Trang khóa học /khoa-hoc/oca, /ocp (accordion theo tuần) | Xong |
| UX-03b-4 | UI/UX | Màn học bài: sidebar, Bài trước/tiếp, đánh dấu xong, tabs, code | Xong |
| UX-03b-5 | UI/UX | Luyện đề: option/verdict/giải thích AI, thẻ thi mô phỏng | Xong |
| UX-03b-4b | UI/UX | Tab "Lệnh liên quan" cho bài học (hoãn từ b-4) | Chờ |
| UX-04 | UI/UX | Màn vào + phân quyền 3 mức (khách/đăng nhập/được cấp quyền) — demo trước | Chờ Tai xác nhận spec |
| UX-03b-7 | Tester | Chụp lại 4 màn + kiểm tra bàn phím & tương phản | Xong |

## Đợt 2: Dev (từ báo cáo SA/BA/UI-UX)
| ID | Agent | Task | Trạng thái |
| --- | --- | --- | --- |
| D-01 | Dev | Xóa dist/dump khi build local + CI quét nội dung | Xong |
| D-02 | Dev | Siết RLS (email_confirmed_at, revoke anon) | Xong |
| D-03 | Dev | Đồng bộ: bỏ tích/bỏ sao không bị hồi lại; Roadmap/Today đồng bộ khi mở | Xong |
| D-04 | Dev | Đẩy tiến độ khi rời trang, báo lỗi đồng bộ | Xong |
| D-05 | Dev | Thi mô phỏng không mất bài khi tải lại trang | Xong |
| D-06 | Dev | Đề thi chia theo chủ đề | Xong |
| D-07 | Dev | Score Report: nút ôn câu sai + link bài học chủ đề yếu | Xong |
| D-08 | Dev | Hiện giải thích tiếng Việt (note) + nhãn AI / Đã rà soát | Xong |
| D-09 | Dev | Tổng kết sau phiên luyện tập | Xong |
| D-10 | Dev | Thông báo rõ khi email chưa được cấp quyền | Xong |
| D-11 | Dev | Trang nhập: kiểm tra schema + hỏi trước khi ghi đè | Xong |
| D-12 | Dev | Bỏ nhánh thi cũ trong Quiz, thay confirm() | Xong |
| D-13 | Dev | Hộp thoại End Exam giữ focus, Esc, phím tắt | Xong |
| D-14 | Dev | CI dừng nếu thiếu biến Supabase | Xong |
| D-15 | Dev | Test cho mergeProgress, buildExam | Xong |
| D-17 | Dev | Lần đồng bộ đầu ở trang luyện đề không ghi đè câu vừa trả lời (SYNC-07) | Xong |
| D-16 | Dev | Cập nhật skill (bỏ Cloudflare), thêm build_banks.sh | Xong |
| D-18 | Dev | Thêm favicon.svg (BUG-T02-01) | Xong |

## Đợt 2: Ngân hàng câu hỏi
| ID | Agent | Task | Trạng thái |
| --- | --- | --- | --- |
| Q-01 | Dev | Sửa parser dính dòng SQL | Xong |
| Q-02 | Dev | Khôi phục câu bị sót (082 #50, 64, 71; 083 23q #5, 12, 27) | Xong |
| Q-04 | Dev | Sửa id câu hỏi bị trùng (082: 10, 083: 7, 061: 1) | Xong |
| Q-05 | Dev | Sửa gán chủ đề: câu SQL bị xếp vào backup-recovery (082) | Chờ |
| Q-06 | Dev | Cờ thiếu hình minh họa (exhibit) cho câu dài/"command"/"parameters" (BUG-T04-01/02) | Xong |
| Q-07 | Dev | Gộp câu trùng 083 8a54dee4fc và 8a54dee4fc-2 | Xong |
| Q-08 | DBA | Rà 4 đáp án dump nghi sai (082: 7301990099, bb3a695d66, 17f86ae402, e84bc6373d) | Chờ |
| T-05 | Dev | BUG-T03-01: TodayCard khi hoàn thành hết 30 ngày | Xong |
| Q-09 | DBA | Rà đáp án dump nghi sai storage-space (10 câu) gộp vào Q-08 | Chờ |
| Q-03 | Dev | Lấy đáp án bộ 72q (docx/pdf đánh dấu bằng định dạng) và 1Z0-060 | Chờ |
| Q-10 | DBA | Giải thích tiếng Việt 082: chủ đề undo | Xong |
| Q-11 | DBA | Giải thích tiếng Việt 082: chủ đề network | Xong |
| Q-12 | DBA | Giải thích tiếng Việt 082: chủ đề backup-recovery | Xong |
| Q-13 | DBA | Giải thích tiếng Việt 082: chủ đề security | Xong |
| Q-14 | DBA | Giải thích tiếng Việt 082: chủ đề instance | Xong |
| Q-15 | DBA | Giải thích tiếng Việt 082: chủ đề storage-space | Chờ |
| Q-16 | DBA | Giải thích tiếng Việt 082: chủ đề install-upgrade | Xong |
| Q-17 | DBA | Giải thích tiếng Việt 082: chủ đề data-movement | Xong |
| Q-18 | DBA | Giải thích tiếng Việt 082: chủ đề flashback | Xong |
| Q-19 | DBA | Giải thích tiếng Việt 082: chủ đề performance | Chờ |
| Q-20 | DBA | Giải thích tiếng Việt 082: chủ đề general | Chờ |
| Q-21 | DBA | Giải thích tiếng Việt 082: sql phần 1/4 (20 câu) | Chờ |
| Q-22 | DBA | Giải thích tiếng Việt 082: sql phần 2/4 (20 câu) | Chờ |
| Q-23 | DBA | Giải thích tiếng Việt 082: sql phần 3/4 (20 câu) | Chờ |
| Q-24 | DBA | Giải thích tiếng Việt 082: sql phần 4/4 (20 câu) | Chờ |
| Q-30.. | DBA | Giải thích tiếng Việt (AI) cho 083, mỗi chủ đề 1 task | Chờ |

## Đợt 3: Test và deploy
| ID | Agent | Task | Trạng thái |
| --- | --- | --- | --- |
| T-01 | Tester | Test plan | Xong |
| T-02 | Tester | Script kiểm tra link nội bộ | Xong |
| T-03a | Tester | E2E: cài Playwright + test lộ trình, điều hướng, base path | Xong |
| T-03b | Tester | E2E: luyện tập + tổng kết phiên (fixture giả) | Chờ |
| T-03c | Tester | E2E: thi mô phỏng (timer, mark, review, reload, score) | Chờ |
| T-04 | Tester | Soát 20 câu ngẫu nhiên so với nguồn | Xong |
| P-01 | Tai | Tạo repo trống oracle-oca-ocp-study (public, đã chọn) | Xong (repo tạo + push) |
| P-02 | Tai | Tạo project Supabase free, gửi URL + anon key | Chờ Tai |
| P-03 | Điều phối | Push code, bật Pages, cấu hình biến | Xong (web đã lên Pages) |
| P-04 | Điều phối | Hướng dẫn cấu hình Supabase (schema, email template, redirect) | Chờ |
