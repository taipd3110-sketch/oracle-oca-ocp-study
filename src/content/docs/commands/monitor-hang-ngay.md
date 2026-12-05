---
title: Giám sát hằng ngày
description: Bộ câu lệnh kiểm tra sức khỏe database mỗi ngày, gồm session, blocking, top SQL, wait event, dung lượng, redo/archive và job.
sidebar:
  order: 1
---

Trang này là bản làm sạch và sắp xếp lại của script giám sát hằng ngày trong tài liệu nguồn. Tên user, tên máy và `sql_id` nội bộ đã được thay bằng biến hoặc bỏ đi. Tất cả dùng `GV$` nên chạy được trên cả single instance và RAC.

**Thứ tự kiểm tra gợi ý mỗi sáng:** instance còn sống → alert log → blocking → session/wait → tablespace/temp/undo/FRA → backup và archive → job lỗi → object invalid.

## 1. Instance và database

### Instance đang chạy ở trạng thái nào

```sql
SELECT inst_id, instance_name, host_name, status, database_status,
       startup_time, version_full
FROM   gv$instance;

SELECT name, db_unique_name, open_mode, database_role, log_mode,
       force_logging, flashback_on, cdb
FROM   v$database;
```

Cột cần chú ý: `STATUS` phải là `OPEN`; `LOG_MODE` của production nên là `ARCHIVELOG`; `DATABASE_ROLE` cho biết primary hay standby. `VERSION_FULL` có từ 18c (ví dụ `19.21.0.0.0` cho biết Release Update).

### Đọc alert log từ SQL

```sql
SELECT originating_timestamp, message_text
FROM   v$diag_alert_ext
WHERE  originating_timestamp > SYSTIMESTAMP - INTERVAL '1' DAY
AND    (message_text LIKE '%ORA-%' OR message_text LIKE '%Error%')
ORDER  BY originating_timestamp;
```

Cột cần chú ý: các lỗi `ORA-00600`, `ORA-07445` (lỗi nội bộ, mở SR), `ORA-01555` (undo quá ngắn), `ORA-1653/1654` (hết chỗ tablespace). Trên shell có thể dùng `adrci` (xem [Startup, shutdown và tham số](/commands/startup-shutdown-tham-so/)).

## 2. Session

### Đếm session theo user và trạng thái

```sql
SELECT inst_id, username, status, COUNT(*) AS cnt
FROM   gv$session
WHERE  type = 'USER'
GROUP  BY inst_id, username, status
ORDER  BY cnt DESC;

-- Theo máy client (tìm ứng dụng mở quá nhiều kết nối)
SELECT machine, username, COUNT(*) AS cnt
FROM   gv$session
WHERE  type = 'USER'
GROUP  BY machine, username
ORDER  BY cnt DESC;
```

So sánh với tham số `processes`/`sessions` và `V$RESOURCE_LIMIT` để biết còn bao xa giới hạn:

```sql
SELECT resource_name, current_utilization, max_utilization, limit_value
FROM   v$resource_limit
WHERE  resource_name IN ('processes', 'sessions');
```

### Session đang ACTIVE và đang làm gì

```sql
SELECT s.inst_id, s.sid, s.serial#, s.username, s.machine, s.program,
       s.sql_id, s.sql_child_number,
       CASE WHEN s.state = 'WAITING' THEN s.event ELSE 'ON CPU' END AS activity,
       s.wait_class, s.last_call_et AS secs_in_call,
       SUBSTR(q.sql_text, 1, 200) AS sql_text
FROM   gv$session s
LEFT   JOIN gv$sqlstats q ON q.inst_id = s.inst_id AND q.sql_id = s.sql_id
WHERE  s.status = 'ACTIVE'
AND    s.type   = 'USER'
AND    s.username NOT IN ('SYS', 'DBSNMP')
ORDER  BY s.last_call_et DESC;
```

Cột cần chú ý:
- `ACTIVITY`: wait event hiện tại hoặc `ON CPU`. Nguồn gốc dùng `DECODE(wait_time, 0, event, 'CPU')`; từ 11g nên dùng cột `STATE` cho rõ.
- `SECS_IN_CALL` (`LAST_CALL_ET`): số giây session đã ở trạng thái hiện tại. Câu lệnh OLTP chạy vài trăm giây là dấu hiệu bất thường.
- `SQL_ID`: dùng để tra plan (xem [AWR, ASH và SQL tuning](/commands/awr-ash-sql-tuning/)).

### Lọc session đang chờ một nhóm event đáng ngờ

```sql
SELECT s.inst_id, s.sid, s.serial#, s.username, s.sql_id, s.event,
       s.blocking_instance, s.blocking_session, s.seconds_in_wait
FROM   gv$session s
WHERE  s.type = 'USER'
AND    s.event IN ('enq: TX - row lock contention', 'enq: TM - contention',
                   'library cache lock', 'library cache pin',
                   'cursor: pin S wait on X', 'row cache lock',
                   'gc buffer busy acquire', 'enq: TS - contention')
ORDER  BY s.event, s.seconds_in_wait DESC;
```

Cột cần chú ý: nhiều session cùng chờ một event và cùng `BLOCKING_SESSION` nghĩa là có một "thủ phạm" duy nhất.

### Tìm session theo object đang được truy cập

```sql
-- Ai đang dùng package/bảng (thường trước khi compile hoặc DDL)
SELECT a.inst_id, a.sid, s.serial#, s.username, s.machine, a.owner, a.object, a.type
FROM   gv$access a
JOIN   gv$session s ON s.inst_id = a.inst_id AND s.sid = a.sid
WHERE  a.owner = 'APP_OWNER'
AND    a.object = 'MY_PACKAGE';
```

`GV$ACCESS` có thể chậm trên hệ thống lớn; chạy có điều kiện cụ thể.

### Đổi SID sang OS process (SPID)

```sql
SELECT s.inst_id, s.sid, s.serial#, s.username, s.status, s.program,
       p.spid AS os_pid, s.logon_time
FROM   gv$session s
JOIN   gv$process p ON p.inst_id = s.inst_id AND p.addr = s.paddr
WHERE  s.sid = :sid;
```

Cột cần chú ý: `OS_PID` dùng với `top`, `ps`, `strace` hoặc `kill` trên đúng node (`INST_ID`).

## 3. Blocking và lock

### Cây blocking (ai chặn ai)

```sql
SELECT LPAD(' ', 2 * (LEVEL - 1)) || s.sid AS sid_tree,
       s.inst_id, s.serial#, s.username, s.status, s.event, s.sql_id,
       s.seconds_in_wait, s.machine, s.program
FROM   gv$session s
WHERE  s.blocking_session IS NOT NULL
   OR  (s.inst_id, s.sid) IN (SELECT blocking_instance, blocking_session
                              FROM   gv$session
                              WHERE  blocking_session IS NOT NULL)
CONNECT BY PRIOR s.sid = s.blocking_session
       AND PRIOR s.inst_id = s.blocking_instance
START  WITH s.blocking_session IS NULL;
```

Cột cần chú ý: dòng ở gốc cây (không thụt lề) là **root blocker**. Nếu nó `INACTIVE` thì thường là ứng dụng quên `COMMIT`. Cột `FINAL_BLOCKING_SESSION` trong `V$SESSION` cũng cho root blocker trực tiếp.

### Bảng nào đang bị lock, ở mode nào

```sql
SELECT s.inst_id, s.sid, s.serial#, s.username, s.sql_id,
       o.owner, o.object_name, o.object_type,
       DECODE(lo.locked_mode, 0,'None', 1,'Null', 2,'Row-S (SS)', 3,'Row-X (SX)',
                              4,'Share', 5,'S/Row-X (SSX)', 6,'Exclusive') AS mode_held,
       s.machine, s.osuser
FROM   gv$locked_object lo
JOIN   dba_objects o ON o.object_id = lo.object_id
JOIN   gv$session  s ON s.inst_id = lo.inst_id AND s.sid = lo.session_id
WHERE  o.object_name = 'MY_TABLE'
ORDER  BY s.username;
```

Cột cần chú ý: DML thường giữ mode 3 (Row-X). Mode 4/6 thường do `LOCK TABLE`, DDL, hoặc foreign key không có index.

### Chi tiết lock (type, request, block)

```sql
SELECT l.inst_id, l.sid, l.type, l.id1, l.id2, l.lmode, l.request, l.ctime, l.block
FROM   gv$lock l
WHERE  l.block > 0 OR l.request > 0
ORDER  BY l.id1, l.request;
```

Cột cần chú ý: `TYPE` = `TX` (transaction/row), `TM` (DML trên bảng), `UL` (user lock qua `DBMS_LOCK`). `BLOCK = 1` là đang chặn; `BLOCK = 2` trên RAC nghĩa là global, cần kiểm tra trên node khác. `CTIME` là số giây giữ lock.

### Kill session

```sql
-- Single instance
ALTER SYSTEM KILL SESSION 'sid,serial#' IMMEDIATE;

-- RAC: chỉ rõ instance
ALTER SYSTEM KILL SESSION 'sid,serial#,@inst_id' IMMEDIATE;

-- Ngắt session sau khi transaction hiện tại kết thúc
ALTER SYSTEM DISCONNECT SESSION 'sid,serial#' POST_TRANSACTION;
```

Sinh lệnh kill hàng loạt cho các session đang chờ row lock (đọc kỹ trước khi chạy):

```sql
SELECT 'ALTER SYSTEM KILL SESSION ''' || sid || ',' || serial# || ',@' || inst_id
       || ''' IMMEDIATE;' AS cmd
FROM   gv$session
WHERE  event = 'enq: TX - row lock contention';
```

Nếu session vẫn ở trạng thái `KILLED` lâu, kill process trên OS (đúng node):

```bash
kill -9 <spid>    # chỉ với process của session user, KHÔNG BAO GIỜ với background process
```

> Kill session sẽ rollback transaction của nó; rollback lớn có thể mất thời gian tương đương thời gian chạy. Kiểm tra `V$TRANSACTION.USED_UREC` trước.

## 4. Top SQL

### Top SQL đang có trong shared pool

```sql
SELECT *
FROM  (SELECT sql_id, executions,
              ROUND(elapsed_time / 1e6)                         AS elapsed_s,
              ROUND(cpu_time / 1e6)                             AS cpu_s,
              ROUND(elapsed_time / NULLIF(executions, 0) / 1e3) AS ms_per_exec,
              buffer_gets, disk_reads, rows_processed,
              SUBSTR(sql_text, 1, 100)                          AS sql_text
       FROM   v$sqlstats
       ORDER  BY elapsed_time DESC)
WHERE  ROWNUM <= 20;
```

Cột cần chú ý: `ELAPSED_S` tổng cho biết SQL nào tốn tài nguyên nhất; `MS_PER_EXEC` cho biết SQL nào chậm từng lần. Đổi `ORDER BY` sang `buffer_gets`, `disk_reads` hoặc `executions` để xem góc khác.

### Xem full text và thống kê của một SQL

```sql
SELECT inst_id, sql_id, child_number, plan_hash_value, executions,
       parse_calls, loads, invalidations,
       ROUND(elapsed_time / NULLIF(executions, 0) / 1e3, 1) AS ms_per_exec,
       sql_fulltext
FROM   gv$sql
WHERE  sql_id = '&sql_id';
```

Cột cần chú ý: nhiều `CHILD_NUMBER` với `PLAN_HASH_VALUE` khác nhau = SQL có nhiều plan (bind peeking, adaptive cursor sharing). `INVALIDATIONS` cao = DDL/gather stats liên tục.

### Tìm SQL theo đoạn text

```sql
SELECT inst_id, sql_id, executions, SUBSTR(sql_text, 1, 150) AS sql_text
FROM   gv$sqlarea
WHERE  UPPER(sql_text) LIKE '%MY_TABLE%'
AND    sql_text NOT LIKE '%gv$sqlarea%';
```

### Top SQL trong một khoảng thời gian quá khứ (AWR, cần Diagnostics Pack)

```sql
-- Bước 1: lấy khoảng snap_id
SELECT MIN(snap_id) AS begin_snap, MAX(snap_id) AS end_snap
FROM   dba_hist_snapshot
WHERE  end_interval_time BETWEEN TIMESTAMP '2026-12-01 08:00:00'
                             AND TIMESTAMP '2026-12-01 12:00:00';

-- Bước 2: top 20 SQL theo elapsed time
SELECT *
FROM  (SELECT st.sql_id,
              SUM(st.executions_delta)               AS execs,
              ROUND(SUM(st.elapsed_time_delta) / 1e6) AS elapsed_s,
              ROUND(SUM(st.cpu_time_delta) / 1e6)     AS cpu_s,
              SUM(st.buffer_gets_delta)               AS gets,
              SUM(st.disk_reads_delta)                AS reads
       FROM   dba_hist_sqlstat st
       WHERE  st.snap_id > :begin_snap AND st.snap_id <= :end_snap
       GROUP  BY st.sql_id
       ORDER  BY elapsed_s DESC)
WHERE  ROWNUM <= 20;
```

Lấy text bằng `SELECT sql_text FROM dba_hist_sqltext WHERE sql_id = '&sql_id';`.

### Thao tác chạy lâu (long operations)

```sql
SELECT inst_id, sid, serial#, opname, target, sofar, totalwork,
       ROUND(sofar / NULLIF(totalwork, 0) * 100, 1) AS pct,
       elapsed_seconds, time_remaining
FROM   gv$session_longops
WHERE  time_remaining > 0
ORDER  BY time_remaining DESC;
```

Cột cần chú ý: `TIME_REMAINING` (giây) là ước lượng; dùng được cho full scan, hash join, RMAN, index build.

## 5. Wait event

### Wait event của toàn instance từ lúc khởi động

```sql
SELECT *
FROM  (SELECT event, wait_class, total_waits,
              ROUND(time_waited_micro / 1e6)                          AS time_s,
              ROUND(time_waited_micro / NULLIF(total_waits, 0) / 1e3, 2) AS avg_ms
       FROM   v$system_event
       WHERE  wait_class <> 'Idle'
       ORDER  BY time_waited_micro DESC)
WHERE  ROWNUM <= 15;
```

Cột cần chú ý: `AVG_MS` của `db file sequential read` khoảng 1-10 ms là bình thường với đĩa quay, dưới 1 ms với flash. `log file sync` trên 5-10 ms đáng điều tra. Giải thích từng event ở [Wait events](/tuning/wait-events/).

### Wait theo nhóm trong 15 phút gần nhất (ASH, cần Diagnostics Pack)

```sql
SELECT NVL(wait_class, 'CPU') AS wait_class, COUNT(*) AS samples
FROM   gv$active_session_history
WHERE  sample_time > SYSTIMESTAMP - INTERVAL '15' MINUTE
GROUP  BY wait_class
ORDER  BY samples DESC;

SELECT sql_id, NVL(event, 'ON CPU') AS event, COUNT(*) AS samples
FROM   gv$active_session_history
WHERE  sample_time > SYSTIMESTAMP - INTERVAL '15' MINUTE
GROUP  BY sql_id, event
ORDER  BY samples DESC
FETCH  FIRST 15 ROWS ONLY;
```

Cột cần chú ý: mỗi sample tương ứng xấp xỉ 1 giây DB time của một session active. `WAIT_CLASS` null nghĩa là đang chạy trên CPU.

### Lưu lượng I/O và redo 15 phút gần nhất

```sql
SELECT inst_id, metric_name, ROUND(AVG(value) / 1024 / 1024, 1) AS avg_mb_per_sec
FROM   gv$sysmetric_history
WHERE  metric_name IN ('Physical Read Total Bytes Per Sec',
                       'Physical Write Total Bytes Per Sec',
                       'Redo Generated Per Sec')
AND    begin_time >= SYSDATE - 15 / 1440
GROUP  BY inst_id, metric_name
ORDER  BY inst_id, metric_name;
```

## 6. Dung lượng: tablespace, temp, undo, FRA

### Tablespace sử dụng bao nhiêu (tính cả autoextend)

```sql
SELECT tablespace_name,
       ROUND(used_space * ts.block_size / 1024 / 1024 / 1024, 1)       AS used_gb,
       ROUND(tablespace_size * ts.block_size / 1024 / 1024 / 1024, 1)  AS max_gb,
       ROUND(used_percent, 1)                                           AS pct_of_max
FROM   dba_tablespace_usage_metrics m
JOIN   dba_tablespaces ts USING (tablespace_name)
ORDER  BY used_percent DESC;
```

Cột cần chú ý: `PCT_OF_MAX` tính trên kích thước tối đa (bao gồm autoextend tới `MAXSIZE`), nên là con số đúng để cảnh báo. Ngưỡng thường dùng: 85% warning, 95% critical.

Phiên bản chi tiết (dựa trên script nguồn), cho thấy cả kích thước đã cấp phát và phần trống thật:

```sql
SELECT a.tablespace_name,
       ROUND(a.bytes_alloc / 1048576)                               AS alloc_mb,
       ROUND(NVL(b.bytes_free, 0) / 1048576)                        AS free_mb,
       ROUND((a.bytes_alloc - NVL(b.bytes_free, 0)) / 1048576)      AS used_mb,
       ROUND(a.maxbytes / 1048576)                                  AS max_mb,
       ROUND((a.bytes_alloc - NVL(b.bytes_free, 0)) / a.maxbytes * 100, 1) AS pct_used_of_max
FROM  (SELECT tablespace_name, SUM(bytes) AS bytes_alloc,
              SUM(CASE autoextensible WHEN 'YES' THEN GREATEST(maxbytes, bytes) ELSE bytes END) AS maxbytes
       FROM   dba_data_files
       GROUP  BY tablespace_name) a
LEFT   JOIN (SELECT tablespace_name, SUM(bytes) AS bytes_free
             FROM   dba_free_space
             GROUP  BY tablespace_name) b
       ON a.tablespace_name = b.tablespace_name
ORDER  BY pct_used_of_max DESC;
```

### Kích thước database

```sql
SELECT ROUND(SUM(bytes) / 1024 / 1024 / 1024) AS datafile_gb FROM dba_data_files;
SELECT ROUND(SUM(bytes) / 1024 / 1024 / 1024) AS segment_gb  FROM dba_segments;
```

`DATAFILE_GB` là dung lượng đã cấp trên đĩa; `SEGMENT_GB` là phần thực sự chứa dữ liệu.

### Temp tablespace và ai đang dùng temp

```sql
SELECT tablespace_name,
       ROUND(tablespace_size / 1048576) AS size_mb,
       ROUND(allocated_space / 1048576) AS alloc_mb,
       ROUND(free_space / 1048576)      AS free_mb
FROM   dba_temp_free_space;

SELECT u.inst_id, s.sid, s.serial#, s.username, u.sql_id, u.segtype,
       ROUND(u.blocks * t.block_size / 1048576) AS used_mb
FROM   gv$tempseg_usage u
JOIN   gv$session s ON s.inst_id = u.inst_id AND s.saddr = u.session_addr
JOIN   dba_tablespaces t ON t.tablespace_name = u.tablespace
ORDER  BY used_mb DESC;
```

Cột cần chú ý: `SEGTYPE` = `SORT`, `HASH`, `LOB_DATA`, `DATA` (global temporary table). Một SQL chiếm hàng chục GB temp thường do hash join/sort thiếu điều kiện. Lỗi điển hình: `ORA-01652 unable to extend temp segment`.

### Undo

```sql
-- Phân bố extent undo theo trạng thái
SELECT tablespace_name, status, ROUND(SUM(bytes) / 1048576) AS mb
FROM   dba_undo_extents
GROUP  BY tablespace_name, status;

-- Thống kê 10 phút một (giữ 4 ngày)
SELECT begin_time, end_time, undoblks, maxquerylen, maxqueryid,
       tuned_undoretention, ssolderrcnt, nospaceerrcnt
FROM   v$undostat
WHERE  begin_time > SYSDATE - 1
ORDER  BY begin_time DESC;
```

Cột cần chú ý: `ACTIVE` là undo của transaction chưa commit (không thể tái dùng); `UNEXPIRED` đang được giữ cho read consistency; `EXPIRED` có thể tái dùng. `SSOLDERRCNT > 0` là đã có `ORA-01555`; `NOSPACEERRCNT > 0` là transaction thiếu undo. `MAXQUERYLEN` (giây) so với `TUNED_UNDORETENTION` cho biết undo có đủ cho query dài nhất không.

### Fast Recovery Area (FRA)

```sql
SELECT name, ROUND(space_limit / 1073741824, 1) AS limit_gb,
       ROUND(space_used / 1073741824, 1)        AS used_gb,
       ROUND(space_reclaimable / 1073741824, 1) AS reclaimable_gb,
       number_of_files
FROM   v$recovery_file_dest;

SELECT file_type, percent_space_used, percent_space_reclaimable, number_of_files
FROM   v$recovery_area_usage;
```

Cột cần chú ý: FRA đầy (`USED - RECLAIMABLE` gần `LIMIT`) sẽ làm archiver dừng và database treo (`ORA-19809`, `ORA-00257`). 19c dùng `V$RECOVERY_AREA_USAGE`; tên cũ `V$FLASH_RECOVERY_AREA_USAGE` vẫn còn nhưng đã deprecated.

### ASM diskgroup (nếu dùng ASM)

```sql
SELECT name, type, state, ROUND(total_mb / 1024) AS total_gb,
       ROUND(free_mb / 1024) AS free_gb, ROUND(usable_file_mb / 1024) AS usable_gb,
       offline_disks
FROM   v$asm_diskgroup;
```

Cột cần chú ý: với redundancy NORMAL/HIGH, nhìn `USABLE_FILE_MB` chứ không nhìn `FREE_MB`. Giá trị âm nghĩa là không còn đủ chỗ để tự phục hồi khi mất một failgroup.

## 7. Redo và archived log

### Redo log group

```sql
SELECT l.thread#, l.group#, l.sequence#, ROUND(l.bytes / 1048576) AS mb,
       l.members, l.status, l.archived, f.member
FROM   v$log l
JOIN   v$logfile f ON f.group# = l.group#
ORDER  BY l.thread#, l.group#;
```

Cột cần chú ý: không có group nào nên ở trạng thái `ACTIVE` quá lâu; nếu tất cả đều `ACTIVE`/`CURRENT`, DBWn hoặc archiver đang chậm ("checkpoint not complete").

### Số lần log switch theo giờ (31 ngày)

```sql
SELECT TO_CHAR(first_time, 'YYYY-MM-DD') AS day,
       SUM(DECODE(TO_CHAR(first_time, 'HH24'), '00', 1, 0)) AS h00,
       SUM(DECODE(TO_CHAR(first_time, 'HH24'), '06', 1, 0)) AS h06,
       SUM(DECODE(TO_CHAR(first_time, 'HH24'), '09', 1, 0)) AS h09,
       SUM(DECODE(TO_CHAR(first_time, 'HH24'), '12', 1, 0)) AS h12,
       SUM(DECODE(TO_CHAR(first_time, 'HH24'), '15', 1, 0)) AS h15,
       SUM(DECODE(TO_CHAR(first_time, 'HH24'), '18', 1, 0)) AS h18,
       SUM(DECODE(TO_CHAR(first_time, 'HH24'), '21', 1, 0)) AS h21,
       COUNT(*) AS total_switches
FROM   v$log_history
WHERE  first_time > SYSDATE - 31
GROUP  BY TO_CHAR(first_time, 'YYYY-MM-DD')
ORDER  BY day;
```

Thêm cột cho các giờ khác theo cùng mẫu. Khuyến nghị chung: khoảng 15-30 phút một lần switch ở giờ cao điểm; nhiều hơn mức đó thì tăng kích thước redo log.

### Lượng archived log sinh ra theo ngày và theo giờ

```sql
SELECT TRUNC(completion_time) AS day,
       ROUND(SUM(blocks * block_size) / 1073741824, 2) AS archived_gb,
       COUNT(*) AS files
FROM   v$archived_log
WHERE  completion_time > SYSDATE - 30
AND    dest_id = 1
GROUP  BY TRUNC(completion_time)
ORDER  BY day DESC;

SELECT TO_CHAR(completion_time, 'YYYY-MM-DD HH24') AS hour,
       ROUND(SUM(blocks * block_size) / 1048576) AS mb, COUNT(*) AS files
FROM   v$archived_log
WHERE  completion_time > SYSDATE - 2
AND    dest_id = 1
GROUP  BY TO_CHAR(completion_time, 'YYYY-MM-DD HH24')
ORDER  BY hour DESC;
```

Cột cần chú ý: lọc `dest_id = 1` để không đếm trùng khi có nhiều đích (ví dụ standby). Lượng archive tăng đột biến thường do batch, rebuild index hoặc ứng dụng lỗi.

### Trạng thái đích archive (kể cả standby)

```sql
SELECT dest_id, dest_name, status, target, destination, error
FROM   v$archive_dest
WHERE  status <> 'INACTIVE';
```

## 8. Backup

```sql
-- Lịch sử job RMAN 14 ngày
SELECT session_key, input_type, status,
       TO_CHAR(start_time, 'YYYY-MM-DD HH24:MI') AS start_time,
       time_taken_display, input_bytes_display, output_bytes_display,
       ROUND(compression_ratio, 2) AS ratio
FROM   v$rman_backup_job_details
WHERE  start_time > SYSDATE - 14
ORDER  BY start_time DESC;

-- Tiến độ RMAN đang chạy
SELECT sid, serial#, opname, sofar, totalwork,
       ROUND(sofar / totalwork * 100, 1) AS pct
FROM   v$session_longops
WHERE  opname LIKE 'RMAN%'
AND    opname NOT LIKE '%aggregate%'
AND    totalwork <> 0
AND    sofar <> totalwork;
```

Cột cần chú ý: `STATUS` phải là `COMPLETED`; `COMPLETED WITH WARNINGS`/`FAILED` cần đọc log RMAN. Kiểm tra mỗi ngày có ít nhất một backup archivelog và theo lịch có backup level 0/1.

## 9. Job và scheduler

```sql
-- Job lỗi trong 24 giờ
SELECT owner, job_name, status, error#,
       TO_CHAR(actual_start_date, 'YYYY-MM-DD HH24:MI') AS started,
       run_duration, SUBSTR(additional_info, 1, 200) AS info
FROM   dba_scheduler_job_run_details
WHERE  log_date > SYSTIMESTAMP - INTERVAL '1' DAY
AND    status <> 'SUCCEEDED'
ORDER  BY log_date DESC;

-- Job đang chạy
SELECT owner, job_name, session_id, running_instance, elapsed_time
FROM   dba_scheduler_running_jobs;

-- Job bị disable hoặc đang broken
SELECT owner, job_name, enabled, state, failure_count, next_run_date
FROM   dba_scheduler_jobs
WHERE  state IN ('BROKEN', 'DISABLED') OR failure_count > 0;

-- Job kiểu cũ DBMS_JOB (19c chuyển thành scheduler job bên dưới)
SELECT job, log_user, what, broken, failures, next_date FROM dba_jobs;

-- Automated maintenance task (gather stats, segment advisor, SQL tuning advisor)
SELECT client_name, status FROM dba_autotask_client;
```

## 10. Object invalid, index unusable, statistics

```sql
-- Object invalid (bỏ qua schema hệ thống)
SELECT owner, object_type, object_name
FROM   dba_objects
WHERE  status = 'INVALID'
AND    owner NOT IN (SELECT username FROM dba_users WHERE oracle_maintained = 'Y')
ORDER  BY owner, object_type;

-- Compile lại cả schema
EXEC DBMS_UTILITY.COMPILE_SCHEMA(schema => 'APP_OWNER', compile_all => FALSE);
-- Hoặc compile toàn DB (chạy với SYSDBA)
@?/rdbms/admin/utlrp.sql

-- Index và partition index UNUSABLE
SELECT owner, index_name, status FROM dba_indexes
WHERE  status = 'UNUSABLE';
SELECT index_owner, index_name, partition_name, status FROM dba_ind_partitions
WHERE  status = 'UNUSABLE';

-- Bảng có statistics cũ (STALE) hoặc chưa có
SELECT owner, table_name, partition_name, last_analyzed, stale_stats
FROM   dba_tab_statistics
WHERE  owner = 'APP_OWNER'
AND    (stale_stats = 'YES' OR last_analyzed IS NULL);

-- Bảng/index có DEGREE > 1 (dễ gây parallel ngoài ý muốn)
SELECT owner, table_name, degree FROM dba_tables
WHERE  TRIM(degree) NOT IN ('1', '0') AND owner NOT IN ('SYS', 'SYSTEM');
SELECT owner, index_name, degree FROM dba_indexes
WHERE  TRIM(degree) NOT IN ('1', '0') AND owner NOT IN ('SYS', 'SYSTEM');
```

Cột cần chú ý: `ORACLE_MAINTAINED` (có từ 12c) giúp lọc user hệ thống thay cho danh sách cứng. Index `UNUSABLE` làm DML/SQL lỗi `ORA-01502` (nếu `SKIP_UNUSABLE_INDEXES = FALSE`) hoặc làm plan đổi sang full scan.

## 11. Distributed transaction treo (ORA-01591)

Khi gặp `ORA-01591: lock held by in-doubt distributed transaction`:

```sql
SELECT local_tran_id, global_tran_id, state, mixed, fail_time, retry_time
FROM   dba_2pc_pending;

SELECT local_tran_id, in_out, database, interface FROM dba_2pc_neighbors;

-- Sau khi xác định kết quả đúng ở site điều phối
COMMIT FORCE '<local_tran_id>';
-- hoặc
ROLLBACK FORCE '<local_tran_id>';

-- Dọn entry còn sót (chạy khi transaction đã được xử lý xong ở mọi site)
EXEC DBMS_TRANSACTION.PURGE_LOST_DB_ENTRY('<local_tran_id>');
COMMIT;
```

Cột cần chú ý: `STATE` = `prepared` cần quyết định commit/rollback; RECO process thường tự giải quyết khi DB link thông lại. Chỉ ép tay khi đã chắc chắn kết quả ở site kia.

## Liên kết

- Giải thích wait event: [Wait events](/tuning/wait-events/)
- Phân tích sâu theo khoảng thời gian: [AWR, ASH và ADDM](/tuning/awr-ash-addm/)
- Bài học: [Concurrency và lock](/lessons/oca/09-concurrency-lock/), [Undo](/lessons/oca/08-undo/)
