---
title: "Ngày 24 · Resource Manager và Scheduler"
description: Phân bổ tài nguyên bằng Database Resource Manager (non-CDB, CDB plan, PDB plan, performance profile) và tự động hóa công việc bằng Oracle Scheduler.
sidebar:
  order: 9
---

## Mục tiêu

Sau bài này bạn:

- Giải thích consumer group, resource plan, plan directive, mapping và pending area.
- Tạo resource plan giới hạn CPU, parallel, số session active, thời gian chạy, idle time.
- Phân bổ tài nguyên giữa các PDB bằng CDB resource plan và performance profile.
- Tạo job, program, schedule, job class, window, chain bằng `DBMS_SCHEDULER`.
- Kết nối Scheduler với Resource Manager (job class → consumer group, window → resource plan).

## Phần 1: Database Resource Manager

### Thành phần

| Thành phần | Định nghĩa |
|---|---|
| **Consumer group** | Nhóm session có cùng nhu cầu tài nguyên (OLTP, BATCH, REPORT…) |
| **Resource plan** | Tập các directive; mỗi lúc chỉ một plan (top plan) active ở mỗi container |
| **Plan directive** | Gán tài nguyên/giới hạn cho một consumer group hoặc subplan trong plan |
| **Mapping** | Quy tắc đưa session vào consumer group theo user, service, module, program, máy… |
| **Pending area** | Vùng làm việc tạm: mọi thay đổi phải tạo trong pending area, validate rồi submit |

Group có sẵn: `SYS_GROUP` (SYS, SYSTEM), `OTHER_GROUPS` (mọi session không thuộc group nào trong plan đang active — **bắt buộc có directive** trong mỗi plan), `DEFAULT_CONSUMER_GROUP` (group ban đầu mặc định của user), `BATCH_GROUP`, `INTERACTIVE_GROUP`, `ORA$AUTOTASK`, `LOW_GROUP`. Plan có sẵn: `DEFAULT_PLAN`, `DEFAULT_MAINTENANCE_PLAN`, `INTERNAL_PLAN`, `MIXED_WORKLOAD_PLAN`…

Quyền quản trị: `ADMINISTER_RESOURCE_MANAGER` (cấp qua `DBMS_RESOURCE_MANAGER_PRIVS.GRANT_SYSTEM_PRIVILEGE`). Có sẵn trong role DBA.

### Các directive quan trọng

| Tham số directive | Tác dụng |
|---|---|
| `MGMT_P1` … `MGMT_P8` | % CPU theo mức ưu tiên khi CPU bị tranh chấp; phần dư của mức trên chia xuống mức dưới |
| `UTILIZATION_LIMIT` | Trần % CPU tuyệt đối, kể cả khi CPU rảnh |
| `PARALLEL_DEGREE_LIMIT_P1` | DOP tối đa cho một thao tác |
| `PARALLEL_SERVER_LIMIT` | % parallel server tối đa group được dùng (12c+) |
| `ACTIVE_SESS_POOL_P1`, `QUEUEING_P1` | Số session active tối đa; còn lại xếp hàng; timeout hàng đợi (giây) |
| `MAX_EST_EXEC_TIME` | Từ chối câu lệnh có thời gian ước tính vượt ngưỡng (giây) |
| `SWITCH_GROUP` + `SWITCH_TIME` / `SWITCH_IO_MEGABYTES` / `SWITCH_IO_REQS` | Chuyển session sang group khác (hoặc `CANCEL_SQL`, `KILL_SESSION`) khi vượt ngưỡng |
| `SWITCH_ESTIMATE` | TRUE: chuyển group ngay dựa trên ước tính trước khi chạy |
| `SWITCH_FOR_CALL` | TRUE: sau khi top call kết thúc thì quay về group ban đầu |
| `UNDO_POOL` | Lượng undo tối đa (KB) của group |
| `MAX_IDLE_TIME`, `MAX_IDLE_BLOCKER_TIME` | Kill session idle quá lâu / idle mà đang block session khác (giây) |

### Tạo plan cho non-CDB hoặc trong một PDB

```sql title="Plan ngày: OLTP ưu tiên, REPORT bị giới hạn"
BEGIN
  DBMS_RESOURCE_MANAGER.CREATE_PENDING_AREA;
  DBMS_RESOURCE_MANAGER.CREATE_CONSUMER_GROUP('OLTP',   'Giao dịch trực tuyến');
  DBMS_RESOURCE_MANAGER.CREATE_CONSUMER_GROUP('REPORT', 'Báo cáo');
  DBMS_RESOURCE_MANAGER.CREATE_PLAN('DAY_PLAN', 'Giờ hành chính');

  DBMS_RESOURCE_MANAGER.CREATE_PLAN_DIRECTIVE(plan => 'DAY_PLAN', group_or_subplan => 'SYS_GROUP',
      comment => 'admin', mgmt_p1 => 20);
  DBMS_RESOURCE_MANAGER.CREATE_PLAN_DIRECTIVE(plan => 'DAY_PLAN', group_or_subplan => 'OLTP',
      comment => 'oltp', mgmt_p2 => 70, max_idle_blocker_time => 300);
  DBMS_RESOURCE_MANAGER.CREATE_PLAN_DIRECTIVE(plan => 'DAY_PLAN', group_or_subplan => 'REPORT',
      comment => 'report', mgmt_p2 => 20, utilization_limit => 30, parallel_degree_limit_p1 => 4,
      switch_group => 'CANCEL_SQL', switch_time => 1800);
  DBMS_RESOURCE_MANAGER.CREATE_PLAN_DIRECTIVE(plan => 'DAY_PLAN', group_or_subplan => 'OTHER_GROUPS',
      comment => 'còn lại', mgmt_p2 => 10);

  DBMS_RESOURCE_MANAGER.SET_CONSUMER_GROUP_MAPPING(DBMS_RESOURCE_MANAGER.ORACLE_USER, 'APP_OLTP', 'OLTP');
  DBMS_RESOURCE_MANAGER.SET_CONSUMER_GROUP_MAPPING(DBMS_RESOURCE_MANAGER.SERVICE_NAME, 'REPORT_SVC', 'REPORT');

  DBMS_RESOURCE_MANAGER.VALIDATE_PENDING_AREA;
  DBMS_RESOURCE_MANAGER.SUBMIT_PENDING_AREA;
END;
/
-- User phải có quyền switch vào group được map
EXEC DBMS_RESOURCE_MANAGER_PRIVS.GRANT_SWITCH_CONSUMER_GROUP('APP_OLTP', 'OLTP', FALSE);
ALTER SYSTEM SET resource_manager_plan = 'DAY_PLAN';
```

- Khi nhiều mapping cùng khớp, thứ tự ưu tiên thuộc tính đặt bằng `SET_CONSUMER_GROUP_MAPPING_PRI` (mặc định: `EXPLICIT` cao nhất, rồi các tổ hợp service/module/action, `SERVICE_NAME`, rồi `ORACLE_USER`, `CLIENT_PROGRAM`, `CLIENT_OS_USER`, `CLIENT_MACHINE`; xem `DBA_RSRC_MAPPING_PRIORITY`).
- Đổi group thủ công: `DBMS_RESOURCE_MANAGER.SWITCH_CONSUMER_GROUP_FOR_SESS(sid, serial#, 'REPORT')`, hoặc `SWITCH_CONSUMER_GROUP_FOR_USER`; session tự đổi: `DBMS_SESSION.SWITCH_CURRENT_CONSUMER_GROUP`.
- **Instance caging**: đặt `CPU_COUNT` nhỏ hơn số CPU và bật một resource plan bất kỳ → instance không dùng quá số CPU đó.
- `ALTER SYSTEM SET resource_manager_plan = 'FORCE:DAY_PLAN'` ngăn Scheduler window đổi plan.

### Resource Manager trong CDB

Hai tầng:

1. **CDB resource plan** (ở root) chia tài nguyên giữa các PDB bằng **shares** và giới hạn.
2. **PDB resource plan** (trong từng PDB) chia phần của PDB đó cho các consumer group, như plan non-CDB nhưng có giới hạn: không có subplan, tối đa 8 consumer group, chỉ một mức ưu tiên (không dùng nhiều mức `MGMT_P1..P8`).

```sql title="CDB plan"
BEGIN
  DBMS_RESOURCE_MANAGER.CREATE_PENDING_AREA;
  DBMS_RESOURCE_MANAGER.CREATE_CDB_PLAN(plan => 'CDB_PLAN', comment => 'Chia tài nguyên giữa PDB');
  DBMS_RESOURCE_MANAGER.CREATE_CDB_PLAN_DIRECTIVE(plan => 'CDB_PLAN', pluggable_database => 'SALES',
      shares => 3, utilization_limit => 100, parallel_server_limit => 100);
  DBMS_RESOURCE_MANAGER.CREATE_CDB_PLAN_DIRECTIVE(plan => 'CDB_PLAN', pluggable_database => 'HR',
      shares => 1, utilization_limit => 50, parallel_server_limit => 50);
  -- Directive mặc định cho PDB không có directive riêng
  DBMS_RESOURCE_MANAGER.UPDATE_CDB_DEFAULT_DIRECTIVE(plan => 'CDB_PLAN', new_shares => 1, new_utilization_limit => 40);
  DBMS_RESOURCE_MANAGER.VALIDATE_PENDING_AREA;
  DBMS_RESOURCE_MANAGER.SUBMIT_PENDING_AREA;
END;
/
ALTER SYSTEM SET resource_manager_plan = 'CDB_PLAN';   -- chạy ở root
```

- Shares là tỷ lệ tương đối: SALES 3 phần, HR 1 phần → khi tranh chấp SALES được 75% CPU so với HR 25% (nếu chỉ có hai PDB này).
- Có directive riêng cho autotask: `UPDATE_CDB_AUTOTASK_DIRECTIVE`.
- **Performance profile** (12.2+): directive theo nhóm PDB thay vì từng PDB: `CREATE_CDB_PROFILE_DIRECTIVE(plan, profile => 'GOLD', shares => 3, ...)`, rồi trong PDB đặt `ALTER SYSTEM SET db_performance_profile = 'GOLD' SCOPE=SPFILE;` và khởi động lại PDB.
- Ngoài plan, có thể giới hạn PDB trực tiếp bằng tham số `CPU_COUNT`, `SGA_TARGET`, `PGA_AGGREGATE_LIMIT`, `MAX_IOPS`, `MAX_MBPS` trong PDB (bài 06).

## Phần 2: Oracle Scheduler

### Thành phần

| Thành phần | Vai trò |
|---|---|
| **Program** | Cái gì chạy: PL/SQL block, stored procedure, executable, script; có thể có argument |
| **Schedule** | Khi nào chạy: start date, repeat interval, end date; hoặc theo event |
| **Job** | Program + schedule (hoặc định nghĩa inline cả hai) |
| **Job class** | Nhóm job chia sẻ consumer group, service, mức logging |
| **Window** | Khoảng thời gian kích hoạt một resource plan |
| **Window group** | Tập window (ví dụ `MAINTENANCE_WINDOW_GROUP`) |
| **Chain** | Chuỗi bước có điều kiện (step, rule) |
| **Credential** | User/password OS hoặc DB cho external/remote job (`DBMS_CREDENTIAL`) |
| **Destination** | Host/database từ xa cho remote và multiple-destination job |

### Tạo job

```sql title="Job inline chạy hằng ngày 02:00"
BEGIN
  DBMS_SCHEDULER.CREATE_JOB(
    job_name        => 'HR.PURGE_LOG_JOB',
    job_type        => 'PLSQL_BLOCK',
    job_action      => 'BEGIN DELETE FROM hr.app_log WHERE ts < SYSDATE - 30; COMMIT; END;',
    start_date      => SYSTIMESTAMP,
    repeat_interval => 'FREQ=DAILY; BYHOUR=2; BYMINUTE=0; BYSECOND=0',
    enabled         => TRUE,           -- mặc định FALSE
    comments        => 'Xóa log cũ');
END;
/
```

```sql title="Program + schedule + job tách rời"
BEGIN
  DBMS_SCHEDULER.CREATE_PROGRAM(program_name => 'HR.GATHER_HR_PROG', program_type => 'STORED_PROCEDURE',
      program_action => 'HR.GATHER_HR_STATS', enabled => TRUE);
  DBMS_SCHEDULER.CREATE_SCHEDULE(schedule_name => 'HR.WEEKEND_SCHED',
      repeat_interval => 'FREQ=WEEKLY; BYDAY=SAT,SUN; BYHOUR=6');
  DBMS_SCHEDULER.CREATE_JOB(job_name => 'HR.GATHER_HR_JOB', program_name => 'HR.GATHER_HR_PROG',
      schedule_name => 'HR.WEEKEND_SCHED', job_class => 'DEFAULT_JOB_CLASS', enabled => TRUE);
END;
/
```

- `job_type`: `PLSQL_BLOCK`, `STORED_PROCEDURE`, `EXECUTABLE`, `CHAIN`; 12c thêm `EXTERNAL_SCRIPT`, `SQL_SCRIPT`, `BACKUP_SCRIPT` (RMAN).
- Repeat interval dùng **calendaring syntax** (`FREQ`, `INTERVAL`, `BYMONTH`, `BYDAY`, `BYHOUR`…) hoặc biểu thức PL/SQL trả về thời điểm (ví dụ `'SYSTIMESTAMP + INTERVAL ''4'' HOUR'`). Thử cú pháp bằng `DBMS_SCHEDULER.EVALUATE_CALENDAR_STRING`.
- Job chạy một lần (không repeat) có `auto_drop` mặc định TRUE: tự xóa sau khi chạy xong.
- Quản lý: `RUN_JOB` (mặc định chạy trong session hiện tại, `use_current_session => FALSE` để chạy nền), `STOP_JOB`, `ENABLE`, `DISABLE`, `SET_ATTRIBUTE`, `DROP_JOB`, `COPY_JOB`.

### Event-based job và file watcher

- **Event-based**: job khởi chạy khi có message trong một Advanced Queue khớp `event_condition` (tham số `queue_spec`, `event_condition` khi tạo schedule/job). Scheduler cũng tự phát event (job started, failed, completed…) qua `raise_events`.
- **File watcher**: `DBMS_SCHEDULER.CREATE_FILE_WATCHER` theo dõi thư mục, khi file xuất hiện thì kích hoạt job (cần credential OS). Khoảng quét mặc định 10 phút (sửa ở `FILE_WATCHER_SCHEDULE`).

### Chain

```sql
BEGIN
  DBMS_SCHEDULER.CREATE_CHAIN('HR.ETL_CHAIN');
  DBMS_SCHEDULER.DEFINE_CHAIN_STEP('HR.ETL_CHAIN', 'EXTRACT',   'HR.EXTRACT_PROG');
  DBMS_SCHEDULER.DEFINE_CHAIN_STEP('HR.ETL_CHAIN', 'TRANSFORM', 'HR.TRANSFORM_PROG');
  DBMS_SCHEDULER.DEFINE_CHAIN_STEP('HR.ETL_CHAIN', 'LOAD',      'HR.LOAD_PROG');
  DBMS_SCHEDULER.DEFINE_CHAIN_RULE('HR.ETL_CHAIN', 'TRUE',                  'START EXTRACT');
  DBMS_SCHEDULER.DEFINE_CHAIN_RULE('HR.ETL_CHAIN', 'EXTRACT SUCCEEDED',     'START TRANSFORM');
  DBMS_SCHEDULER.DEFINE_CHAIN_RULE('HR.ETL_CHAIN', 'TRANSFORM SUCCEEDED',   'START LOAD');
  DBMS_SCHEDULER.DEFINE_CHAIN_RULE('HR.ETL_CHAIN', 'LOAD COMPLETED OR EXTRACT FAILED OR TRANSFORM FAILED', 'END');
  DBMS_SCHEDULER.ENABLE('HR.ETL_CHAIN');
  DBMS_SCHEDULER.CREATE_JOB('HR.ETL_JOB', job_type => 'CHAIN', job_action => 'HR.ETL_CHAIN',
      repeat_interval => 'FREQ=DAILY; BYHOUR=1', enabled => TRUE);
END;
/
```

Chain cần ít nhất một rule bắt đầu (điều kiện `TRUE`) và một rule `END`. Theo dõi bằng `DBA_SCHEDULER_RUNNING_CHAINS`.

### Lightweight, in-memory, external, remote job

- **Lightweight job** (`job_style => 'LIGHTWEIGHT'`): ít metadata, tạo/xóa nhanh, dùng khi cần hàng nghìn job ngắn. Bắt buộc dựa trên **program** làm template (không định nghĩa action inline); job thừa hưởng quyền và phần lớn metadata từ template. Ví dụ trong lab nguồn: program `PROG_1` chèn timestamp vào bảng log, job `MY_LWT_JOB` dùng program đó.
- **In-memory job** (12.2+): `job_style => 'IN_MEMORY_RUNTIME'` (metadata lưu đĩa, trạng thái runtime trong bộ nhớ) và `'IN_MEMORY_FULL'` (hoàn toàn trong bộ nhớ, mất khi restart, không có repeat).
- **External job**: chạy chương trình OS. Cần quyền `CREATE EXTERNAL JOB` và **credential** (`DBMS_CREDENTIAL.CREATE_CREDENTIAL`); local external job không có credential chạy dưới user cấu hình trong `$ORACLE_HOME/rdbms/admin/externaljob.ora`.
- **Remote job**: chạy trên máy khác qua **Scheduler Agent** (cài trên máy đích, đăng ký với database) hoặc trên database khác qua database destination. **Multiple-destination job** chạy cùng lúc trên nhiều đích.

### Job class, window và tích hợp Resource Manager

```sql
BEGIN
  DBMS_SCHEDULER.CREATE_JOB_CLASS(job_class_name => 'BATCH_CLASS',
      resource_consumer_group => 'REPORT', logging_level => DBMS_SCHEDULER.LOGGING_FAILED_RUNS,
      log_history => 60);
  DBMS_SCHEDULER.CREATE_WINDOW(window_name => 'NIGHT_WINDOW', resource_plan => 'NIGHT_PLAN',
      repeat_interval => 'FREQ=DAILY; BYHOUR=22', duration => NUMTODSINTERVAL(8,'HOUR'),
      window_priority => 'LOW', comments => 'Batch ban đêm');
END;
/
```

- Job class là đối tượng của SYS; tạo cần `MANAGE SCHEDULER`. Gán job vào class bằng tham số `job_class`. User cần `EXECUTE` trên job class (trừ `DEFAULT_JOB_CLASS`).
- Mỗi lúc chỉ một window được mở. Window chồng nhau: window `window_priority = 'HIGH'` được ưu tiên; cùng mức thì window đang mở tiếp tục mở; khi phải chọn giữa các window cùng mức, Oracle chọn window còn lại tỷ lệ thời gian lớn nhất.
- Job có thể đặt `schedule_name` là một window hoặc window group: chạy khi window mở; `stop_on_window_close` để dừng khi đóng.
- Logging: `LOGGING_OFF`, `LOGGING_RUNS`, `LOGGING_FAILED_RUNS`, `LOGGING_FULL`. Lịch sử giữ theo `log_history` (mặc định 30 ngày); dọn bằng `DBMS_SCHEDULER.PURGE_LOG`.

### Quyền Scheduler

| Quyền | Cho phép |
|---|---|
| `CREATE JOB` | Tạo job, program, schedule trong schema mình |
| `CREATE ANY JOB` | Tạo job trong schema bất kỳ (rất mạnh: chạy code với quyền chủ schema) |
| `CREATE EXTERNAL JOB` | Tạo external job |
| `EXECUTE ANY PROGRAM`, `EXECUTE ANY CLASS` | Dùng program/job class của người khác |
| `MANAGE SCHEDULER` | Tạo job class, window, window group; đặt thuộc tính toàn cục; purge log |

## Lệnh và view thường dùng

| Mục đích | View |
|---|---|
| Plan, directive, group | `DBA_RSRC_PLANS`, `DBA_RSRC_PLAN_DIRECTIVES`, `DBA_RSRC_CONSUMER_GROUPS` |
| Mapping, quyền switch | `DBA_RSRC_GROUP_MAPPINGS`, `DBA_RSRC_CONSUMER_GROUP_PRIVS` |
| CDB plan | `DBA_CDB_RSRC_PLANS`, `DBA_CDB_RSRC_PLAN_DIRECTIVES` |
| Plan đang active, thống kê group | `V$RSRC_PLAN`, `V$RSRC_CONSUMER_GROUP`, `V$RSRC_SESSION_INFO`, `V$RSRCPDBMETRIC` |
| Group của session | `V$SESSION.RESOURCE_CONSUMER_GROUP` |
| Job, lịch sử chạy | `DBA_SCHEDULER_JOBS`, `DBA_SCHEDULER_JOB_RUN_DETAILS`, `DBA_SCHEDULER_JOB_LOG` |
| Đang chạy | `DBA_SCHEDULER_RUNNING_JOBS`, `DBA_SCHEDULER_RUNNING_CHAINS` |
| Program, schedule, class, window | `DBA_SCHEDULER_PROGRAMS`, `DBA_SCHEDULER_SCHEDULES`, `DBA_SCHEDULER_JOB_CLASSES`, `DBA_SCHEDULER_WINDOWS` |

```sql title="Job thất bại gần đây"
SQL> SELECT job_name, status, error#, actual_start_date, run_duration
     FROM dba_scheduler_job_run_details
     WHERE status <> 'SUCCEEDED' AND log_date > SYSDATE - 1;

JOB_NAME          STATUS  ERROR# ACTUAL_START_DATE            RUN_DURATION
----------------- ------- ------ ---------------------------- -------------
PURGE_LOG_JOB     FAILED    1031 05-DEC-26 02.00.01 +07:00    +000 00:00:00
```

## Điểm hay ra thi

- Mọi thay đổi Resource Manager phải trong pending area: create → validate → submit.
- Mỗi plan phải có directive cho `OTHER_GROUPS`.
- Mapping thôi chưa đủ: user cần quyền switch vào consumer group đó.
- `UTILIZATION_LIMIT` là trần tuyệt đối; `MGMT_Pn` chỉ có tác dụng khi CPU bị tranh chấp.
- CDB plan dùng shares, `utilization_limit`, `parallel_server_limit`; PDB không có directive riêng dùng default directive.
- Instance caging = `CPU_COUNT` + một resource plan đang active.
- Job tạo bằng `CREATE_JOB` mặc định `enabled => FALSE`.
- Lightweight job phải dùng program; external job cần `CREATE EXTERNAL JOB` và credential.
- Job class, window cần `MANAGE SCHEDULER`; window kích hoạt resource plan, job class gắn consumer group.
- Chỉ một window mở tại một thời điểm.

## Khác biệt 12c → 19c

- 12.1: CDB resource plan; `PARALLEL_SERVER_LIMIT` thay `PARALLEL_TARGET_PERCENTAGE`, `UTILIZATION_LIMIT` thay `MAX_UTILIZATION_LIMIT`; job type script; `DBMS_CREDENTIAL` thay credential của `DBMS_SCHEDULER`.
- 12.2: performance profile, tham số tài nguyên theo PDB, in-memory job.
- 19c: `DBMS_JOB` đã deprecated; job `DBMS_JOB` được chuyển sang Scheduler khi nâng cấp và vẫn chạy qua lớp tương thích.

## Tự kiểm tra

1. Bạn submit một plan và nhận lỗi validate. Nguyên nhân phổ biến nhất?
2. Session của user `REPORTER` vẫn ở `OTHER_GROUPS` dù đã có mapping vào `REPORT`. Kiểm tra gì?
3. CDB có 3 PDB với shares 2, 1, 1. PDB đầu chỉ dùng 10% CPU. Hai PDB còn lại được bao nhiêu?
4. Bạn cần chạy 5.000 job rất ngắn mỗi giờ. Dùng loại job nào và cần chuẩn bị gì?
5. Ban đêm cần plan ưu tiên batch, ban ngày ưu tiên OLTP, tự động chuyển. Làm thế nào?

<details><summary>Đáp án</summary>

1. Thiếu directive cho `OTHER_GROUPS` (hoặc tổng % ở một mức vượt 100, tham chiếu group không tồn tại).
2. Quyền switch: `DBMS_RESOURCE_MANAGER_PRIVS.GRANT_SWITCH_CONSUMER_GROUP('REPORTER','REPORT',FALSE)`; plan active có directive cho `REPORT` không; mapping có ưu tiên thấp hơn mapping khác khớp trước không.
3. Shares chỉ áp dụng khi tranh chấp; CPU PDB đầu không dùng được chia cho hai PDB còn lại theo tỷ lệ 1:1 (trong giới hạn `utilization_limit` của từng PDB).
4. Lightweight job (hoặc in-memory job 12.2+), dựa trên một program đã tạo sẵn và enabled.
5. Tạo hai window (ví dụ `DAY_WINDOW` với `DAY_PLAN`, `NIGHT_WINDOW` với `NIGHT_PLAN`) và không đặt `FORCE:` trong `RESOURCE_MANAGER_PLAN`.

</details>

## Liên kết

- Lab: [/labs/lab-20-resource-manager/](/labs/lab-20-resource-manager/), [/labs/lab-21-scheduler/](/labs/lab-21-scheduler/)
- Luyện câu hỏi: [/luyen-thi/?exam=1z0-083&topic=scheduler-resource](/luyen-thi/?exam=1z0-083&topic=scheduler-resource)
- Administrator's Guide 19c, "Managing Resources with Oracle Database Resource Manager", "Oracle Scheduler Concepts": https://docs.oracle.com/en/database/oracle/oracle-database/19/admin/
- Multitenant Administrator's Guide 19c, "Using Oracle Resource Manager for PDBs": https://docs.oracle.com/en/database/oracle/oracle-database/19/multi/
