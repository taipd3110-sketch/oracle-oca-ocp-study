# ADR-0005: Repo private nhưng hosting bằng GitHub Pages miễn phí

- Trạng thái: **Proposed, cần chủ dự án chọn phương án.**

## Bối cảnh
Quyết định 2 (GitHub Pages, free) và quyết định 8 (repo private) mâu thuẫn: GitHub Pages cho repository **private** chỉ có ở GitHub Pro, Team, Enterprise Cloud/Server. Với gói GitHub Free, Pages chỉ dùng được cho repo public; workflow `deploy.yml` sẽ fail ở bước enable/deploy Pages. Kể cả với Pro, site Pages vẫn công khai trên Internet (chỉ Enterprise Cloud có Pages riêng tư); nghĩa là repo private không làm site kín hơn.

Repo không chứa bank (gitignored + guard CI), nên nội dung repo ≈ nội dung site công khai + script + docs.

## Phương án
| # | Phương án | Chi phí | Ưu | Nhược |
| --- | --- | --- | --- | --- |
| A | Chuyển repo sang **public** | 0 | Đơn giản nhất, workflow hiện tại chạy ngay | Lộ script parse, docs, lịch sử commit; mọi sai sót commit bank sẽ công khai ngay (cần guard pre-commit chặt hơn) |
| B | Giữ private, nâng **GitHub Pro** | ~4 USD/tháng | Không đổi gì trong code/URL | Trái tiêu chí “free” |
| C | Repo nguồn private + repo **public chỉ chứa build** (ví dụ `oracle-study-site`), CI push `dist/` sang đó (deploy key hoặc fine-grained PAT, `peaceiris/actions-gh-pages` với `external_repository`) | 0 | Nguồn kín, chi phí 0 | URL đổi thành `.../<tên-repo-public>/` ⇒ đổi `BASE_PATH`, Supabase redirect URLs; thêm secret; guard bank càng quan trọng vì repo public lưu lịch sử mọi bản build |
| D | Giữ private, hosting **Netlify/Vercel free** (domain `*.netlify.app` / `*.vercel.app`) | 0 | Hỗ trợ repo private miễn phí, có header (CSP) | Đổi hướng quyết định 2; Vercel Hobby giới hạn phi thương mại |

## Khuyến nghị của SA
Phương án **C** nếu chủ dự án muốn giữ private và 0 đồng; phương án **A** nếu chấp nhận public (bank vẫn an toàn nhờ Supabase). Trong mọi phương án, giữ guard CI và thêm pre-commit/CI check `git ls-files` không chứa `public/dump`, `raw/`.

## Hệ quả khi chọn C
- Thêm job deploy: build với `BASE_PATH=/<public-repo>/`, push `dist/` lên nhánh `gh-pages` của repo public, bật Pages từ nhánh đó.
- Cập nhật `docs/decisions.md`, README, Supabase Site URL/Redirect URLs.
