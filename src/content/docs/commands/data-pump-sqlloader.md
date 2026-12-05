---
title: Data Pump và SQL*Loader
description: Lệnh export/import bằng Data Pump, giám sát và điều khiển job, nạp dữ liệu bằng SQL*Loader và external table trên Oracle 19c.
sidebar:
  order: 7
---

## Chuẩn bị directory object

Data Pump chạy ở phía server: file dump nằm trên máy chủ DB, truy cập qua directory object.

```sql
CREATE OR REPLACE DIRECTORY dp_dir AS '/u03/dpump';
GRANT READ, WRITE ON DIRECTORY dp_dir TO app_owner;
GRANT DATAPUMP_EXP_FULL_DATABASE, DATAPUMP_IMP_FULL_DATABASE TO dp_admin;
SELECT directory_name, directory_path FROM dba_directories;
```

Trong PDB, directory phải được tạo trong PDB và kết nối qua service của PDB. Mặc định có `DATA_PUMP_DIR`.

## Export (expdp)

```bash
# Một schema
expdp system@pdb1 schemas=APP_OWNER directory=DP_DIR \
  dumpfile=app_%U.dmp logfile=exp_app.log parallel=4 \
  compression=METADATA_ONLY filesize=10G

# Một vài bảng, có điều kiện
expdp system@pdb1 tables=APP_OWNER.ORDERS,APP_OWNER.ORDER_ITEMS \
  query=APP_OWNER.ORDERS:'"WHERE order_date >= DATE '\''2026-01-01'\''"' \
  directory=DP_DIR dumpfile=orders.dmp logfile=exp_orders.log

# Toàn database, nhất quán tại một thời điểm
expdp system@pdb1 full=y directory=DP_DIR dumpfile=full_%U.dmp \
  logfile=exp_full.log parallel=8 flashback_time=systimestamp

# Chỉ metadata (DDL)
expdp system@pdb1 schemas=APP_OWNER content=METADATA_ONLY directory=DP_DIR dumpfile=app_ddl.dmp

# Ước lượng kích thước, không ghi file
expdp system@pdb1 schemas=APP_OWNER estimate_only=y
```

Dùng **parameter file** để tránh lỗi escape dấu nháy trên shell:

```text title="exp_orders.par"
userid=system@pdb1
directory=DP_DIR
dumpfile=orders_%U.dmp
logfile=exp_orders.log
tables=APP_OWNER.ORDERS
query=APP_OWNER.ORDERS:"WHERE order_date >= DATE '2026-01-01'"
parallel=4
exclude=STATISTICS
```

```bash
expdp parfile=exp_orders.par
```

## Import (impdp)

```bash
# Import schema sang tên khác, tablespace khác
impdp system@pdb2 directory=DP_DIR dumpfile=app_%U.dmp logfile=imp_app.log \
  remap_schema=APP_OWNER:APP_TEST remap_tablespace=APP_DATA:USERS parallel=4

# Bảng đã tồn tại: SKIP (mặc định) | APPEND | TRUNCATE | REPLACE
impdp system@pdb2 directory=DP_DIR dumpfile=orders.dmp table_exists_action=TRUNCATE

# Sinh file SQL chứa DDL, không import
impdp system@pdb2 directory=DP_DIR dumpfile=app_ddl.dmp sqlfile=app_ddl.sql

# Bỏ qua thứ không cần
impdp system@pdb2 directory=DP_DIR dumpfile=app_%U.dmp \
  exclude=STATISTICS exclude=GRANT transform=SEGMENT_ATTRIBUTES:N

# Giảm redo khi import lớn (12c+), table sẽ ở NOLOGGING trong lúc nạp
impdp system@pdb2 directory=DP_DIR dumpfile=app_%U.dmp transform=DISABLE_ARCHIVE_LOGGING:Y

# Import qua database link, không cần file dump
impdp system@pdb2 network_link=SRC_LINK schemas=APP_OWNER remap_schema=APP_OWNER:APP_TEST
```

`DISABLE_ARCHIVE_LOGGING` không có tác dụng nếu database ở `FORCE LOGGING` (ví dụ có Data Guard).

## Tham số hay dùng

| Tham số | Ý nghĩa |
| --- | --- |
| `schemas`, `tables`, `tablespaces`, `full` | Phạm vi |
| `include`, `exclude` | Lọc loại object (`exclude=INDEX:"LIKE 'TMP%'"`) |
| `content` | `ALL`, `DATA_ONLY`, `METADATA_ONLY` |
| `parallel` | Số worker; dùng `%U` trong `dumpfile` |
| `compression` | `METADATA_ONLY` miễn phí; `ALL`/`DATA_ONLY` cần Advanced Compression |
| `encryption`, `encryption_password` | Mã hóa dump (cần license Advanced Security) |
| `flashback_scn`, `flashback_time` | Export nhất quán |
| `remap_schema`, `remap_tablespace`, `remap_table`, `remap_data` | Đổi tên/biến đổi khi import |
| `version` | Tạo dump cho phiên bản cũ hơn (`version=12.1`) |
| `logtime=all` | Thêm timestamp vào log (12c+) |
| `metrics=y` | Ghi thời gian từng bước vào log |

## Giám sát và điều khiển job

```sql
SELECT owner_name, job_name, operation, job_mode, state, degree, attached_sessions
FROM   dba_datapump_jobs;

SELECT sid, serial#, opname, sofar, totalwork,
       ROUND(sofar / NULLIF(totalwork, 0) * 100, 1) AS pct
FROM   v$session_longops
WHERE  opname LIKE 'SYS_EXPORT%' OR opname LIKE 'SYS_IMPORT%';
```

```bash
expdp system@pdb1 attach=SYS_EXPORT_SCHEMA_01
Export> STATUS
Export> PARALLEL=8
Export> STOP_JOB=IMMEDIATE
Export> START_JOB
Export> KILL_JOB
Export> CONTINUE_CLIENT
```

Job bị treo để lại master table (`SYS_EXPORT_SCHEMA_01`) ở trạng thái `NOT RUNNING`. Nếu chắc không cần nữa: `DROP TABLE system.sys_export_schema_01 PURGE;`.

## Transportable tablespace

Nhanh nhất để chuyển dữ liệu lớn: chỉ export metadata, copy datafile.

```sql
EXEC DBMS_TTS.TRANSPORT_SET_CHECK('APP_DATA', TRUE);
SELECT * FROM transport_set_violations;
ALTER TABLESPACE app_data READ ONLY;
```

```bash
expdp system@src transport_tablespaces=APP_DATA directory=DP_DIR dumpfile=tts_app.dmp
# copy datafile sang server đích (đổi endian bằng RMAN CONVERT nếu khác nền tảng)
impdp system@dst transport_datafiles='/u02/oradata/DST/app_data01.dbf' directory=DP_DIR dumpfile=tts_app.dmp
```

Full transportable export/import (12c+): `expdp full=y transportable=always version=12`.

## SQL*Loader

```text title="orders.ctl"
OPTIONS (DIRECT=TRUE, ERRORS=100)
LOAD DATA
INFILE '/u03/load/orders.csv'
BADFILE '/u03/load/orders.bad'
DISCARDFILE '/u03/load/orders.dsc'
APPEND
INTO TABLE app_owner.orders
WHEN (status <> 'X')
FIELDS TERMINATED BY ',' OPTIONALLY ENCLOSED BY '"'
TRAILING NULLCOLS
(
  order_id,
  customer_id,
  order_date  DATE "YYYY-MM-DD",
  amount      "TO_NUMBER(:amount, '999999.99')",
  status
)
```

```bash
sqlldr app_owner@pdb1 control=orders.ctl log=orders.log

# Express mode (12c+): không cần control file, file trùng tên bảng (orders.dat)
sqlldr app_owner@pdb1 table=orders
```

| Phương thức | Đặc điểm |
| --- | --- |
| Conventional path | Dùng `INSERT`, sinh undo/redo, trigger chạy, bảng vẫn dùng được |
| Direct path (`DIRECT=TRUE`) | Ghi thẳng block trên HWM, rất nhanh, lock bảng, có thể bỏ qua redo nếu `NOLOGGING` |

Lệnh nạp: `INSERT` (bảng rỗng), `APPEND`, `REPLACE` (delete trước), `TRUNCATE`.

## External table

Đọc file phẳng như bảng, không cần nạp trước:

```sql
CREATE TABLE app_owner.orders_ext (
  order_id NUMBER, customer_id NUMBER, order_date VARCHAR2(10), amount NUMBER, status VARCHAR2(1)
)
ORGANIZATION EXTERNAL (
  TYPE ORACLE_LOADER
  DEFAULT DIRECTORY dp_dir
  ACCESS PARAMETERS (
    RECORDS DELIMITED BY NEWLINE
    SKIP 1
    FIELDS TERMINATED BY ',' OPTIONALLY ENCLOSED BY '"'
    MISSING FIELD VALUES ARE NULL
  )
  LOCATION ('orders.csv')
)
REJECT LIMIT UNLIMITED;

INSERT /*+ APPEND */ INTO app_owner.orders SELECT ... FROM app_owner.orders_ext;
```

Driver `ORACLE_DATAPUMP` cho phép ghi kết quả một query ra file dump bằng `CREATE TABLE ... ORGANIZATION EXTERNAL ... AS SELECT`.

## Khác biệt 12c → 19c

- 12c: `transform=DISABLE_ARCHIVE_LOGGING`, `logtime`, SQL*Loader express mode, full transportable.
- 18c: inline external table (`SELECT ... FROM EXTERNAL (...)`) không cần tạo bảng.
- Trên 19c `INCLUDE` và `EXCLUDE` loại trừ nhau trong một job; dùng chung được từ 21c.

## Liên kết

- Bài học: [Di chuyển dữ liệu](/lessons/oca/11-data-movement/)
- [Utilities 19c](https://docs.oracle.com/en/database/oracle/oracle-database/19/sutil/)
