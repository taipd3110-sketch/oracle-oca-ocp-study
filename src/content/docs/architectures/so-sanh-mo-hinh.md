---
title: So sánh mô hình
description: Ma trận HA/DR so sánh single instance, Oracle Restart, RAC, RAC One Node, Data Guard và kết hợp MAA; chọn mô hình theo RTO, RPO, chi phí và độ phức tạp.
sidebar:
  order: 7
---

Hai chỉ số quyết định kiến trúc:
- **RTO** (Recovery Time Objective): được phép gián đoạn bao lâu.
- **RPO** (Recovery Point Objective): được phép mất bao nhiêu dữ liệu (tính theo thời gian).

Không có mô hình nào bảo vệ khỏi mọi loại lỗi. Luôn cần **backup RMAN được kiểm tra restore định kỳ**, kể cả khi đã có RAC và Data Guard.

## Ma trận bảo vệ theo loại sự cố

| Sự cố | Single instance | Oracle Restart | RAC | RAC One Node | Data Guard | RAC + Data Guard (MAA) |
| --- | --- | --- | --- | --- | --- | --- |
| Process/instance chết | Thủ công (phút) | Tự khởi động lại (phút) | Node khác phục vụ tiếp (giây) | Tự khởi động lại/chuyển node (phút) | Thủ công hoặc failover | Giây |
| Hỏng một máy chủ | Restore sang máy khác (giờ) | Như single | Giây | Chuyển sang node khác (phút) | Failover (phút) | Giây |
| Hỏng storage dùng chung | Restore từ backup (giờ) | Như single | Không bảo vệ | Không bảo vệ | Failover (phút) | Failover (phút) |
| Mất cả trung tâm dữ liệu | Restore ở site khác (giờ, ngày) | Như single | Không bảo vệ | Không bảo vệ | Failover (phút) | Failover (phút) |
| Lỗi người dùng, xóa nhầm | Flashback/PITR | Flashback/PITR | Flashback/PITR | Flashback/PITR | Flashback, standby có `DelayMins` | Như Data Guard |
| Block corruption | RMAN block recovery | Như single | Như single | Như single | Tự sửa block từ standby (Active Data Guard) | Như Data Guard |
| Vá Oracle/OS | Downtime | Downtime | Rolling, gần như không downtime | Chuyển node, downtime ngắn | Standby-first patch, switchover | Rolling + switchover |
| Nâng cấp phiên bản | Downtime | Downtime | Downtime (trừ khi dùng thêm Data Guard) | Downtime | Transient logical standby, downtime ngắn | Downtime ngắn |

## Ma trận RTO/RPO và chi phí (ước lượng điển hình)

| Mô hình | RTO | RPO | License (EE) | Độ phức tạp vận hành |
| --- | --- | --- | --- | --- |
| Single instance + RMAN | Giờ | Tới lần archive/backup cuối (phút-giờ) | EE hoặc SE2 | Thấp |
| Oracle Restart | Giờ với lỗi phần cứng, phút với lỗi process | Như trên | Không tính thêm | Thấp-trung bình |
| RAC One Node | Phút | 0 (cùng storage) | Option RAC One Node | Trung bình |
| RAC | Giây-phút | 0 (cùng storage) | Option RAC | Cao |
| Data Guard Max Performance (ASYNC) | Phút | Giây | Có sẵn trong EE | Trung bình |
| Data Guard Max Availability (SYNC) | Phút | 0 | Có sẵn trong EE | Trung bình |
| Active Data Guard | Phút | 0 | Option Active Data Guard | Trung bình |
| RAC + Data Guard (MAA Gold) | Giây (lỗi node), phút (mất site) | 0 | RAC + (Active) Data Guard | Rất cao |

Ghi chú license: số liệu mang tính định hướng, luôn đối chiếu "Database Licensing Information User Manual 19c". Từ 19c, Standard Edition 2 không còn hỗ trợ RAC; SE2 không có Data Guard (có thể dùng standby thủ công bằng script copy/apply archive).

## Chọn mô hình như thế nào

| Nhu cầu | Gợi ý |
| --- | --- |
| Lab, dev/test | Single instance, CDB với vài PDB |
| Ứng dụng nội bộ, chấp nhận vài giờ downtime | Single instance + RMAN (+ Oracle Restart nếu dùng ASM) |
| Không chấp nhận mất dữ liệu, chấp nhận vài phút gián đoạn | Single instance + Data Guard SYNC, Fast-Start Failover |
| Cần sống sót khi một máy chủ hỏng mà gần như không gián đoạn | RAC (2 node trở lên), service + Application Continuity |
| Cần DR ở site khác, khoảng cách xa | Data Guard ASYNC, hoặc SYNC tới Far Sync gần primary |
| Cần chạy báo cáo nặng mà không ảnh hưởng primary | Active Data Guard (mở standby read-only) |
| Hợp nhất nhiều database nhỏ | Multitenant (≤ 3 PDB không cần license) trên nền phù hợp |
| Hệ thống lõi ngân hàng/viễn thông | RAC + Data Guard (MAA), backup ra thiết bị riêng |

## Kết hợp với Multitenant

Multitenant là kiến trúc **bên trong** database, không phải HA. Nó kết hợp được với mọi mô hình: CDB trên RAC, CDB có standby Data Guard (Data Guard hoạt động ở cấp CDB, mọi PDB cùng được bảo vệ; switchover cũng ở cấp CDB, trừ tính năng PDB-level Data Guard 21c trở lên).

## So sánh RAC và Data Guard

| Tiêu chí | RAC | Data Guard |
| --- | --- | --- |
| Số bản dữ liệu | Một (trên storage dùng chung) | Hai hoặc nhiều (mỗi site một bản) |
| Mục tiêu chính | HA trong một site, mở rộng | DR, bảo vệ dữ liệu |
| Khoảng cách | Cùng trung tâm dữ liệu (Extended RAC tới vài chục km) | Không giới hạn (ASYNC) |
| Mạng | Interconnect độ trễ cực thấp | Oracle Net thông thường |
| Instance cùng phục vụ | Tất cả node read/write | Chỉ primary read/write (standby read-only với ADG) |
| Chi phí license | Option RAC | Có sẵn trong EE (ADG tính phí) |

## Liên kết

- [Single instance](/architectures/single-instance/), [Oracle Restart](/architectures/oracle-restart/), [RAC](/architectures/rac/), [Data Guard](/architectures/data-guard/)
- [High Availability Overview and Best Practices 19c](https://docs.oracle.com/en/database/oracle/oracle-database/19/haovw/)
