# ADR-0004: Question pipeline offline; bank không bao giờ nằm trong git hoặc build công khai

- Trạng thái: Accepted (2026-12-05).

## Bối cảnh
Nguồn câu hỏi là các file dump (PDF/VCE/DOC) nằm ngoài repo, chỉ đọc. Câu trùng giữa nguồn, đáp án mâu thuẫn, thiếu hình. Nội dung có vấn đề bản quyền nên không được công khai.

## Quyết định
1. Chạy offline trên máy owner: pdftotext/soffice → `raw/` (gitignored) → `scripts/parse-dumps/parse.py` → `merge.py` (dedupe ≥ 0.85, `altAnswers`, flags, topic regex) → `public/dump/<exam>.json` (gitignored).
2. Owner upload JSON qua trang `/luyen-thi/admin/` (AdminImport) vào bảng `question_banks` (RLS).
3. Bản production chỉ đọc bank từ Supabase. `public/dump/` chỉ phục vụ `npm run dev` khi chưa cấu hình Supabase.
4. Hiệu chỉnh của DBA (đáp án, `note` tiếng Việt gắn nhãn AI, `reviewed`) lưu ở `scripts/parse-dumps/overrides/<exam>.json` để chạy lại không mất. Lưu ý: file overrides chứa trích đoạn câu hỏi/đáp án ⇒ cũng phải gitignored hoặc chỉ chứa id + note (cần quyết định, xem security-review T1).
5. Guard: `.gitignore`, `.graphifyignore`, bước CI kiểm `dist/`.

## Hệ quả
- Vì `public/` được Astro copy nguyên vào `dist/`, **build local luôn chứa bank** (đã kiểm chứng: `dist/dump/*.json`). Không bao giờ deploy `dist/` từ máy local; Dev nên chuyển dữ liệu dev ra ngoài `public/` hoặc xoá `dist/dump` trong hook `astro:build:done` (SEC-01).
- Skill `question-bank` nhắc `build_banks.sh` và thư mục `overrides/` nhưng hiện chưa tồn tại; mô tả bảo vệ bằng “middleware Cloudflare Access” đã lỗi thời (DOC-01).
- `id` câu hỏi phải ổn định qua các lần chạy để giữ progress.
- Type `Question` và UI chưa hỗ trợ `note`/`reviewed` (MODEL-01).
