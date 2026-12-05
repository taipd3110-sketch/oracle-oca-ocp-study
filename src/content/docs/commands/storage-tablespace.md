---
title: Storage và tablespace
description: Lệnh tạo, mở rộng, di chuyển tablespace và datafile, quản lý temp, undo, segment và thu hồi không gian trên Oracle 19c.
sidebar:
  order: 4
---

## Xem cấu trúc lưu trữ

```sql
SELECT tablespace_name, contents, status, extent_management,
       segment_space_management, bigfile, block_size, encrypted
FROM   dba_tablespaces;

SELECT file_id, tablespace_name, file_name, ROUND(bytes / 1073741824, 1) AS gb,
       autoextensible, ROUND(maxbytes / 1073741824, 1) AS max_gb, status
FROM   dba_data_files
ORDER  BY tablespace_name, file_id;

SELECT file_id, tablespace_name, file_name, ROUND(bytes / 1073741824, 1) AS gb, autoextensible
FROM   dba_temp_files;
```

Dung lượng đã dùng: xem mục 6 của [Giám sát hằng ngày](/commands/monitor-hang-ngay/).

## Tạo tablespace

```sql
-- Smallfile, locally managed, ASSM (mặc định 19c)
CREATE TABLESPACE app_data
  DATAFILE '/u02/oradata/ORCL/app_data01.dbf' SIZE 2G
  AUTOEXTEND ON NEXT 512M MAXSIZE 32G
  EXTENT MANAGEMENT LOCAL AUTOALLOCATE
  SEGMENT SPACE MANAGEMENT AUTO;

-- Bigfile: một datafile duy nhất, tối đa 32 TB với block 8K
CREATE BIGFILE TABLESPACE app_big DATAFILE SIZE 100G AUTOEXTEND ON NEXT 10G;

-- Dùng OMF (Oracle Managed Files): không cần ghi tên file
ALTER SYSTEM SET db_create_file_dest = '+DATA' SCOPE = BOTH;
CREATE TABLESPACE app_idx DATAFILE SIZE 1G AUTOEXTEND ON;

-- Temp và undo
CREATE TEMPORARY TABLESPACE temp2 TEMPFILE SIZE 4G AUTOEXTEND ON MAXSIZE 32G;
CREATE UNDO TABLESPACE undotbs2 DATAFILE SIZE 4G AUTOEXTEND ON MAXSIZE 32G;
```

Smallfile tablespace với block 8K: mỗi datafile tối đa 4.194.303 block, khoảng 32 GB.

## Mở rộng và thu nhỏ

```sql
ALTER TABLESPACE app_data ADD DATAFILE '/u02/oradata/ORCL/app_data02.dbf' SIZE 2G AUTOEXTEND ON MAXSIZE 32G;
ALTER DATABASE DATAFILE '/u02/oradata/ORCL/app_data01.dbf' RESIZE 8G;
ALTER DATABASE DATAFILE 5 AUTOEXTEND ON NEXT 1G MAXSIZE UNLIMITED;
ALTER TABLESPACE app_big RESIZE 200G;                 -- chỉ với bigfile
ALTER TABLESPACE temp ADD TEMPFILE SIZE 4G AUTOEXTEND ON MAXSIZE 32G;
ALTER TABLESPACE temp SHRINK SPACE KEEP 2G;           -- thu nhỏ temp
```

Không resize nhỏ hơn được nếu có extent ở cuối file (`ORA-03297`). Tìm mức resize tối thiểu:

```sql
SELECT f.file_name,
       CEIL(NVL(MAX(e.block_id + e.blocks), 1) * t.block_size / 1048576) AS min_size_mb,
       ROUND(f.bytes / 1048576) AS current_mb
FROM   dba_data_files f
JOIN   dba_tablespaces t ON t.tablespace_name = f.tablespace_name
LEFT   JOIN dba_extents e ON e.file_id = f.file_id
WHERE  f.tablespace_name = 'APP_DATA'
GROUP  BY f.file_name, t.block_size, f.bytes;
```

## Trạng thái tablespace

```sql
ALTER TABLESPACE app_data READ ONLY;
ALTER TABLESPACE app_data READ WRITE;
ALTER TABLESPACE app_data OFFLINE NORMAL;     -- checkpoint, không cần recovery khi online
ALTER TABLESPACE app_data ONLINE;
ALTER DATABASE DEFAULT TABLESPACE app_data;
ALTER DATABASE DEFAULT TEMPORARY TABLESPACE temp2;
DROP TABLESPACE app_old INCLUDING CONTENTS AND DATAFILES CASCADE CONSTRAINTS;
```

## Di chuyển hoặc đổi tên datafile online (12c+)

```sql
ALTER DATABASE MOVE DATAFILE '/u02/oradata/ORCL/app_data01.dbf'
  TO '+DATA';                                   -- chuyển sang ASM
ALTER DATABASE MOVE DATAFILE 7 TO '/u03/oradata/ORCL/app_data01.dbf' KEEP;   -- giữ file cũ
```

Trước 12c phải offline datafile, copy bằng OS, `ALTER DATABASE RENAME FILE`, recover rồi online.

## Undo

```sql
SHOW PARAMETER undo
ALTER SYSTEM SET undo_tablespace = undotbs2 SCOPE = BOTH;
ALTER SYSTEM SET undo_retention = 1800 SCOPE = BOTH;         -- giây
ALTER TABLESPACE undotbs1 RETENTION GUARANTEE;               -- không ghi đè undo chưa hết hạn
ALTER TABLESPACE undotbs1 RETENTION NOGUARANTEE;

-- Kích thước undo đề xuất cho retention mong muốn (Undo Advisor)
SELECT DBMS_UNDO_ADV.REQUIRED_UNDO_SIZE(1800) AS required_mb FROM dual;
```

Temporary undo (12c+): undo của global temporary table ghi vào temp thay vì undo, giảm redo.

```sql
ALTER SYSTEM SET temp_undo_enabled = TRUE;
```

## Segment, extent và block

```sql
-- Segment lớn nhất
SELECT owner, segment_name, segment_type, tablespace_name,
       ROUND(bytes / 1073741824, 2) AS gb
FROM   dba_segments
ORDER  BY bytes DESC
FETCH  FIRST 20 ROWS ONLY;

-- Object nằm trong datafile/block (ví dụ khi có lỗi corrupt block)
SELECT owner, segment_name, segment_type
FROM   dba_extents
WHERE  file_id = :file_id
AND    :block_id BETWEEN block_id AND block_id + blocks - 1;

-- Deferred segment creation: bảng chưa có segment
SELECT table_name, segment_created FROM dba_tables WHERE owner = 'APP_OWNER';
```

## Thu hồi không gian

```sql
-- Shrink (cần ASSM và row movement)
ALTER TABLE app_owner.orders ENABLE ROW MOVEMENT;
ALTER TABLE app_owner.orders SHRINK SPACE COMPACT;   -- dồn dữ liệu, chưa hạ HWM
ALTER TABLE app_owner.orders SHRINK SPACE CASCADE;   -- hạ HWM, kèm index

-- Move online (12.2+), tự rebuild index
ALTER TABLE app_owner.orders MOVE ONLINE TABLESPACE app_data2;

-- Rebuild index
ALTER INDEX app_owner.orders_pk REBUILD ONLINE;
ALTER INDEX app_owner.orders_ix1 REBUILD PARTITION p2026 ONLINE;

-- Nén bảng (Basic: miễn phí; Advanced Row Compression cần license Advanced Compression)
ALTER TABLE app_owner.orders_hist MOVE ROW STORE COMPRESS BASIC;
```

### Segment Advisor

```sql
DECLARE
  l_task VARCHAR2(100) := 'SEG_ORDERS';
  l_obj  NUMBER;
BEGIN
  DBMS_ADVISOR.CREATE_TASK('Segment Advisor', l_task);
  DBMS_ADVISOR.CREATE_OBJECT(l_task, 'TABLE', 'APP_OWNER', 'ORDERS', NULL, NULL, l_obj);
  DBMS_ADVISOR.SET_TASK_PARAMETER(l_task, 'RECOMMEND_ALL', 'TRUE');
  DBMS_ADVISOR.EXECUTE_TASK(l_task);
END;
/
SELECT segment_owner, segment_name, allocated_space, used_space, reclaimable_space, recommendations
FROM   TABLE(DBMS_SPACE.ASA_RECOMMENDATIONS());
```

## Resumable space allocation

Cho phép câu lệnh tạm dừng (thay vì lỗi) khi hết chỗ, chờ DBA thêm dung lượng.

```sql
ALTER SYSTEM SET resumable_timeout = 3600;   -- giây, áp dụng toàn instance
ALTER SESSION ENABLE RESUMABLE TIMEOUT 3600 NAME 'load_orders';
SELECT session_id, name, status, error_msg, suspend_time FROM dba_resumable;
```

## Cảnh báo dung lượng (server-generated alert)

```sql
BEGIN
  DBMS_SERVER_ALERT.SET_THRESHOLD(
    metrics_id              => DBMS_SERVER_ALERT.TABLESPACE_PCT_FULL,
    warning_operator        => DBMS_SERVER_ALERT.OPERATOR_GE, warning_value  => '85',
    critical_operator       => DBMS_SERVER_ALERT.OPERATOR_GE, critical_value => '95',
    observation_period      => 1, consecutive_occurrences => 1,
    instance_name           => NULL,
    object_type             => DBMS_SERVER_ALERT.OBJECT_TYPE_TABLESPACE,
    object_name             => 'APP_DATA');
END;
/
SELECT object_name, reason, suggested_action FROM dba_outstanding_alerts;
```

## Khác biệt 12c → 19c

- 12.1: `ALTER DATABASE MOVE DATAFILE` online.
- 12.2: `ALTER TABLE ... MOVE ONLINE`, chuyển bảng thường sang partitioned online.
- 12.2: `ALTER TABLESPACE ... ENCRYPTION ONLINE` mã hóa tablespace có sẵn mà không cần offline.

## Liên kết

- Bài học: [Cấu trúc lưu trữ](/lessons/oca/06-storage/), [Quản lý không gian](/lessons/oca/07-quan-ly-khong-gian/), [Undo](/lessons/oca/08-undo/)
- [Administrator's Guide 19c: Managing Tablespaces](https://docs.oracle.com/en/database/oracle/oracle-database/19/admin/managing-tablespaces.html)
