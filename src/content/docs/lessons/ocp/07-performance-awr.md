---
title: "Ngày 22 · Performance: AWR, ADDM, ASH và bộ nhớ"
description: Chẩn đoán hiệu năng bằng time model, wait event, AWR, ADDM, ASH; cấu hình bộ nhớ AMM/ASMM/PGA, maintenance task và cảnh báo server trong CDB 19c.
sidebar:
  order: 7
---

## Mục tiêu

Sau bài này bạn:

- Đọc được DB time, time model và wait class để biết database đang "mất thời gian" vào đâu.
- Cấu hình AWR (snapshot, retention, baseline) ở mức CDB và PDB, sinh báo cáo AWR/ADDM/ASH.
- Chọn giữa AMM, ASMM và quản lý bộ nhớ thủ công; dùng memory advisor.
- Quản lý automated maintenance task và server-generated alert.
- Theo dõi một thao tác dài bằng Real-Time SQL / Database Operations Monitoring.

## Khái niệm chính

### Phương pháp: theo thời gian, không theo tỷ lệ

Oracle khuyến nghị tuning theo **DB time**: tổng thời gian các foreground session dành trong database (CPU + chờ không idle). Giảm DB time cho cùng khối lượng công việc = cải thiện hiệu năng. Tỷ lệ kiểu "buffer cache hit ratio 99%" không nói lên người dùng chờ bao lâu.

- **Time model** (`V$SYS_TIME_MODEL`, `V$SESS_TIME_MODEL`): `DB time`, `DB CPU`, `sql execute elapsed time`, `parse time elapsed`, `hard parse elapsed time`, `background elapsed time`…
- **Wait event**: mỗi lần session phải chờ một tài nguyên. Nhóm thành **wait class**: User I/O, System I/O, Concurrency, Application, Commit, Configuration, Network, Cluster, Administrative, Scheduler, Other, Idle.

| Wait event hay gặp | Gợi ý nguyên nhân |
|---|---|
| `db file sequential read` | Đọc một block (thường qua index) |
| `db file scattered read` | Đọc multiblock vào buffer cache (full scan) |
| `direct path read` | Đọc thẳng vào PGA (full scan lớn, parallel) |
| `log file sync` | Chờ LGWR khi COMMIT (commit quá dày, đĩa redo chậm) |
| `log file parallel write` | LGWR ghi redo (background) |
| `enq: TX - row lock contention` | Chờ lock dòng (wait class Application) |
| `buffer busy waits` | Nhiều session tranh cùng block |
| `library cache: mutex X`, `latch: shared pool` | Hard parse nhiều, thiếu bind variable |
| `free buffer waits` | DBWn ghi không kịp, buffer cache nhỏ |
| `log file switch (checkpoint incomplete)` | Redo log quá nhỏ hoặc quá ít group |

### AWR (Automatic Workload Repository)

**AWR** lưu snapshot thống kê hiệu năng vào SYSAUX. Process **MMON** chụp snapshot và chạy ADDM; **MMNL** đẩy dữ liệu ASH.

- Mặc định: snapshot mỗi **60 phút**, giữ **8 ngày**.
- Cần `STATISTICS_LEVEL` = `TYPICAL` (mặc định) hoặc `ALL`. `BASIC` tắt AWR tự động và hầu hết advisor.
- Dùng AWR/ADDM/ASH cần license **Diagnostic Pack**; SQL Tuning Advisor, SQL Access Advisor, SQL Monitoring cần thêm **Tuning Pack**. Tham số `CONTROL_MANAGEMENT_PACK_ACCESS` (`DIAGNOSTIC+TUNING` mặc định ở EE, `DIAGNOSTIC`, `NONE`).

```sql title="Cấu hình AWR"
EXEC DBMS_WORKLOAD_REPOSITORY.MODIFY_SNAPSHOT_SETTINGS(retention => 43200, interval => 30); -- phút: 30 ngày, 30 phút
EXEC DBMS_WORKLOAD_REPOSITORY.CREATE_SNAPSHOT;
SELECT snap_interval, retention FROM dba_hist_wr_control;

-- Baseline: giữ một khoảng snapshot "bình thường" để so sánh
EXEC DBMS_WORKLOAD_REPOSITORY.CREATE_BASELINE(start_snap_id => 210, end_snap_id => 220, baseline_name => 'peak_monday');
SELECT baseline_name, start_snap_id, end_snap_id FROM dba_hist_baseline;
```

Baseline mặc định `SYSTEM_MOVING_WINDOW` (dài bằng retention, tối đa) dùng cho adaptive threshold. Có thể tạo baseline template (một lần hoặc lặp lại) bằng `CREATE_BASELINE_TEMPLATE`. Snapshot thuộc baseline không bị xóa theo retention.

Báo cáo (chạy trong SQL*Plus):

| Script `$ORACLE_HOME/rdbms/admin/` | Nội dung |
|---|---|
| `awrrpt.sql` | AWR report giữa 2 snapshot |
| `awrrpti.sql` | Như trên, chọn instance/database cụ thể |
| `awrddrpt.sql` | So sánh 2 khoảng thời gian (compare periods) |
| `awrsqrpt.sql` | Một SQL_ID |
| `awrgrpt.sql` | Báo cáo toàn cụm RAC |
| `addmrpt.sql` | Báo cáo ADDM |
| `ashrpt.sql` | Báo cáo ASH theo khoảng thời gian |

### AWR trong CDB/PDB

- Snapshot ở root (mặc định) chứa thống kê của cả CDB, có cột `CON_ID` tách theo PDB.
- Snapshot **ở mức PDB** (12.2+): đặt `AWR_PDB_AUTOFLUSH_ENABLED = TRUE` trong PDB (mặc định FALSE) rồi đặt interval bằng `MODIFY_SNAPSHOT_SETTINGS` ngay trong PDB.
- View: `AWR_ROOT_*` (dữ liệu snapshot root), `AWR_PDB_*` (snapshot của PDB hiện tại), `AWR_CDB_*`; `DBA_HIST_*` vẫn dùng được.
- `awrrpt.sql` khi chạy trong PDB cho phép chọn dữ liệu của PDB hoặc của root.

### ADDM

**ADDM** (Automatic Database Diagnostic Monitor) tự chạy sau mỗi snapshot AWR, phân tích khoảng giữa 2 snapshot, đưa ra **finding** (vấn đề + tác động tính bằng DB time) và **recommendation** (đổi cấu hình, chạy SQL Tuning Advisor, thêm bộ nhớ…).

```sql
-- Chạy ADDM thủ công cho khoảng snapshot
VAR tname VARCHAR2(60)
BEGIN
  :tname := 'addm_210_220';
  DBMS_ADDM.ANALYZE_DB(:tname, 210, 220);
END;
/
SELECT DBMS_ADDM.GET_REPORT(:tname) FROM dual;

SELECT finding_name, impact, message FROM dba_addm_findings WHERE task_name = :tname ORDER BY impact DESC;
```

ADDM ở root phân tích toàn CDB; phân tích riêng PDB cần snapshot ở mức PDB (cần kiểm tra chi tiết trong Performance Tuning Guide 19c). **Real-Time ADDM** (12c, qua EM) chạy khi hệ thống gần như treo, dùng kết nối chẩn đoán đặc biệt; **Compare Period ADDM** so sánh hai giai đoạn.

### ASH (Active Session History)

**ASH** lấy mẫu **mỗi giây** trạng thái các session đang active (đang dùng CPU hoặc chờ non-idle) vào bộ đệm vòng trong SGA (`V$ACTIVE_SESSION_HISTORY`). Cứ **1 trên 10** mẫu được ghi vào AWR (`DBA_HIST_ACTIVE_SESS_HISTORY`). ASH trả lời câu hỏi "lúc 10:05 ai đang làm gì, chờ gì, chạy SQL nào".

```sql title="Top SQL và wait 15 phút qua"
SQL> SELECT sql_id, NVL(event,'ON CPU') AS event, COUNT(*) AS samples
     FROM v$active_session_history
     WHERE sample_time > SYSTIMESTAMP - INTERVAL '15' MINUTE
     GROUP BY sql_id, NVL(event,'ON CPU')
     ORDER BY samples DESC FETCH FIRST 5 ROWS ONLY;

SQL_ID        EVENT                              SAMPLES
------------- ------------------------------- ----------
7h35uxf5uhmm1 ON CPU                                 412
g0bggfqrddc4w db file sequential read                188
7h35uxf5uhmm1 enq: TX - row lock contention           95
```

### Quản lý bộ nhớ

| Chế độ | Tham số chính | Oracle tự điều chỉnh |
|---|---|---|
| AMM (Automatic Memory Management) | `MEMORY_TARGET`, `MEMORY_MAX_TARGET` | Phân bổ giữa SGA và PGA, và trong SGA |
| ASMM (Automatic Shared Memory Management) | `SGA_TARGET`, `SGA_MAX_SIZE`, `PGA_AGGREGATE_TARGET` | Các thành phần trong SGA; PGA tự quản riêng |
| Thủ công | `DB_CACHE_SIZE`, `SHARED_POOL_SIZE`, … | Không |

- ASMM tự chỉnh: shared pool, buffer cache (default pool), large pool, java pool, streams pool. Không tự chỉnh: log buffer, KEEP/RECYCLE cache, cache cho block size khác (`DB_nK_CACHE_SIZE`), fixed SGA. Các thành phần này được trừ ra khỏi `SGA_TARGET`.
- Khi dùng ASMM/AMM mà vẫn đặt giá trị cho một thành phần (ví dụ `SHARED_POOL_SIZE=1G`), giá trị đó là **mức tối thiểu**. Tương tự, đặt `SGA_TARGET`/`PGA_AGGREGATE_TARGET` khi dùng AMM là mức tối thiểu.
- `MEMORY_TARGET` không tăng vượt `MEMORY_MAX_TARGET` (static). AMM không dùng chung được với Linux HugePages; với SGA lớn trên Linux, Oracle khuyến nghị ASMM + HugePages.
- Process MMAN thực hiện việc chuyển bộ nhớ (theo đơn vị granule).
- `PGA_AGGREGATE_LIMIT` (12c+) là giới hạn cứng PGA; vượt thì session dùng nhiều nhất bị kết thúc. Mặc định là giá trị lớn nhất trong: 2 GB, 200% `PGA_AGGREGATE_TARGET`, 3 MB × `PROCESSES` (có giới hạn theo RAM vật lý).

```sql title="Memory advisor"
SELECT memory_size, memory_size_factor, estd_db_time_factor FROM v$memory_target_advice ORDER BY memory_size;
SELECT sga_size, estd_db_time, estd_physical_reads FROM v$sga_target_advice;
SELECT ROUND(pga_target_for_estimate/1024/1024) AS mb, estd_pga_cache_hit_percentage, estd_overalloc_count FROM v$pga_target_advice;
SELECT component, current_size/1024/1024 AS mb, min_size/1024/1024 AS min_mb FROM v$sga_dynamic_components;
```

`ESTD_OVERALLOC_COUNT > 0` trong PGA advice nghĩa là target quá nhỏ.

### Automated maintenance tasks

Ba **autotask client** chạy trong **maintenance window** (`MAINTENANCE_WINDOW_GROUP`: `MONDAY_WINDOW` … `SUNDAY_WINDOW`; ngày thường 22:00 trong 4 giờ, cuối tuần 06:00 trong 20 giờ):

- `auto optimizer stats collection` (thu thập statistics stale/thiếu)
- `auto space advisor` (Segment Advisor)
- `sql tuning advisor` (Automatic SQL Tuning)

Trong window, resource plan `DEFAULT_MAINTENANCE_PLAN` được kích hoạt để giới hạn tài nguyên của task.

```sql
SELECT client_name, status FROM dba_autotask_client;
EXEC DBMS_AUTO_TASK_ADMIN.DISABLE(client_name => 'sql tuning advisor', operation => NULL, window_name => NULL);
EXEC DBMS_AUTO_TASK_ADMIN.ENABLE (client_name => 'sql tuning advisor', operation => NULL, window_name => NULL);
-- Đổi thời lượng window
EXEC DBMS_SCHEDULER.SET_ATTRIBUTE('SYS.MONDAY_WINDOW', 'DURATION', NUMTODSINTERVAL(6, 'HOUR'));
```

View: `DBA_AUTOTASK_CLIENT`, `DBA_AUTOTASK_WINDOW_CLIENTS`, `DBA_AUTOTASK_CLIENT_HISTORY`, `DBA_AUTOTASK_JOB_HISTORY`.

### Server-generated alerts

MMON so sánh metric với ngưỡng và tạo alert vào queue `ALERT_QUE`.

- **Stateful alert** (có trạng thái, ví dụ tablespace đầy): nằm ở `DBA_OUTSTANDING_ALERTS` khi đang vi phạm, chuyển sang `DBA_ALERT_HISTORY` khi hết.
- **Stateless alert** (sự kiện một lần, ví dụ snapshot too old): đi thẳng vào history.
- Ngưỡng mặc định tablespace: warning 85%, critical 97%.

```sql
BEGIN
  DBMS_SERVER_ALERT.SET_THRESHOLD(
    metrics_id              => DBMS_SERVER_ALERT.TABLESPACE_PCT_FULL,
    warning_operator        => DBMS_SERVER_ALERT.OPERATOR_GE, warning_value  => '80',
    critical_operator       => DBMS_SERVER_ALERT.OPERATOR_GE, critical_value => '95',
    observation_period      => 1, consecutive_occurrences => 1,
    instance_name           => NULL,
    object_type             => DBMS_SERVER_ALERT.OBJECT_TYPE_TABLESPACE,
    object_name             => 'USERS');
END;
/
SELECT object_name, reason, suggested_action FROM dba_outstanding_alerts;
SELECT metrics_name, warning_value, critical_value, object_name FROM dba_thresholds;
```

### Theo dõi thao tác: SQL Monitoring và Database Operations

- **Real-Time SQL Monitoring** tự bật cho câu chạy parallel hoặc tiêu tốn ≥ 5 giây CPU/I/O (cần Tuning Pack, `STATISTICS_LEVEL` TYPICAL/ALL). View `V$SQL_MONITOR`, `V$SQL_PLAN_MONITOR`; báo cáo `DBMS_SQL_MONITOR.REPORT_SQL_MONITOR`. Ép giám sát một câu bằng hint `/*+ MONITOR */`.
- **Database Operation** gom nhiều câu/PLSQL thành một thao tác có tên để theo dõi:

```sql
VAR eid NUMBER
EXEC :eid := DBMS_SQL_MONITOR.BEGIN_OPERATION(dbop_name => 'NIGHTLY_ETL', forced_tracking => 'Y');
-- ... chạy các bước ETL ...
EXEC DBMS_SQL_MONITOR.END_OPERATION(dbop_name => 'NIGHTLY_ETL', dbop_eid => :eid);
SELECT dbop_name, status, elapsed_time FROM v$sql_monitor WHERE dbop_name IS NOT NULL;
```

## Lệnh và view thường dùng

| Mục đích | View/Lệnh |
|---|---|
| Session đang chờ gì | `V$SESSION` (`EVENT`, `WAIT_CLASS`, `STATE`, `BLOCKING_SESSION`, `SQL_ID`) |
| Tổng wait từ khi startup | `V$SYSTEM_EVENT`, `V$SYSTEM_WAIT_CLASS` |
| Wait theo session | `V$SESSION_EVENT`, `V$SESSION_WAIT` |
| Time model | `V$SYS_TIME_MODEL` |
| Metric hiện tại | `V$SYSMETRIC`, `V$METRIC`, lịch sử `V$SYSMETRIC_HISTORY` |
| Snapshot AWR | `DBA_HIST_SNAPSHOT`, `DBA_HIST_WR_CONTROL` |
| Tài nguyên theo PDB | `V$RSRCPDBMETRIC` (12.2+), `V$CONTAINERS` |
| Kết quả advisor | `DBA_ADVISOR_TASKS`, `DBA_ADVISOR_FINDINGS`, `DBA_ADVISOR_RECOMMENDATIONS` |

```sql title="DB time đi đâu?"
SQL> SELECT stat_name, ROUND(value/1e6) AS seconds
     FROM v$sys_time_model
     WHERE stat_name IN ('DB time','DB CPU','sql execute elapsed time','hard parse elapsed time');

STAT_NAME                      SECONDS
------------------------------ -------
DB time                          48211
DB CPU                           20377
sql execute elapsed time         45120
hard parse elapsed time           3904
```

## Điểm hay ra thi

- AWR mặc định: snapshot 60 phút, giữ 8 ngày, lưu trong SYSAUX; `STATISTICS_LEVEL=BASIC` tắt snapshot tự động.
- ASH lấy mẫu mỗi giây chỉ session active; 1/10 mẫu vào AWR.
- ADDM chạy tự động sau mỗi snapshot; đơn vị đánh giá tác động là DB time.
- Snapshot AWR ở mức PDB cần `AWR_PDB_AUTOFLUSH_ENABLED=TRUE` (mặc định FALSE).
- Đặt kích thước thành phần khi dùng ASMM/AMM = mức tối thiểu, không phải cố định.
- Log buffer, KEEP/RECYCLE pool, cache block size không chuẩn không được ASMM tự chỉnh.
- `MEMORY_MAX_TARGET` và `SGA_MAX_SIZE` là static.
- `PGA_AGGREGATE_LIMIT` là giới hạn cứng, `PGA_AGGREGATE_TARGET` là mục tiêu mềm.
- Ba autotask: optimizer stats, space advisor, SQL tuning advisor; chạy trong maintenance window với `DEFAULT_MAINTENANCE_PLAN`.
- Alert tablespace là stateful (ở `DBA_OUTSTANDING_ALERTS` khi đang vi phạm).

## Khác biệt 12c → 19c

- 12.1: `PGA_AGGREGATE_LIMIT`, Real-Time ADDM, Database Operations monitoring (gói `DBMS_SQL_MONITOR` từ 12.1).
- 12.2: AWR snapshot ở mức PDB, tham số bộ nhớ theo PDB.
- 19c: EM Express dùng giao diện Performance Hub (bản Flash cũ bị bỏ); một số tính năng tự động (Automatic Indexing, Real-Time Statistics) chỉ có trên Exadata/Autonomous — xem bài 08.

## Tự kiểm tra

1. Người dùng báo chậm lúc 14:10-14:20 hôm qua. Bạn dùng công cụ nào để biết SQL và wait event nổi bật trong đúng khoảng đó?
2. Instance dùng ASMM với `SGA_TARGET=8G` và `SHARED_POOL_SIZE=2G`. Shared pool có thể nhỏ hơn 2G không? Lớn hơn không?
3. Vì sao `log file sync` cao không nhất thiết do đĩa redo chậm?
4. Bạn muốn tắt Automatic SQL Tuning nhưng giữ thu thập statistics tự động. Lệnh nào?
5. Một PDB cần báo cáo AWR riêng với snapshot 30 phút. Cần làm gì?

<details><summary>Đáp án</summary>

1. ASH (`DBA_HIST_ACTIVE_SESS_HISTORY` hoặc `ashrpt.sql` cho khoảng 14:10-14:20); AWR report giữa hai snapshot bao khoảng đó để xem bức tranh tổng.
2. Không nhỏ hơn 2G (đó là mức tối thiểu); có thể lớn hơn khi ASMM thấy cần.
3. Có thể do ứng dụng commit quá thường xuyên (mỗi dòng một commit), hoặc CPU quá tải khiến LGWR không được lập lịch kịp; cần so với `log file parallel write`.
4. `DBMS_AUTO_TASK_ADMIN.DISABLE(client_name => 'sql tuning advisor', operation => NULL, window_name => NULL)`.
5. Trong PDB: `ALTER SYSTEM SET awr_pdb_autoflush_enabled = TRUE;` rồi `DBMS_WORKLOAD_REPOSITORY.MODIFY_SNAPSHOT_SETTINGS(interval => 30)`; sau đó chạy `awrrpt.sql` trong PDB và chọn dữ liệu PDB.

</details>

## Liên kết

- Lab: [/labs/lab-17-maintenance/](/labs/lab-17-maintenance/), [/labs/lab-18-performance/](/labs/lab-18-performance/)
- Luyện câu hỏi: [/luyen-thi/?exam=1z0-083&topic=performance](/luyen-thi/?exam=1z0-083&topic=performance)
- Database Performance Tuning Guide 19c: https://docs.oracle.com/en/database/oracle/oracle-database/19/tgdba/
- Administrator's Guide 19c, "Managing Automated Database Maintenance Tasks", "Managing Memory": https://docs.oracle.com/en/database/oracle/oracle-database/19/admin/
