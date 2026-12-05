---
title: Multitenant (CDB/PDB)
description: Lệnh quản lý container database và pluggable database trên Oracle 19c, từ mở/đóng PDB tới tạo, clone, unplug/plug và giới hạn tài nguyên.
sidebar:
  order: 5
---

Từ 21c Oracle chỉ hỗ trợ kiến trúc multitenant; trên 19c non-CDB vẫn được hỗ trợ nhưng đã deprecated. 19c cho phép tối đa **3 PDB do người dùng tạo** mà không cần license Multitenant (không tính `PDB$SEED`).

Kiến trúc chi tiết: [Multitenant CDB/PDB](/architectures/multitenant-cdb-pdb/).

## Đang ở container nào

```sql
SHOW CON_NAME
SHOW CON_ID
SHOW PDBS

SELECT SYS_CONTEXT('USERENV', 'CON_NAME') AS con_name,
       SYS_CONTEXT('USERENV', 'CON_ID')   AS con_id
FROM   dual;
```

## Xem danh sách PDB

```sql
SELECT con_id, name, open_mode, restricted, open_time,
       ROUND(total_size / 1073741824, 1) AS gb
FROM   v$pdbs
ORDER  BY con_id;

SELECT pdb_id, pdb_name, status, creation_time FROM cdb_pdbs;
```

Cột cần chú ý: `OPEN_MODE` = `MOUNTED`, `READ WRITE`, `READ ONLY`, `MIGRATE`. `RESTRICTED = YES` thường là PDB có lỗi khi plug (xem `PDB_PLUG_IN_VIOLATIONS`).

## Chuyển container

```sql
ALTER SESSION SET CONTAINER = pdb1;
ALTER SESSION SET CONTAINER = CDB$ROOT;
```

Kết nối thẳng vào PDB qua service (mỗi PDB có service mặc định trùng tên):

```bash
sqlplus app_user@//dbhost:1521/pdb1
```

User cần quyền `SET CONTAINER` để chuyển bằng `ALTER SESSION`.

## Mở và đóng PDB

```sql
ALTER PLUGGABLE DATABASE pdb1 OPEN;
ALTER PLUGGABLE DATABASE pdb1, pdb2 OPEN READ ONLY FORCE;   -- FORCE: đóng rồi mở lại ở mode mới
ALTER PLUGGABLE DATABASE pdb1, pdb2 CLOSE IMMEDIATE;

ALTER PLUGGABLE DATABASE ALL OPEN;
ALTER PLUGGABLE DATABASE ALL CLOSE IMMEDIATE;
ALTER PLUGGABLE DATABASE ALL EXCEPT pdb1 OPEN;
ALTER PLUGGABLE DATABASE ALL EXCEPT pdb1 CLOSE IMMEDIATE;

ALTER PLUGGABLE DATABASE pdb1 OPEN RESTRICTED;
ALTER PLUGGABLE DATABASE pdb1 OPEN UPGRADE;               -- khi chạy datapatch/upgrade

-- Đứng trong PDB có thể dùng lệnh ngắn
STARTUP;
SHUTDOWN IMMEDIATE;
```

Trên RAC thêm `INSTANCES = ALL` hoặc `INSTANCES = ('ORCL1')`.

### Giữ trạng thái mở sau khi restart CDB

Mặc định khi CDB khởi động, PDB ở trạng thái `MOUNTED`. Lưu trạng thái hiện tại:

```sql
ALTER PLUGGABLE DATABASE pdb1 SAVE STATE;
ALTER PLUGGABLE DATABASE ALL SAVE STATE;
ALTER PLUGGABLE DATABASE pdb1 DISCARD STATE;
SELECT con_name, instance_name, state FROM dba_pdb_saved_states;
```

Trên RAC/Oracle Restart nên quản lý bằng service (`srvctl add service -pdb`) thay vì `SAVE STATE`.

## Tạo PDB

```sql
-- Từ PDB$SEED (cần đường dẫn file: OMF hoặc FILE_NAME_CONVERT)
CREATE PLUGGABLE DATABASE pdb2
  ADMIN USER pdbadmin IDENTIFIED BY "Str0ng#Pass" ROLES = (DBA)
  DEFAULT TABLESPACE users DATAFILE SIZE 500M AUTOEXTEND ON
  FILE_NAME_CONVERT = ('/u02/oradata/CDB1/pdbseed/', '/u02/oradata/CDB1/pdb2/')
  STORAGE (MAXSIZE 50G);

ALTER PLUGGABLE DATABASE pdb2 OPEN;
ALTER PLUGGABLE DATABASE pdb2 SAVE STATE;
```

Nếu đã đặt `db_create_file_dest` (OMF) thì bỏ `FILE_NAME_CONVERT`. Có thể đặt `PDB_FILE_NAME_CONVERT` ở mức session/system.

## Clone PDB

```sql
-- Clone cục bộ (12.2+ với local undo: nguồn có thể đang READ WRITE, gọi là hot clone)
CREATE PLUGGABLE DATABASE pdb1_test FROM pdb1
  FILE_NAME_CONVERT = ('/pdb1/', '/pdb1_test/');

-- Clone từ CDB khác qua database link (remote clone)
-- Ở CDB nguồn: user chung có CREATE PLUGGABLE DATABASE
CREATE DATABASE LINK cdb_src_link CONNECT TO c##clone_user IDENTIFIED BY "Pass#1" USING 'srchost:1521/CDBSRC';
CREATE PLUGGABLE DATABASE pdb1_copy FROM pdb1@cdb_src_link;

-- Refreshable clone (12.2+): cập nhật định kỳ từ nguồn, mở READ ONLY
CREATE PLUGGABLE DATABASE pdb1_rep FROM pdb1@cdb_src_link REFRESH MODE EVERY 60 MINUTES;
ALTER PLUGGABLE DATABASE pdb1_rep REFRESH;          -- refresh tay (PDB phải đóng)

-- Snapshot copy (cần storage hỗ trợ, ví dụ ACFS/ZFS, hoặc CLONEDB=TRUE)
CREATE PLUGGABLE DATABASE pdb1_snap FROM pdb1 SNAPSHOT COPY;

-- Chỉ lấy metadata, không dữ liệu
CREATE PLUGGABLE DATABASE pdb1_empty FROM pdb1 NO DATA;
```

Relocate PDB sang CDB khác gần như không downtime (12.2+):

```sql
CREATE PLUGGABLE DATABASE pdb1 FROM pdb1@cdb_src_link RELOCATE AVAILABILITY MAX;
ALTER PLUGGABLE DATABASE pdb1 OPEN;
```

## Unplug và plug

```sql
-- Ở CDB nguồn
ALTER PLUGGABLE DATABASE pdb1 CLOSE IMMEDIATE;
ALTER PLUGGABLE DATABASE pdb1 UNPLUG INTO '/u01/stage/pdb1.xml';     -- chỉ XML, datafile giữ nguyên
-- hoặc gói cả datafile thành một file .pdb (12.2+)
ALTER PLUGGABLE DATABASE pdb1 UNPLUG INTO '/u01/stage/pdb1.pdb';
DROP PLUGGABLE DATABASE pdb1 KEEP DATAFILES;

-- Ở CDB đích: kiểm tra tương thích trước
SET SERVEROUTPUT ON
DECLARE
  ok BOOLEAN;
BEGIN
  ok := DBMS_PDB.CHECK_PLUG_COMPATIBILITY(pdb_descr_file => '/u01/stage/pdb1.xml', pdb_name => 'PDB1');
  DBMS_OUTPUT.PUT_LINE(CASE WHEN ok THEN 'COMPATIBLE' ELSE 'XEM PDB_PLUG_IN_VIOLATIONS' END);
END;
/
SELECT name, cause, type, message, status, action FROM pdb_plug_in_violations WHERE status <> 'RESOLVED';

CREATE PLUGGABLE DATABASE pdb1 USING '/u01/stage/pdb1.xml' NOCOPY TEMPFILE REUSE;
-- hoặc COPY FILE_NAME_CONVERT = (...), hoặc MOVE
ALTER PLUGGABLE DATABASE pdb1 OPEN;
```

### Chuyển non-CDB thành PDB

```sql
-- Ở non-CDB (mở READ ONLY)
EXEC DBMS_PDB.DESCRIBE(pdb_descr_file => '/u01/stage/noncdb.xml');
-- Ở CDB
CREATE PLUGGABLE DATABASE pdb_legacy USING '/u01/stage/noncdb.xml' NOCOPY TEMPFILE REUSE;
ALTER SESSION SET CONTAINER = pdb_legacy;
@?/rdbms/admin/noncdb_to_pdb.sql
ALTER PLUGGABLE DATABASE pdb_legacy OPEN;
```

## Xóa và đổi tên PDB

```sql
ALTER PLUGGABLE DATABASE pdb_old CLOSE IMMEDIATE INSTANCES = ALL;
DROP PLUGGABLE DATABASE pdb_old INCLUDING DATAFILES;

-- Đổi tên: đứng trong PDB, mở RESTRICTED
ALTER PLUGGABLE DATABASE pdb_old OPEN RESTRICTED FORCE;
ALTER SESSION SET CONTAINER = pdb_old;
ALTER PLUGGABLE DATABASE RENAME GLOBAL_NAME TO pdb_new;
```

## Tham số, tablespace và tài nguyên cho PDB

```sql
-- Tham số cấp PDB (đứng trong PDB)
SELECT name FROM v$parameter WHERE ispdb_modifiable = 'TRUE' ORDER BY name;
ALTER SYSTEM SET open_cursors = 500 SCOPE = BOTH;

-- Giới hạn bộ nhớ và CPU cho PDB (12.2+)
ALTER SYSTEM SET sga_target = 2G;          -- trong PDB
ALTER SYSTEM SET pga_aggregate_target = 1G;
ALTER SYSTEM SET cpu_count = 2;
-- 19c: giới hạn I/O
ALTER SYSTEM SET max_iops = 5000;
ALTER SYSTEM SET max_mbps = 200;

-- Giới hạn dung lượng
ALTER PLUGGABLE DATABASE STORAGE (MAXSIZE 100G);

-- Lockdown profile: cấm một số thao tác trong PDB
CREATE LOCKDOWN PROFILE lock_app;                         -- ở root
ALTER LOCKDOWN PROFILE lock_app DISABLE STATEMENT = ('ALTER SYSTEM') CLAUSE = ('SET') OPTION = ('cpu_count');
ALTER SYSTEM SET pdb_lockdown = lock_app;                 -- trong PDB
```

## Common và local object

```sql
SELECT username, common, con_id FROM cdb_users WHERE username LIKE 'C##%';
SELECT role, common FROM dba_roles WHERE common = 'YES';

-- Cấp quyền cho common user ở mọi container
GRANT CREATE SESSION TO c##dba_ops CONTAINER = ALL;
```

Các view `CDB_*` ở root trả dữ liệu của mọi container đang mở (cột `CON_ID`); trong PDB chúng chỉ thấy PDB đó.

## Backup và recovery PDB (RMAN)

```bash
rman target /
```

```text
RMAN> BACKUP PLUGGABLE DATABASE pdb1;
RMAN> BACKUP PLUGGABLE DATABASE pdb1 PLUS ARCHIVELOG;
RMAN> RESTORE PLUGGABLE DATABASE pdb1;
RMAN> RECOVER PLUGGABLE DATABASE pdb1;
RMAN> RECOVER PLUGGABLE DATABASE pdb1 UNTIL TIME "TO_DATE('2026-12-05 08:00','YYYY-MM-DD HH24:MI')";
RMAN> ALTER PLUGGABLE DATABASE pdb1 OPEN RESETLOGS;
```

Flashback PDB (12.2+ với local undo):

```sql
CREATE RESTORE POINT before_deploy FOR PLUGGABLE DATABASE pdb1 GUARANTEE FLASHBACK DATABASE;
ALTER PLUGGABLE DATABASE pdb1 CLOSE;
FLASHBACK PLUGGABLE DATABASE pdb1 TO RESTORE POINT before_deploy;
ALTER PLUGGABLE DATABASE pdb1 OPEN RESETLOGS;
DROP RESTORE POINT before_deploy FOR PLUGGABLE DATABASE pdb1;
```

## EM Express

```sql
SELECT DBMS_XDB_CONFIG.GETHTTPSPORT FROM dual;
EXEC DBMS_XDB_CONFIG.SETHTTPSPORT(5500);
-- 19c: một cổng cho mọi container (global port)
EXEC DBMS_XDB_CONFIG.SETGLOBALPORTENABLED(TRUE);
```

Truy cập `https://<hostname>:5500/em/`. Từ 19c EM Express dùng giao diện JET (không còn Flash).

## Khác biệt 12c → 19c

| Tính năng | 12.1 | 12.2 / 18c / 19c |
| --- | --- | --- |
| Undo | Chỉ shared undo ở root | Local undo mặc định, cho phép hot clone, flashback PDB, relocate |
| Clone khi nguồn đang mở RW | Không (phải READ ONLY) | Có (hot clone) |
| Refreshable clone, relocate | Không | Có |
| Giới hạn tài nguyên trong PDB | Qua CDB resource plan | `sga_target`, `cpu_count`... trong PDB; 19c thêm `max_iops`, `max_mbps` |
| Số PDB không cần license | 1 | 19c: 3 PDB |

## Liên kết

- Bài học: [Multitenant](/lessons/ocp/06-multitenant/), lab: [PDB](/labs/lab-pdb/)
- [Multitenant Administrator's Guide 19c](https://docs.oracle.com/en/database/oracle/oracle-database/19/multi/)
