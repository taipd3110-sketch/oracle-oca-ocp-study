# Báo cáo UI/UX (đợt 1)

**File đã đổi:** `docs/ui-ux.md` (mới: nguyên tắc, token, spec component, 8 wireframe, ghi chú mobile, checklist a11y), `src/styles/theme.css` (viết lại), chỉ markup/className trong `Quiz, ExamSim, TodayCard, RoadmapTracker, AuthGate, AdminImport.tsx`. Không đổi logic, state, props hay luồng dữ liệu. Không đụng `src/content/`.

**Đã sửa / cải thiện**
- Lỗi có sẵn: overlay thi mô phỏng bị header và sidebar Starlight đè lên (`.main-pane` có `isolation: isolate`). Sửa bằng `.main-pane:has(.sim){isolation:auto}`, khóa cuộn trang nền khi đang thi, `color-scheme: light` để checkbox/radio không bị tối ở dark mode.
- Tương phản AA: nút primary dark trước đây chỉ 4.1:1; ok/bad/warn ở light dưới 4.5:1. Đã tách token theo theme; phòng thi dùng token riêng cố định.
- Style nút chỉ áp trong island (`:where(...)`), không còn đè nút search, copy-code, theme của Starlight. Reset margin-top giữa các phần tử anh em mà Starlight thêm vào hàng flex/grid (trước đây làm lệch mode-btn, footer thi).
- Thẻ câu hỏi: vòng chữ cái, badge "Đáp án"/"Bạn chọn" (không chỉ dựa vào màu), thanh tiến độ, nút sao 44px + aria-label, giải thích có badge Đúng/Sai.
- Phòng thi: Mark for Review dạng nút 44px, pill đỏ khi sắp hết giờ, chú giải lưới review, aria-label từng ô, modal End Exam có tiêu đề/mô tả, focus mặc định vào "Không".
- Score report (cả trong Quiz): khối verdict PASS/FAIL, thanh % theo chủ đề, bảng bọc cuộn ngang.
- Today card, roadmap: chip link, badge "Đã xong" thay cho gạch ngang + opacity, `scroll-margin-top`/`:target` cho anchor `#ngay-N`, ô checkbox 44px. Đăng nhập: input full width, ô mã giãn chữ, trạng thái busy, `role=status`.
- Mobile < 640px và `prefers-reduced-motion` đã có. Đã kiểm tra bằng ảnh chụp headless Chrome: light/dark, 1280px và 390px, setup, câu hỏi, thi, review, modal, report.

**Kiểm tra:** `npm test` (5/5), `npx tsc --noEmit` (0 lỗi), `npm run build` (OK), đã chạy `graphify update .`.

**Việc cho Dev (đợt 2)**
1. Modal End Exam: bẫy focus, Esc = "Không", trả focus về nút End Exam khi đóng.
2. Phím tắt phòng thi: N/P câu sau/trước, M đánh dấu, A–E chọn đáp án (ghi chú phím ở intro).
3. Khi chuyển câu (thi và luyện), cuộn `.sim-body` lên đầu và đưa focus vào đề (hiện giữ vị trí cuộn cũ).
4. `Quiz.tsx` dùng `confirm('Nộp bài?')`: thay bằng modal giống ExamSim. Nhánh `mode==='exam'` trong Quiz gần như không chạy (đã chuyển sang ExamSim), nên cân nhắc xóa.
5. Thông báo AuthGate dùng chung class `.hint` (vàng) cho cả lỗi lẫn thành công; nên tách trạng thái lỗi/ok để tô màu đúng.
6. Đề câu hỏi có SQL dính dòng (ví dụ `DUE_AMOUNTFROM`): lỗi parse dump, chuyển cho người làm question-bank.
