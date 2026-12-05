---
title: "Ngày 16 · Cấu hình RMAN và FRA"
description: Bật ARCHIVELOG, cấu hình Fast Recovery Area, đặt các tham số CONFIGURE của RMAN và dựng recovery catalog cho CDB/PDB 19c.
sidebar:
  order: 2
---

## Mục tiêu

Sau bài này bạn:

- Chuyển database sang ARCHIVELOG mode và cấu hình đích archive.
- Cấu hình và theo dõi Fast Recovery Area (FRA).
- Kết nối RMAN tới CDB, root hoặc PDB và dùng `SHOW ALL` / `CONFIGURE` để đặt cấu hình bền vững.
- Chọn retention policy và archivelog deletion policy phù hợp.
- Tạo recovery catalog, đăng ký database, dùng stored script và virtual private catalog.

## Khái niệm chính

### Bật ARCHIVELOG mode

Chế độ log chỉ đổi được khi database ở `MOUNT` (control file đang mở, datafile chưa mở). Trong CDB, thực hiện ở root với quyền SYSDBA, áp dụng cho mọi PDB.

```sql title="Chuyển sang ARCHIVELOG"
SQL> SHUTDOWN IMMEDIATE
SQL> STARTUP MOUNT
SQL> ALTER DATABASE ARCHIVELOG;
SQL> ALTER DATABASE OPEN;
SQL> ALTER PLUGGABLE DATABASE ALL OPEN;   -- nếu PDB không có SAVE STATE
SQL> ARCHIVE LOG LIST
```

Đích archive:

- `LOG_ARCHIVE_DEST_n` (n = 1..31): `LOCATION=/path` hoặc `SERVICE=tns_alias` (dùng cho Data Guard). Thuộc tính `MANDATORY`/`OPTIONAL`, `REOPEN`.
- Nếu không đặt đích nào mà FRA đã cấu hình, archive log tự đi vào FRA (`USE_DB_RECOVERY_FILE_DEST`).
- Muốn vừa đích riêng vừa FRA: `LOG_ARCHIVE_DEST_2='LOCATION=USE_DB_RECOVERY_FILE_DEST'`.
- `LOG_ARCHIVE_FORMAT` (ví dụ `arch_%t_%s_%r.arc`) chỉ áp dụng cho đích ngoài FRA; file trong FRA do OMF đặt tên. `%t` thread, `%s` sequence, `%r` resetlogs ID.
- `LOG_ARCHIVE_MIN_SUCCEED_DEST`: số đích tối thiểu phải ghi thành công.

### Fast Recovery Area (FRA)

**FRA** là vị trí (thư mục hoặc ASM disk group) Oracle quản lý tự động cho các file liên quan recovery.

| Loại file trong FRA | Tạm thời hay vĩnh viễn |
|---|---|
| Bản multiplex control file, member online redo log | Permanent (không bao giờ bị tự xóa) |
| Archived log, backup set, image copy, controlfile autobackup, flashback log, foreign archived log | Transient (có thể bị tự xóa khi hết hạn/obsolete và cần chỗ) |

Hai tham số, phải đặt **size trước** rồi mới đặt destination:

```sql title="Cấu hình FRA"
ALTER SYSTEM SET db_recovery_file_dest_size = 20G SCOPE=BOTH;
ALTER SYSTEM SET db_recovery_file_dest = '/u03/fra' SCOPE=BOTH;
-- RAC: mọi instance cùng giá trị, đặt trên shared storage hoặc ASM (ví dụ '+FRA')
```

Khi FRA đầy và không có file nào được phép xóa (chưa obsolete, chưa backup đủ theo deletion policy), ARCn không archive được → database **treo** (hang) chờ chỗ trống. Cảnh báo được ghi ra alert log ở 85% và 97%. Cách xử lý: tăng `DB_RECOVERY_FILE_DEST_SIZE`, backup archivelog ra tape rồi xóa, `DELETE OBSOLETE`, hoặc chuyển đích tạm thời.

Lưu ý: nếu xóa file trong FRA bằng lệnh OS, Oracle không biết; cần `CROSSCHECK` rồi `DELETE EXPIRED` để cập nhật.

### Kết nối RMAN

```bash title="Các kiểu kết nối"
rman target /                                   # OS auth, tới root của CDB (hoặc non-CDB)
rman target sys@cdb1                            # qua Oracle Net
rman target sys@pdb1                            # kết nối thẳng tới một PDB
rman target / catalog rco@rcat                  # kèm recovery catalog
rman target sys@prod auxiliary sys@dup          # dùng cho DUPLICATE
rman target / cmdfile=backup_l0.rcv log=l0.log  # chạy script
```

Người dùng kết nối RMAN cần quyền **SYSDBA** hoặc **SYSBACKUP** (12c+, quyền tối thiểu cho backup/recovery, không xem được dữ liệu ứng dụng). Kết nối tới root sẽ thao tác cả CDB; kết nối tới PDB chỉ thao tác file của PDB đó và có giới hạn (không backup archivelog, không đổi cấu hình toàn CDB…).

### Cấu hình bền vững với CONFIGURE

Cấu hình RMAN lưu trong control file của target (và catalog nếu có). `SHOW ALL` hiển thị; dòng có `# default` là giá trị mặc định. `CONFIGURE ... CLEAR` đưa về mặc định.

| Cấu hình | Ý nghĩa | Ví dụ |
|---|---|---|
| Retention policy | Khi nào backup thành obsolete | `CONFIGURE RETENTION POLICY TO RECOVERY WINDOW OF 7 DAYS;` |
| Controlfile autobackup | Tự backup control file + spfile sau mỗi lệnh BACKUP và sau thay đổi cấu trúc DB | `CONFIGURE CONTROLFILE AUTOBACKUP ON;` |
| Định dạng autobackup | `%F` bắt buộc có trong format | `CONFIGURE CONTROLFILE AUTOBACKUP FORMAT FOR DEVICE TYPE DISK TO '/u04/bk/%F';` |
| Thiết bị mặc định | DISK hoặc SBT (tape) | `CONFIGURE DEFAULT DEVICE TYPE TO DISK;` |
| Kiểu backup và song song | Backup set nén, 4 channel | `CONFIGURE DEVICE TYPE DISK PARALLELISM 4 BACKUP TYPE TO COMPRESSED BACKUPSET;` |
| Định dạng channel | Vị trí và tên backup piece | `CONFIGURE CHANNEL DEVICE TYPE DISK FORMAT '/u04/bk/%d_%U';` |
| Duplex | Số bản cho mỗi backup set | `CONFIGURE DATAFILE BACKUP COPIES FOR DEVICE TYPE DISK TO 2;` |
| Backup optimization | Bỏ qua file giống hệt đã backup (read-only, archived log) | `CONFIGURE BACKUP OPTIMIZATION ON;` |
| Loại trừ tablespace | Bỏ tablespace khỏi `BACKUP DATABASE` | `CONFIGURE EXCLUDE FOR TABLESPACE tmp_data;` |
| Kích thước tối đa backup set | | `CONFIGURE MAXSETSIZE TO 10G;` |
| Mã hóa | Transparent encryption (cần keystore) | `CONFIGURE ENCRYPTION FOR DATABASE ON;` |
| Thuật toán nén | BASIC miễn phí; LOW/MEDIUM/HIGH cần Advanced Compression Option | `CONFIGURE COMPRESSION ALGORITHM 'MEDIUM';` |
| Archivelog deletion policy | Khi nào archived log được phép xóa | `CONFIGURE ARCHIVELOG DELETION POLICY TO BACKED UP 2 TIMES TO DISK;` |
| Snapshot control file | File tạm khi resync/backup control file (RAC: phải ở shared storage) | `CONFIGURE SNAPSHOT CONTROLFILE NAME TO '+DATA/snapcf.f';` |

### Retention policy

- **`RECOVERY WINDOW OF n DAYS`**: giữ đủ backup và archived log để recover tới bất kỳ thời điểm nào trong n ngày qua. Backup cũ hơn mức cần thiết thành obsolete.
- **`REDUNDANCY n`**: giữ n bản backup cho mỗi datafile. Mặc định là `REDUNDANCY 1`.
- **`NONE`**: không có khái niệm obsolete; `REPORT OBSOLETE` / `DELETE OBSOLETE` không làm gì.
- Hai kiểu loại trừ nhau. Backup có `KEEP` (archival backup) không bị retention policy tính là obsolete.
- `DELETE OBSOLETE` mới xóa; retention policy không tự xóa file ngoài FRA. Trong FRA, file obsolete có thể bị Oracle tự xóa khi thiếu chỗ.

### Thời gian giữ metadata trong control file

Không có catalog, lịch sử backup nằm trong control file. `CONTROL_FILE_RECORD_KEEP_TIME` (mặc định 7 ngày) là số ngày tối thiểu trước khi các bản ghi tái sử dụng được ghi đè. Nếu retention window dài hơn giá trị này, nên tăng nó hoặc dùng catalog; nếu không, metadata của backup cũ có thể mất dù file vẫn còn (có thể `CATALOG START WITH` lại).

### Recovery catalog

**Recovery catalog** là một schema trong một database riêng (nên tách khỏi database production) lưu metadata RMAN của một hay nhiều database.

Lợi ích so với chỉ dùng control file:

- Lưu lịch sử lâu hơn, không bị ghi đè.
- Bắt buộc cho **stored script** (`CREATE SCRIPT`), `KEEP FOREVER`, và hữu ích khi mất toàn bộ control file.
- Quản lý tập trung nhiều database, báo cáo qua view `RC_*`.
- Dễ làm việc với Data Guard (metadata dùng chung giữa primary và standby).

```sql title="Tạo catalog (trên database catalog, ví dụ RCAT)"
CREATE TABLESPACE rcat_ts DATAFILE '/u01/oradata/RCAT/rcat01.dbf' SIZE 500M AUTOEXTEND ON;
CREATE USER rco IDENTIFIED BY "Oracle_19c" DEFAULT TABLESPACE rcat_ts QUOTA UNLIMITED ON rcat_ts;
GRANT RECOVERY_CATALOG_OWNER TO rco;
```

```bash title="Tạo catalog, đăng ký database"
rman catalog rco@rcat
RMAN> CREATE CATALOG;

rman target / catalog rco@rcat
RMAN> REGISTER DATABASE;          # đăng ký CDB (cả root và mọi PDB)
RMAN> REPORT SCHEMA;
RMAN> RESYNC CATALOG;             # đồng bộ thủ công từ control file
```

Các thao tác khác: `UNREGISTER DATABASE`, `UPGRADE CATALOG` (chạy 2 lần để xác nhận) khi client RMAN mới hơn schema catalog, `DROP CATALOG`, `IMPORT CATALOG` để gộp catalog. Phiên bản catalog schema phải ≥ phiên bản client RMAN.

Resync tự động diễn ra khi chạy BACKUP, DELETE… lúc đang kết nối catalog. Nếu backup chạy khi không kết nối catalog, lần kết nối sau cần `RESYNC CATALOG` (hoặc nó tự resync khi lệnh tiếp theo cần).

**Stored script**:

```bash title="Stored script"
RMAN> CREATE GLOBAL SCRIPT full_l0 COMMENT 'Level 0 hàng tuần' {
        BACKUP INCREMENTAL LEVEL 0 DATABASE PLUS ARCHIVELOG;
        DELETE NOPROMPT OBSOLETE;
      }
RMAN> RUN { EXECUTE GLOBAL SCRIPT full_l0; }
RMAN> LIST GLOBAL SCRIPT NAMES;
RMAN> PRINT GLOBAL SCRIPT full_l0;
```

`GLOBAL` script dùng chung cho mọi database đăng ký; không có `GLOBAL` thì script thuộc database target hiện tại.

### Virtual Private Catalog (VPC)

VPC cho phép phân quyền: mỗi user catalog chỉ thấy metadata của database được cấp. Từ 12.1.0.2, VPC dựa trên Virtual Private Database; cần chạy `$ORACLE_HOME/rdbms/admin/dbmsrmanvpc.sql -vpd <catalog_owner>` một lần với SYS để bật.

```bash title="VPC (catalog owner cấp quyền)"
RMAN> GRANT CATALOG FOR DATABASE orcl TO vpc_user;
RMAN> GRANT REGISTER DATABASE TO vpc_user;
# 19c: cấp ở mức PDB để có thể kết nối RMAN tới PDB kèm catalog
RMAN> GRANT CATALOG FOR PLUGGABLE DATABASE pdb1 TO vpc_pdb1;
```

Từ 19c, có thể dùng recovery catalog khi target là một PDB (trước đó không hỗ trợ) — thông qua VPC user được cấp quyền ở mức PDB. Cần kiểm tra thêm trong Backup and Recovery User's Guide 19c mục "Using a Recovery Catalog with PDBs".

## Lệnh và view thường dùng

| Mục đích | Lệnh/View |
|---|---|
| Xem cấu hình RMAN | `SHOW ALL`, `SHOW RETENTION POLICY`, `V$RMAN_CONFIGURATION` |
| Dung lượng FRA | `V$RECOVERY_FILE_DEST` |
| Phân bổ FRA theo loại file | `V$RECOVERY_AREA_USAGE` |
| Đích archive | `V$ARCHIVE_DEST`, `V$ARCHIVE_DEST_STATUS` |
| Archived log đã tạo | `V$ARCHIVED_LOG` |
| Database đã đăng ký catalog | `RC_DATABASE`, `RC_PDBS` (trong schema catalog) |
| Stored script | `RC_STORED_SCRIPT` |

```sql title="Theo dõi FRA"
SQL> SELECT name, space_limit/1024/1024 AS limit_mb, space_used/1024/1024 AS used_mb,
            space_reclaimable/1024/1024 AS reclaim_mb, number_of_files
     FROM v$recovery_file_dest;

NAME        LIMIT_MB    USED_MB RECLAIM_MB NUMBER_OF_FILES
--------- ---------- ---------- ---------- ---------------
/u03/fra       20480      12210       3100              58

SQL> SELECT file_type, percent_space_used, percent_space_reclaimable, number_of_files
     FROM v$recovery_area_usage;

FILE_TYPE               PERCENT_SPACE_USED PERCENT_SPACE_RECLAIMABLE NUMBER_OF_FILES
----------------------- ------------------ ------------------------- ---------------
CONTROL FILE                             0                         0               1
REDO LOG                              2.93                         0               3
ARCHIVED LOG                         18.20                     15.10              40
BACKUP PIECE                         38.50                         0              12
IMAGE COPY                               0                         0               0
FLASHBACK LOG                            0                         0               0
FOREIGN ARCHIVED LOG                     0                         0               0
AUXILIARY DATAFILE COPY                  0                         0               0
```

```bash title="SHOW ALL rút gọn sau khi cấu hình"
RMAN> SHOW ALL;
CONFIGURE RETENTION POLICY TO RECOVERY WINDOW OF 7 DAYS;
CONFIGURE BACKUP OPTIMIZATION ON;
CONFIGURE DEFAULT DEVICE TYPE TO DISK; # default
CONFIGURE CONTROLFILE AUTOBACKUP ON; # default
CONFIGURE DEVICE TYPE DISK PARALLELISM 2 BACKUP TYPE TO COMPRESSED BACKUPSET;
CONFIGURE ARCHIVELOG DELETION POLICY TO BACKED UP 1 TIMES TO DISK;
CONFIGURE SNAPSHOT CONTROLFILE NAME TO '/u01/app/oracle/product/19.0.0/dbhome_1/dbs/snapcf_orcl.f'; # default
```

## Điểm hay ra thi

- Đổi ARCHIVELOG/NOARCHIVELOG phải ở `MOUNT`. Trong CDB chỉ làm ở root.
- Phải đặt `DB_RECOVERY_FILE_DEST_SIZE` trước `DB_RECOVERY_FILE_DEST`.
- Control file và online redo log trong FRA là **permanent**; archived log, backup, flashback log là transient.
- FRA đầy mà không có gì reclaimable → database treo khi cần archive, không phải shutdown.
- Retention policy mặc định là `REDUNDANCY 1`. `RECOVERY WINDOW` và `REDUNDANCY` không dùng cùng lúc.
- `KEEP FOREVER` và stored script **bắt buộc** có recovery catalog.
- Định dạng controlfile autobackup phải chứa `%F`.
- Nén BASIC không cần license thêm; LOW, MEDIUM, HIGH cần Advanced Compression Option.
- `SYSBACKUP` là quyền quản trị dành cho backup/recovery (12c+), tách khỏi SYSDBA.
- Catalog nên đặt ở database khác với database được backup.

## Khác biệt 12c → 19c

- Từ 12.2, `CONTROLFILE AUTOBACKUP` mặc định là `ON` (trước đó mặc định OFF) — kiểm tra bằng `SHOW ALL` trên lab của bạn.
- 19c hỗ trợ kết nối RMAN tới PDB kèm recovery catalog thông qua VPC ở mức PDB.
- `V$FLASH_RECOVERY_AREA_USAGE` là tên cũ (11g); dùng `V$RECOVERY_AREA_USAGE`.

## Tự kiểm tra

1. Bạn chạy `ALTER SYSTEM SET db_recovery_file_dest='/u03/fra'` trên instance chưa có FRA và nhận lỗi. Nguyên nhân thường gặp là gì?
2. Retention policy là `REDUNDANCY 2`. Bạn có 3 bản level 0 của database. `DELETE OBSOLETE` sẽ xóa gì?
3. Vì sao không nên đặt recovery catalog trong chính database production?
4. Kể ba loại file trong FRA mà Oracle có thể tự xóa khi thiếu chỗ, và một loại không bao giờ tự xóa.
5. Bạn muốn một DBA phụ chỉ được backup database `HRDB` qua catalog dùng chung. Dùng tính năng gì?

<details><summary>Đáp án</summary>

1. Chưa đặt `DB_RECOVERY_FILE_DEST_SIZE` (Oracle yêu cầu size trước destination).
2. Bản level 0 cũ nhất (cùng archived log/backup chỉ cần cho bản đó) thành obsolete và bị xóa; giữ 2 bản mới nhất.
3. Nếu production hỏng nặng, catalog cũng mất theo đúng lúc bạn cần nó; ngoài ra việc backup database chứa catalog cần cách xử lý riêng.
4. Tự xóa được: archived log đã backup theo deletion policy, backup piece obsolete, flashback log quá retention. Không bao giờ tự xóa: bản multiplex control file hoặc member online redo log.
5. Virtual private catalog: tạo user VPC và `GRANT CATALOG FOR DATABASE hrdb TO user`.

</details>

## Liên kết

- Lab: [/labs/lab-13-br-config/](/labs/lab-13-br-config/)
- Luyện câu hỏi: [/luyen-thi/?exam=1z0-083&topic=backup-recovery](/luyen-thi/?exam=1z0-083&topic=backup-recovery)
- Backup and Recovery User's Guide 19c: "Configuring the RMAN Environment", "Managing a Recovery Catalog": https://docs.oracle.com/en/database/oracle/oracle-database/19/bradv/
- Backup and Recovery Reference 19c (cú pháp CONFIGURE): https://docs.oracle.com/en/database/oracle/oracle-database/19/rcmrf/
