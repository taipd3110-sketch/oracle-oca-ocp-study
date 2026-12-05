---
title: "Ngày 21 · Multitenant: CDB, PDB và application container"
description: Tạo và quản trị CDB/PDB trong 19c, các cách tạo PDB (seed, clone, plug, relocate, refreshable clone, snapshot), user chung/riêng, tham số, lockdown profile và application container.
sidebar:
  order: 6
---

## Mục tiêu

Sau bài này bạn:

- Mô tả được cấu trúc CDB: root, seed, PDB, application root, application seed, application PDB.
- Tạo PDB bằng mọi phương pháp chính: từ seed, clone local/remote, unplug/plug, chuyển non-CDB, relocate, refreshable clone, PDB snapshot, proxy PDB.
- Mở/đóng PDB, giữ trạng thái sau restart, quản lý tham số và tài nguyên ở mức PDB.
- Phân biệt common user/role và local user/role, cấp quyền đúng phạm vi.
- Cài đặt, nâng cấp và đồng bộ ứng dụng trong application container.

## Khái niệm chính

### Cấu trúc CDB

```text
CDB (một instance, một bộ control file, redo, undo chung hoặc local undo)
├── CDB$ROOT (CON_ID 1)        metadata Oracle, common user, ...
├── PDB$SEED (CON_ID 2)        mẫu read-only để tạo PDB mới
├── PDB1, PDB2 ... (CON_ID ≥ 3)
└── APP_ROOT (application container)
    ├── APP_ROOT$SEED          (tùy chọn) seed của ứng dụng
    └── APP_PDB1, APP_PDB2     application PDB
```

| Thuộc CDB (chung) | Thuộc từng PDB |
|---|---|
| Instance (SGA, background process), control file, online redo, archived log, flashback log, spfile chính, alert log | SYSTEM, SYSAUX, tablespace user, temp tablespace riêng, undo tablespace (nếu local undo), metadata ứng dụng, local user |

Từ 12.2, mỗi PDB nên có undo riêng (**local undo**). Kiểm tra: `SELECT property_value FROM database_properties WHERE property_name='LOCAL_UNDO_ENABLED';`. Chuyển chế độ: `STARTUP UPGRADE` → `ALTER DATABASE LOCAL UNDO ON;` → restart.

License 19c: tối đa 3 PDB do người dùng tạo (không tính CDB$ROOT và PDB$SEED) mà không cần Multitenant option; cách tính application root/seed nên kiểm tra trong Licensing Information 19c. Tham số `MAX_PDBS` (18c+) giới hạn số PDB tạo được.

### Tạo CDB

- **DBCA** (khuyến nghị): `dbca -silent -createDatabase ... -createAsContainerDatabase true -numberOfPDBs 1 -pdbName pdb1` (bài 10).
- **CREATE DATABASE** thủ công: thêm `ENABLE PLUGGABLE DATABASE` và `SEED FILE_NAME_CONVERT=(...)` (hoặc dùng OMF), tham số `ENABLE_PLUGGABLE_DATABASE=TRUE` trong pfile, sau đó chạy `catcdb.sql`.

### Các cách tạo PDB

| Phương pháp | Lệnh chính | Ghi chú |
|---|---|---|
| Từ seed | `CREATE PLUGGABLE DATABASE pdb2 ADMIN USER ...` | Nhanh, PDB trống; tạo user admin local với role `PDB_DBA` |
| Clone local | `CREATE PLUGGABLE DATABASE pdb3 FROM pdb1` | 12.2+ hot clone (nguồn vẫn read write) nếu local undo + ARCHIVELOG |
| Clone remote | `... FROM pdb1@cdb1_link` | Qua DB link; user link cần `CREATE PLUGGABLE DATABASE` ở nguồn |
| Non-CDB qua DB link | `... FROM NON$CDB@ncdb_link` | Sau đó chạy `noncdb_to_pdb.sql` |
| Plug từ XML/.pdb | `... USING '/stage/pdb1.xml'` | `NOCOPY`, `COPY`, `MOVE`, `AS CLONE` |
| Relocate | `... FROM pdb1@link RELOCATE` | Di chuyển PDB gần như không downtime; nguồn bị xóa |
| Refreshable clone | `... FROM pdb1@link REFRESH MODE EVERY 60 MINUTES` | Bản sao chỉ đọc, cập nhật định kỳ |
| Từ PDB snapshot | `... FROM pdb1 USING SNAPSHOT snap1` | 18c+, snapshot carousel |
| Snapshot copy | `... FROM pdb1 SNAPSHOT COPY` | Copy-on-write; cần storage hỗ trợ hoặc `CLONEDB=TRUE` |
| Proxy PDB | `... AS PROXY FROM pdb1@link` | PDB "đại diện" chuyển tiếp SQL tới PDB ở CDB khác |

#### Từ seed

```sql title="Tạo PDB từ seed"
CREATE PLUGGABLE DATABASE pdb2
  ADMIN USER pdb2admin IDENTIFIED BY "Oracle_19c" ROLES = (DBA)
  DEFAULT TABLESPACE users DATAFILE '/u01/oradata/CDB1/pdb2/users01.dbf' SIZE 100M AUTOEXTEND ON
  STORAGE (MAXSIZE 20G)
  FILE_NAME_CONVERT = ('/u01/oradata/CDB1/pdbseed/', '/u01/oradata/CDB1/pdb2/');
ALTER PLUGGABLE DATABASE pdb2 OPEN;
```

Thứ tự ưu tiên đặt tên file: mệnh đề `FILE_NAME_CONVERT` → OMF (`DB_CREATE_FILE_DEST`, hoặc mệnh đề `CREATE_FILE_DEST`) → tham số `PDB_FILE_NAME_CONVERT`. PDB mới ở trạng thái `MOUNTED`; lần mở đầu phải `READ WRITE` để hoàn tất tích hợp.

#### Clone local và remote

```sql
-- Local hot clone (12.2+, local undo, ARCHIVELOG)
CREATE PLUGGABLE DATABASE pdb1_test FROM pdb1
  FILE_NAME_CONVERT = ('/pdb1/', '/pdb1_test/');

-- Remote clone: ở CDB đích, DB link trỏ tới CDB nguồn (hoặc thẳng PDB nguồn)
CREATE DATABASE LINK cdb1_link CONNECT TO c##cloner IDENTIFIED BY "Oracle_19c" USING 'cdb1';
CREATE PLUGGABLE DATABASE pdb1_copy FROM pdb1@cdb1_link;
ALTER PLUGGABLE DATABASE pdb1_copy OPEN;
```

Tùy chọn: `NO DATA` (chỉ cấu trúc), `USER_TABLESPACES = (...)` (chỉ một số tablespace), `PARALLEL n`, `SERVICE_NAME_CONVERT`.

#### Unplug và plug

```sql title="Unplug ở CDB1"
ALTER PLUGGABLE DATABASE pdb1 CLOSE IMMEDIATE;
ALTER PLUGGABLE DATABASE pdb1 UNPLUG INTO '/stage/pdb1.xml';   -- hoặc '/stage/pdb1.pdb' (archive gồm cả datafile)
DROP PLUGGABLE DATABASE pdb1 KEEP DATAFILES;
```

```sql title="Plug vào CDB2"
SET SERVEROUTPUT ON
DECLARE
  ok BOOLEAN;
BEGIN
  ok := DBMS_PDB.CHECK_PLUG_COMPATIBILITY(pdb_descr_file => '/stage/pdb1.xml', pdb_name => 'PDB1');
  DBMS_OUTPUT.PUT_LINE(CASE WHEN ok THEN 'YES' ELSE 'NO - xem PDB_PLUG_IN_VIOLATIONS' END);
END;
/
CREATE PLUGGABLE DATABASE pdb1 USING '/stage/pdb1.xml' NOCOPY TEMPFILE REUSE;
ALTER PLUGGABLE DATABASE pdb1 OPEN;
SELECT name, cause, type, message, status FROM pdb_plug_in_violations WHERE status <> 'RESOLVED';
```

`AS CLONE` tạo GUID/DBID mới, cần khi plug cùng một bộ file nhiều lần vào một CDB. Nếu file ở chỗ khác so với XML, dùng `SOURCE_FILE_NAME_CONVERT` hoặc `SOURCE_FILE_DIRECTORY`.

#### Chuyển non-CDB thành PDB

```sql
-- Trên non-CDB (19c hoặc đã nâng cấp cùng phiên bản), mở READ ONLY
EXEC DBMS_PDB.DESCRIBE(pdb_descr_file => '/stage/ncdb.xml');
SHUTDOWN IMMEDIATE
-- Trên CDB
CREATE PLUGGABLE DATABASE ncdb USING '/stage/ncdb.xml' NOCOPY TEMPFILE REUSE;
ALTER SESSION SET CONTAINER = ncdb;
@?/rdbms/admin/noncdb_to_pdb.sql
ALTER PLUGGABLE DATABASE ncdb OPEN;
```

`noncdb_to_pdb.sql` phải chạy trước lần mở đầu tiên; nó xóa metadata trùng lặp và chuyển sang dạng metadata link.

#### Relocate và refreshable clone

```sql
-- Relocate: user của DB link cần CREATE PLUGGABLE DATABASE và SYSOPER ở nguồn
CREATE PLUGGABLE DATABASE pdb1 FROM pdb1@cdb1_link RELOCATE AVAILABILITY MAX;
ALTER PLUGGABLE DATABASE pdb1 OPEN;   -- lúc này nguồn mới đóng và bị xóa

-- Refreshable clone
CREATE PLUGGABLE DATABASE pdb1_rpt FROM pdb1@cdb1_link REFRESH MODE EVERY 60 MINUTES;
ALTER PLUGGABLE DATABASE pdb1_rpt OPEN READ ONLY;
-- Refresh thủ công (PDB phải đóng)
ALTER PLUGGABLE DATABASE pdb1_rpt CLOSE;
ALTER PLUGGABLE DATABASE pdb1_rpt REFRESH;
-- Đổi thành PDB bình thường (một chiều, không quay lại refreshable được)
ALTER PLUGGABLE DATABASE pdb1_rpt REFRESH MODE NONE;
ALTER PLUGGABLE DATABASE pdb1_rpt OPEN READ WRITE;
```

Refreshable clone chỉ mở `READ ONLY`; refresh tự động chỉ chạy khi PDB đóng. Nguồn phải ở ARCHIVELOG và local undo. Xem `DBA_PDBS.REFRESH_MODE`, `REFRESH_INTERVAL`, `LAST_REFRESH_SCN`.

#### PDB snapshot carousel (18c+)

**PDB snapshot** là bản sao tại một thời điểm của PDB, lưu thành archive; tập các snapshot gọi là **snapshot carousel**. Dùng để tạo nhanh PDB mới từ một thời điểm.

```sql
ALTER PLUGGABLE DATABASE pdb1 SNAPSHOT MODE EVERY 24 HOURS;   -- tự động; MANUAL hoặc NONE
-- Snapshot thủ công (thực hiện khi container hiện tại là PDB1; cú pháp cần đối chiếu docs)
ALTER SESSION SET CONTAINER = pdb1;
ALTER PLUGGABLE DATABASE SNAPSHOT pdb1_before_release;
ALTER SESSION SET CONTAINER = cdb$root;
CREATE PLUGGABLE DATABASE pdb1_rel FROM pdb1 USING SNAPSHOT pdb1_before_release;
SELECT con_name, snapshot_name, snapshot_scn, full_snapshot_path FROM dba_pdb_snapshots;
```

Số snapshot tối đa mỗi PDB theo thuộc tính `MAX_PDB_SNAPSHOTS` (mặc định 8); quá số đó snapshot cũ nhất bị xóa. Đặt 0 để xóa mọi snapshot.

### Mở, đóng, trạng thái PDB

```sql
SHOW PDBS
ALTER PLUGGABLE DATABASE pdb1 OPEN;                        -- READ WRITE
ALTER PLUGGABLE DATABASE pdb1 OPEN READ ONLY;
ALTER PLUGGABLE DATABASE pdb1 OPEN RESTRICTED;
ALTER PLUGGABLE DATABASE ALL EXCEPT pdb2 OPEN;
ALTER PLUGGABLE DATABASE pdb1 CLOSE IMMEDIATE;
ALTER PLUGGABLE DATABASE pdb1 SAVE STATE;                  -- giữ trạng thái sau restart CDB
ALTER PLUGGABLE DATABASE pdb1 DISCARD STATE;
-- Trong PDB1, SQL*Plus: STARTUP / SHUTDOWN IMMEDIATE tác động lên PDB đó
DROP PLUGGABLE DATABASE pdb3 INCLUDING DATAFILES;          -- PDB phải đóng
```

- `STARTUP` ở root: root mở, seed READ ONLY, PDB khác `MOUNTED` trừ khi có saved state (`DBA_PDB_SAVED_STATES`).
- `SHUTDOWN` ở root đóng mọi PDB và dừng instance; khi đang ở trong PDB, `SHUTDOWN IMMEDIATE` chỉ đóng PDB đó.
- Đổi tên: trong PDB mở `RESTRICTED`, `ALTER PLUGGABLE DATABASE RENAME GLOBAL_NAME TO pdb1new;`.
- Mỗi PDB có default service cùng tên; dịch vụ thêm tạo bằng `srvctl add service -pdb` hoặc `DBMS_SERVICE`. Kết nối: `sqlplus user@//host:1521/pdb1`.

### Common và local user/role

| | Common | Local |
|---|---|---|
| Tạo ở | Root (hoặc application root cho application common user) | Trong một PDB |
| Tên | Có tiền tố `C##` (tham số `COMMON_USER_PREFIX`) | Không có tiền tố `C##` |
| Mệnh đề | `CONTAINER=ALL` (mặc định khi ở root) | `CONTAINER=CURRENT` (mặc định khi ở PDB) |
| Phạm vi | Có mặt ở mọi container hiện tại và tương lai | Chỉ trong PDB đó |

```sql
-- Ở root
CREATE USER c##dba_ops IDENTIFIED BY "Oracle_19c" CONTAINER=ALL;
GRANT CREATE SESSION, SET CONTAINER TO c##dba_ops CONTAINER=ALL;   -- quyền chung
GRANT DBA TO c##dba_ops CONTAINER=ALL;
-- Cho common user xem dữ liệu của mọi container qua CDB_/V$ view
ALTER USER c##dba_ops SET CONTAINER_DATA=ALL CONTAINER=CURRENT;
-- Trong PDB1
CREATE USER app_owner IDENTIFIED BY "Oracle_19c" QUOTA UNLIMITED ON users;
GRANT CREATE SESSION, CREATE TABLE TO app_owner;
```

Quyền cấp với `CONTAINER=ALL` là common (có hiệu lực mọi nơi); cấp không kèm mệnh đề trong PDB là local. Một common user vẫn có thể được cấp quyền local khác nhau ở từng PDB. Local user không thể được cấp quyền common.

### Tham số, tài nguyên và cô lập

- `V$PARAMETER.ISPDB_MODIFIABLE = 'TRUE'` cho biết tham số đặt được riêng trong PDB. Giá trị riêng của PDB lưu trong dictionary của CDB (không phải spfile), đi theo PDB khi unplug/plug.
- Từ root: `ALTER SYSTEM SET open_cursors=500 CONTAINER=ALL;` áp cho mọi container.
- Bộ nhớ/CPU/IO theo PDB (12.2+): `SGA_TARGET`, `SGA_MIN_SIZE`, `DB_CACHE_SIZE`, `SHARED_POOL_SIZE`, `PGA_AGGREGATE_TARGET`, `PGA_AGGREGATE_LIMIT`, `CPU_COUNT`, `MAX_IOPS`, `MAX_MBPS`.
- Dung lượng: `ALTER PLUGGABLE DATABASE STORAGE (MAXSIZE 50G MAX_SHARED_TEMP_SIZE 5G);`.
- **Lockdown profile** chặn tính năng/câu lệnh trong PDB:

```sql
-- Ở root
CREATE LOCKDOWN PROFILE lp_app;
ALTER LOCKDOWN PROFILE lp_app DISABLE STATEMENT = ('ALTER SYSTEM') CLAUSE = ('SET') OPTION = ('CPU_COUNT');
ALTER LOCKDOWN PROFILE lp_app DISABLE FEATURE = ('NETWORK_ACCESS');
-- Áp cho PDB1
ALTER SESSION SET CONTAINER = pdb1;
ALTER SYSTEM SET pdb_lockdown = lp_app;
SELECT profile_name, rule_type, rule, clause, status FROM cdb_lockdown_profiles;
```

### Application container

**Application container** là một "CDB thu nhỏ" cho một ứng dụng: **application root** chứa metadata/dữ liệu chung của ứng dụng; các **application PDB** dùng chung chúng. Phù hợp SaaS (mỗi khách hàng một PDB, cùng schema).

Thuộc tính `SHARING` của object ứng dụng:

| SHARING | Lưu ở app root | Lưu ở app PDB |
|---|---|---|
| `METADATA` (mặc định theo `DEFAULT_SHARING`) | Định nghĩa | Dữ liệu riêng từng PDB |
| `DATA` | Định nghĩa + dữ liệu (PDB chỉ đọc) | Không có dữ liệu riêng |
| `EXTENDED DATA` | Định nghĩa + dữ liệu chung | Thêm dữ liệu riêng |
| `NONE` | Object local, không chia sẻ | |

```sql title="Tạo app container và cài ứng dụng"
-- Ở CDB$ROOT
CREATE PLUGGABLE DATABASE sales_root AS APPLICATION CONTAINER
  ADMIN USER appadm IDENTIFIED BY "Oracle_19c";
ALTER PLUGGABLE DATABASE sales_root OPEN;

-- Ở application root
ALTER SESSION SET CONTAINER = sales_root;
ALTER PLUGGABLE DATABASE APPLICATION sales_app BEGIN INSTALL '1.0';
  CREATE USER sales_owner IDENTIFIED BY "Oracle_19c" CONTAINER=ALL;   -- application common user
  GRANT CREATE SESSION, CREATE TABLE, UNLIMITED TABLESPACE TO sales_owner;
  CREATE TABLE sales_owner.countries SHARING=DATA (code VARCHAR2(2) PRIMARY KEY, name VARCHAR2(50));
  INSERT INTO sales_owner.countries VALUES ('VN','Viet Nam');
  CREATE TABLE sales_owner.orders SHARING=METADATA (id NUMBER PRIMARY KEY, amount NUMBER);
ALTER PLUGGABLE DATABASE APPLICATION sales_app END INSTALL '1.0';

-- Tạo application PDB (đang ở sales_root)
CREATE PLUGGABLE DATABASE cust_a ADMIN USER cadm IDENTIFIED BY "Oracle_19c";
ALTER PLUGGABLE DATABASE cust_a OPEN;
ALTER SESSION SET CONTAINER = cust_a;
ALTER PLUGGABLE DATABASE APPLICATION sales_app SYNC;     -- nhận phiên bản 1.0
```

Vòng đời ứng dụng:

- Nâng cấp: `BEGIN UPGRADE '1.0' TO '1.1'` … `END UPGRADE TO '1.1'` ở app root (Oracle tạo một bản clone của app root để PDB chưa sync vẫn chạy được), sau đó `SYNC` ở từng app PDB.
- Patch nhỏ: `BEGIN PATCH 101` … `END PATCH 101` (chỉ thay đổi không phá vỡ).
- Gỡ: `BEGIN UNINSTALL` … `END UNINSTALL`.
- **Application seed**: `CREATE PLUGGABLE DATABASE AS SEED ...` trong app root; app PDB tạo sau đó clone từ seed đã sync sẵn.
- Truy vấn gộp mọi app PDB từ app root: `SELECT con_id, COUNT(*) FROM CONTAINERS(sales_owner.orders) GROUP BY con_id;`.
- View: `DBA_APPLICATIONS`, `DBA_APP_VERSIONS`, `DBA_APP_PATCHES`, `DBA_APP_PDB_STATUS`, `DBA_APP_STATEMENTS`.

### Backup và recovery PDB (nhắc lại)

`BACKUP PLUGGABLE DATABASE`, `RESTORE/RECOVER PLUGGABLE DATABASE`, PDB PITR, `FLASHBACK PLUGGABLE DATABASE`: xem bài 03, 04, 05. Lưu ý: sau khi plug một PDB vào CDB mới, backup cũ của nó (ở CDB nguồn) không tự dùng được ở CDB đích trừ khi catalog chúng (`CATALOG ... PREPLUGIN` — 18c+, cần kiểm tra); nên backup PDB ngay sau khi plug.

## Lệnh và view thường dùng

| Mục đích | Lệnh/View |
|---|---|
| Container hiện tại | `SHOW CON_NAME`, `SHOW CON_ID`, `SYS_CONTEXT('USERENV','CON_NAME')` |
| Danh sách PDB | `SHOW PDBS`, `V$PDBS`, `DBA_PDBS`, `V$CONTAINERS` |
| Lịch sử thao tác PDB | `CDB_PDB_HISTORY` |
| Lỗi plug-in | `PDB_PLUG_IN_VIOLATIONS` |
| Saved state | `DBA_PDB_SAVED_STATES` |
| User chung/riêng | `CDB_USERS` (cột `COMMON`, `CON_ID`) |
| Datafile của mọi PDB | `CDB_DATA_FILES`, `V$DATAFILE` (có `CON_ID`) |
| Tham số theo PDB | `V$SYSTEM_PARAMETER` (có `CON_ID`), `ISPDB_MODIFIABLE` |
| Snapshot | `DBA_PDB_SNAPSHOTS` |
| Ứng dụng | `DBA_APPLICATIONS`, `DBA_APP_PDB_STATUS` |

```sql title="Tổng quan CDB"
SQL> SELECT con_id, name, open_mode, restricted, application_root, application_pdb
     FROM v$containers ORDER BY con_id;

CON_ID NAME          OPEN_MODE  RES APP APP
------ ------------- ---------- --- --- ---
     1 CDB$ROOT      READ WRITE NO  NO  NO
     2 PDB$SEED      READ ONLY  NO  NO  NO
     3 PDB1          READ WRITE NO  NO  NO
     4 SALES_ROOT    READ WRITE NO  YES NO
     5 CUST_A        READ WRITE NO  NO  YES
```

## Điểm hay ra thi

- PDB mới tạo ở trạng thái MOUNTED; lần mở đầu phải READ WRITE.
- Hot clone cần local undo và ARCHIVELOG; nếu không, nguồn phải READ ONLY.
- Refreshable clone chỉ mở READ ONLY; refresh khi PDB đóng; `REFRESH MODE NONE` là một chiều.
- `noncdb_to_pdb.sql` chạy trong PDB mới trước khi mở lần đầu.
- `AS CLONE` khi plug cùng bộ file nhiều lần (GUID mới).
- Common user phải có tiền tố `C##` và tạo ở root với `CONTAINER=ALL`; trong PDB không tạo được common user.
- `SAVE STATE` lưu trạng thái mở hiện tại; không có nó, PDB ở MOUNTED sau restart CDB.
- Giá trị tham số đặt trong PDB lưu trong dictionary, không trong spfile của CDB.
- Object `SHARING=DATA` trong application container: dữ liệu ở app root, app PDB chỉ đọc.
- App PDB phải `SYNC` để nhận phiên bản ứng dụng mới.

## Khác biệt 12c → 19c

- 12.1: chỉ shared undo, clone cần nguồn READ ONLY; chưa có application container.
- 12.2: local undo, hot clone, refreshable clone, relocate, application container, lockdown profile, tham số bộ nhớ theo PDB, flashback PDB.
- 18c: PDB snapshot carousel, refreshable PDB switchover, `MAX_PDBS`, `DUPLICATE` PDB.
- 19c: 3 PDB không cần license Multitenant; DBCA hỗ trợ clone PDB từ xa và relocate PDB ở chế độ silent.

## Tự kiểm tra

1. Bạn cần một bản sao PDB `PROD_PDB` ở CDB khác cho báo cáo, cập nhật mỗi giờ. Chọn phương pháp nào và nó có giới hạn gì?
2. Sau khi restart CDB, người dùng phàn nàn không kết nối được PDB1. Nguyên nhân hay gặp và cách tránh?
3. Tạo user `C##MON` ở root nhưng truy vấn `CDB_TABLESPACES` chỉ thấy root. Thiếu gì?
4. Trong application container, bảng mã quốc gia cần giống hệt nhau ở mọi khách hàng, còn bảng đơn hàng riêng từng khách. Chọn `SHARING` cho mỗi bảng.
5. Nêu các bước chuyển một non-CDB 19c thành PDB bằng cách plug-in (NOCOPY).

<details><summary>Đáp án</summary>

1. Refreshable clone (`REFRESH MODE EVERY 60 MINUTES` qua DB link). Chỉ mở READ ONLY, refresh khi PDB đóng; nguồn cần ARCHIVELOG + local undo.
2. PDB ở MOUNTED vì không có saved state. Mở PDB rồi `ALTER PLUGGABLE DATABASE pdb1 SAVE STATE` (hoặc dùng Oracle Restart/Clusterware service để tự khởi động).
3. Thiếu `CONTAINER_DATA`: `ALTER USER c##mon SET CONTAINER_DATA=ALL CONTAINER=CURRENT;` (và các quyền SELECT cần thiết cấp ở mức common).
4. Mã quốc gia: `SHARING=DATA`; đơn hàng: `SHARING=METADATA`.
5. Mở non-CDB READ ONLY → `DBMS_PDB.DESCRIBE` tạo XML → shutdown non-CDB → (tùy chọn) `DBMS_PDB.CHECK_PLUG_COMPATIBILITY` ở CDB → `CREATE PLUGGABLE DATABASE ... USING 'xml' NOCOPY TEMPFILE REUSE` → vào PDB chạy `noncdb_to_pdb.sql` → mở PDB → backup.

</details>

## Liên kết

- Lab: [/labs/lab-pdb/](/labs/lab-pdb/)
- Luyện câu hỏi: [/luyen-thi/?exam=1z0-083&topic=multitenant](/luyen-thi/?exam=1z0-083&topic=multitenant)
- Multitenant Administrator's Guide 19c: https://docs.oracle.com/en/database/oracle/oracle-database/19/multi/
- SQL Language Reference 19c, `CREATE PLUGGABLE DATABASE`, `ALTER PLUGGABLE DATABASE`: https://docs.oracle.com/en/database/oracle/oracle-database/19/sqlrf/
