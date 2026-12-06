---
name: oracle-lesson
description: Format and rules for writing a Vietnamese Oracle DBA lesson, architecture page, tuning page or command cheat-sheet in src/content/docs.
---
# Viết bài học Oracle (OCA/OCP 19c)

Áp dụng cho `src/content/docs/lessons/**`, `architectures/**`, `tuning/**`, `commands/**`, `glossary.md`.

## Quy tắc chung
- Viết tiếng Việt có dấu; giữ thuật ngữ kỹ thuật tiếng Anh (instance, redo, checkpoint…), lần đầu xuất hiện giải thích ngắn.
- Đối tượng: người đã biết SQL cơ bản, đang ôn OCA/OCP 19c, có sẵn máy lab.
- Chính xác theo Oracle Database 19c. Khi 12c khác 19c, ghi rõ trong mục "Khác biệt 12c → 19c".
- Mọi câu lệnh phải chạy được trên 19c; dùng khối ```sql hoặc ```bash có tiêu đề `title="..."` khi hữu ích.
- KHÔNG chép câu hỏi dump vào bài học (phần học tập là công khai, dump thuộc NDA). Có thể diễn đạt lại kiến thức mà câu hỏi kiểm tra.
- Không bịa tên view, tham số, cú pháp. Không chắc thì ghi "cần kiểm tra" thay vì đoán.
- Link tham khảo: docs.oracle.com/en/database/oracle/oracle-database/19/ (Concepts, Admin Guide, Backup and Recovery User's Guide, Performance Tuning Guide, Multitenant Admin Guide, Net Services Admin Guide, Security Guide, Utilities).
- Dùng component Starlight khi cần: `import { Aside, Tabs, TabItem, Steps } from '@astrojs/starlight/components';` (file phải là .mdx).
- Sơ đồ: dùng component `Mermaid` để vẽ mô hình trực quan. Import `import Mermaid from '<đường dẫn tương đối>/src/components/Mermaid.astro';` rồi `<Mermaid caption="..." code={\`flowchart TB ...\`} />`. Xuống dòng trong nhãn dùng `<br/>` (KHÔNG dùng `\n`). File phải là .mdx. Bảng/khối ASCII chỉ dùng khi sơ đồ quá đơn giản.

## Frontmatter
```yaml
---
title: "Ngày N · Tên bài"            # bài trong roadmap; trang khác: tên ngắn
description: Một câu nêu bài học giúp làm được gì.
sidebar:
  order: N
---
```

## Cấu trúc bài học (lessons)
1. **Mục tiêu**: 3-5 gạch đầu dòng "Sau bài này bạn…".
2. **Khái niệm chính**: mỗi khái niệm một tiểu mục `###`, có định nghĩa 1-2 câu, rồi giải thích cách hoạt động.
3. **Sơ đồ / bảng so sánh** nếu chủ đề có cấu trúc.
4. **Lệnh và view thường dùng**: bảng `Mục đích | Lệnh/View`, sau đó ví dụ có output mẫu rút gọn.
5. **Điểm hay ra thi**: 5-10 gạch đầu dòng, mỗi ý là một sự thật dễ bị bẫy (ví dụ "SHUTDOWN TRANSACTIONAL chờ transaction kết thúc nhưng không cho transaction mới").
6. **Khác biệt 12c → 19c** (bỏ qua nếu không có).
7. **Tự kiểm tra**: 5 câu hỏi tự viết (không lấy từ dump), đáp án trong `<details><summary>Đáp án</summary>…</details>`.
8. **Liên kết**: lab tương ứng (`/labs/<slug>/`), luyện câu hỏi (`/luyen-thi/?exam=1z0-082&topic=<topic>`), tài liệu Oracle.

Độ dài mục tiêu: 1.200-2.500 từ mỗi bài học.

## Trang sổ tay lệnh (commands)
- Nhóm theo việc cần làm ("Tìm session đang block", "Xem dung lượng tablespace"), mỗi việc: 1 câu mô tả + khối lệnh + cột cần chú ý.
- Lấy nguồn từ `raw/sources/1.Monitor DB_Daily.sql`, `raw/sources/Cau lenh 12c.txt` khi có; làm sạch, bỏ tên user/máy nội bộ.

## Trang mô hình (architectures) và tuning
- Mở đầu: định nghĩa + khi nào dùng; rồi kiến trúc thành phần; rồi hướng dẫn cài đặt từng bước (`<Steps>`), yêu cầu phần cứng/OS, kiểm tra sau cài, lỗi thường gặp, lệnh vận hành.
