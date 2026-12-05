# ADR-0006: Progress local-first, đồng bộ bằng merge phía client

- Trạng thái: Accepted (2026-12-05), cần cải tiến ở đợt 2 (xem SYNC-01..03).

## Bối cảnh
Cần lưu tiến độ (câu sai, câu đúng, đánh dấu, lịch sử thi, ngày đã học) dùng được khi offline/chưa đăng nhập và đồng bộ giữa thiết bị khi đăng nhập. Một người dùng, vài thiết bị.

## Quyết định
- Nguồn sự thật tức thời: localStorage (`oracle-study-progress-v1`).
- Server: 1 row `progress(user_id, data jsonb)`.
- Khi mở Quiz: pull → `mergeProgress` (max counter, union set, union exam history) → lưu local → push. Mỗi thao tác: lưu local và push debounce.

## Phương án đã cân nhắc
| Phương án | Nhận xét |
| --- | --- |
| Server-only | Không dùng được offline/khi chưa cấu hình backend |
| LWW toàn bộ document theo `updated_at` | Đơn giản nhưng mất dữ liệu khi 2 thiết bị cùng làm |
| **Merge grow-only** (hiện tại) | Không mất thao tác thêm, nhưng thao tác xoá (bỏ sao, bỏ tick, gỡ khỏi câu sai) bị hồi sinh |
| Per-key LWW + tombstone (đề xuất v2) | Xử lý cả thêm và xoá; cần migrate v1 → v2 |

## Hệ quả
- Đợt 2: chuyển sang per-key LWW, push = pull-merge-push (hoặc RPC SQL atomic), flush khi `visibilitychange`, RoadmapTracker sync khi mount, báo lỗi push.
- Giữ `mergeProgress` là hàm thuần có Vitest cho mọi edge case trong design-detail §6.
