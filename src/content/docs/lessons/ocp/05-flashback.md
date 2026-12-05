---
title: "Ngày 20 · Flashback"
description: Dùng các công nghệ Flashback (Query, Version, Transaction, Table, Drop, Data Archive, Database, PDB) và restore point để sửa lỗi người dùng nhanh hơn restore.
sidebar:
  order: 5
---

## Mục tiêu

Sau bài này bạn:

- Biết mỗi công nghệ Flashback dựa trên cơ chế nào (undo, recycle bin, flashback log, history table).
- Truy vấn dữ liệu quá khứ, xem lịch sử phiên bản dòng và lấy SQL đảo ngược transaction.
- Khôi phục bảng bằng Flashback Table và Flashback Drop.
- Cấu hình Flashback Data Archive cho lưu lịch sử dài hạn.
- Bật Flashback Database, tạo restore point và flashback CDB hoặc một PDB.

## Khái niệm chính

### Bức tranh tổng thể

| Công nghệ | Dựa trên | Phạm vi | Dùng khi |
|---|---|---|---|
| Flashback Query | Undo | Câu SELECT | Xem dữ liệu tại thời điểm quá khứ |
| Flashback Version Query | Undo | Các phiên bản dòng trong khoảng thời gian | Ai đổi gì, khi nào |
| Flashback Transaction Query | Undo + supplemental log | Một transaction | Lấy `UNDO_SQL` đảo ngược |
| Flashback Transaction (backout) | Undo + redo + supplemental log | Transaction và transaction phụ thuộc | Đảo ngược transaction sai |
| Flashback Table | Undo | Một hoặc nhiều bảng | Đưa bảng về thời điểm trước |
| Flashback Drop | Recycle bin | Bảng bị drop | Lấy lại bảng vừa drop |
| Flashback Data Archive | History table trong tablespace | Bảng được bật FDA | Lịch sử dài hạn (tháng, năm) |
| Flashback Database / PDB | Flashback log (FRA) + redo | Cả CDB hoặc một PDB | Quay toàn bộ về quá khứ |

Mọi tính năng dựa trên undo bị giới hạn bởi lượng undo còn giữ: `UNDO_RETENTION` (giây, mặc định 900) và kích thước undo tablespace. `ALTER TABLESPACE undotbs1 RETENTION GUARANTEE` bảo đảm giữ đủ undo (đổi lại DML có thể lỗi khi undo đầy).

### Flashback Query

```sql
SELECT * FROM hr.employees AS OF TIMESTAMP (SYSTIMESTAMP - INTERVAL '15' MINUTE)
WHERE employee_id = 101;

SELECT * FROM hr.employees AS OF SCN 4821930;

-- Khôi phục dòng bị xóa nhầm
INSERT INTO hr.employees
  SELECT * FROM hr.employees AS OF TIMESTAMP TO_TIMESTAMP('2026-12-05 09:00','YYYY-MM-DD HH24:MI')
  WHERE department_id = 50
  MINUS SELECT * FROM hr.employees WHERE department_id = 50;
```

Có thể đặt cả session về quá khứ bằng `DBMS_FLASHBACK.ENABLE_AT_TIME` / `DISABLE`. Quyền: `FLASHBACK` trên bảng hoặc `FLASHBACK ANY TABLE` (ngoài quyền SELECT). Ánh xạ thời gian ↔ SCN có độ chính xác khoảng 3 giây; cần chính xác thì dùng SCN.

### Flashback Version Query

```sql
SELECT versions_startscn, versions_endscn, versions_xid, versions_operation, salary
FROM hr.employees
  VERSIONS BETWEEN TIMESTAMP SYSTIMESTAMP - INTERVAL '1' HOUR AND SYSTIMESTAMP
WHERE employee_id = 101;

VERSIONS_STARTSCN VERSIONS_ENDSCN VERSIONS_XID     V     SALARY
----------------- --------------- ---------------- - ----------
          4822010                 0A0013004B0B0000 U      26000
          4821950         4822010 05001F00A30A0000 U      25000
                          4821950                         24000
```

`VERSIONS_OPERATION`: I, U, D. Chỉ thấy các phiên bản đã commit. Không dùng được qua DDL thay đổi cấu trúc bảng; không dùng cho view, external table, temporary table.

### Flashback Transaction Query và backout

```sql
-- Cần supplemental logging tối thiểu (và khóa chính) để có đủ thông tin
ALTER DATABASE ADD SUPPLEMENTAL LOG DATA;
ALTER DATABASE ADD SUPPLEMENTAL LOG DATA (PRIMARY KEY) COLUMNS;

SELECT operation, undo_sql, logon_user
FROM flashback_transaction_query
WHERE xid = HEXTORAW('0A0013004B0B0000');
```

Quyền: `SELECT ANY TRANSACTION`. Đảo ngược cả transaction (và tùy chọn các transaction phụ thuộc) bằng `DBMS_FLASHBACK.TRANSACTION_BACKOUT` với tùy chọn `NOCASCADE` (mặc định, lỗi nếu có phụ thuộc), `CASCADE`, `NONCONFLICT_ONLY`, `NOCASCADE_FORCE`. Backout không tự commit; xem báo cáo ở `DBA_FLASHBACK_TXN_STATE` và `DBA_FLASHBACK_TXN_REPORT` rồi mới COMMIT. Cần database ở ARCHIVELOG.

### Flashback Table

```sql
ALTER TABLE hr.employees ENABLE ROW MOVEMENT;
FLASHBACK TABLE hr.employees, hr.departments
  TO TIMESTAMP SYSTIMESTAMP - INTERVAL '30' MINUTE;
-- hoặc TO SCN ..., TO RESTORE POINT ...
-- Trigger mặc định bị disable trong lúc flashback; muốn chạy trigger: ENABLE TRIGGERS
```

- Bắt buộc `ENABLE ROW MOVEMENT` (rowid thay đổi).
- Chạy như một transaction duy nhất cho mọi bảng trong lệnh: thành công toàn bộ hoặc không gì cả; giữ lock DML exclusive trên các bảng trong lúc chạy.
- Không qua được DDL thay đổi cấu trúc (thêm/bớt cột, truncate, move, shrink…).
- Không dùng cho: bảng dictionary/bảng hệ thống của SYS, clustered table, materialized view, AQ table, remote table, object table, nested table, từng partition riêng lẻ. Index hiện có được duy trì; statistics không được flashback.
- Quyền: `FLASHBACK ANY TABLE` hoặc `FLASHBACK` trên bảng, cộng SELECT, INSERT, DELETE, ALTER.

### Flashback Drop và recycle bin

`DROP TABLE` (không có `PURGE`) đổi tên bảng thành `BIN$...` và giữ trong cùng tablespace; index, trigger, constraint đi theo (trừ bitmap join index, FK constraint tham chiếu bảng khác không được khôi phục).

```sql
SHOW RECYCLEBIN
SELECT object_name, original_name, droptime FROM user_recyclebin;

FLASHBACK TABLE hr.emp_tmp TO BEFORE DROP;
FLASHBACK TABLE hr.emp_tmp TO BEFORE DROP RENAME TO emp_tmp_old;  -- nếu tên đã bị dùng
SELECT * FROM "BIN$x2dk9VqXEH/gUwEAAH8xmQ==$0";                  -- truy vấn trực tiếp được

PURGE TABLE hr.emp_tmp;  PURGE TABLESPACE users;  PURGE RECYCLEBIN;  PURGE DBA_RECYCLEBIN;
DROP TABLE hr.emp_tmp PURGE;          -- bỏ qua recycle bin
```

- Nhiều bảng cùng tên trong bin: `TO BEFORE DROP` lấy bản drop **gần nhất** (LIFO).
- Index được khôi phục với tên `BIN$...`; cần `ALTER INDEX ... RENAME`.
- Không có recycle bin cho object trong tablespace SYSTEM, hoặc khi tham số `RECYCLEBIN = OFF` (static với `ALTER SYSTEM`, cần `DEFERRED`; đổi được ở mức session).
- Khi tablespace thiếu chỗ, Oracle tự purge object trong bin (FIFO) trước khi autoextend.
- `DROP USER ... CASCADE` không đưa object vào recycle bin; `TRUNCATE` cũng không.

### Flashback Data Archive (FDA)

**FDA** (Flashback Time Travel trong tài liệu mới) lưu lịch sử thay đổi của bảng vào history table nén, giữ theo retention, không phụ thuộc undo. Từ 11.2.0.4/12c, FDA cơ bản dùng được không cần license thêm (tính năng tối ưu nén history cần Advanced Compression).

```sql
-- Quyền: FLASHBACK ARCHIVE ADMINISTER để tạo; FLASHBACK ARCHIVE trên archive để dùng
CREATE FLASHBACK ARCHIVE fda_5y TABLESPACE fda_ts QUOTA 10G RETENTION 5 YEAR;
ALTER TABLE hr.employees FLASHBACK ARCHIVE fda_5y;
SELECT * FROM hr.employees AS OF TIMESTAMP TO_TIMESTAMP('2025-01-01','YYYY-MM-DD');
ALTER TABLE hr.employees NO FLASHBACK ARCHIVE;   -- xóa luôn lịch sử
```

Process nền FBDA ghi history. View: `DBA_FLASHBACK_ARCHIVE`, `DBA_FLASHBACK_ARCHIVE_TS`, `DBA_FLASHBACK_ARCHIVE_TABLES`. Hỗ trợ phần lớn DDL (thêm cột, đổi tên…) trên bảng có FDA. Có thể đặt một archive mặc định: `CREATE FLASHBACK ARCHIVE DEFAULT ...`.

### Flashback Database

Flashback Database quay cả database về quá khứ bằng **flashback log** (ảnh block trước khi đổi, ghi bởi process RVWR vào FRA), sau đó áp redo để tới đúng SCN.

```sql title="Bật Flashback Database"
-- Yêu cầu: ARCHIVELOG + FRA
ALTER SYSTEM SET db_flashback_retention_target = 2880;   -- phút, mặc định 1440
ALTER DATABASE FLASHBACK ON;                              -- làm được khi DB mở (11gR2+)
SELECT flashback_on FROM v$database;
```

```sql title="Flashback cả CDB"
SHUTDOWN IMMEDIATE
STARTUP MOUNT
FLASHBACK DATABASE TO TIMESTAMP TO_TIMESTAMP('2026-12-05 09:00','YYYY-MM-DD HH24:MI');
-- hoặc TO SCN n, TO RESTORE POINT rp, TO BEFORE RESETLOGS
ALTER DATABASE OPEN READ ONLY;      -- kiểm tra trước (tùy chọn)
SHUTDOWN IMMEDIATE; STARTUP MOUNT;
ALTER DATABASE OPEN RESETLOGS;
```

Không flashback được nếu: datafile bị drop/shrink sau mốc (với drop phải offline/khôi phục riêng), control file được restore/tạo lại, mốc nằm ngoài flashback log còn giữ. Loại trừ tablespace: `ALTER TABLESPACE x FLASHBACK OFF` (tablespace đó phải offline khi flashback).

Theo dõi: `V$FLASHBACK_DATABASE_LOG` (`OLDEST_FLASHBACK_SCN`, `OLDEST_FLASHBACK_TIME`, `ESTIMATED_FLASHBACK_SIZE`), `V$FLASHBACK_DATABASE_STAT`, `V$FLASHBACK_DATABASE_LOGFILE`.

### Restore point

```sql
CREATE RESTORE POINT before_upgrade;                          -- normal
CREATE RESTORE POINT before_upgrade_g GUARANTEE FLASHBACK DATABASE;
SELECT name, scn, guarantee_flashback_database, storage_size FROM v$restore_point;
DROP RESTORE POINT before_upgrade_g;
```

- **Normal restore point**: chỉ là tên gắn với SCN, lưu trong control file, có thể bị đẩy ra khi hết chỗ.
- **Guaranteed restore point (GRP)**: bảo đảm flashback về đúng điểm đó, kể cả khi `FLASHBACK OFF` (cần ARCHIVELOG + FRA). Flashback log của GRP không bao giờ bị tự xóa → FRA có thể đầy; phải drop khi xong.

### Flashback PDB (12.2+)

```sql title="Flashback một PDB (kết nối root)"
CREATE RESTORE POINT pdb1_rp FOR PLUGGABLE DATABASE pdb1 GUARANTEE FLASHBACK DATABASE;
-- hoặc trong PDB1: CREATE RESTORE POINT pdb1_rp;   (PDB restore point)
ALTER PLUGGABLE DATABASE pdb1 CLOSE;
FLASHBACK PLUGGABLE DATABASE pdb1 TO RESTORE POINT pdb1_rp;
ALTER PLUGGABLE DATABASE pdb1 OPEN RESETLOGS;
```

- Flashback Database phải được bật ở CDB, hoặc dùng GRP.
- Với **shared undo**, flashback PDB tới điểm bất kỳ cần auxiliary instance; với **clean restore point** (tạo khi PDB đóng sạch, không có transaction dở) thì không cần. Với **local undo**, không cần auxiliary.
- Chỉ PDB đó nhận incarnation mới; CDB và PDB khác không bị ảnh hưởng.

## Lệnh và view thường dùng

| Mục đích | Lệnh/View |
|---|---|
| Undo retention | `SHOW PARAMETER undo_retention`, `V$UNDOSTAT` |
| Recycle bin | `SHOW RECYCLEBIN`, `USER_RECYCLEBIN`, `DBA_RECYCLEBIN` |
| Transaction history | `FLASHBACK_TRANSACTION_QUERY` |
| FDA | `DBA_FLASHBACK_ARCHIVE`, `DBA_FLASHBACK_ARCHIVE_TABLES` |
| Flashback Database | `V$DATABASE.FLASHBACK_ON`, `V$FLASHBACK_DATABASE_LOG`, `V$FLASHBACK_DATABASE_STAT` |
| Restore point | `V$RESTORE_POINT` (có cột `PDB_RESTORE_POINT`, `CLEAN_PDB_RESTORE_POINT`, `CON_ID`) |

```sql title="Còn quay ngược được bao xa?"
SQL> SELECT oldest_flashback_scn, oldest_flashback_time, retention_target,
            ROUND(flashback_size/1024/1024) AS size_mb
     FROM v$flashback_database_log;

OLDEST_FLASHBACK_SCN OLDEST_FLASHBACK_TIME RETENTION_TARGET SIZE_MB
-------------------- --------------------- ---------------- -------
             4790011 04-DEC-26 08:12:33                2880     812
```

## Điểm hay ra thi

- Flashback Table cần `ENABLE ROW MOVEMENT`; Flashback Drop thì không.
- Flashback Table mặc định disable trigger trong lúc thực hiện (`ENABLE TRIGGERS` để giữ).
- Flashback Drop lấy bản drop gần nhất khi trùng tên; object trong SYSTEM tablespace không vào recycle bin.
- `FLASHBACK DATABASE` chạy ở MOUNT và kết thúc bằng `OPEN RESETLOGS` (hoặc mở READ ONLY để kiểm tra).
- Guaranteed restore point dùng được dù Flashback Database OFF, nhưng vẫn cần ARCHIVELOG và FRA.
- `DB_FLASHBACK_RETENTION_TARGET` là mục tiêu (phút), không phải bảo đảm.
- Flashback Transaction Query cần `SELECT ANY TRANSACTION` và supplemental logging để có `UNDO_SQL` đầy đủ.
- Flashback PDB với local undo không cần auxiliary instance; với shared undo, clean restore point tránh được auxiliary instance.
- FDA không phụ thuộc undo; tạo archive cần `FLASHBACK ARCHIVE ADMINISTER`.

## Khác biệt 12c → 19c

- 12.2: Flashback PDB và PDB restore point.
- 19c: restore point tạo trên primary tự được tạo trên standby; khi primary bị flashback, physical standby ở mount có thể tự flashback theo (Data Guard).
- Tài liệu 19c đổi tên Flashback Data Archive thành Flashback Time Travel ở một số chỗ; cú pháp SQL giữ nguyên.

## Tự kiểm tra

1. Một bảng bị `UPDATE` sai 20 phút trước và đã commit. Liệt kê hai cách sửa nhanh nhất theo thứ tự ưu tiên.
2. Vì sao `FLASHBACK TABLE ... TO TIMESTAMP` có thể lỗi dù undo còn đủ?
3. User drop bảng `ORDERS` hai lần (tạo lại ở giữa). Lệnh nào lấy lại bản drop lần đầu?
4. Bạn sắp nâng cấp ứng dụng trong PDB `APP1` và muốn quay lại nếu hỏng mà không bật Flashback Database cho cả CDB. Làm thế nào?
5. Cần giữ lịch sử thay đổi bảng `SALARY` trong 7 năm cho kiểm toán. Công nghệ nào, cần quyền gì?

<details><summary>Đáp án</summary>

1. Flashback Table về thời điểm trước update (nếu đã bật row movement và không có DDL ở giữa); hoặc dùng Flashback Version/Transaction Query để lấy `UNDO_SQL`/giá trị cũ và cập nhật lại chỉ các dòng bị sai.
2. Chưa `ENABLE ROW MOVEMENT`, hoặc đã có DDL đổi cấu trúc bảng sau mốc, hoặc vi phạm constraint khi đưa dữ liệu về.
3. Bảng trong bin có tên `BIN$` khác nhau; xem `USER_RECYCLEBIN` lấy tên `BIN$` của bản cũ hơn rồi `FLASHBACK TABLE "BIN$..." TO BEFORE DROP RENAME TO orders_v1;`.
4. Tạo guaranteed restore point cho PDB: `CREATE RESTORE POINT before_app_upg FOR PLUGGABLE DATABASE app1 GUARANTEE FLASHBACK DATABASE;` (CDB phải ở ARCHIVELOG và có FRA). Nếu hỏng: đóng PDB, `FLASHBACK PLUGGABLE DATABASE`, `OPEN RESETLOGS`. Xong thì drop restore point.
5. Flashback Data Archive với `RETENTION 7 YEAR`; người tạo cần `FLASHBACK ARCHIVE ADMINISTER`, chủ bảng cần quyền `FLASHBACK ARCHIVE` trên archive.

</details>

## Liên kết

- Lab: [/labs/lab-15-recovery/](/labs/lab-15-recovery/)
- Luyện câu hỏi: [/luyen-thi/?exam=1z0-083&topic=flashback](/luyen-thi/?exam=1z0-083&topic=flashback)
- Database Development Guide 19c, "Using Oracle Flashback Technology": https://docs.oracle.com/en/database/oracle/oracle-database/19/adfns/
- Backup and Recovery User's Guide 19c, "Using Flashback Database and Restore Points": https://docs.oracle.com/en/database/oracle/oracle-database/19/bradv/
