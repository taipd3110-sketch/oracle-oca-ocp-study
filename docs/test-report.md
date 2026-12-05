
## T-02 Kiểm tra link

**Công cụ:** `tests/check-links.mjs` (Node, không thêm dependency). Chạy: `npm run check:links` (mặc định `dist` base `/`), hoặc `node tests/check-links.mjs <dist> <base>`. Kiểm tra mọi `href`/`src` nội bộ trong `dist/**/*.html` (đường dẫn, `path/index.html` hoặc file), anchor `#x` và `trang/#x` (có `id="x"` ở trang đích, đã decode URI), link thiếu tiền tố base, và mọi link bài học/lab trong `src/data/roadmap.ts`. Thoát mã 1 khi có link hỏng.

**Ngày chạy:** 2026-12-05. Build vào thư mục riêng (`--outDir`) để tránh ghi đè do build song song.

| Lần chạy | Trang HTML | Link nội bộ đã kiểm tra | Link roadmap.ts | Link hỏng |
|---|---|---|---|---|
| `npm run build`, base `/` | 80 | 10 261 | 47 (đều có trang) | 80 (1 lỗi × 80 trang) |
| `BASE_PATH=/oracle-oca-ocp-study/ npm run build`, base `/oracle-oca-ocp-study/` | 80 | 10 261 | 47 (đều có trang) | 80 (1 lỗi × 80 trang) |

**Danh sách link hỏng**

| ID | Trang | Link đích | Lý do | Chủ sở hữu |
|---|---|---|---|---|
| BUG-T02-01 | Tất cả 80 trang (thẻ `<link rel="shortcut icon">` trong `<head>` của Starlight) | `/favicon.svg` (base `/`) và `/oracle-oca-ocp-study/favicon.svg` (base dự án) | File không có trong `dist/`: `public/` chỉ có `dump/`, Starlight mặc định trỏ tới `favicon.svg` | Dev |

- Mức độ: Thấp (chỉ thiếu icon tab trình duyệt, request 404 trên mọi trang). Bước tái hiện: build, mở bất kỳ trang nào, xem tab Network. Mong đợi: favicon tải được. Thực tế: 404. Gợi ý file: thêm `public/favicon.svg` hoặc đặt `favicon` trong cấu hình `starlight()` ở `astro.config.mjs`.
- Không có link hỏng nào trong nội dung bài học/lab/sổ tay (phần DBA content): 0 lỗi.
- Không có link thiếu tiền tố base khi build với `BASE_PATH`: plugin `rehype-base` và `url()` hoạt động đúng.
- Anchor `#x` / `trang/#x`: 0 lỗi.
- 47 link bài học/lab trong `src/data/roadmap.ts` đều trỏ tới trang đã build (cả hai base).
- Không có `1z0-*.json` trong `dist/` (cả hai build).
- Đã thử script bằng cách xóa một trang lab và đổi một `id` trong bản sao `dist`: script báo đúng link hỏng, anchor hỏng và link roadmap hỏng.

## T-04 Soát mẫu 20 câu

**Ngày chạy:** 2026-12-05. **Seed:** `20261205` (`random.Random`, 10 câu `1z0-082` rồi 10 câu `1z0-083`). So stem, phương án, đáp án, `multi`, cờ của `public/dump/*.json` với text trung gian `raw/text/` (theo `build_banks.sh`), đối chiếu PDF gốc khi cần. Bảng chi tiết: `docs/reports/t-04.md`.

| Kết quả | Số câu |
|---|---|
| OK | 11 |
| Nhẹ (xuống dòng cứng giữa câu trong stem) | 7 |
| Sai | 2 |

- Đáp án và `multi` khớp nguồn 20/20; không có lỗi tách phương án hay lẫn Explanation.

| ID | Mức | Câu | Mô tả | Chủ | Gợi ý file |
|---|---|---|---|---|---|
| BUG-T04-01 | Trung bình | 1z0-082-34be438069 (oca-145q#97) | Exhibit là ảnh trong PDF gốc, bị mất; không có cờ `possible-missing-exhibit` ("You execute this command:" không nằm trong danh sách từ khóa). | Dev | `scripts/parse-dumps/parse.py` `finalize()`: regex cờ exhibit |
| BUG-T04-02 | Trung bình | 1z0-082-a4d615aed7 (oca-145q#101) | Như trên ("Examine these parameters:"); bị bỏ qua do điều kiện `len(stem) < 160`. | Dev | Cùng chỗ: nới điều kiện độ dài, hoặc dò ≥3 dòng trống trong stem |

- Tái hiện: mở 2 câu trên ở trang luyện tập. Mong đợi: có exhibit hoặc cờ cảnh báo. Thực tế: stem thiếu dữ kiện, `flags: []`. Ước lượng khoảng 18 câu oca-145q cùng lỗi (danh sách trong báo cáo chi tiết).
- Ghi chú: stem giữ `\n` ở chỗ PDF tự xuống dòng (nên nối bằng dấu cách như `join_cont()`); cặp `1z0-083-8a54dee4fc` / `-2` là cùng một câu chưa được gộp (thứ tự phương án khác, lỗi chính tả 1 ký tự ở nguồn).

## T-03a E2E

**Ngày chạy:** 2026-12-05. `npm run test:e2e` (Playwright 1.65, Chromium, không Supabase), build riêng vào `/tmp/e2e-dist-root` và `/tmp/e2e-dist-base`, chạy cả base `/` và `/oracle-oca-ocp-study/`. Chi tiết: `docs/reports/t-03a.md`.

- 36/36 đạt (18 case × 2 base; trong đó 2 là `test.fail` ghi nhận BUG-T03-01). Phủ RM-01..07 (RM-07 phần link), RM-09, NV-05, NV-08, điều hướng sidebar tới bài học/lab/sổ tay lệnh/mô hình/tuning, trang 404. `npm test` không lấy file E2E (41/41).
- `npx playwright install chromium` bị proxy chặn; dùng Chromium có sẵn ở `/opt/pw-browsers` (hoặc `PW_CHROMIUM_PATH`).

| ID | Mức | Mô tả | Chủ | Gợi ý file |
|---|---|---|---|---|
| BUG-T03-01 | Thấp | Tích đủ 30/30, TodayCard vẫn hiện "Ngày 30" và "Mở ngày 30 →", không báo hoàn thành (RM-09) | Dev | `src/components/TodayCard.tsx` |
