---
title: Startup, shutdown và tham số
description: Lệnh bật/tắt instance, quản lý pfile/spfile, đổi tham số khởi tạo và đọc alert log/ADR trên Oracle 19c.
sidebar:
  order: 2
---

## Kết nối với quyền quản trị

```bash
export ORACLE_SID=ORCL
export ORACLE_HOME=/u01/app/oracle/product/19.0.0/dbhome_1
export PATH=$ORACLE_HOME/bin:$PATH
sqlplus / as sysdba          # OS authentication (user thuộc group dba/OSDBA)
sqlplus sys@ORCL as sysdba   # qua password file và listener
```

Các quyền quản trị: `SYSDBA`, `SYSOPER`, và từ 12c có thêm `SYSBACKUP` (RMAN), `SYSDG` (Data Guard), `SYSKM` (TDE keystore), 12.2 có `SYSRAC`.

## Startup

Instance đi qua ba giai đoạn: `NOMOUNT` (đọc parameter file, cấp phát SGA, khởi động background process) → `MOUNT` (đọc control file) → `OPEN` (mở datafile và redo log).

```sql
STARTUP;                          -- tới OPEN
STARTUP NOMOUNT;                  -- dùng khi tạo DB, tạo lại/restore control file
STARTUP MOUNT;                    -- đổi ARCHIVELOG, đổi tên datafile, recover
STARTUP RESTRICT;                 -- chỉ user có quyền RESTRICTED SESSION
STARTUP FORCE;                    -- SHUTDOWN ABORT rồi STARTUP
STARTUP PFILE='/tmp/initORCL.ora';

ALTER DATABASE MOUNT;
ALTER DATABASE OPEN;
ALTER DATABASE OPEN READ ONLY;
ALTER SYSTEM ENABLE RESTRICTED SESSION;
ALTER SYSTEM DISABLE RESTRICTED SESSION;
```

Thứ tự tìm parameter file khi `STARTUP` không chỉ định (`$ORACLE_HOME/dbs`): `spfile<SID>.ora` → `spfile.ora` → `init<SID>.ora`.

## Shutdown

| Lệnh | Cho kết nối mới | Chờ session ngắt | Chờ transaction | Checkpoint, cần instance recovery khi mở lại? |
| --- | --- | --- | --- | --- |
| `SHUTDOWN NORMAL` (mặc định) | Không | Có | Có | Có checkpoint, không cần recovery |
| `SHUTDOWN TRANSACTIONAL` | Không | Không | Có | Có checkpoint, không cần recovery |
| `SHUTDOWN IMMEDIATE` | Không | Không | Không (rollback) | Có checkpoint, không cần recovery |
| `SHUTDOWN ABORT` | Không | Không | Không | Không checkpoint, cần instance recovery |

```sql
SHUTDOWN IMMEDIATE;
```

Trước khi shutdown production: kiểm tra transaction lớn đang chạy (rollback lâu), job đang chạy, và với RAC dùng `srvctl stop instance` thay vì SQL*Plus.

```sql
SELECT s.sid, s.username, t.used_urec, t.start_time
FROM   v$transaction t JOIN v$session s ON s.taddr = t.addr
ORDER  BY t.used_urec DESC;
```

### Quiesce và suspend

```sql
ALTER SYSTEM QUIESCE RESTRICTED;   -- chỉ cho SYS/SYSTEM hoạt động (cần Resource Manager)
ALTER SYSTEM UNQUIESCE;
ALTER SYSTEM SUSPEND;              -- dừng I/O (snapshot ở mức storage)
ALTER SYSTEM RESUME;
SELECT database_status, active_state FROM v$instance;
```

## Parameter file (pfile và spfile)

```sql
SHOW PARAMETER spfile                               -- rỗng nghĩa là đang chạy bằng pfile
CREATE PFILE = '/tmp/initORCL.ora' FROM SPFILE;     -- backup dạng text
CREATE SPFILE FROM PFILE = '/tmp/initORCL.ora';
CREATE PFILE = '/tmp/init_mem.ora' FROM MEMORY;     -- lấy giá trị đang chạy (kể cả khi mất spfile)
```

## Xem và đổi tham số

```sql
SHOW PARAMETER sga
SHOW SPPARAMETER sga_target                          -- giá trị trong spfile

SELECT name, value, isdefault, ismodified, issys_modifiable, isses_modifiable, ispdb_modifiable
FROM   v$parameter
WHERE  name IN ('sga_target', 'pga_aggregate_target', 'processes');

-- Tham số đã đổi so với mặc định
SELECT name, value FROM v$parameter WHERE isdefault = 'FALSE' ORDER BY name;
```

Cột `ISSYS_MODIFIABLE`: `IMMEDIATE` (có hiệu lực ngay), `DEFERRED` (áp dụng cho session mới), `FALSE` (chỉ đổi trong spfile, cần restart).

```sql
ALTER SYSTEM SET sga_target = 8G SCOPE = BOTH;       -- bộ nhớ và spfile (mặc định khi có spfile)
ALTER SYSTEM SET processes = 1000 SCOPE = SPFILE;    -- tham số tĩnh, cần restart
ALTER SYSTEM SET sort_area_size = 1048576 DEFERRED;  -- tham số DEFERRED
ALTER SYSTEM SET open_cursors = 500 SCOPE = BOTH SID = '*';   -- RAC: mọi instance
ALTER SYSTEM SET undo_tablespace = UNDOTBS2 SID = 'ORCL2';    -- RAC: một instance
ALTER SYSTEM RESET open_cursors SCOPE = SPFILE SID = '*';     -- về giá trị mặc định
ALTER SESSION SET nls_date_format = 'YYYY-MM-DD HH24:MI:SS';
ALTER SYSTEM SET db_recovery_file_dest_size = 200G COMMENT = 'Tang FRA 05/12' SCOPE = BOTH;
```

Trong CDB, tham số có `ISPDB_MODIFIABLE = TRUE` có thể đặt riêng cho từng PDB (đứng trong PDB rồi `ALTER SYSTEM SET ...`); giá trị lưu trong `PDB_SPFILE$` của CDB root.

### Tham số ẩn và tham số hay dùng

| Tham số | Ý nghĩa |
| --- | --- |
| `db_name`, `db_unique_name`, `db_domain` | Tên DB, tên duy nhất (bắt buộc khác nhau giữa primary/standby) |
| `control_files` | Đường dẫn control file (nên multiplex ≥ 2) |
| `db_block_size` | Kích thước block chuẩn, chỉ đặt lúc tạo DB |
| `memory_target`, `sga_target`, `pga_aggregate_target`, `pga_aggregate_limit` | Bộ nhớ, xem [Tham số bộ nhớ](/tuning/tham-so-bo-nho/) |
| `processes`, `sessions` | Số process/session tối đa (tĩnh) |
| `undo_tablespace`, `undo_retention` | Undo |
| `db_recovery_file_dest`, `db_recovery_file_dest_size` | FRA |
| `log_archive_dest_n`, `log_archive_format` | Đích và tên archived log |
| `audit_trail`, `audit_file_dest` | Audit truyền thống |
| `diagnostic_dest` | Gốc ADR |
| `compatible` | Mức tương thích; tăng xong không hạ lại được |
| `enable_pluggable_database` | TRUE với CDB |

Không đổi tham số ẩn (bắt đầu bằng `_`) khi Oracle Support chưa yêu cầu.

## Alert log, trace và ADR

ADR (Automatic Diagnostic Repository) gốc tại `diagnostic_dest` (mặc định `$ORACLE_BASE`). Alert log dạng text: `$ORACLE_BASE/diag/rdbms/<db_unique_name lowercase>/<SID>/trace/alert_<SID>.log`.

```sql
SELECT name, value FROM v$diag_info;   -- đường dẫn Diag Trace, Diag Alert, Default Trace File
```

```bash
tail -200f $ORACLE_BASE/diag/rdbms/orcl/ORCL/trace/alert_ORCL.log

adrci
adrci> show homes
adrci> set home diag/rdbms/orcl/ORCL
adrci> show alert -tail 100
adrci> show alert -p "message_text like '%ORA-%'"
adrci> show problem
adrci> show incident
adrci> ips pack incident <incident_id> in /tmp     # gói gửi Oracle Support
adrci> purge -age 10080 -type trace               # xóa trace cũ hơn 7 ngày (phút)
```

Trace của session hiện tại:

```sql
SELECT value FROM v$diag_info WHERE name = 'Default Trace File';
ALTER SESSION SET tracefile_identifier = 'MYTEST';
EXEC DBMS_MONITOR.SESSION_TRACE_ENABLE(session_id => 123, serial_num => 4567, waits => TRUE, binds => TRUE);
EXEC DBMS_MONITOR.SESSION_TRACE_DISABLE(session_id => 123, serial_num => 4567);
```

```bash
tkprof ORCL_ora_12345_MYTEST.trc out.txt sys=no sort=exeela,fchela
```

## Password file

```bash
orapwd file=$ORACLE_HOME/dbs/orapwORCL format=12.2 force=y
```

```sql
SELECT username, sysdba, sysoper, sysbackup, sysdg, syskm FROM v$pwfile_users;
```

Trên RAC/ASM password file nằm trong diskgroup (`orapwd file='+DATA/ORCL/orapworcl' dbuniquename=ORCL`).

## Khác biệt 12c → 19c

- 19c: `V$INSTANCE.VERSION_FULL` cho biết Release Update; `VERSION` chỉ còn `19.0.0.0.0`.
- Password file định dạng `12.2` bắt buộc mật khẩu đủ phức tạp; `format=legacy` vẫn còn để tương thích.
- Từ 12.2, PDB có thể có undo riêng (local undo, mặc định khi tạo CDB bằng DBCA 19c).

## Liên kết

- Bài học: [Quản lý instance](/lessons/oca/03-quan-ly-instance/)
- [Administrator's Guide 19c: Starting Up and Shutting Down](https://docs.oracle.com/en/database/oracle/oracle-database/19/admin/starting-up-and-shutting-down.html)
