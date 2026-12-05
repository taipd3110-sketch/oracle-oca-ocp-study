# Overrides (sửa tay câu hỏi, giữ lại khi chạy lại pipeline)

File `<exam>.json` (vd `1z0-082.json`) trong thư mục này được `merge.py` áp sau khi gộp và gán topic, trước khi ghi `public/dump/<exam>.json`. `<exam>` là trường `exam` của câu hỏi.

```json
{
  "<id>": {
    "answer": ["A", "C"],
    "note": "Giải thích tiếng Việt…",
    "noteBy": "ai",
    "reviewed": true,
    "topic": "multitenant"
  }
}
```

- Mọi trường đều tùy chọn; chỉ trường có mặt mới ghi đè. `noteBy`: `"ai"` | `"human"` (UI hiện badge "AI" khi là `"ai"`, "Đã rà soát" khi `reviewed: true`).
- Id không tồn tại trong bank bị bỏ qua và in cảnh báo `WARN override: unknown id …`.
- Không ghi đè `flags`; khi đã xử lý xong thì sửa đáp án/ghi chú và đặt `reviewed: true`.
