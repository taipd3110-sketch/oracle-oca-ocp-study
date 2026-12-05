---
title: AWR, ASH và SQL tuning
description: Lệnh tạo snapshot và xuất báo cáo AWR/ASH/ADDM, xem execution plan, chạy SQL Tuning Advisor, quản lý statistics và SQL Plan Management trên Oracle 19c.
sidebar:
  order: 8
---

AWR, ASH, ADDM cần **Diagnostics Pack**; SQL Tuning Advisor, SQL Monitor cần **Tuning Pack**. Không có license: dùng Statspack (`@?/rdbms/admin/spcreate.sql`) và `V$` view. Cách đọc báo cáo: [AWR, ASH và ADDM](/tuning/awr-ash-addm/); lý thuyết tuning SQL: [SQL tuning](/tuning/sql-tuning/).

## AWR snapshot và cấu hình

```sql
SELECT snap_interval, retention, topnsql FROM dba_hist_wr_control;

-- Snapshot 30 phút, giữ 31 ngày (đơn vị phút)
EXEC DBMS_WORKLOAD_REPOSITORY.MODIFY_SNAPSHOT_SETTINGS(interval => 30, retention => 44640);

-- Chụp snapshot tay (trước và sau một đợt test)
EXEC DBMS_WORKLOAD_REPOSITORY.CREATE_SNAPSHOT;

SELECT snap_id, begin_interval_time, end_interval_time
FROM   dba_hist_snapshot
WHERE  begin_interval_time > SYSDATE - 1
ORDER  BY snap_id;

-- Baseline để so sánh
EXEC DBMS_WORKLOAD_REPOSITORY.CREATE_BASELINE(start_snap_id => 100, end_snap_id => 110, baseline_name => 'PEAK_MONDAY');

-- Dung lượng SYSAUX của AWR
SELECT occupant_name, ROUND(space_usage_kbytes / 1024) AS mb
FROM   v$sysaux_occupants ORDER BY space_usage_kbytes DESC;
```

## Xuất báo cáo

```sql
@?/rdbms/admin/awrrpt.sql      -- AWR instance hiện tại (html hoặc text)
@?/rdbms/admin/awrrpti.sql     -- chọn DBID/instance
@?/rdbms/admin/awrgrpt.sql     -- AWR toàn cluster RAC
@?/rdbms/admin/awrddrpt.sql    -- so sánh hai khoảng thời gian
@?/rdbms/admin/awrsqrpt.sql    -- một sql_id trong khoảng snapshot
@?/rdbms/admin/ashrpt.sql      -- ASH report theo khoảng thời gian
@?/rdbms/admin/addmrpt.sql     -- ADDM cho khoảng snapshot
@?/rdbms/admin/awrextr.sql     -- export AWR sang dump để phân tích nơi khác
```

Trong CDB 19c, đứng ở root để có báo cáo cấp CDB; đứng trong PDB để có báo cáo PDB (AWR cấp PDB cần `awr_pdb_autoflush_enabled = TRUE` để có snapshot tự động).

Sinh báo cáo không cần trả lời câu hỏi tương tác:

```sql
SET PAGESIZE 0 LINESIZE 32767 TRIMSPOOL ON HEADING OFF FEEDBACK OFF
SPOOL /tmp/awr_100_110.html
SELECT output FROM TABLE(DBMS_WORKLOAD_REPOSITORY.AWR_REPORT_HTML(
         (SELECT dbid FROM v$database), 1, 100, 110));
SPOOL OFF
```

## ASH truy vấn trực tiếp

```sql
-- Top SQL 30 phút gần nhất
SELECT sql_id, COUNT(*) AS samples,
       ROUND(COUNT(*) * 100 / SUM(COUNT(*)) OVER (), 1) AS pct
FROM   v$active_session_history
WHERE  sample_time > SYSTIMESTAMP - INTERVAL '30' MINUTE
AND    sql_id IS NOT NULL
GROUP  BY sql_id
ORDER  BY samples DESC
FETCH  FIRST 10 ROWS ONLY;

-- Một khoảng trong quá khứ (dữ liệu AWR, mỗi 10 giây một sample)
SELECT TO_CHAR(sample_time, 'HH24:MI') AS minute, NVL(event, 'ON CPU') AS event, COUNT(*) * 10 AS db_time_s
FROM   dba_hist_active_sess_history
WHERE  sample_time BETWEEN TIMESTAMP '2026-12-04 09:00:00' AND TIMESTAMP '2026-12-04 10:00:00'
GROUP  BY TO_CHAR(sample_time, 'HH24:MI'), event
ORDER  BY minute, db_time_s DESC;

-- Ai chặn nhiều nhất trong 1 giờ
SELECT blocking_session, blocking_session_serial#, COUNT(*) AS samples
FROM   v$active_session_history
WHERE  sample_time > SYSTIMESTAMP - INTERVAL '1' HOUR
AND    blocking_session IS NOT NULL
GROUP  BY blocking_session, blocking_session_serial#
ORDER  BY samples DESC;
```

## ADDM

```sql
DECLARE
  l_task VARCHAR2(60) := 'ADDM_100_110';
BEGIN
  DBMS_ADDM.ANALYZE_DB(l_task, 100, 110);
END;
/
SELECT DBMS_ADDM.GET_REPORT('ADDM_100_110') FROM dual;

-- Kết quả ADDM tự động sau mỗi snapshot
SELECT f.task_name, f.type, f.message, f.impact
FROM   dba_advisor_findings f
JOIN   dba_advisor_tasks t ON t.task_id = f.task_id
WHERE  t.advisor_name = 'ADDM'
AND    t.created > SYSDATE - 1
ORDER  BY f.impact DESC;
```

## Execution plan

```sql
-- Plan dự kiến (chưa chạy)
EXPLAIN PLAN FOR SELECT * FROM app_owner.orders WHERE customer_id = 42;
SELECT * FROM TABLE(DBMS_XPLAN.DISPLAY);

-- Plan thực tế của câu vừa chạy trong session, kèm số dòng thật
SELECT /*+ GATHER_PLAN_STATISTICS */ * FROM app_owner.orders WHERE customer_id = 42;
SELECT * FROM TABLE(DBMS_XPLAN.DISPLAY_CURSOR(NULL, NULL, 'ALLSTATS LAST'));

-- Plan của một sql_id trong shared pool
SELECT * FROM TABLE(DBMS_XPLAN.DISPLAY_CURSOR('&sql_id', NULL, 'TYPICAL +PEEKED_BINDS'));

-- Mọi plan của sql_id trong AWR
SELECT * FROM TABLE(DBMS_XPLAN.DISPLAY_WORKLOAD_REPOSITORY('&sql_id'));   -- 19c; bản cũ: DISPLAY_AWR

-- Lịch sử plan và thời gian từng plan
SELECT snap_id, plan_hash_value, executions_delta,
       ROUND(elapsed_time_delta / NULLIF(executions_delta, 0) / 1e3, 1) AS ms_per_exec
FROM   dba_hist_sqlstat
WHERE  sql_id = '&sql_id'
ORDER  BY snap_id;
```

Trong SQL*Plus: `SET AUTOTRACE TRACEONLY EXPLAIN STATISTICS`.

## SQL Monitor (Tuning Pack)

Tự động cho câu chạy song song hoặc chạy quá 5 giây CPU/I/O; ép bằng hint `/*+ MONITOR */`.

```sql
SELECT sql_id, sql_exec_id, status, username,
       ROUND(elapsed_time / 1e6) AS elapsed_s, ROUND(cpu_time / 1e6) AS cpu_s
FROM   v$sql_monitor
ORDER  BY sql_exec_start DESC
FETCH  FIRST 20 ROWS ONLY;

SET LONG 10000000 LONGCHUNKSIZE 10000000 PAGESIZE 0 LINESIZE 32767
SELECT DBMS_SQLTUNE.REPORT_SQL_MONITOR(sql_id => '&sql_id', type => 'TEXT') FROM dual;
-- type => 'ACTIVE' cho báo cáo HTML tương tác
```

## SQL Tuning Advisor

```sql
DECLARE
  l_task VARCHAR2(64);
BEGIN
  l_task := DBMS_SQLTUNE.CREATE_TUNING_TASK(sql_id => '&sql_id', time_limit => 600,
                                            task_name => 'TUNE_SQL1');
  DBMS_SQLTUNE.EXECUTE_TUNING_TASK('TUNE_SQL1');
END;
/
SET LONG 1000000
SELECT DBMS_SQLTUNE.REPORT_TUNING_TASK('TUNE_SQL1') FROM dual;

-- Chấp nhận SQL profile được đề xuất
EXEC DBMS_SQLTUNE.ACCEPT_SQL_PROFILE(task_name => 'TUNE_SQL1', name => 'PROF_SQL1', force_match => TRUE);
SELECT name, status, force_matching, created FROM dba_sql_profiles;
EXEC DBMS_SQLTUNE.DROP_SQL_PROFILE('PROF_SQL1');
```

Automatic SQL Tuning chạy trong maintenance window (`sys_auto_sql_tuning_task`); kết quả: `DBMS_AUTO_SQLTUNE.REPORT_AUTO_TUNING_TASK`.

## Optimizer statistics

```sql
EXEC DBMS_STATS.GATHER_TABLE_STATS('APP_OWNER', 'ORDERS', cascade => TRUE, degree => 4);
EXEC DBMS_STATS.GATHER_SCHEMA_STATS('APP_OWNER', options => 'GATHER STALE');
EXEC DBMS_STATS.GATHER_DICTIONARY_STATS;
EXEC DBMS_STATS.GATHER_FIXED_OBJECTS_STATS;      -- sau khi có tải đại diện
EXEC DBMS_STATS.GATHER_SYSTEM_STATS('NOWORKLOAD');   -- thường không cần, cân nhắc

-- Histogram có chủ đích
EXEC DBMS_STATS.GATHER_TABLE_STATS('APP_OWNER', 'ORDERS', method_opt => 'FOR COLUMNS status SIZE 254');

-- Preference và khóa statistics
EXEC DBMS_STATS.SET_TABLE_PREFS('APP_OWNER', 'ORDERS', 'INCREMENTAL', 'TRUE');
SELECT DBMS_STATS.GET_PREFS('STALE_PERCENT', 'APP_OWNER', 'ORDERS') FROM dual;
EXEC DBMS_STATS.LOCK_TABLE_STATS('APP_OWNER', 'ORDERS_STAGE');

-- Backup/khôi phục statistics
EXEC DBMS_STATS.CREATE_STAT_TABLE('DBA_OPS', 'STATS_BAK');
EXEC DBMS_STATS.EXPORT_SCHEMA_STATS('APP_OWNER', 'STATS_BAK', statown => 'DBA_OPS');
EXEC DBMS_STATS.RESTORE_TABLE_STATS('APP_OWNER', 'ORDERS', SYSTIMESTAMP - INTERVAL '1' DAY);

-- Gather chưa publish, thử trước
EXEC DBMS_STATS.SET_TABLE_PREFS('APP_OWNER', 'ORDERS', 'PUBLISH', 'FALSE');
ALTER SESSION SET optimizer_use_pending_statistics = TRUE;
EXEC DBMS_STATS.PUBLISH_PENDING_STATS('APP_OWNER', 'ORDERS');

SELECT table_name, num_rows, blocks, last_analyzed, stale_stats
FROM   dba_tab_statistics WHERE owner = 'APP_OWNER';
SELECT column_name, num_distinct, num_nulls, histogram
FROM   dba_tab_col_statistics WHERE owner = 'APP_OWNER' AND table_name = 'ORDERS';
```

## SQL Plan Management (SPM)

```sql
-- Nạp plan tốt hiện có trong cursor cache làm baseline (fixed)
DECLARE n PLS_INTEGER;
BEGIN
  n := DBMS_SPM.LOAD_PLANS_FROM_CURSOR_CACHE(sql_id => '&sql_id', plan_hash_value => &phv, fixed => 'YES');
  DBMS_OUTPUT.PUT_LINE(n || ' plan(s) loaded');
END;
/

-- Nạp plan từ AWR (12.2+)
DECLARE n PLS_INTEGER;
BEGIN
  n := DBMS_SPM.LOAD_PLANS_FROM_AWR(begin_snap => 100, end_snap => 110,
                                    basic_filter => q'[sql_id = 'abcd1234efgh5']');
END;
/

SELECT sql_handle, plan_name, enabled, accepted, fixed, origin, last_executed
FROM   dba_sql_plan_baselines;

-- Evolve: kiểm chứng plan mới rồi accept
SELECT DBMS_SPM.EVOLVE_SQL_PLAN_BASELINE(sql_handle => '&sql_handle') FROM dual;

-- Tắt hoặc xóa
DECLARE n PLS_INTEGER;
BEGIN
  n := DBMS_SPM.ALTER_SQL_PLAN_BASELINE(sql_handle => '&sql_handle', plan_name => '&plan_name',
                                        attribute_name => 'ENABLED', attribute_value => 'NO');
  n := DBMS_SPM.DROP_SQL_PLAN_BASELINE(sql_handle => '&sql_handle');
END;
/
```

Tham số: `optimizer_capture_sql_plan_baselines` (mặc định `FALSE`), `optimizer_use_sql_plan_baselines` (mặc định `TRUE`).

## Xóa một cursor khỏi shared pool (ép hard parse lại)

```sql
SELECT address, hash_value FROM v$sqlarea WHERE sql_id = '&sql_id';
EXEC DBMS_SHARED_POOL.PURGE('&address,&hash_value', 'C');
```

## Automatic Indexing (19c, chỉ Exadata/Autonomous)

```sql
EXEC DBMS_AUTO_INDEX.CONFIGURE('AUTO_INDEX_MODE', 'REPORT ONLY');
SELECT DBMS_AUTO_INDEX.REPORT_ACTIVITY() FROM dual;
```

Tính năng này chỉ được phép dùng trên Exadata và Oracle Cloud (theo Licensing Information 19c).

## Liên kết

- [SQL tuning](/tuning/sql-tuning/), [AWR, ASH và ADDM](/tuning/awr-ash-addm/), [Wait events](/tuning/wait-events/)
- Bài học: [Performance và AWR](/lessons/ocp/07-performance-awr/), [SQL tuning](/lessons/ocp/08-sql-tuning/)
- [SQL Tuning Guide 19c](https://docs.oracle.com/en/database/oracle/oracle-database/19/tgsql/)
