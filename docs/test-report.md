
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
