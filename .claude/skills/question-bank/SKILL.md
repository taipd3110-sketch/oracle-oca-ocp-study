---
name: question-bank
description: How the exam question banks are parsed, merged, flagged and stored; use when changing parsers, re-running extraction or reviewing questions.
---
# Ngân hàng câu hỏi

- Nguồn gốc nằm ngoài repo (`/mnt/project-files/Oracle/...`, chỉ đọc). Văn bản trích xuất tạm ở `raw/` (gitignored).
- `scripts/parse-dumps/build_banks.sh [oracle_dir]` (mặc định `/mnt/project-files/Oracle`) chạy toàn bộ: pdftotext / soffice → `raw/text/` → `parse.py` → `merge.py` → `public/dump/<exam>.json` (1z0-082, 083, 061, 062, 071, 053).
- `parse.py <exam> <source>[!] files…`: `!` = chỉ nhận dòng bắt đầu câu hỏi có tiền tố (NO., Q, QUESTION, Question #).
- `merge.py out in1 in2…`: nguồn đầu thắng (đặt nguồn có giải thích trước), gộp trùng bằng so khớp ≥ 0.85, ghi `altAnswers` và cờ `answer-conflict` khi đáp án khác nhau, gán `topic` theo regex.
- Cờ: `no-answer`, `answer-count-mismatch`, `answer-not-in-options`, `few-options`, `possible-missing-exhibit`, `answer-conflict`.
- Schema một câu: `{id, exam, sources[{source,num}], stem, options[{key,text}], answer[], multi, explanation, flags[], topic, altAnswers?, note?, noteBy? ('ai'|'human'), reviewed?}`. `note` = giải thích tiếng Việt (UI hiện trước giải thích nguồn, badge "AI" khi `noteBy: 'ai'`, "Đã rà soát" khi `reviewed: true`).
- Câu hỏi CHỈ nằm trong Supabase (bảng `question_banks`, RLS `is_allowed()`), nhập qua trang `luyen-thi/admin`; `public/dump/` chỉ dùng chạy local (gitignored, bị integration `strip-dump` xoá khỏi `dist/`, CI kiểm tra). Không import JSON này vào component hay trang công khai.
- Khi DBA rà soát: sửa `answer`, thêm `note` (giải thích tiếng Việt, ghi "AI" nếu do AI viết), đặt `reviewed: true`, bỏ cờ đã xử lý. Lưu vào `scripts/parse-dumps/overrides/<exam>.json` dạng `{id: {answer?, note?, noteBy?, reviewed?, topic?}}` (xem `overrides/README.md`); `merge.py` tự áp file này nếu có, để chạy lại pipeline không mất.
