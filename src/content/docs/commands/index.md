---
title: Tổng quan sổ tay lệnh
description: Bản đồ các trang sổ tay lệnh DBA Oracle 19c, nhóm theo việc cần làm hằng ngày.
sidebar:
  order: 0
---

Sổ tay lệnh là nơi tra nhanh câu lệnh khi đang vận hành hoặc làm lab. Mỗi trang nhóm theo **việc cần làm** (ví dụ "tìm session đang block"), không theo thứ tự trong sách. Mọi lệnh viết cho **Oracle Database 19c**; chỗ nào khác 12c sẽ ghi chú.

## Các trang

| Trang | Dùng khi |
| --- | --- |
| [Giám sát hằng ngày](/commands/monitor-hang-ngay/) | Kiểm tra sức khỏe DB mỗi sáng: session, blocking, top SQL, wait, tablespace, temp, undo, redo/archive, job |
| [Startup, shutdown và tham số](/commands/startup-shutdown-tham-so/) | Bật/tắt instance, pfile/spfile, đổi tham số, alert log, ADR |
| [User, bảo mật và audit](/commands/user-bao-mat-audit/) | Tạo user, cấp quyền, role, profile, unified auditing |
| [Storage và tablespace](/commands/storage-tablespace/) | Tạo/mở rộng tablespace, datafile, temp, undo, segment, shrink |
| [Multitenant (CDB/PDB)](/commands/multitenant-pdb/) | Mở/đóng PDB, tạo, clone, unplug/plug, chuyển container |
| [RMAN backup và recovery](/commands/rman-backup-recovery/) | Cấu hình RMAN, backup, kiểm tra, restore/recover, duplicate |
| [Data Pump và SQL*Loader](/commands/data-pump-sqlloader/) | Export/import, remap, giám sát job, nạp file phẳng |
| [AWR, ASH và SQL tuning](/commands/awr-ash-sql-tuning/) | Tạo snapshot, xuất báo cáo AWR/ASH/ADDM, xem plan, tuning advisor, SPM |
| [Listener và network](/commands/listener-network/) | lsnrctl, tnsnames, service, Easy Connect, kiểm tra kết nối |
| [Data Guard broker](/commands/data-guard-broker/) | DGMGRL, kiểm tra lag, switchover/failover, snapshot standby |
| [ASM và Grid Infrastructure](/commands/asm-grid/) | asmcmd, diskgroup, crsctl, srvctl, OCR/voting disk |

## Quy ước

- `SQL>` là SQL*Plus, `$` là shell của user `oracle` (hoặc `grid` với lệnh Grid/ASM), `RMAN>` và `DGMGRL>` là công cụ tương ứng.
- Các view `GV$` dùng được cho cả single instance lẫn RAC (cột `INST_ID`). Trên single instance có thể thay bằng `V$`.
- Giá trị trong `<...>` hoặc in hoa như `APP_OWNER`, `PDB1` là chỗ bạn thay bằng tên thật.
- Lệnh có ảnh hưởng (kill session, drop, shutdown abort, failover) luôn có cảnh báo. Thử trên lab trước.

## License cần lưu ý

AWR, ASH, ADDM và các view `DBA_HIST_*`, `V$ACTIVE_SESSION_HISTORY` thuộc **Diagnostics Pack**; SQL Tuning Advisor, SQL Access Advisor, SQL Monitor thuộc **Tuning Pack** (cả hai cần Enterprise Edition). Tham số `CONTROL_MANAGEMENT_PACK_ACCESS` điều khiển việc dùng chúng. Nếu không có license, dùng Statspack và `V$` view thông thường.

## Tham khảo

- [Oracle Database 19c Reference (V$ và DBA_ view)](https://docs.oracle.com/en/database/oracle/oracle-database/19/refrn/)
- [Administrator's Guide 19c](https://docs.oracle.com/en/database/oracle/oracle-database/19/admin/)
- Xem thêm: [Thuật ngữ](/glossary/), [Mô hình triển khai](/architectures/), [Tuning](/tuning/)
