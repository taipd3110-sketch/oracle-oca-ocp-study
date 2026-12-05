---
title: RMAN backup và recovery
description: Lệnh cấu hình RMAN, backup, kiểm tra backup, restore/recover các tình huống thường gặp, flashback và duplicate trên Oracle 19c.
sidebar:
  order: 6
---

## Chuẩn bị: archivelog và FRA

```sql
ALTER SYSTEM SET db_recovery_file_dest_size = 200G SCOPE = BOTH;   -- đặt size trước
ALTER SYSTEM SET db_recovery_file_dest = '/u03/fra' SCOPE = BOTH;  -- hoặc '+FRA'

SHUTDOWN IMMEDIATE;
STARTUP MOUNT;
ALTER DATABASE ARCHIVELOG;
ALTER DATABASE OPEN;
ARCHIVE LOG LIST;

ALTER DATABASE FORCE LOGGING;          -- bắt buộc nếu có Data Guard
ALTER DATABASE FLASHBACK ON;           -- tùy chọn, cần FRA
```

## Kết nối

```bash
rman target /
rman target / catalog rco/password@rcat           # có recovery catalog
rman target sys@prim auxiliary sys@stby           # duplicate
rman target / log=/u03/logs/rman_$(date +%F).log
```

## Cấu hình (CONFIGURE)

```text
RMAN> SHOW ALL;
RMAN> CONFIGURE RETENTION POLICY TO RECOVERY WINDOW OF 7 DAYS;
RMAN> CONFIGURE CONTROLFILE AUTOBACKUP ON;                    -- mặc định ON từ 12.2
RMAN> CONFIGURE DEVICE TYPE DISK PARALLELISM 4 BACKUP TYPE TO COMPRESSED BACKUPSET;
RMAN> CONFIGURE COMPRESSION ALGORITHM 'BASIC';                -- LOW/MEDIUM/HIGH cần Advanced Compression
RMAN> CONFIGURE CHANNEL DEVICE TYPE DISK FORMAT '/u03/backup/%d_%T_%U';
RMAN> CONFIGURE ARCHIVELOG DELETION POLICY TO BACKED UP 1 TIMES TO DISK;
RMAN> CONFIGURE ARCHIVELOG DELETION POLICY TO APPLIED ON ALL STANDBY;   -- có Data Guard
RMAN> CONFIGURE SNAPSHOT CONTROLFILE NAME TO '+DATA/snapcf_orcl.f';      -- RAC: vị trí dùng chung
RMAN> CONFIGURE BACKUP OPTIMIZATION ON;
RMAN> CONFIGURE ENCRYPTION FOR DATABASE ON;                   -- cần wallet hoặc SET ENCRYPTION
RMAN> CONFIGURE RETENTION POLICY CLEAR;                       -- về mặc định
```

Block change tracking giúp incremental backup đọc ít block hơn (EE):

```sql
ALTER DATABASE ENABLE BLOCK CHANGE TRACKING USING FILE '/u02/oradata/ORCL/bct.chg';
SELECT status, filename FROM v$block_change_tracking;
```

## Backup

```text
# Full database + archivelog, xóa archivelog đã backup
RMAN> BACKUP DATABASE PLUS ARCHIVELOG DELETE INPUT;

# Chiến lược incremental
RMAN> BACKUP INCREMENTAL LEVEL 0 DATABASE TAG 'L0_WEEKLY';
RMAN> BACKUP INCREMENTAL LEVEL 1 DATABASE TAG 'L1_DAILY';            # differential (mặc định)
RMAN> BACKUP INCREMENTAL LEVEL 1 CUMULATIVE DATABASE;

# Từng phần
RMAN> BACKUP TABLESPACE users;
RMAN> BACKUP DATAFILE 4;
RMAN> BACKUP ARCHIVELOG ALL NOT BACKED UP 1 TIMES;
RMAN> BACKUP CURRENT CONTROLFILE;
RMAN> BACKUP SPFILE;

# Image copy và incrementally updated backup (merge hằng ngày)
RMAN> BACKUP AS COPY DATABASE;
RMAN> RUN {
  RECOVER COPY OF DATABASE WITH TAG 'IMG_UPD';
  BACKUP INCREMENTAL LEVEL 1 FOR RECOVER OF COPY WITH TAG 'IMG_UPD' DATABASE;
}

# File lớn: multisection
RMAN> BACKUP SECTION SIZE 32G DATABASE;

# Backup lưu trữ dài hạn, ngoài retention policy
RMAN> BACKUP DATABASE KEEP UNTIL TIME 'SYSDATE+365' RESTORE POINT eoy_2026;

# Kênh cấu hình riêng trong RUN block
RMAN> RUN {
  ALLOCATE CHANNEL c1 DEVICE TYPE DISK FORMAT '/u03/backup/%U';
  ALLOCATE CHANNEL c2 DEVICE TYPE DISK FORMAT '/u03/backup/%U';
  BACKUP AS COMPRESSED BACKUPSET DATABASE PLUS ARCHIVELOG;
}
```

### Script backup đơn giản cho cron

```bash title="/home/oracle/scripts/rman_l1.sh"
#!/bin/bash
export ORACLE_SID=ORCL
export ORACLE_HOME=/u01/app/oracle/product/19.0.0/dbhome_1
export PATH=$ORACLE_HOME/bin:$PATH
LOG=/u03/logs/rman_L1_$(date +%Y%m%d_%H%M).log
rman target / log=$LOG <<EOF
BACKUP INCREMENTAL LEVEL 1 DATABASE PLUS ARCHIVELOG DELETE INPUT;
DELETE NOPROMPT OBSOLETE;
CROSSCHECK BACKUP;
EOF
```

## Báo cáo và bảo trì backup

```text
RMAN> LIST BACKUP SUMMARY;
RMAN> LIST BACKUP OF DATABASE COMPLETED AFTER 'SYSDATE-7';
RMAN> LIST COPY;
RMAN> LIST ARCHIVELOG ALL;
RMAN> LIST FAILURE;
RMAN> REPORT SCHEMA;
RMAN> REPORT NEED BACKUP;
RMAN> REPORT OBSOLETE;
RMAN> REPORT UNRECOVERABLE;
RMAN> CROSSCHECK BACKUP;
RMAN> CROSSCHECK ARCHIVELOG ALL;
RMAN> DELETE EXPIRED BACKUP;
RMAN> DELETE NOPROMPT OBSOLETE;
RMAN> DELETE ARCHIVELOG ALL COMPLETED BEFORE 'SYSDATE-7';
RMAN> CATALOG START WITH '/u03/stage/';          # đăng ký backup copy từ nơi khác
```

`EXPIRED` = RMAN có ghi nhận nhưng file không còn trên đĩa (phát hiện bằng crosscheck). `OBSOLETE` = không còn cần theo retention policy.

## Kiểm tra backup và corruption

```text
RMAN> BACKUP VALIDATE CHECK LOGICAL DATABASE ARCHIVELOG ALL;   # đọc như backup, không ghi
RMAN> VALIDATE DATABASE;
RMAN> VALIDATE DATAFILE 4 BLOCK 120;
RMAN> RESTORE DATABASE VALIDATE;                               # thử restore, không ghi
RMAN> RESTORE DATABASE PREVIEW SUMMARY;                        # cần những backup nào
```

```sql
SELECT file#, block#, blocks, corruption_type FROM v$database_block_corruption;
```

```text
RMAN> RECOVER CORRUPTION LIST;                 # sửa toàn bộ block hỏng đã phát hiện
RMAN> RECOVER DATAFILE 4 BLOCK 120;            # block media recovery
```

## Các tình huống recovery

### Mất một datafile không phải SYSTEM/UNDO (DB vẫn mở)

```text
RMAN> ALTER DATABASE DATAFILE 4 OFFLINE;
RMAN> RESTORE DATAFILE 4;
RMAN> RECOVER DATAFILE 4;
RMAN> ALTER DATABASE DATAFILE 4 ONLINE;
```

Restore sang vị trí khác khi đĩa cũ hỏng:

```text
RMAN> RUN {
  SET NEWNAME FOR DATAFILE 4 TO '/u04/oradata/ORCL/users01.dbf';
  RESTORE DATAFILE 4;
  SWITCH DATAFILE 4;
  RECOVER DATAFILE 4;
}
```

### Mất datafile SYSTEM hoặc UNDO (instance dừng)

```text
RMAN> STARTUP MOUNT;
RMAN> RESTORE DATAFILE 1;
RMAN> RECOVER DATAFILE 1;
RMAN> ALTER DATABASE OPEN;
```

### Data Recovery Advisor (single instance)

```text
RMAN> LIST FAILURE;
RMAN> ADVISE FAILURE;
RMAN> REPAIR FAILURE PREVIEW;
RMAN> REPAIR FAILURE;
```

DRA không hỗ trợ RAC và đã deprecated từ 21c.

### Mất toàn bộ control file

```text
RMAN> STARTUP NOMOUNT;
RMAN> RESTORE CONTROLFILE FROM AUTOBACKUP;
# nếu không có spfile/controlfile, có thể cần: SET DBID 1234567890;
RMAN> ALTER DATABASE MOUNT;
RMAN> RECOVER DATABASE;
RMAN> ALTER DATABASE OPEN RESETLOGS;
```

### Mất một member của redo log group

```sql
SELECT group#, status, member FROM v$logfile;
ALTER DATABASE DROP LOGFILE MEMBER '/u02/oradata/ORCL/redo01b.log';
ALTER DATABASE ADD LOGFILE MEMBER '/u02/oradata/ORCL/redo01b.log' TO GROUP 1;
```

Mất cả group `INACTIVE`: `ALTER DATABASE CLEAR LOGFILE GROUP n;` (thêm `UNARCHIVED` nếu chưa archive, sau đó backup ngay). Mất group `CURRENT` thường phải incomplete recovery.

### Incomplete recovery (point-in-time) toàn database

```text
RMAN> STARTUP MOUNT;
RMAN> RUN {
  SET UNTIL TIME "TO_DATE('2026-12-05 09:30:00','YYYY-MM-DD HH24:MI:SS')";
  # hoặc SET UNTIL SCN 123456789;  hoặc SET UNTIL SEQUENCE 1500 THREAD 1;
  RESTORE DATABASE;
  RECOVER DATABASE;
}
RMAN> ALTER DATABASE OPEN RESETLOGS;
```

### Khôi phục một bảng từ backup (12c+)

```text
RMAN> RECOVER TABLE app_owner.orders
        UNTIL TIME "TO_DATE('2026-12-05 09:30','YYYY-MM-DD HH24:MI')"
        AUXILIARY DESTINATION '/u05/aux'
        REMAP TABLE app_owner.orders:orders_recovered;
```

### Tablespace point-in-time recovery (TSPITR)

```text
RMAN> RECOVER TABLESPACE app_data UNTIL TIME "SYSDATE-1/24" AUXILIARY DESTINATION '/u05/aux';
```

## Flashback

```sql
-- Flashback query và version query
SELECT * FROM app_owner.orders AS OF TIMESTAMP SYSTIMESTAMP - INTERVAL '15' MINUTE WHERE id = 10;
SELECT versions_starttime, versions_operation, id, status
FROM   app_owner.orders VERSIONS BETWEEN TIMESTAMP SYSTIMESTAMP - INTERVAL '1' HOUR AND SYSTIMESTAMP
WHERE  id = 10;

-- Flashback table (cần row movement) và flashback drop
ALTER TABLE app_owner.orders ENABLE ROW MOVEMENT;
FLASHBACK TABLE app_owner.orders TO TIMESTAMP SYSTIMESTAMP - INTERVAL '15' MINUTE;
FLASHBACK TABLE app_owner.orders TO BEFORE DROP RENAME TO orders_old;
SELECT object_name, original_name, droptime FROM dba_recyclebin;
PURGE RECYCLEBIN;

-- Flashback database
CREATE RESTORE POINT before_upgrade GUARANTEE FLASHBACK DATABASE;
SHUTDOWN IMMEDIATE;
STARTUP MOUNT;
FLASHBACK DATABASE TO RESTORE POINT before_upgrade;
ALTER DATABASE OPEN RESETLOGS;
DROP RESTORE POINT before_upgrade;
SELECT name, scn, guarantee_flashback_database, storage_size FROM v$restore_point;
SELECT oldest_flashback_scn, oldest_flashback_time FROM v$flashback_database_log;
```

Guaranteed restore point giữ flashback log vô thời hạn: quên xóa sẽ làm đầy FRA.

## Duplicate database

```text
# Active duplicate (copy qua mạng, không cần backup), ví dụ tạo standby
RMAN> DUPLICATE TARGET DATABASE FOR STANDBY FROM ACTIVE DATABASE
        USING COMPRESSED BACKUPSET
        SPFILE
          SET db_unique_name='ORCL_STBY'
          SET log_archive_dest_2='SERVICE=ORCL LGWR ASYNC VALID_FOR=(ONLINE_LOGFILES,PRIMARY_ROLE) DB_UNIQUE_NAME=ORCL'
          SET fal_server='ORCL'
        NOFILENAMECHECK;

# Duplicate sang DB test từ backup
RMAN> DUPLICATE TARGET DATABASE TO TESTDB UNTIL TIME 'SYSDATE-1'
        BACKUP LOCATION '/u03/backup' NOFILENAMECHECK;
```

Instance auxiliary phải ở `NOMOUNT` với pfile tối thiểu (`db_name`), có password file giống nguồn và đăng ký tĩnh trong listener.

## Recovery catalog

```sql
-- Trên DB catalog
CREATE USER rco IDENTIFIED BY "Rc0#Pass" DEFAULT TABLESPACE rcat QUOTA UNLIMITED ON rcat;
GRANT recovery_catalog_owner TO rco;
```

```text
$ rman catalog rco/Rc0#Pass@rcat
RMAN> CREATE CATALOG;
$ rman target / catalog rco/Rc0#Pass@rcat
RMAN> REGISTER DATABASE;
RMAN> RESYNC CATALOG;
RMAN> CREATE SCRIPT nightly { BACKUP DATABASE PLUS ARCHIVELOG; }
RMAN> RUN { EXECUTE SCRIPT nightly; }
```

## Khác biệt 12c → 19c

- 12c: chạy SQL trực tiếp trong RMAN không cần `SQL '...'`; `RECOVER TABLE`; `SYSBACKUP`.
- 12.2: `CONTROLFILE AUTOBACKUP` mặc định `ON`.
- 18c/19c: duplicate PDB sang CDB khác bằng `DUPLICATE PLUGGABLE DATABASE`; 19c tự động flashback standby khi primary flashback.

## Liên kết

- Bài học: [Cấu hình RMAN](/lessons/ocp/02-cau-hinh-rman/), [Thực hiện backup](/lessons/ocp/03-thuc-hien-backup/), [Recovery](/lessons/ocp/04-recovery/), [Flashback](/lessons/ocp/05-flashback/)
- [Backup and Recovery User's Guide 19c](https://docs.oracle.com/en/database/oracle/oracle-database/19/bradv/)
