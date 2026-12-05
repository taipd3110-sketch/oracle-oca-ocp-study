# ADR-0003: Astro + Starlight cho nội dung, React islands cho phần tương tác

- Trạng thái: Accepted (2026-12-05).

## Bối cảnh
Phần lớn là tài liệu tiếng Việt (bài học, lab, sổ tay) cần sidebar, tìm kiếm, code block có nút copy, dark mode. Một số màn hình cần tương tác phong phú (quiz, thi mô phỏng, đăng nhập).

## Quyết định
- Astro 7 + Starlight 0.43: Markdown/MDX trong `src/content/docs`, sidebar khai báo trong `astro.config.mjs`, Pagefind search, Expressive Code.
- React 19 islands với `client:only="react"` cho mọi component đụng tới localStorage/Supabase (không SSR ⇒ không lộ dữ liệu vào HTML, không lỗi hydration).
- Logic thuần tách ra `quiz-logic.ts`/`sync.ts` để test bằng Vitest.

## Phương án đã cân nhắc
| Phương án | Lý do không chọn |
| --- | --- |
| Docusaurus | React toàn trang, bundle lớn hơn; Starlight nhẹ, gần nhu cầu hơn |
| VitePress | Vue; đội agent đã quen React |
| SPA thuần (Vite + React Router) | Mất SEO/tốc độ cho phần nội dung, phải tự làm sidebar/search |

## Hệ quả
- `client:only` nghĩa là trang luyện thi hiển thị trống tới khi JS tải xong (chấp nhận được).
- Pagefind chỉ index HTML tĩnh ⇒ nội dung bank (tải runtime) không bao giờ vào search index. Đây là thuộc tính an toàn cần giữ: không render câu hỏi trong `.astro`/MDX lúc build.
- Theme tuỳ biến qua `src/styles/theme.css` (UI/UX phụ trách).
