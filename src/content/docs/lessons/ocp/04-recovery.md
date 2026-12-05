---
title: "Ngày 19 · Recovery với RMAN"
description: Khôi phục khi mất datafile, control file, redo log; thực hiện complete/incomplete recovery, PITR cho PDB, table recovery, block recovery và nhân bản database bằng DUPLICATE.
sidebar:
  order: 4
---

## Mục tiêu

Sau bài này bạn:

- Xác định file bị mất là critical hay noncritical và chọn trạng thái instance phù hợp (MOUNT hay OPEN).
- Khôi phục datafile, tablespace, control file, redo log member/group.
- Thực hiện incomplete recovery (point-in-time) cho CDB và cho riêng một PDB.
- Dùng table recovery, block media recovery, `SWITCH TO COPY`, Data Recovery Advisor.
- Nhân bản database bằng `DUPLICATE` (active và backup-based).

## Khái niệm chính

### Restore và recover

- **Restore**: lấy file từ backup đặt lại vào vị trí (hoặc vị trí mới).
- **Recover**: áp dụng incremental backup và redo (archived + online) để đưa file tới SCN mong muốn.
- **Complete recovery**: recover tới thời điểm hiện tại, không mất dữ liệu commit.
- **Incomplete recovery (PITR)**: recover tới một thời điểm/SCN/sequence trong quá khứ, sau đó phải `OPEN RESETLOGS` (tạo incarnation mới).

### Critical và noncritical

| File bị mất | Ảnh hưởng | Trạng thái để khôi phục |
|---|---|---|
| Datafile thường (USERS, dữ liệu app) | Chỉ object trong file đó lỗi | OPEN: offline file, restore, recover, online |
| SYSTEM hoặc UNDO (của root) | Instance thường dừng hoặc không mở được | MOUNT |
| SYSTEM/UNDO của một PDB | PDB đó không dùng được | Đóng PDB (có thể cần `CLOSE ABORT`), CDB vẫn mở |
| Tempfile | Lỗi khi sort/hash ra đĩa | Không cần backup: thêm tempfile mới hoặc restart (tempfile tự tạo lại khi OPEN) |
| Một member redo (group còn member khác) | Alert log báo lỗi, DB chạy tiếp | Drop và add lại member, hoặc `CLEAR LOGFILE` |
| Toàn bộ group redo INACTIVE | Có thể treo khi tới lượt group đó | `ALTER DATABASE CLEAR [UNARCHIVED] LOGFILE GROUP n` |
| Toàn bộ group CURRENT | Instance dừng | Incomplete recovery tới trước group đó (hoặc failover sang standby) |
| Một bản control file (còn bản multiplex) | Instance dừng | Copy bản tốt đè lên (hoặc bỏ khỏi `CONTROL_FILES`), STARTUP |
| Mọi bản control file | Instance dừng | NOMOUNT, `RESTORE CONTROLFILE FROM AUTOBACKUP`, MOUNT, RECOVER, `OPEN RESETLOGS` |

### Khôi phục datafile noncritical

```bash title="Mất datafile 7 trong non-CDB hoặc trong root, DB vẫn mở"
RMAN> ALTER DATABASE DATAFILE 7 OFFLINE;       # 12c+: không cần SQL "..."
RMAN> RESTORE DATAFILE 7;
RMAN> RECOVER DATAFILE 7;
RMAN> ALTER DATABASE DATAFILE 7 ONLINE;
```

Restore sang vị trí khác khi đĩa cũ hỏng:

```bash
RUN {
  SET NEWNAME FOR DATAFILE 7 TO '/u05/oradata/ORCL/users02.dbf';
  RESTORE DATAFILE 7;
  SWITCH DATAFILE 7;          # cập nhật control file trỏ tới tên mới
  RECOVER DATAFILE 7;
}
```

Nếu có image copy, nhanh nhất là chuyển thẳng sang bản copy:

```bash
RMAN> SWITCH DATAFILE 7 TO COPY;
RMAN> RECOVER DATAFILE 7;
RMAN> ALTER DATABASE DATAFILE 7 ONLINE;
```

### Khôi phục trong CDB/PDB

```bash title="Mất datafile của PDB1 (kết nối root)"
RMAN> ALTER PLUGGABLE DATABASE pdb1 CLOSE;      # hoặc chỉ offline datafile đó
RMAN> RESTORE PLUGGABLE DATABASE pdb1;
RMAN> RECOVER PLUGGABLE DATABASE pdb1;
RMAN> ALTER PLUGGABLE DATABASE pdb1 OPEN;
```

```bash title="Mất SYSTEM của root: cả CDB"
RMAN> STARTUP MOUNT;
RMAN> RESTORE DATABASE ROOT;      # hoặc RESTORE TABLESPACE SYSTEM
RMAN> RECOVER DATABASE ROOT;
RMAN> ALTER DATABASE OPEN;
RMAN> ALTER PLUGGABLE DATABASE ALL OPEN;
```

Kết nối thẳng vào PDB cũng có thể restore/recover datafile của PDB đó khi PDB đóng hoặc datafile offline.

### Mất control file

```bash title="Mất mọi bản control file, có autobackup"
RMAN> STARTUP NOMOUNT;
RMAN> SET DBID 1234567890;        # cần khi không có catalog và autobackup ngoài FRA
RMAN> RESTORE CONTROLFILE FROM AUTOBACKUP;
RMAN> ALTER DATABASE MOUNT;
RMAN> RECOVER DATABASE;
RMAN> ALTER DATABASE OPEN RESETLOGS;
```

DBID xem được trong tên file autobackup (`c-<DBID>-YYYYMMDD-QQ`), output RMAN cũ, hoặc `V$DATABASE.DBID`. Sau khi restore control file từ backup, luôn phải `OPEN RESETLOGS`, kể cả khi recover hết redo.

### Mất redo log

```sql title="Một member hỏng"
SELECT group#, member, status FROM v$logfile;      -- member hỏng: STATUS = INVALID
ALTER DATABASE DROP LOGFILE MEMBER '/u01/oradata/ORCL/redo02a.log';
ALTER DATABASE ADD LOGFILE MEMBER '/u01/oradata/ORCL/redo02a.log' REUSE TO GROUP 2;
```

```sql title="Cả group INACTIVE hỏng"
ALTER DATABASE CLEAR LOGFILE GROUP 3;               -- group đã archive
ALTER DATABASE CLEAR UNARCHIVED LOGFILE GROUP 3;    -- chưa archive: phải backup full ngay sau đó
```

Không thể clear group CURRENT hoặc ACTIVE (ACTIVE: thử `ALTER SYSTEM CHECKPOINT` trước).

### Incomplete recovery (PITR) cho cả database

```bash title="Quay database về 09:30 sáng nay"
RUN {
  SHUTDOWN IMMEDIATE;
  STARTUP MOUNT;
  SET UNTIL TIME "TO_DATE('2026-12-05 09:30:00','YYYY-MM-DD HH24:MI:SS')";
  RESTORE DATABASE;
  RECOVER DATABASE;
}
RMAN> ALTER DATABASE OPEN RESETLOGS;
```

Có thể thay bằng `SET UNTIL SCN 4821930;`, `SET UNTIL SEQUENCE 120 THREAD 1;` (recover tới trước sequence 120), hoặc `SET UNTIL RESTORE POINT rp1;`. `UNTIL` là **không bao gồm** (exclusive) mốc đã cho. Sau RESETLOGS, sequence bắt đầu lại từ 1; nên backup database ngay. Nếu chỉ là lỗi người dùng, cân nhắc Flashback Database (bài 05) trước vì nhanh hơn restore.

### PITR cho một PDB

```bash title="Quay PDB1 về SCN 4821930, PDB khác không ảnh hưởng"
RMAN> ALTER PLUGGABLE DATABASE pdb1 CLOSE;
RMAN> RUN {
        SET UNTIL SCN 4821930;
        RESTORE PLUGGABLE DATABASE pdb1;
        RECOVER PLUGGABLE DATABASE pdb1 AUXILIARY DESTINATION '/u05/aux';
      }
RMAN> ALTER PLUGGABLE DATABASE pdb1 OPEN RESETLOGS;
```

- **Local undo**: không cần auxiliary instance; `AUXILIARY DESTINATION` có thể bỏ.
- **Shared undo**: RMAN dựng auxiliary instance tạm (chứa root SYSTEM/UNDO) ở `AUXILIARY DESTINATION` để lấy undo.
- Chỉ PDB được "resetlogs"; CDB vẫn cùng incarnation (PDB có incarnation riêng, xem `V$PDB_INCARNATION`).

### Tablespace PITR (TSPITR)

```bash
RMAN> RECOVER TABLESPACE sales_ts UNTIL TIME "SYSDATE-1/24" AUXILIARY DESTINATION '/u05/aux';
RMAN> ALTER TABLESPACE sales_ts ONLINE;
```

RMAN tự dựng auxiliary instance, recover tablespace ở đó rồi transport về. Tablespace phải tự đủ (self-contained): kiểm tra `TS_PITR_CHECK`; object tạo sau mốc sẽ mất (`TS_PITR_OBJECTS_TO_BE_DROPPED`). Không TSPITR được tablespace SYSTEM, UNDO, hoặc tablespace chứa object của SYS.

### Table recovery từ RMAN backup (12c+)

Khi flashback không dùng được (undo đã hết, đã purge, qua DDL), RMAN khôi phục từng bảng/partition:

```bash title="Khôi phục bảng HR.EMPLOYEES trong PDB1 về 2 giờ trước, đổi tên"
RMAN> RECOVER TABLE hr.employees OF PLUGGABLE DATABASE pdb1
      UNTIL TIME "SYSDATE-2/24"
      AUXILIARY DESTINATION '/u05/aux'
      REMAP TABLE hr.employees:employees_old;
```

Các tùy chọn: `NOTABLEIMPORT` (chỉ tạo dump file), `DATAPUMP DESTINATION`, `DUMP FILE`, `REMAP TABLESPACE`. Yêu cầu: ARCHIVELOG, có backup đủ, `COMPATIBLE` ≥ 12.0. Không áp dụng cho bảng của SYS, bảng trong SYSTEM/SYSAUX.

### Block media recovery

```bash
RMAN> RECOVER DATAFILE 6 BLOCK 140, 141;
RMAN> RECOVER CORRUPTION LIST;     # mọi block trong V$DATABASE_BLOCK_CORRUPTION
```

Datafile vẫn online, chỉ block hỏng không truy cập được trong lúc sửa. Cần ARCHIVELOG và backup level 0/full (không dùng level 1). Nếu có Active Data Guard, block có thể tự sửa từ standby (automatic block media recovery).

### Data Recovery Advisor (DRA)

```bash
RMAN> LIST FAILURE;
RMAN> ADVISE FAILURE;
RMAN> REPAIR FAILURE PREVIEW;
RMAN> REPAIR FAILURE;
```

DRA chỉ dành cho single instance (không hỗ trợ RAC), phân tích lỗi đã phát hiện (Health Monitor), đề xuất script sửa. Kiểm tra trên lab trước khi dựa vào nó; Oracle đã thông báo deprecate DRA ở bản sau 19c (cần kiểm tra trên trang tài liệu).

### Nhân bản database với DUPLICATE

`DUPLICATE` tạo database mới (DBID mới, trừ khi `FOR STANDBY`) từ database nguồn.

| Kiểu | Nguồn dữ liệu | Ghi chú |
|---|---|---|
| Active database duplication | Copy qua mạng từ DB nguồn đang chạy | `FROM ACTIVE DATABASE`; 12c+ dùng backup set (`USING BACKUPSET`, `USING COMPRESSED BACKUPSET`, `SECTION SIZE`) — push hoặc pull |
| Backup-based, có kết nối target | Backup của nguồn | RMAN đọc metadata từ target |
| Backup-based, không target | Backup + catalog, hoặc chỉ thư mục backup | `BACKUP LOCATION '/stage'` |

Chuẩn bị auxiliary instance:

1. Tạo password file cho auxiliary (cùng password SYS với nguồn khi active duplication).
2. Tạo pfile tối thiểu `DB_NAME=dupdb`, khởi động `STARTUP NOMOUNT`.
3. Cấu hình static listener entry (`SID_LIST_LISTENER`) cho auxiliary vì instance ở NOMOUNT, và tnsnames cho cả hai.

```bash title="Active duplication"
rman target sys@prod auxiliary sys@dupdb
RMAN> DUPLICATE TARGET DATABASE TO dupdb
        FROM ACTIVE DATABASE
        USING COMPRESSED BACKUPSET
        SPFILE
          PARAMETER_VALUE_CONVERT '/PROD/','/DUPDB/'
          SET db_file_name_convert='/u01/oradata/PROD/','/u01/oradata/DUPDB/'
          SET log_file_name_convert='/u01/oradata/PROD/','/u01/oradata/DUPDB/'
        NOFILENAMECHECK;
```

Tùy chọn hữu ích: `SKIP TABLESPACE`, `UNTIL TIME` (backup-based), `PLUGGABLE DATABASE pdb1` (chỉ nhân bản root + seed + pdb1), `SKIP PLUGGABLE DATABASE`, `NOOPEN`, `FOR STANDBY` (tạo standby, giữ DBID). Từ 18c có thể `DUPLICATE PLUGGABLE DATABASE ... TO <cdb_đích>` để đưa một PDB vào một CDB đang có — cú pháp cần kiểm tra trong Backup and Recovery Reference 19c.

## Lệnh và view thường dùng

| Mục đích | Lệnh/View |
|---|---|
| File cần recovery | `V$RECOVER_FILE` |
| Block hỏng | `V$DATABASE_BLOCK_CORRUPTION` |
| Trạng thái redo | `V$LOG`, `V$LOGFILE` |
| Incarnation | `LIST INCARNATION`, `V$DATABASE_INCARNATION`, `V$PDB_INCARNATION` |
| Preview backup cần dùng | `RESTORE DATABASE PREVIEW` |
| SCN hiện tại | `SELECT current_scn FROM v$database` |
| Đổi thời gian ↔ SCN | `TIMESTAMP_TO_SCN()`, `SCN_TO_TIMESTAMP()` |

```sql title="Kiểm tra file cần recover"
SQL> SELECT file#, online_status, error, change# FROM v$recover_file;
     FILE# ONLINE_ ERROR              CHANGE#
---------- ------- ------------------ ----------
         7 OFFLINE FILE NOT FOUND              0
```

## Điểm hay ra thi

- Mất datafile noncritical: database vẫn OPEN; chỉ offline file đó.
- Mất SYSTEM/UNDO của root → MOUNT; mất file của một PDB → các PDB khác vẫn mở.
- Restore control file từ backup → luôn `OPEN RESETLOGS`.
- `SET DBID` cần khi restore control file/spfile từ autobackup mà không có catalog.
- `SET UNTIL` là exclusive; `UNTIL SEQUENCE 120` dừng trước sequence 120.
- PDB PITR với local undo không cần auxiliary instance; mở bằng `ALTER PLUGGABLE DATABASE ... OPEN RESETLOGS`.
- `CLEAR UNARCHIVED LOGFILE` làm mất khả năng recover qua log đó: backup ngay.
- Block media recovery không dùng incremental level 1 làm nguồn khôi phục block, cần ARCHIVELOG.
- Tempfile không cần backup.
- `DUPLICATE` tạo DBID mới (trừ `FOR STANDBY`); active duplication cần static listener cho auxiliary ở NOMOUNT.

## Khác biệt 12c → 19c

- 12c: `RECOVER TABLE`, chạy SQL trực tiếp trong RMAN, active duplication dùng backup set (pull), PDB-level restore/recover.
- 12.2: local undo làm PDB PITR không cần auxiliary instance; PDB có incarnation riêng.
- 18c: `DUPLICATE` một PDB vào CDB khác đang chạy.

## Tự kiểm tra

1. Datafile của tablespace USERS (non-CDB) bị xóa khi DB mở. Liệt kê các bước khôi phục mà không shutdown.
2. Bạn mất tất cả control file, không có catalog, autobackup nằm trong `/u04/bk`. Bước nào hay bị quên?
3. Một developer drop bảng trong PDB `SALES` lúc 10:00, recycle bin đã purge. Hai cách lấy lại dữ liệu mà không ảnh hưởng PDB khác?
4. Group redo hiện tại (CURRENT) mất cả hai member và instance dừng. Hướng xử lý?
5. Vì sao active duplication cần static registration trên listener của auxiliary?

<details><summary>Đáp án</summary>

1. `ALTER DATABASE DATAFILE n OFFLINE;` → `RESTORE DATAFILE n;` → `RECOVER DATAFILE n;` → `ALTER DATABASE DATAFILE n ONLINE;` (có thể dùng `LIST FAILURE/ADVISE FAILURE` để có script).
2. `SET DBID` trước `RESTORE CONTROLFILE FROM AUTOBACKUP` (và chỉ định đường dẫn autobackup qua `SET CONTROLFILE AUTOBACKUP FORMAT` hoặc `RESTORE CONTROLFILE FROM '/u04/bk/c-...'`), sau đó nhớ `OPEN RESETLOGS`.
3. `RECOVER TABLE ... OF PLUGGABLE DATABASE sales UNTIL TIME ... AUXILIARY DESTINATION ... REMAP TABLE`, hoặc PDB PITR cho riêng SALES về trước 10:00 (mất các thay đổi khác của SALES sau mốc). Flashback PDB cũng là lựa chọn nếu đã bật flashback/có restore point.
4. Không clear được group CURRENT. Incomplete recovery tới sequence của group đó (`SET UNTIL SEQUENCE n`) rồi `OPEN RESETLOGS`, chấp nhận mất dữ liệu trong log đó; hoặc failover sang standby nếu có Data Guard.
5. Instance ở NOMOUNT chỉ đăng ký động với trạng thái BLOCKED nên listener từ chối kết nối từ xa; trong quá trình duplicate RMAN còn restart auxiliary instance. Entry tĩnh (`SID_LIST_LISTENER`) cho phép kết nối SYSDBA từ xa trong suốt quá trình.

</details>

## Liên kết

- Lab: [/labs/lab-15-recovery/](/labs/lab-15-recovery/)
- Luyện câu hỏi: [/luyen-thi/?exam=1z0-083&topic=backup-recovery](/luyen-thi/?exam=1z0-083&topic=backup-recovery)
- Backup and Recovery User's Guide 19c: "Performing Complete Database Recovery", "Performing Point-in-Time Recovery", "Recovering Tables and Table Partitions", "Duplicating a Database": https://docs.oracle.com/en/database/oracle/oracle-database/19/bradv/
