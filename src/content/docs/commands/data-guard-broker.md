---
title: Data Guard broker
description: Lệnh DGMGRL và SQL để kiểm tra, vận hành Data Guard 19c, gồm transport/apply lag, switchover, failover, reinstate và snapshot standby.
sidebar:
  order: 10
---

Kiến trúc và cách dựng: [Data Guard](/architectures/data-guard/). Ví dụ dưới đây dùng primary `ORCL` và standby `ORCL_STBY` (là `db_unique_name`).

## Bật broker

```sql
-- Trên cả primary và standby
ALTER SYSTEM SET dg_broker_config_file1 = '+DATA/ORCL/dr1orcl.dat' SCOPE = BOTH;   -- tùy chọn
ALTER SYSTEM SET dg_broker_config_file2 = '+FRA/ORCL/dr2orcl.dat'  SCOPE = BOTH;
ALTER SYSTEM SET dg_broker_start = TRUE SCOPE = BOTH;
```

Broker tự quản lý `log_archive_dest_n`; nếu đã đặt tay, xóa đích remote (`log_archive_dest_2=''`) trước khi tạo cấu hình để tránh `ORA-16698`.

## Tạo cấu hình

```bash
dgmgrl sys@ORCL
```

```text
DGMGRL> CREATE CONFIGURATION dg_orcl AS PRIMARY DATABASE IS ORCL CONNECT IDENTIFIER IS ORCL;
DGMGRL> ADD DATABASE ORCL_STBY AS CONNECT IDENTIFIER IS ORCL_STBY MAINTAINED AS PHYSICAL;
DGMGRL> ENABLE CONFIGURATION;
DGMGRL> SHOW CONFIGURATION;
```

Kết quả mong đợi: `Configuration Status: SUCCESS`.

## Kiểm tra sức khỏe

```text
DGMGRL> SHOW CONFIGURATION VERBOSE;
DGMGRL> SHOW DATABASE ORCL_STBY;
DGMGRL> SHOW DATABASE VERBOSE ORCL_STBY;
DGMGRL> VALIDATE DATABASE ORCL_STBY;              -- 12c+: sẵn sàng switchover chưa
DGMGRL> VALIDATE DATABASE ORCL_STBY SPFILE;       -- 19c: so sánh tham số
DGMGRL> VALIDATE NETWORK CONFIGURATION FOR ALL;   -- 19c
DGMGRL> SHOW DATABASE ORCL_STBY 'RecvQEntries';
DGMGRL> SHOW DATABASE ORCL 'LogXptStatus';
```

Cột cần chú ý trong `SHOW DATABASE`: `Transport Lag`, `Apply Lag`, `Real Time Query: ON` (Active Data Guard), `Database Status: SUCCESS`.

### Bằng SQL trên standby

```sql
SELECT name, value, time_computed FROM v$dataguard_stats
WHERE  name IN ('transport lag', 'apply lag', 'apply finish time');

SELECT process, status, thread#, sequence#, block# FROM v$managed_standby;   -- deprecated 19c
SELECT name, pid, role, action, thread#, sequence# FROM v$dataguard_process;  -- 12.2+

SELECT thread#, MAX(sequence#) AS last_applied FROM v$archived_log
WHERE  applied = 'YES' GROUP BY thread#;

SELECT * FROM v$archive_gap;
SELECT database_role, open_mode, protection_mode, switchover_status FROM v$database;
```

Trên primary:

```sql
SELECT dest_id, status, error, gap_status FROM v$archive_dest_status WHERE dest_id = 2;
```

## Điều khiển apply và transport

```text
DGMGRL> EDIT DATABASE ORCL_STBY SET STATE = 'APPLY-OFF';
DGMGRL> EDIT DATABASE ORCL_STBY SET STATE = 'APPLY-ON';
DGMGRL> EDIT DATABASE ORCL SET STATE = 'TRANSPORT-OFF';
DGMGRL> EDIT DATABASE ORCL SET STATE = 'TRANSPORT-ON';
```

Không có broker:

```sql
ALTER DATABASE RECOVER MANAGED STANDBY DATABASE DISCONNECT;      -- real-time apply mặc định 12c+
ALTER DATABASE RECOVER MANAGED STANDBY DATABASE CANCEL;
```

## Thuộc tính thường chỉnh

```text
DGMGRL> EDIT DATABASE ORCL SET PROPERTY LogXptMode = 'SYNC';
DGMGRL> EDIT DATABASE ORCL_STBY SET PROPERTY LogXptMode = 'SYNC';
DGMGRL> EDIT CONFIGURATION SET PROTECTION MODE AS MaxAvailability;
DGMGRL> EDIT DATABASE ORCL_STBY SET PROPERTY DelayMins = 60;     -- standby trễ 60 phút
DGMGRL> EDIT DATABASE ORCL_STBY SET PROPERTY StandbyFileManagement = 'AUTO';
DGMGRL> EDIT DATABASE ORCL_STBY SET PROPERTY ApplyParallel = 'AUTO';
-- 19c: đổi tham số khởi tạo qua broker
DGMGRL> EDIT DATABASE ORCL_STBY SET PARAMETER log_archive_max_processes = 8;
```

| Protection mode | Transport | Mất dữ liệu khi mất primary | Primary bị ảnh hưởng khi standby lỗi |
| --- | --- | --- | --- |
| Maximum Performance (mặc định) | ASYNC | Có thể mất vài giây | Không |
| Maximum Availability | SYNC hoặc FASTSYNC | Không (trừ khi đã rơi về chế độ không đồng bộ) | Chờ ngắn rồi tiếp tục |
| Maximum Protection | SYNC | Không | Primary shutdown nếu không ghi được tới standby nào |

## Switchover (có kế hoạch, không mất dữ liệu)

```text
DGMGRL> VALIDATE DATABASE ORCL_STBY;
DGMGRL> SWITCHOVER TO ORCL_STBY;
DGMGRL> SHOW CONFIGURATION;
```

Không có broker (12c+):

```sql
-- Trên primary
ALTER DATABASE SWITCHOVER TO orcl_stby VERIFY;
ALTER DATABASE SWITCHOVER TO orcl_stby;
-- Trên standby cũ (giờ là primary)
ALTER DATABASE OPEN;
-- Trên primary cũ (giờ là standby)
STARTUP MOUNT;
ALTER DATABASE RECOVER MANAGED STANDBY DATABASE DISCONNECT;
```

## Failover (primary mất)

```text
DGMGRL> FAILOVER TO ORCL_STBY;                 -- complete failover, apply hết redo nhận được
DGMGRL> FAILOVER TO ORCL_STBY IMMEDIATE;       -- không apply thêm, nhanh nhưng có thể mất dữ liệu
```

Sau khi primary cũ sửa xong và có Flashback Database:

```text
DGMGRL> REINSTATE DATABASE ORCL;
```

Không có Flashback Database: dựng lại standby từ đầu (RMAN duplicate).

### Fast-Start Failover (tự động)

```text
DGMGRL> EDIT CONFIGURATION SET PROPERTY FastStartFailoverThreshold = 30;
DGMGRL> EDIT CONFIGURATION SET PROPERTY FastStartFailoverLagLimit = 30;
DGMGRL> ENABLE FAST_START FAILOVER;
DGMGRL> START OBSERVER;          -- chạy trên máy thứ ba
DGMGRL> SHOW FAST_START FAILOVER;
```

19c: `ENABLE FAST_START FAILOVER OBSERVE ONLY` để thử nghiệm mà không thực sự failover.

## Snapshot standby

Mở standby read write để test, sau đó quay lại mà không cần dựng lại (vẫn nhận redo nhưng không apply).

```text
DGMGRL> CONVERT DATABASE ORCL_STBY TO SNAPSHOT STANDBY;
DGMGRL> CONVERT DATABASE ORCL_STBY TO PHYSICAL STANDBY;
```

## Active Data Guard (license riêng)

```sql
-- Trên standby: mở read only rồi bật apply
ALTER DATABASE RECOVER MANAGED STANDBY DATABASE CANCEL;
ALTER DATABASE OPEN READ ONLY;
ALTER DATABASE RECOVER MANAGED STANDBY DATABASE DISCONNECT;
SELECT open_mode FROM v$database;      -- READ ONLY WITH APPLY
```

19c: Active Data Guard DML redirection (`adg_redirect_dml = TRUE`) cho phép DML thỉnh thoảng trên standby được chuyển về primary.

## Xử lý gap và lỗi thường gặp

| Hiện tượng | Kiểm tra | Xử lý |
| --- | --- | --- |
| `ORA-16191` / transport lỗi | Password file khác nhau | Copy password file từ primary sang standby |
| `ORA-12514` trong `LogXptStatus` | Service standby chưa đăng ký | Static entry `<db_unique_name>_DGMGRL`, `local_listener` |
| Apply lag tăng dần | `V$DATAGUARD_PROCESS`, I/O standby | Tăng `ApplyParallel`, kiểm tra đĩa |
| Gap archive không tự giải quyết | `V$ARCHIVE_GAP`, `fal_server` | Copy log rồi `ALTER DATABASE REGISTER LOGFILE`, hoặc roll forward bằng `RECOVER STANDBY DATABASE FROM SERVICE` (18c+) |
| Datafile mới không có trên standby | `StandbyFileManagement` | Đặt `AUTO` |

```text
-- 18c+: làm mới standby bị lag quá xa từ primary qua mạng
RMAN> RECOVER STANDBY DATABASE FROM SERVICE ORCL;
```

## Liên kết

- [Kiến trúc Data Guard](/architectures/data-guard/), [So sánh mô hình](/architectures/so-sanh-mo-hinh/)
- Bài học: [Data Guard, RAC, ASM tổng quan](/lessons/ocp/11-data-guard-rac-tong-quan/)
- [Data Guard Broker 19c](https://docs.oracle.com/en/database/oracle/oracle-database/19/dgbkr/)
