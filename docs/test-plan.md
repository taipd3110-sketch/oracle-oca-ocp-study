# Kế hoạch kiểm thử (Test plan)

Người viết: Tester · Task T-01 · Ngày: 2026-12-05.
Nguồn: `docs/requirements.md` (FR/NFR), `docs/user-flows.md` (L1-L6), `docs/design-detail.md` (SYNC-xx), `docs/security-review.md` (SEC/RLS/AUTH), `docs/test-report.md` (T-02), `docs/board.md`, báo cáo `docs/reports/d-*.md`.
Kết quả chạy thực tế ghi vào `docs/test-report.md`.

## 1. Phạm vi

Trong phạm vi:
- Trang tĩnh Astro/Starlight: lộ trình 30 ngày, bài học OCA/OCP, lab, sổ tay lệnh, mô hình triển khai, tuning, thuật ngữ, tìm kiếm.
- React islands: `TodayCard`, `RoadmapTracker`, `AuthGate`, `Quiz` (luyện tập, câu sai, đánh dấu, tổng kết phiên), `ExamSim` (thi mô phỏng), `AdminImport`.
- Logic thuần: `quiz-logic.ts`, `sync.ts`, `exam-state.ts`, `session-summary.ts`, `banks.ts`, `validate-bank.ts`, `topic-lessons.ts`.
- Supabase: Auth OTP, RLS `is_allowed()`, bảng `allowed_emails`, `question_banks`, `progress`.
- Build/CI: build có và không có `BASE_PATH`, guard dump trong `dist/`, `tsc --noEmit`.
- Độ chính xác ngân hàng câu hỏi (lấy mẫu, T-04).

Ngoài phạm vi: độ đúng chuyên môn của từng bài học (DBA agent tự soát), hiệu năng tải nặng, nhiều người dùng, trình duyệt cũ (chỉ Chromium/Firefox/Safari bản hiện hành), ứng dụng di động gốc, cấu hình Dashboard Supabase (owner làm, Tester chỉ xác minh kết quả).

## 2. Cấp độ kiểm thử

| Cấp | Công cụ | Trạng thái | Lệnh |
| --- | --- | --- | --- |
| Unit | Vitest, 8 file `*.test.ts` trong `src/components`, `src/data` | Đã có, 38 test pass (D-09) | `npm test` |
| Kiểu | TypeScript strict | Đã có (CI) | `npx tsc --noEmit` |
| Build | Astro build, 2 cấu hình base | Đã có | `npm run build`; `BASE_PATH=/oracle-oca-ocp-study/ npm run build` |
| Link | `tests/check-links.mjs` (href/src nội bộ, anchor, thiếu base, slug `roadmap.ts`) | Đã có (T-02), còn BUG-T02-01 favicon (D-18 đang sửa) | `node tests/check-links.mjs dist <base>` |
| Guard bảo mật | Script quét `dist/` và `git ls-files` | Một phần trong `deploy.yml`; Tester chạy lại local | xem SEC-01..05 |
| E2E | Playwright (Chromium) trên `astro preview` | Kế hoạch: T-03 | `npx playwright test` |
| Thủ công | Trình duyệt thật + Supabase free | Khi có project Supabase (P-02) | checklist mục 4 |
| Dữ liệu | So 20 câu ngẫu nhiên `public/dump/1z0-082.json`, `1z0-083.json` với `raw/` | Kế hoạch: T-04 | script local, không commit dữ liệu |

## 3. Môi trường

| Mã | Môi trường | Cấu hình | Dùng cho |
| --- | --- | --- | --- |
| ENV-L1 | Local dev `npm run dev` (localhost:4321), không có `PUBLIC_SUPABASE_*` | `supabase = null` → AuthGate bỏ qua đăng nhập, bank đọc `public/dump/` | Thủ công nhanh, phát triển |
| ENV-L2 | Local `npm run build && npm run preview`, base `/` và `/oracle-oca-ocp-study/` | Không Supabase; `strip-dump` đã xoá `dist/dump/` nên bank phải được cấp bằng `page.route()` (fixture) | Unit, link, E2E T-03 |
| ENV-GH | GitHub Pages `https://taipd3110-sketch.github.io/oracle-oca-ocp-study/` | Build CI có biến Supabase thật | Smoke sau deploy, base path, auth thật |
| ENV-SB | Supabase free (project của Tai) | Đã chạy `schema.sql`, allowlist có email Tai, Confirm email ON, template có `{{ .Token }}`, Redirect URL gồm base path và localhost | Auth, RLS, đồng bộ, admin |

Thiết bị: laptop (Chromium + Firefox), điện thoại (Safari/Chrome mobile) cho luyện tập; thi mô phỏng ưu tiên màn hình lớn (NFR-5).
Dữ liệu E2E: fixture tổng hợp nhỏ (câu hỏi tự viết, không chép dump) đặt trong `tests/e2e/fixtures/`, để CI chạy được mà không có dump (FR-2.5).

## 4. Test case

Cột "Cách": U = unit, E2E = Playwright T-03, S = script, M = thủ công, D = dữ liệu. Ưu tiên: P1 (chặn release), P2 (nên có), P3.

### 4.1 Lộ trình, RoadmapTracker, TodayCard (FR-1, L1)

| ID | Kiểm tra | Mong đợi | Ưu tiên | Cách |
| --- | --- | --- | --- | --- |
| RM-01 | Mở trang chủ khi chưa có tiến độ | TodayCard hiện Ngày 1, tiêu đề, trọng tâm, vòng 0/30 | P1 | E2E |
| RM-02 | Bấm "Mở ngày N →" | Sang trang lộ trình, cuộn tới `#ngay-N` | P1 | E2E |
| RM-03 | Lộ trình hiện 30 ngày, 2 chặng OCA (1-14), OCP (15-30), mỗi ngày có link bài/lab/luyện câu (trừ ngày 30) | Đúng số ngày, đúng chặng | P2 | E2E |
| RM-04 | Tích ngày 1, tải lại trang | Ô vẫn tích, thanh tiến độ 1/30 (localStorage `oracle-study-progress-v1`) | P1 | E2E |
| RM-05 | Sau khi tích ngày 1, mở trang chủ | TodayCard chuyển sang Ngày 2, vòng 1/30 | P1 | E2E |
| RM-06 | Bỏ tích ngày 1 | Ngày 1 trở lại chưa xong, TodayCard về Ngày 1 | P2 | E2E |
| RM-07 | Link 📝 luyện câu của ngày (ví dụ ngày 3) | `/luyen-thi/?exam=&topic=&mode=` mở với mã thi/chủ đề/chế độ chọn sẵn | P1 | E2E |
| RM-08 | Link ngày 13/27/28 (thi mô phỏng), ngày 14/29 (câu sai) | Chế độ tương ứng được chọn sẵn | P2 | E2E |
| RM-09 | Tích đủ 30 ngày | Thanh 30/30, TodayCard báo hoàn thành (không lỗi) | P3 | E2E |
| RM-10 | Mở trang chủ/lộ trình ở máy thứ 2 đã đăng nhập | Tiến độ được kéo từ server (D-03, US-54) | P1 | M (ENV-SB) |

### 4.2 Bài học, điều hướng, base path (FR-2)

| ID | Kiểm tra | Mong đợi | Ưu tiên | Cách |
| --- | --- | --- | --- | --- |
| NV-01 | Mọi link nội bộ trong `dist/` (build base `/`) | 0 link hỏng | P1 | S (check-links) |
| NV-02 | Như NV-01 với `BASE_PATH=/oracle-oca-ocp-study/` | 0 link hỏng, 0 link thiếu tiền tố base | P1 | S |
| NV-03 | Mỗi slug bài học/lab trong `src/data/roadmap.ts` có trang | 47/47 có trang | P1 | S |
| NV-04 | Favicon (BUG-T02-01) | Tải được, không 404 | P3 | S |
| NV-05 | Sidebar và link trong React (`url()`) dưới base path | Không trỏ về gốc domain | P1 | E2E (base dự án) |
| NV-06 | Tìm kiếm Pagefind một thuật ngữ (ví dụ "RMAN") | Có kết quả, link mở đúng trang dưới base | P2 | E2E |
| NV-07 | Nút copy ở sổ tay lệnh | Nội dung lệnh vào clipboard | P3 | M |
| NV-08 | Trang học tập công khai mở được khi chưa đăng nhập | Không có form đăng nhập | P1 | E2E |
| NV-09 | Bàn phím + aria: Tab qua menu, form, nút; tương phản AA | Không bẫy focus, có nhãn | P2 | M |
| NV-10 | Hiển thị điện thoại (360 px): trang chủ, bài học, luyện tập | Không tràn ngang | P2 | M |

### 4.3 Luyện tập Quiz và tổng kết phiên (FR-3, FR-5, L2, L4)

| ID | Kiểm tra | Mong đợi | Ưu tiên | Cách |
| --- | --- | --- | --- | --- |
| PR-01 | Màn chọn: 6 mã thi, chế độ, chủ đề kèm số câu | Số câu khớp fixture | P1 | E2E |
| PR-02 | Bắt đầu luyện tập, chọn đúng, bấm "Kiểm tra" | Đáp án xanh, "Bạn trả lời đúng", giải thích, nguồn | P1 | E2E |
| PR-03 | Chọn sai rồi "Kiểm tra" | Đáp án chọn đỏ, đáp án đúng xanh; câu vào danh sách "Câu sai" | P1 | E2E |
| PR-04 | Câu nhiều đáp án | Gợi ý "Chọn N đáp án"; chấm đúng khi đủ và đúng tập | P1 | U + E2E |
| PR-05 | Câu có cờ nghi ngờ | Cảnh báo ⚠ và đáp án nguồn khác; tùy chọn "Bỏ qua câu đáng ngờ" loại câu đó | P2 | E2E |
| PR-06 | Câu có `note` | Giải thích tiếng Việt có nhãn "AI"; câu `reviewed` có "Đã rà soát" (D-08) | P2 | E2E |
| PR-07 | Gắn sao ☆/★ | Chế độ "Đánh dấu (M)" tăng; bỏ sao thì giảm | P2 | E2E |
| PR-08 | Chế độ "Câu sai (N)": trả lời đúng một câu | Câu rời danh sách, N giảm | P1 | U + E2E |
| PR-09 | Bộ lọc không còn câu (N = 0) | "Không có câu nào cho lựa chọn này" + "Quay lại" | P3 | E2E |
| PR-10 | "Kết thúc phiên" giữa chừng và "Kết thúc" ở câu cuối | Thẻ tổng kết: Đúng X/Y (Z%), bảng chủ đề, danh sách câu sai, câu chưa làm tách riêng (D-09) | P1 | U + E2E |
| PR-11 | Tổng kết: "Luyện lại các câu sai của phiên", "Về màn hình chọn" | Phiên mới chỉ gồm câu sai; về đúng màn chọn | P2 | E2E |
| PR-12 | Không tải được bank (network) | Thông báo tiếng Việt + nút "Thử lại" (D-10) | P2 | U + E2E (route 500) |
| PR-13 | Bank chưa nhập (0 row) | Thông báo "chưa nhập" + link trang nhập | P3 | U |
| PR-14 | Câu hỏi giữ tiếng Anh, render dạng text (không HTML) | Chuỗi `<b>` trong fixture hiện nguyên văn | P2 | E2E |

### 4.4 Thi mô phỏng ExamSim (FR-4, L3)

| ID | Kiểm tra | Mong đợi | Ưu tiên | Cách |
| --- | --- | --- | --- | --- |
| EX-01 | Chọn "Thi mô phỏng" | Hiện số câu · phút · % đạt theo `exams.ts` (082: 72 câu, 90 phút, 60%) | P1 | E2E |
| EX-02 | Màn giới thiệu, "Bắt đầu thi" / "Hủy" | Vào màn thi / về màn chọn | P1 | E2E |
| EX-03 | Đề tạo bởi `buildExam` | Đủ số câu (hoặc bằng số câu có đáp án nếu ít hơn), phân bổ theo chủ đề (D-06), không trùng | P1 | U |
| EX-04 | Thanh trên | "Time Remaining h:mm:ss" giảm dần; "Question N of M" | P1 | E2E (clock giả) |
| EX-05 | Còn < 10 phút | Đồng hồ đổi màu đỏ | P3 | E2E (clock giả) |
| EX-06 | Hết giờ | Tự nộp, sang Score Report | P1 | U + E2E (clock giả) |
| EX-07 | Trong lúc thi | Không hiện đáp án/giải thích | P1 | E2E |
| EX-08 | Radio/checkbox; chọn sai số lượng ở câu nhiều đáp án | Có cảnh báo số lượng | P2 | E2E |
| EX-09 | Mark for Review ở câu 2, Previous/Next | Câu 2 có ⚑ trong Review Screen | P1 | E2E |
| EX-10 | Review Screen: Review All / Marked / Incomplete | Lọc đúng; bấm số câu quay lại câu đó | P1 | E2E |
| EX-11 | End Exam với câu chưa trả lời | Hộp xác nhận "Còn X câu chưa trả lời"; "Không"/Esc đóng và trả focus; "Có, kết thúc" nộp (D-13) | P1 | E2E |
| EX-12 | Phím tắt N/P/M/R/A-H; bỏ qua khi có Ctrl/Alt/Meta | Hoạt động như nút (D-13) | P3 | E2E |
| EX-13 | Tải lại trang giữa bài thi | Màn chọn hiện "Tiếp tục bài thi đang làm (còn m:ss)"; tiếp tục giữ đáp án, ⚑, vị trí câu, thời gian theo `end` (key `oca-exam-sim`, D-05) | P1 | U + E2E |
| EX-14 | Tải lại sau khi đã hết giờ | Vào thẳng Score Report | P2 | U + E2E (clock giả) |
| EX-15 | "Bỏ bài thi này" / nộp bài / thoát | Key `oca-exam-sim` bị xoá, không còn nút tiếp tục | P2 | E2E |
| EX-16 | Score Report | PASS/FAIL đúng ngưỡng, %, số câu đúng, điểm đạt; bảng chủ đề yếu nhất trước; chi tiết từng câu có đáp án chọn/đúng/giải thích | P1 | U + E2E |
| EX-17 | Score Report: "Ôn các câu sai của bài này", link "Học lại" chủ đề dưới điểm đạt | Phiên luyện gồm câu sai/bỏ trống; link trỏ bài học đúng, có base (D-07) | P2 | U + E2E |
| EX-18 | Sau nộp bài | Câu sai vào "Câu sai"; lịch sử 5 lần gần nhất với ✅/❌ ở màn chọn | P2 | E2E |

### 4.5 Đăng nhập OTP, allowlist (FR-6.1-6.3, L5)

| ID | Kiểm tra | Mong đợi | Ưu tiên | Cách |
| --- | --- | --- | --- | --- |
| AU-01 | Mở `/luyen-thi/` khi chưa đăng nhập (có Supabase) | Form "Đăng nhập để luyện đề", không tải bank | P1 | M (ENV-SB) |
| AU-02 | Nhập email trong allowlist, "Gửi mã đăng nhập" | Nhận email có mã OTP (`{{ .Token }}`) và link | P1 | M |
| AU-03 | Nhập mã đúng | Dòng "Đăng nhập: email · Đăng xuất", nội dung hiện | P1 | M |
| AU-04 | Mã sai/hết hạn | "Mã không đúng hoặc đã hết hạn" | P2 | M |
| AU-05 | Bấm link trong email (cùng trình duyệt) | Quay về đúng trang dưới base path, tự đăng nhập (AUTH-02) | P1 | M (ENV-GH) |
| AU-06 | Tải lại / mở lại trình duyệt | Phiên còn, không phải đăng nhập lại | P2 | M |
| AU-07 | Đăng xuất | Về form đăng nhập | P2 | M |
| AU-08 | Email chưa có tài khoản khi `PUBLIC_ALLOW_SIGNUP` ≠ `true` | Không tạo user, báo lỗi rõ (AUTH-04) | P2 | M |
| AU-09 | Email đã có user nhưng không trong allowlist | Thông báo "email … chưa được cấp quyền" (D-10), không thấy câu hỏi | P1 | U + M |
| AU-10 | Supabase lỗi gửi mail (rate limit) | "Lỗi: …" hiển thị, không treo | P3 | M |
| AU-11 | Build production thiếu biến Supabase | CI dừng (D-14); không có bản deploy bỏ qua AuthGate | P1 | S (đọc `deploy.yml`) |

### 4.6 Đồng bộ tiến độ (FR-6.4-6.6, NFR-7)

| ID | Kiểm tra | Mong đợi | Ưu tiên | Cách |
| --- | --- | --- | --- | --- |
| SY-01 | `mergeProgress`: hợp tập hợp, max bộ đếm, lịch sử thi khử trùng theo thời điểm | Đúng theo design-detail §2.2 | P1 | U |
| SY-02 | Bỏ sao / bỏ tích ngày / gỡ câu sai ở máy A, sync máy B | Không bị "hồi sinh" (SYNC-01, D-03) | P1 | U + M |
| SY-03 | Máy B có local cũ mở Lộ trình lần đầu | Pull trước rồi mới push, không ghi đè server (SYNC-02) | P1 | U + M |
| SY-04 | Trả lời rồi đóng tab ngay (< 1,5 s) | Tiến độ vẫn lên server nhờ flush khi rời trang (SYNC-03, D-04) | P2 | M |
| SY-05 | Upsert lỗi (mất mạng, RLS 42501) | Trạng thái báo lỗi đồng bộ, không báo "đã đồng bộ" (SYNC-04) | P2 | U + M |
| SY-06 | Mất mạng khi luyện | Tiến độ vẫn lưu local; có mạng lại thì đồng bộ | P2 | M |
| SY-07 | **Known issue SYNC-07 (D-17, chưa sửa):** trả lời câu trước khi `syncProgress()` lần đầu ở trang luyện đề xong | Mong đợi: câu vừa trả lời không bị ghi đè. Hiện tại: có thể mất 1 vài thao tác. Ghi là FAIL đã biết, kiểm lại sau D-17 | P2 | M (mạng chậm) |
| SY-08 | Progress hỏng kiểu trong localStorage (ví dụ `exams` không phải mảng) | Không crash (SYNC-08) | P3 | U |
| SY-09 | Hai máy cùng trả lời một câu | Bộ đếm lấy max (SYNC-06, chấp nhận) | P3 | U |

### 4.7 Trang nhập ngân hàng câu hỏi (FR-7, L6)

| ID | Kiểm tra | Mong đợi | Ưu tiên | Cách |
| --- | --- | --- | --- | --- |
| AD-01 | `/luyen-thi/admin/` khi chưa đăng nhập | Form đăng nhập | P1 | M |
| AD-02 | Tên file không phải mã thi | "Bỏ qua …: tên file phải là mã thi" | P2 | M |
| AD-03 | JSON hỏng | "❌ tên file: lỗi parse" | P2 | M |
| AD-04 | JSON sai schema (thiếu `id`, `options` sai kiểu, id trùng) | Từ chối, báo số câu lỗi + 3 lỗi đầu theo chỉ số/trường, không in nội dung câu (D-11) | P1 | U + M |
| AD-05 | File hợp lệ, mã thi đã có bộ cũ | Hỏi "Ghi đè bộ … (cập nhật lúc …) bằng N câu mới?"; "Bỏ qua" không ghi | P1 | M |
| AD-06 | "Ghi đè" | Nhật ký "✅ 1z0-082: N câu"; mở Luyện thi thấy bộ mới | P1 | M |
| AD-07 | Email không trong allowlist thử ghi | RLS chặn, hiện lỗi | P1 | M |

### 4.8 Bảo mật (NFR-1, security-review)

| ID | Kiểm tra | Mong đợi | Ưu tiên | Cách |
| --- | --- | --- | --- | --- |
| SEC-T01 | Build local khi có `public/dump/` (cả 2 base) | Không có `dist/dump/`, không file `1z0-*.json` trong `dist/` (SEC-01) | P1 | S |
| SEC-T02 | Quét nội dung `dist/` (HTML, JS, Pagefind) tìm `"stem"`, `"altAnswers"`, `"sources":[{"source"` và vài stem mẫu | 0 kết quả (SEC-02, SEC-04) | P1 | S |
| SEC-T03 | `git ls-files` không chứa `public/dump/`, `raw/`, `*.vce`, `.env*`; `graphify-out/graph.json` không chứa `"stem"` | 0 kết quả (SEC-03) | P1 | S |
| SEC-T04 | Nội dung `src/content` không chứa nguyên văn stem từ dump | 0 trùng chuỗi dài (script local, không commit kết quả) | P2 | S |
| SEC-T05 | Gọi REST bằng anon key, không đăng nhập: `question_banks`, `progress`, `allowed_emails` | 0 row / bị từ chối | P1 | M (ENV-SB) |
| SEC-T06 | User đã xác minh nhưng ngoài allowlist: SELECT bank, INSERT progress | 0 row; INSERT lỗi 42501 (RLS-04) | P1 | M |
| SEC-T07 | Email allowlist có chữ hoa | Vẫn khớp (RLS-03, `lower()` hai phía) | P3 | M |
| SEC-T08 | RPC `is_allowed()` bằng anon | Bị từ chối (đã revoke) | P2 | M |
| SEC-T09 | Không có `service_role` trong repo/bundle | 0 kết quả (SECRET-01) | P1 | S |
| SEC-T10 | Không có `dangerouslySetInnerHTML`, `set:html`, `innerHTML`, `eval` trong `src/` | 0 kết quả (XSS-01) | P2 | S |

### 4.9 Dữ liệu ngân hàng câu hỏi (T-04)

| ID | Kiểm tra | Mong đợi | Ưu tiên | Cách |
| --- | --- | --- | --- | --- |
| DA-01 | 20 câu ngẫu nhiên (10 từ 082, 10 từ 083): stem, lựa chọn, đáp án so với `raw/` | Khớp; sai lệch ghi bug kèm id câu (không chép nội dung vào docs) | P1 | D |
| DA-02 | Câu có cờ `answer-conflict`/`no-answer` trong mẫu | Cờ đúng với nguồn | P2 | D |
| DA-03 | `topic` của câu mẫu hợp lý với nội dung | Đúng chủ đề | P3 | D |

Tổng: 92 test case (RM 10, NV 10, PR 14, EX 18, AU 11, SY 9, AD 7, SEC 10, DA 3; thêm unit hiện có chạy bằng `npm test`).

## 5. Phạm vi tự động hoá của T-03 (E2E Playwright)

- Chạy trên ENV-L2 (`astro preview`), không Supabase (AuthGate bỏ qua); bank cấp qua `page.route('**/dump/*.json')` từ fixture tổng hợp, vì `strip-dump` xoá `dist/dump/` sau build. Chạy 2 lần: base `/` và `/oracle-oca-ocp-study/`.
- Đồng hồ: `page.clock` để tua thời gian thi (EX-04, EX-05, EX-06, EX-14).
- Case tự động hoá (42): RM-01..09; NV-05, NV-06, NV-08; PR-01..12, PR-14; EX-01, EX-02, EX-04..18.
- Ưu tiên viết trước (smoke, theo `tester.md`): RM-01, RM-04, RM-05, PR-02, PR-03, PR-10, EX-09, EX-10, EX-11, EX-13, EX-16.
- Không tự động hoá ở T-03: AU-*, SY-* phần nhiều máy, AD-*, SEC-T05..T08 (cần Supabase thật, kiểm thủ công trên ENV-SB/ENV-GH); NV-01..04, SEC-T01..04, T09, T10 đã có/sẽ có script; DA-* thuộc T-04.

## 6. Tiêu chí bắt đầu (entry)

- `npm ci` thành công; `npm test` và `npx tsc --noEmit` sạch trên nhánh cần test.
- Build được cả 2 base; các task Dev liên quan đã báo "Xong" trên `docs/board.md`.
- Fixture E2E có sẵn (cho T-03). Với case M: project Supabase đã cấu hình theo README (P-02, P-04), allowlist có email Tai và một email thử ngoài allowlist.

## 7. Tiêu chí kết thúc (exit)

- 100% unit test pass; 0 lỗi `tsc`.
- 0 link hỏng mức Trung bình trở lên (check-links, 2 base).
- Toàn bộ case P1 pass, trừ case phụ thuộc Supabase khi chưa có ENV-SB (ghi "Chưa chạy", chặn mốc deploy P-03).
- Toàn bộ SEC-T P1 pass: không có dump trong `dist/` hay git, RLS chặn anon và email ngoài allowlist. Bất kỳ lỗi bảo mật nào là chặn release.
- E2E smoke (mục 5) xanh trên cả 2 base.
- Không còn bug Cao/Nghiêm trọng mở; bug Thấp và known issue (SYNC-07/D-17, BUG-T02-01/D-18) được ghi trong `docs/test-report.md` kèm task theo dõi.
- T-04: tỷ lệ câu mẫu sai đáp án được ghi nhận; nếu > 10% báo Điều phối để rà soát pipeline.

## 8. Báo lỗi

Mỗi bug trong `docs/test-report.md`: ID (`BUG-<task>-NN`), mức độ (Nghiêm trọng/Cao/Trung bình/Thấp), bước tái hiện, mong đợi, thực tế, gợi ý file, chủ sở hữu. Không chép nội dung câu hỏi dump vào báo cáo, chỉ dùng id câu.

## 9. Rủi ro kiểm thử

- Chưa có project Supabase (P-02 chờ Tai): AU, SY nhiều máy, AD, SEC-T05..T08 chưa chạy được.
- Code đang thay đổi song song (D-12 bỏ nhánh thi cũ trong Quiz và `confirm()`, D-17, D-18): chạy lại EX-11, SY-07, NV-04 sau khi các task này xong.
- Supabase free giới hạn email/giờ: gom case AU vào một phiên, dùng OTP thay vì gửi lại nhiều lần.
