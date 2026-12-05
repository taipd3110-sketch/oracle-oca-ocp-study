---
title: "Ngày 23 · SQL tuning"
description: Đọc execution plan, quản lý optimizer statistics, dùng SQL Tuning Advisor, SQL Access Advisor, SQL Tuning Set, SQL Plan Management và SQL Performance Analyzer trong 19c.
sidebar:
  order: 8
---

## Mục tiêu

Sau bài này bạn:

- Lấy và đọc execution plan thực tế của một câu SQL.
- Thu thập, xem, khóa, khôi phục optimizer statistics; dùng preference, pending statistics, extended statistics.
- Hiểu adaptive query optimization trong 19c.
- Dùng SQL Tuning Advisor (thủ công và tự động), SQL profile, SQL Access Advisor, SQL Tuning Set.
- Ổn định plan bằng SQL Plan Management và kiểm thử thay đổi bằng SQL Performance Analyzer.

## Khái niệm chính

### Optimizer và execution plan

**Cost-based optimizer (CBO)** chọn plan có cost ước tính thấp nhất dựa trên statistics (số dòng, số block, số giá trị khác nhau, histogram…) và tham số (`OPTIMIZER_MODE`, mặc định `ALL_ROWS`). Plan gồm **access path** (full table scan, index range/unique/fast full/skip scan…), **join method** (nested loops, hash join, sort merge) và **join order**.

Nguyên nhân plan tệ thường gặp: statistics cũ hoặc thiếu, ước lượng cardinality sai (cột tương quan, dữ liệu lệch), thiếu index, SQL viết kém (hàm trên cột index, chuyển kiểu ngầm).

```sql title="Các cách xem plan"
-- 1. Plan ước tính (có thể khác thực tế)
EXPLAIN PLAN FOR SELECT * FROM hr.employees WHERE department_id = 50;
SELECT * FROM TABLE(DBMS_XPLAN.DISPLAY);

-- 2. Plan thực tế của câu vừa chạy, kèm số dòng thực (A-Rows) so với ước tính (E-Rows)
SELECT /*+ GATHER_PLAN_STATISTICS */ COUNT(*) FROM hr.employees WHERE salary > 10000;
SELECT * FROM TABLE(DBMS_XPLAN.DISPLAY_CURSOR(NULL, NULL, 'ALLSTATS LAST'));

-- 3. Plan theo SQL_ID trong shared pool hoặc trong AWR
SELECT * FROM TABLE(DBMS_XPLAN.DISPLAY_CURSOR('7h35uxf5uhmm1', 0, 'TYPICAL'));
SELECT * FROM TABLE(DBMS_XPLAN.DISPLAY_AWR('7h35uxf5uhmm1'));

-- 4. SQL*Plus autotrace
SET AUTOTRACE TRACEONLY EXPLAIN STATISTICS
```

E-Rows lệch xa A-Rows là dấu hiệu statistics/cardinality có vấn đề.

```text title="Đọc DISPLAY_CURSOR rút gọn"
---------------------------------------------------------------------------
| Id | Operation                    | Name        | E-Rows | A-Rows |Buffers|
---------------------------------------------------------------------------
|  0 | SELECT STATEMENT             |             |        |      1 |    7  |
|  1 |  SORT AGGREGATE              |             |      1 |      1 |    7  |
|* 2 |   TABLE ACCESS FULL          | EMPLOYEES   |     15 |     15 |    7  |
---------------------------------------------------------------------------
```

Tracing chi tiết: `DBMS_MONITOR.SESSION_TRACE_ENABLE(session_id, serial_num, waits=>TRUE, binds=>TRUE)`, file trace trong ADR (`V$DIAG_INFO`), định dạng bằng `tkprof`, gộp nhiều file bằng `trcsess`.

### Optimizer statistics

| Việc | Lệnh |
|---|---|
| Thu thập bảng (cả index) | `DBMS_STATS.GATHER_TABLE_STATS('HR','EMPLOYEES')` |
| Thu thập schema / database | `GATHER_SCHEMA_STATS`, `GATHER_DATABASE_STATS` |
| Dictionary và fixed objects | `GATHER_DICTIONARY_STATS`, `GATHER_FIXED_OBJECTS_STATS` |
| Thống kê hệ thống (CPU, I/O) | `GATHER_SYSTEM_STATS` |
| Khóa không cho thu thập | `LOCK_TABLE_STATS`, `UNLOCK_TABLE_STATS` |
| Khôi phục statistics cũ | `RESTORE_TABLE_STATS('HR','EMPLOYEES', SYSTIMESTAMP - 1)` |
| Đổi thời gian giữ lịch sử (mặc định 31 ngày) | `ALTER_STATS_HISTORY_RETENTION(60)` |
| Xuất/nhập statistics | `CREATE_STAT_TABLE`, `EXPORT_TABLE_STATS`, `IMPORT_TABLE_STATS` |

- Mặc định `ESTIMATE_PERCENT => DBMS_STATS.AUTO_SAMPLE_SIZE` (khuyến nghị: nhanh và chính xác gần như 100%), `METHOD_OPT => 'FOR ALL COLUMNS SIZE AUTO'` (tự quyết histogram theo dữ liệu và cách cột được dùng trong WHERE).
- Bảng **stale** khi > 10% dòng thay đổi (preference `STALE_PERCENT`). Xem `DBA_TAB_STATISTICS.STALE_STATS`, `DBA_TAB_MODIFICATIONS` (gọi `FLUSH_DATABASE_MONITORING_INFO` để cập nhật ngay).
- Loại histogram 12c+: frequency, top-frequency, hybrid (height-balanced chỉ còn khi không dùng AUTO_SAMPLE_SIZE).
- **Online statistics gathering** (12c+): CTAS và `INSERT /*+ APPEND */` vào bảng rỗng tự thu thập statistics bảng.

**Preference** đặt theo bảng/schema/database/global, được dùng khi job tự động chạy:

```sql
EXEC DBMS_STATS.SET_TABLE_PREFS('SH','SALES','INCREMENTAL','TRUE');   -- partitioned table lớn
EXEC DBMS_STATS.SET_TABLE_PREFS('HR','EMPLOYEES','STALE_PERCENT','5');
SELECT DBMS_STATS.GET_PREFS('STALE_PERCENT','HR','EMPLOYEES') FROM dual;
```

**Pending statistics**: thu thập nhưng chưa công bố, thử trước rồi mới publish.

```sql
EXEC DBMS_STATS.SET_TABLE_PREFS('HR','EMPLOYEES','PUBLISH','FALSE');
EXEC DBMS_STATS.GATHER_TABLE_STATS('HR','EMPLOYEES');      -- vào pending
ALTER SESSION SET optimizer_use_pending_statistics = TRUE;  -- thử trong session
EXEC DBMS_STATS.PUBLISH_PENDING_STATS('HR','EMPLOYEES');    -- hoặc DELETE_PENDING_STATS
```

**Extended statistics** cho cột tương quan hoặc biểu thức:

```sql
SELECT DBMS_STATS.CREATE_EXTENDED_STATS('SH','CUSTOMERS','(cust_state_province,country_id)') FROM dual;
SELECT DBMS_STATS.CREATE_EXTENDED_STATS('HR','EMPLOYEES','(UPPER(last_name))') FROM dual;
EXEC DBMS_STATS.GATHER_TABLE_STATS('SH','CUSTOMERS', method_opt => 'FOR ALL COLUMNS SIZE AUTO');
SELECT extension_name, extension FROM dba_stat_extensions WHERE table_name = 'CUSTOMERS';
```

Có thể để Oracle gợi ý column group: `DBMS_STATS.SEED_COL_USAGE` rồi `REPORT_COL_USAGE`, `CREATE_EXTENDED_STATS(owner, table)`.

### Adaptive query optimization

| Tính năng | Tham số 19c | Mặc định |
|---|---|---|
| Adaptive plans (đổi join method lúc chạy, adaptive parallel distribution) | `OPTIMIZER_ADAPTIVE_PLANS` | TRUE |
| Adaptive statistics (SQL plan directive, statistics feedback cho join, dynamic statistics thích ứng) | `OPTIMIZER_ADAPTIVE_STATISTICS` | FALSE |
| Dynamic statistics (sampling lúc parse) | `OPTIMIZER_DYNAMIC_SAMPLING` | 2 |

- Adaptive plan: plan chứa phương án dự phòng; **statistics collector** đếm dòng thực lúc chạy và chọn nested loops hoặc hash join. `DBMS_XPLAN.DISPLAY_CURSOR(format => '+ADAPTIVE')` hiển thị các bước không dùng (đánh dấu `-`).
- **Statistics feedback** (trước là cardinality feedback): lần chạy đầu ước lượng sai nhiều → lần sau re-optimize; `V$SQL.IS_REOPTIMIZABLE`.
- **SQL plan directive**: ghi nhớ chỗ ước lượng sai theo biểu thức, lưu trong SYSAUX (`DBA_SQL_PLAN_DIRECTIVES`).

### SQL Tuning Advisor (STA)

STA phân tích một hoặc nhiều câu SQL và đề xuất: thu thập statistics, **SQL profile**, tạo index, viết lại SQL, plan thay thế (alternative plan từ AWR/cursor cache).

```sql title="Chạy STA thủ công cho một SQL_ID"
DECLARE
  t VARCHAR2(64);
BEGIN
  t := DBMS_SQLTUNE.CREATE_TUNING_TASK(sql_id => 'g0bggfqrddc4w', scope => 'COMPREHENSIVE',
                                       time_limit => 300, task_name => 'tune_g0bg');
  DBMS_SQLTUNE.EXECUTE_TUNING_TASK('tune_g0bg');
END;
/
SET LONG 100000 LINESIZE 200
SELECT DBMS_SQLTUNE.REPORT_TUNING_TASK('tune_g0bg') FROM dual;
-- Chấp nhận SQL profile nếu được đề xuất
EXEC DBMS_SQLTUNE.ACCEPT_SQL_PROFILE(task_name => 'tune_g0bg', name => 'prof_g0bg', force_match => TRUE);
```

- `scope => 'LIMITED'` không đề xuất SQL profile; `COMPREHENSIVE` có.
- **SQL profile** là tập "thông tin bổ trợ" (hệ số điều chỉnh ước lượng, hint) giúp optimizer chọn plan tốt; không cố định plan. `FORCE_MATCH => TRUE` áp dụng cho câu chỉ khác literal. View `DBA_SQL_PROFILES`.
- **Automatic SQL Tuning**: task `SYS_AUTO_SQL_TUNING_TASK` chạy trong maintenance window, chọn top SQL từ AWR, chạy STA. Mặc định **không tự chấp nhận** profile.

```sql
EXEC DBMS_AUTO_SQLTUNE.SET_AUTO_TUNING_TASK_PARAMETER('ACCEPT_SQL_PROFILES', 'TRUE');
SELECT DBMS_AUTO_SQLTUNE.REPORT_AUTO_TUNING_TASK FROM dual;
```

(Tài liệu lab 12c dùng `DBMS_SQLTUNE.SET_AUTO_TUNING_TASK_PARAMETER`; từ 12c gói khuyến nghị là `DBMS_AUTO_SQLTUNE`.)

### SQL Tuning Set (STS)

**STS** là tập câu SQL kèm ngữ cảnh thực thi (bind, plan, statistics thực thi), làm đầu vào cho STA, SQL Access Advisor, SPM, SPA; có thể chuyển sang database khác (`PACK_STGTAB_SQLSET` / `UNPACK_STGTAB_SQLSET`).

```sql
EXEC DBMS_SQLTUNE.CREATE_SQLSET(sqlset_name => 'peak_sts');
DECLARE
  c DBMS_SQLTUNE.SQLSET_CURSOR;
BEGIN
  OPEN c FOR SELECT VALUE(p) FROM TABLE(
    DBMS_SQLTUNE.SELECT_CURSOR_CACHE('parsing_schema_name = ''SH''', NULL, NULL, NULL, NULL, 1, NULL, 'ALL')) p;
  DBMS_SQLTUNE.LOAD_SQLSET(sqlset_name => 'peak_sts', populate_cursor => c);
END;
/
SELECT sql_id, executions, elapsed_time FROM dba_sqlset_statements WHERE sqlset_name = 'PEAK_STS';
```

Nguồn khác: `SELECT_WORKLOAD_REPOSITORY` (từ AWR), `CAPTURE_CURSOR_CACHE_SQLSET` (lấy mẫu liên tục).

### SQL Access Advisor

Phân tích một workload (STS, cursor cache, câu đơn) để đề xuất **index**, **materialized view**, **MV log**, **partitioning**, kể cả xóa index không dùng. Gói `DBMS_ADVISOR` (ví dụ `DBMS_ADVISOR.QUICK_TUNE(DBMS_ADVISOR.SQLACCESS_ADVISOR, 'task1', 'SELECT ...')`). Khác STA: STA tối ưu từng câu; Access Advisor tối ưu cấu trúc cho cả workload.

### SQL Plan Management (SPM)

**SPM** ngăn plan thoái hóa: optimizer chỉ dùng plan đã được chấp nhận (**accepted**) trong **SQL plan baseline**. Plan mới tốt hơn được ghi lại (unaccepted) và chỉ được dùng sau khi **evolve** (kiểm chứng tốt hơn).

| Tham số | Mặc định | Ý nghĩa |
|---|---|---|
| `OPTIMIZER_CAPTURE_SQL_PLAN_BASELINES` | FALSE | TRUE: tự tạo baseline cho câu lặp lại (chạy ≥ 2 lần) |
| `OPTIMIZER_USE_SQL_PLAN_BASELINES` | TRUE | Dùng baseline đã có |

```sql title="Nạp plan tốt hiện tại vào baseline"
DECLARE n PLS_INTEGER;
BEGIN
  n := DBMS_SPM.LOAD_PLANS_FROM_CURSOR_CACHE(sql_id => 'g0bggfqrddc4w');
  -- hoặc LOAD_PLANS_FROM_SQLSET, LOAD_PLANS_FROM_AWR (12.2+)
END;
/
SELECT sql_handle, plan_name, origin, enabled, accepted, fixed FROM dba_sql_plan_baselines;
```

```sql title="Evolve plan chưa được chấp nhận"
DECLARE t VARCHAR2(64); e VARCHAR2(64); r CLOB; n PLS_INTEGER;
BEGIN
  t := DBMS_SPM.CREATE_EVOLVE_TASK(sql_handle => 'SQL_8f3a...');
  e := DBMS_SPM.EXECUTE_EVOLVE_TASK(task_name => t);
  r := DBMS_SPM.REPORT_EVOLVE_TASK(task_name => t);
  n := DBMS_SPM.IMPLEMENT_EVOLVE_TASK(task_name => t);   -- chấp nhận plan đã được chứng minh tốt hơn
END;
/
```

- Plan được dùng phải **ENABLED = YES** và **ACCEPTED = YES**. **FIXED = YES** được ưu tiên; plan mới không được tự thêm làm ứng viên cho baseline fixed.
- Task tự động `SYS_AUTO_SPM_EVOLVE_TASK` (12c+) chạy trong maintenance window, mặc định tự chấp nhận plan đã chứng minh tốt hơn (`ACCEPT_PLANS = TRUE`).
- `DBMS_SPM.ALTER_SQL_PLAN_BASELINE` đổi `ENABLED`, `FIXED`; `DROP_SQL_PLAN_BASELINE` xóa. Baseline lưu trong SQL Management Base (SYSAUX); `DBMS_SPM.CONFIGURE('space_budget_percent', ...)`, `'plan_retention_weeks'` (mặc định 53).
- Thứ tự ưu tiên khi có nhiều cơ chế: baseline quyết định plan được phép; SQL profile tác động lên quá trình sinh plan; plan sinh ra vẫn phải khớp baseline đã chấp nhận.

### SQL Performance Analyzer (SPA) và Database Replay

Thuộc **Real Application Testing** (license riêng):

- **SPA** (`DBMS_SQLPA`): chạy một STS trước và sau thay đổi (nâng cấp, đổi tham số, statistics mới, index) rồi so sánh từng câu: cải thiện, thoái hóa, không đổi. `CREATE_ANALYSIS_TASK` → `EXECUTE_ANALYSIS_TASK(execution_type => 'TEST EXECUTE')` trước/sau → `EXECUTE_ANALYSIS_TASK(execution_type => 'COMPARE PERFORMANCE')` → `REPORT_ANALYSIS_TASK`.
- **Database Replay** (`DBMS_WORKLOAD_CAPTURE`, `DBMS_WORKLOAD_REPLAY`, client `wrc`): ghi lại toàn bộ workload thật (kể cả concurrency, timing) và phát lại trên hệ thống test.

## Lệnh và view thường dùng

| Mục đích | View |
|---|---|
| SQL trong shared pool | `V$SQL`, `V$SQLAREA`, `V$SQL_PLAN`, `V$SQL_PLAN_STATISTICS_ALL` |
| SQL lịch sử | `DBA_HIST_SQLSTAT`, `DBA_HIST_SQL_PLAN`, `DBA_HIST_SQLTEXT` |
| Statistics | `DBA_TAB_STATISTICS`, `DBA_TAB_COL_STATISTICS`, `DBA_IND_STATISTICS`, `DBA_TAB_STATS_HISTORY` |
| Preference | `DBA_TAB_STAT_PREFS`, `DBMS_STATS.GET_PREFS` |
| Advisor | `DBA_ADVISOR_TASKS`, `DBA_ADVISOR_FINDINGS`, `DBA_ADVISOR_RECOMMENDATIONS` |
| Profile / baseline / directive | `DBA_SQL_PROFILES`, `DBA_SQL_PLAN_BASELINES`, `DBA_SQL_PLAN_DIRECTIVES` |
| STS | `DBA_SQLSET`, `DBA_SQLSET_STATEMENTS` |

```sql title="Top SQL theo elapsed time"
SQL> SELECT sql_id, executions, ROUND(elapsed_time/1e6) AS ela_s,
            ROUND(elapsed_time/NULLIF(executions,0)/1e3) AS ms_per_exec, plan_hash_value
     FROM v$sql ORDER BY elapsed_time DESC FETCH FIRST 5 ROWS ONLY;

SQL_ID        EXECUTIONS ELA_S MS_PER_EXEC PLAN_HASH_VALUE
------------- ---------- ----- ----------- ---------------
g0bggfqrddc4w        120  2210       18417      3012875540
7h35uxf5uhmm1      90211   940          10      1428371632
```

## Điểm hay ra thi

- `EXPLAIN PLAN` cho plan ước tính; `DISPLAY_CURSOR` cho plan thực sự đã chạy.
- Stale mặc định khi > 10% dòng thay đổi; lịch sử statistics giữ 31 ngày.
- `PUBLISH = FALSE` → statistics vào pending; dùng thử với `OPTIMIZER_USE_PENDING_STATISTICS = TRUE`.
- 19c: `OPTIMIZER_ADAPTIVE_PLANS` mặc định TRUE, `OPTIMIZER_ADAPTIVE_STATISTICS` mặc định FALSE.
- SQL profile không cố định plan; SQL plan baseline giới hạn tập plan được dùng.
- Automatic SQL Tuning mặc định không tự accept profile; SPM evolve tự động mặc định có accept plan.
- Baseline chỉ được dùng khi ENABLED và ACCEPTED; FIXED được ưu tiên.
- `OPTIMIZER_CAPTURE_SQL_PLAN_BASELINES` mặc định FALSE; `OPTIMIZER_USE_SQL_PLAN_BASELINES` mặc định TRUE.
- STA tối ưu từng câu; SQL Access Advisor đề xuất cấu trúc (index, MV, partition) cho workload.
- STS là đầu vào chung cho STA, Access Advisor, SPM, SPA.

## Khác biệt 12c → 19c

- 12.1 có một tham số `OPTIMIZER_ADAPTIVE_FEATURES`; 12.2+ tách thành `OPTIMIZER_ADAPTIVE_PLANS` và `OPTIMIZER_ADAPTIVE_STATISTICS` (mặc định FALSE để giảm rủi ro plan thay đổi).
- 12.2: `DBMS_SPM.LOAD_PLANS_FROM_AWR`.
- 19c có Automatic Indexing, Real-Time Statistics, High-Frequency Automatic Statistics Collection, SQL Quarantine nhưng chỉ bật được trên Exadata/Autonomous theo chính sách license; trên máy lab thường thì không dùng được. Câu hỏi thi về 19c on-premises nên ưu tiên các tính năng chung ở trên.

## Tự kiểm tra

1. Một câu SQL đột nhiên chậm sau khi job thống kê ban đêm chạy. Hai cách nhanh để quay lại plan cũ?
2. Vì sao một SQL profile có thể vẫn dẫn tới plan khác sau khi dữ liệu thay đổi nhiều?
3. Optimizer đánh giá sai số dòng khi lọc `country = 'VN' AND city = 'Hanoi'`. Bạn dùng công cụ statistics nào?
4. Bạn sắp nâng `COMPATIBLE`/`OPTIMIZER_FEATURES_ENABLE` và muốn biết câu nào thoái hóa. Công cụ nào, đầu vào gì?
5. Trong `DBA_SQL_PLAN_BASELINES`, một plan có `ENABLED=YES, ACCEPTED=NO`. Optimizer có dùng nó không, và làm sao để nó được dùng?

<details><summary>Đáp án</summary>

1. `DBMS_STATS.RESTORE_TABLE_STATS` về thời điểm trước job (rồi khóa nếu cần); hoặc nạp plan cũ (từ AWR/cursor cache/STS) vào SQL plan baseline và đặt FIXED.
2. Profile chỉ cung cấp thông tin điều chỉnh cho optimizer, không khóa plan; khi statistics/dữ liệu đổi, optimizer có thể ra plan khác.
3. Extended statistics dạng column group `(country, city)` (có thể dùng `SEED_COL_USAGE` để phát hiện), sau đó gather lại với `SIZE AUTO`.
4. SQL Performance Analyzer với một STS đại diện workload; chạy TEST EXECUTE trước và sau thay đổi rồi COMPARE PERFORMANCE.
5. Không dùng (chỉ plan ACCEPTED). Evolve bằng `DBMS_SPM.CREATE_EVOLVE_TASK`/`EXECUTE_EVOLVE_TASK`/`IMPLEMENT_EVOLVE_TASK` (hoặc chờ task tự động), hoặc dùng hàm cũ `DBMS_SPM.EVOLVE_SQL_PLAN_BASELINE` với `verify => 'NO'` để chấp nhận không kiểm chứng.

</details>

## Liên kết

- Lab: [/labs/lab-19-sql-tuning/](/labs/lab-19-sql-tuning/)
- Luyện câu hỏi: [/luyen-thi/?exam=1z0-083&topic=performance](/luyen-thi/?exam=1z0-083&topic=performance)
- SQL Tuning Guide 19c: https://docs.oracle.com/en/database/oracle/oracle-database/19/tgsql/
- PL/SQL Packages and Types Reference 19c (`DBMS_STATS`, `DBMS_SQLTUNE`, `DBMS_SPM`, `DBMS_SQLPA`): https://docs.oracle.com/en/database/oracle/oracle-database/19/arpls/
