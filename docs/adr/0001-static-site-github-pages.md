# ADR-0001: Static site trên GitHub Pages, project-site base path

- Trạng thái: Accepted (2026-12-05). Phụ thuộc ADR-0005 về gói GitHub.
- Người quyết định: chủ dự án (quyết định 2), SA ghi nhận.

## Bối cảnh
Cần hosting miễn phí, không Cloudflare, dùng tên miền miễn phí. Nội dung học tập là tĩnh; phần động (đăng nhập, bank, progress) có thể chạy hoàn toàn phía client với Supabase.

## Quyết định
Build Astro ra HTML tĩnh, deploy bằng GitHub Actions (`actions/deploy-pages`) lên `https://taipd3110-sketch.github.io/oracle-oca-ocp-study/`. Không có server code của riêng mình.
Base path `/oracle-oca-ocp-study/` cấp qua env `BASE_PATH`; link trong Markdown được `src/plugins/rehype-base.mjs` thêm base, link trong React dùng `src/lib/base.ts#url()`.

## Phương án đã cân nhắc
| Phương án | Ưu | Nhược |
| --- | --- | --- |
| **GitHub Pages** (chọn) | Free, gắn với repo, HTTPS, domain `github.io` | Không có server/middleware, không set HTTP header (CSP), base path, private repo cần gói trả phí |
| Cloudflare Pages + Access | Middleware chặn route, Access OTP | Chủ dự án loại bỏ Cloudflare |
| Netlify / Vercel free | Hỗ trợ repo private miễn phí, có header/edge function | Thêm một nhà cung cấp; Vercel Hobby chỉ dùng phi thương mại |

## Hệ quả
- Mọi thứ trong `dist/` là công khai ⇒ tuyệt đối không có bank trong build (ADR-0004, guard CI).
- Không đặt được header bảo mật; nếu cần CSP dùng `<meta http-equiv>` qua Starlight `head`.
- Tác giả nội dung không dùng link tuyệt đối trong JSX của MDX (rehype không xử lý, xem design-detail §5).
