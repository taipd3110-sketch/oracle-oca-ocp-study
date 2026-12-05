---
title: Tổng quan mô hình triển khai
description: Bản đồ các mô hình triển khai Oracle Database 19c và đường đọc gợi ý từ single instance tới RAC và Data Guard.
sidebar:
  order: 0
---

Phần này mô tả các mô hình triển khai Oracle Database 19c mà một DBA gặp trong thực tế: từ một instance trên một máy chủ tới cluster nhiều node có standby ở trung tâm dữ liệu khác. Mỗi trang có định nghĩa, thành phần, sơ đồ, yêu cầu phần cứng/OS, các bước cài đặt trên **Oracle Linux 8**, kiểm tra sau cài, lỗi thường gặp và lệnh vận hành.

## Các trang

| Trang | Tóm tắt | Bảo vệ khỏi |
| --- | --- | --- |
| [Single instance](/architectures/single-instance/) | Một instance, một database, một máy chủ | Không có HA, chỉ dựa vào backup |
| [Multitenant CDB/PDB](/architectures/multitenant-cdb-pdb/) | Nhiều PDB trong một CDB, chung instance | Không phải HA; giúp hợp nhất và vá nhanh |
| [ASM và Grid Infrastructure](/architectures/asm-grid-infrastructure/) | Quản lý đĩa và cluster của Oracle | Hỏng đĩa (mirror), nền cho Restart/RAC |
| [Oracle Restart](/architectures/oracle-restart/) | Grid cho một máy: tự khởi động lại DB/listener/ASM | Process chết, reboot máy |
| [RAC](/architectures/rac/) | Nhiều instance cùng mở một database trên storage dùng chung | Hỏng một node, bảo trì rolling |
| [Data Guard](/architectures/data-guard/) | Bản sao standby đồng bộ bằng redo, switchover/failover | Mất site, hỏng storage, lỗi logic (có delay/flashback) |
| [So sánh mô hình](/architectures/so-sanh-mo-hinh/) | Ma trận HA/DR, chọn mô hình theo RTO/RPO và chi phí | |

## Đường đọc gợi ý

1. Single instance → Multitenant: nền tảng cho OCA.
2. ASM/Grid → Oracle Restart → RAC: cùng dựa trên Grid Infrastructure.
3. Data Guard: độc lập với RAC, có thể kết hợp (MAA: RAC + Data Guard).
4. So sánh mô hình: tổng kết để chọn kiến trúc.

## Quy ước chung cho các trang cài đặt

| Mục | Giá trị dùng trong ví dụ |
| --- | --- |
| OS | Oracle Linux 8 (x86-64), kernel UEK hoặc RHCK |
| Phiên bản | Oracle Database 19c, base 19.3 + Release Update (RU) mới nhất |
| User | `oracle` (DB home), `grid` (Grid home) |
| Group | `oinstall`, `dba`, `oper`, `backupdba`, `dgdba`, `kmdba`, `racdba`, `asmadmin`, `asmdba`, `asmoper` |
| ORACLE_BASE | `/u01/app/oracle` (oracle), `/u01/app/grid` (grid) |
| DB home | `/u01/app/oracle/product/19.0.0/dbhome_1` |
| Grid home | `/u01/app/19.0.0/grid` (không nằm dưới ORACLE_BASE của grid) |
| Inventory | `/u01/app/oraInventory` |

**Lưu ý OL8:** 19c chỉ được chứng nhận trên OL8 từ RU 19.7. Bản 19.3 gốc cài trên OL8 sẽ báo OS không được hỗ trợ; cách chuẩn là cài kèm RU (`-applyRU`) hoặc đặt tạm `export CV_ASSUME_DISTID=OEL7.8` trước khi chạy installer.

Tham số kernel, HugePages và cấu hình I/O được giải thích ở [Phần cứng và hệ điều hành](/tuning/phan-cung-he-dieu-hanh/).
