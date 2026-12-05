---
title: "Ngày 17-18 · Thực hiện backup với RMAN"
description: Lấy backup set, image copy, incremental, multisection, duplexed, archival backup cho CDB/PDB; kiểm tra, báo cáo và dọn dẹp backup bằng RMAN 19c.
sidebar:
  order: 3
---

Bài này dùng cho hai ngày. **Ngày 17**: các loại backup, incremental, block change tracking, nén, mã hóa. **Ngày 18**: multisection, duplex, archival, backup cho transport, validate, report/list và vận hành.

## Mục tiêu

Sau bài này bạn:

- Chọn đúng giữa backup set và image copy, full và incremental, differential và cumulative.
- Tăng tốc incremental bằng block change tracking và dùng incrementally updated backup.
- Nén, mã hóa, chia nhỏ (multisection), nhân bản (duplex) và lưu trữ dài hạn (archival) backup.
- Backup ở mức CDB, root, PDB, tablespace của PDB.
- Kiểm tra (validate), liệt kê, báo cáo và dọn backup hết hạn.

## Khái niệm chính (Ngày 17)

### Backup set và image copy

| Tiêu chí | Backup set | Image copy |
|---|---|---|
| Định dạng | Riêng của RMAN, gồm một hoặc nhiều backup piece | Bản sao y từng file (datafile, control file, archived log) |
| Bỏ block chưa từng dùng | Có (unused block compression) | Không |
| Nén binary, mã hóa | Có | Không |
| Đích | Disk hoặc tape (SBT) | Chỉ disk |
| Incremental level 1 | Có | Không (level 0 có thể là image copy) |
| Khôi phục nhanh | Phải RESTORE | `SWITCH ... TO COPY`, dùng ngay không cần copy lại |

```bash title="Backup cơ bản"
RMAN> BACKUP DATABASE PLUS ARCHIVELOG;                 # backup set (mặc định)
RMAN> BACKUP AS COPY DATABASE;                          # image copy
RMAN> BACKUP AS COMPRESSED BACKUPSET TABLESPACE users;
RMAN> BACKUP DATAFILE 4, 7;
RMAN> BACKUP CURRENT CONTROLFILE;
RMAN> BACKUP SPFILE;
RMAN> BACKUP ARCHIVELOG ALL NOT BACKED UP 1 TIMES DELETE INPUT;
```

`PLUS ARCHIVELOG` làm: log switch → backup archived log → backup datafile → log switch → backup archived log mới. Nhờ vậy backup có đủ redo để recover tới thời điểm kết thúc.

### Incremental backup

- **Level 0**: chứa mọi block đã dùng, giống full nhưng làm được nền cho level 1.
- **Level 1 differential** (mặc định): block đổi kể từ backup incremental gần nhất (level 0 hoặc level 1).
- **Level 1 cumulative**: block đổi kể từ level 0 gần nhất. Backup lớn hơn nhưng restore nhanh hơn (ít backup phải áp dụng).

```bash title="Chiến lược tuần (ví dụ)"
# Chủ nhật
RMAN> BACKUP INCREMENTAL LEVEL 0 DATABASE TAG 'L0_WEEKLY' PLUS ARCHIVELOG;
# Thứ 2-7
RMAN> BACKUP INCREMENTAL LEVEL 1 DATABASE TAG 'L1_DAILY' PLUS ARCHIVELOG;
# hoặc cumulative
RMAN> BACKUP INCREMENTAL LEVEL 1 CUMULATIVE DATABASE;
```

Không có level 0 thì lệnh level 1 đầu tiên tự chạy như level 0.

### Block change tracking (BCT)

Mặc định, incremental phải đọc toàn bộ datafile để tìm block có SCN mới hơn. **BCT** ghi lại block nào thay đổi vào một tracking file (process CTWR) để incremental chỉ đọc các block đó.

```sql title="Bật BCT"
ALTER DATABASE ENABLE BLOCK CHANGE TRACKING USING FILE '/u02/oradata/ORCL/bct.chg';
-- hoặc với OMF (DB_CREATE_FILE_DEST đã đặt):
ALTER DATABASE ENABLE BLOCK CHANGE TRACKING;
SELECT status, filename, bytes FROM v$block_change_tracking;
-- Hiệu quả: V$BACKUP_DATAFILE.USED_CHANGE_TRACKING = 'YES'
```

Một tracking file cho cả CDB. Bật được khi database mở. Lợi ích chỉ có từ sau level 0 đầu tiên kể từ khi bật.

### Incrementally updated backup

Kết hợp image copy và incremental: định kỳ áp dụng level 1 lên image copy để bản copy luôn "gần hiện tại", recovery chỉ còn áp dụng ít redo.

```bash title="Chiến lược Oracle khuyến nghị (chạy hằng ngày)"
RUN {
  RECOVER COPY OF DATABASE WITH TAG 'incr_upd';
  BACKUP INCREMENTAL LEVEL 1 FOR RECOVER OF COPY WITH TAG 'incr_upd' DATABASE;
}
```

Lần 1: chưa có copy → tạo image copy level 0. Lần 2: tạo level 1. Từ lần 3: áp level 1 hôm trước vào copy rồi tạo level 1 mới. Thêm `UNTIL TIME 'SYSDATE-7'` sau `RECOVER COPY` để giữ copy trễ 7 ngày.

### Nén và mã hóa

- `AS COMPRESSED BACKUPSET` dùng thuật toán theo `CONFIGURE COMPRESSION ALGORITHM` (BASIC mặc định, miễn phí; LOW/MEDIUM/HIGH cần Advanced Compression Option).
- Ba chế độ mã hóa backup:

| Chế độ | Cách bật | Khi restore |
|---|---|---|
| Transparent | Keystore (TDE wallet) mở; `CONFIGURE ENCRYPTION FOR DATABASE ON` | Keystore phải mở |
| Password | `SET ENCRYPTION ON IDENTIFIED BY pwd ONLY;` | `SET DECRYPTION IDENTIFIED BY pwd;` |
| Dual mode | `SET ENCRYPTION ON IDENTIFIED BY pwd;` (không có `ONLY`) + keystore | Keystore hoặc password |

Mã hóa chỉ áp dụng cho backup set. Mã hóa backup ra disk cần license Advanced Security Option (backup ra Oracle Secure Backup thì khác) — cần kiểm tra điều khoản license cụ thể.

### User-managed backup (để biết)

```sql title="Hot backup thủ công"
ALTER DATABASE BEGIN BACKUP;      -- hoặc ALTER TABLESPACE users BEGIN BACKUP;
-- cp các datafile bằng lệnh OS
ALTER DATABASE END BACKUP;
ALTER DATABASE BACKUP CONTROLFILE TO '/u04/bk/ctl.bkp';
ALTER DATABASE BACKUP CONTROLFILE TO TRACE;   -- script tạo lại control file
SELECT file#, status FROM v$backup;           -- ACTIVE = đang ở backup mode
```

Copy thủ công có thể đăng ký vào RMAN bằng `CATALOG DATAFILECOPY '...'` hoặc `CATALOG START WITH '/u04/bk/'`.

## Khái niệm chính (Ngày 18)

### Multisection backup

Chia một datafile lớn (bigfile tablespace) thành nhiều section, mỗi channel backup một section song song.

```bash
RMAN> BACKUP SECTION SIZE 2G TABLESPACE big_ts;
RMAN> BACKUP AS COPY SECTION SIZE 4G DATAFILE 9;          # 12c+: cả image copy
RMAN> BACKUP INCREMENTAL LEVEL 1 SECTION SIZE 2G DATABASE; # 12c+: cả incremental
```

`SECTION SIZE` không dùng cùng `MAXPIECESIZE`. Lợi ích chỉ có khi parallelism > 1. Xem `V$BACKUP_DATAFILE.SECTION_SIZE`, `V$BACKUP_SET.MULTI_SECTION`.

### Duplexed backup set và backup của backup

```bash
RMAN> BACKUP COPIES 2 DATABASE FORMAT '/u04/bk/%U', '/u05/bk/%U';
RMAN> BACKUP BACKUPSET ALL;                            # sao backup set đã có (ví dụ disk -> tape)
RMAN> BACKUP RECOVERY AREA TO DESTINATION '/nfs/bk';   # backup file recovery trong FRA
```

Duplex chỉ cho backup set (không cho image copy); tối đa 4 bản. Nên đặt các bản ở các đích khác nhau ngoài FRA; hạn chế khi duplex với FRA cần kiểm tra trong Backup and Recovery Reference (lệnh BACKUP, mục COPIES).

### Archival backup (KEEP)

Backup giữ ngoài retention policy, tự đủ (self-contained) để khôi phục về một thời điểm — dùng cho lưu trữ pháp lý, tạo bản test.

```bash
RMAN> BACKUP DATABASE FORMAT '/archive/%U' TAG 'Q4_2026'
      KEEP UNTIL TIME 'SYSDATE+365' RESTORE POINT q4_2026;
RMAN> BACKUP DATABASE KEEP FOREVER;          # bắt buộc recovery catalog
RMAN> CHANGE BACKUP TAG 'Q4_2026' NOKEEP;    # bỏ thuộc tính KEEP
```

Archival backup không được ghi vào FRA. RMAN tự kèm archived log cần thiết và control file/spfile.

### Backup trong CDB và PDB

| Kết nối | Lệnh | Phạm vi |
|---|---|---|
| Root | `BACKUP DATABASE;` | Toàn CDB (root, seed, mọi PDB) |
| Root | `BACKUP DATABASE ROOT;` | Chỉ root |
| Root | `BACKUP PLUGGABLE DATABASE pdb1, pdb2;` | Các PDB chỉ định |
| Root | `BACKUP TABLESPACE pdb1:users;` | Tablespace của PDB (cú pháp `pdb:tablespace`) |
| PDB | `BACKUP DATABASE;` | Chỉ PDB đó |
| PDB | `BACKUP TABLESPACE users;` | Tablespace trong PDB |

Archived log chỉ backup được khi kết nối root. Nên backup CDB thường xuyên và luôn có backup root, vì mọi PDB phụ thuộc root.

### Backup để transport sang nền tảng khác

RMAN (12c+) tạo backup set dùng để chuyển tablespace hoặc cả database giữa nền tảng khác endian.

```bash title="Transport tablespace qua backup set"
# Nguồn: tablespace phải READ ONLY (trừ khi dùng ALLOW INCONSISTENT kèm incremental)
RMAN> BACKUP TO PLATFORM 'Linux x86 64-bit' FORMAT '/stage/ts_%U'
      DATAPUMP FORMAT '/stage/ts_dp.dmp' TABLESPACE sales_ts;
# Đích:
RMAN> RESTORE FOREIGN TABLESPACE sales_ts FORMAT '/u01/oradata/%U'
      FROM BACKUPSET '/stage/ts_xxx' DUMP FILE FROM BACKUPSET '/stage/ts_dp.dmp';
```

`TO PLATFORM` chuyển đổi ở nguồn, `FOR TRANSPORT` chuyển đổi ở đích. Danh sách tên nền tảng ở `V$TRANSPORTABLE_PLATFORM`. Cú pháp đầy đủ nên đối chiếu Backup and Recovery Reference trước khi chạy thật.

### Validate, list, report

```bash title="Kiểm tra mà không ghi backup"
RMAN> BACKUP VALIDATE CHECK LOGICAL DATABASE ARCHIVELOG ALL;  # đọc file như khi backup
RMAN> VALIDATE DATABASE;                                        # 11g+, kiểm tra cấp block
RMAN> VALIDATE DATAFILE 4 BLOCK 10 TO 20;
RMAN> RESTORE DATABASE VALIDATE;          # kiểm tra backup có restore được không
RMAN> RESTORE DATABASE PREVIEW;           # liệt kê backup sẽ dùng
```

Block hỏng phát hiện được ghi vào `V$DATABASE_BLOCK_CORRUPTION`. Mặc định RMAN kiểm tra physical corruption; `CHECK LOGICAL` thêm kiểm tra logic. `SET MAXCORRUPT FOR DATAFILE n TO k` cho phép backup tiếp dù có k block hỏng.

| Lệnh | Mục đích |
|---|---|
| `LIST BACKUP SUMMARY` / `LIST BACKUP OF DATABASE` | Liệt kê backup set |
| `LIST COPY` | Liệt kê image copy |
| `LIST BACKUP OF PLUGGABLE DATABASE pdb1` | Backup của một PDB |
| `LIST INCARNATION` | Các incarnation (sau RESETLOGS) |
| `REPORT SCHEMA` | Danh sách datafile/tempfile, kể cả của PDB |
| `REPORT NEED BACKUP` | File cần backup theo retention policy |
| `REPORT UNRECOVERABLE` | File có thao tác NOLOGGING sau backup gần nhất |
| `REPORT OBSOLETE` | Backup thừa theo retention policy |
| `CROSSCHECK BACKUP` / `CROSSCHECK ARCHIVELOG ALL` | So metadata với file thật; file mất → EXPIRED |
| `DELETE EXPIRED BACKUP` | Xóa metadata của backup đã mất |
| `DELETE OBSOLETE` | Xóa backup obsolete (cả file và metadata) |
| `CHANGE BACKUPSET n UNAVAILABLE` | Đánh dấu tạm không dùng (ví dụ tape mang đi) |

## Lệnh và view thường dùng

| Mục đích | View |
|---|---|
| Lịch sử job RMAN | `V$RMAN_BACKUP_JOB_DETAILS` |
| Tiến độ đang chạy | `V$SESSION_LONGOPS` (OPNAME like 'RMAN%') |
| Backup set/piece | `V$BACKUP_SET`, `V$BACKUP_PIECE`, `V$BACKUP_DATAFILE` |
| Image copy | `V$DATAFILE_COPY` |
| Trạng thái/ output lệnh RMAN | `V$RMAN_STATUS`, `V$RMAN_OUTPUT` |
| Hiệu quả BCT | `V$BLOCK_CHANGE_TRACKING`, `V$BACKUP_DATAFILE.USED_CHANGE_TRACKING` |

```sql title="Xem kết quả backup 7 ngày qua"
SQL> SELECT start_time, input_type, status, output_bytes_display, time_taken_display
     FROM v$rman_backup_job_details
     WHERE start_time > SYSDATE - 7 ORDER BY start_time;

START_TIME INPUT_TYPE    STATUS    OUTPUT_BYTES_DISPLAY TIME_TAKEN_DISPLAY
---------- ------------- --------- -------------------- ------------------
29-NOV-26  DB INCR       COMPLETED     2.10G            00:06:41
30-NOV-26  DB INCR       COMPLETED   180.25M            00:00:58
01-DEC-26  ARCHIVELOG    COMPLETED   512.00M            00:00:31
```

Script vận hành cuối ngày (làm sạch từ tài liệu nguồn của lớp):

```bash title="/home/oracle/scripts/backup_l1.rcv"
RUN {
  CROSSCHECK BACKUP;
  CROSSCHECK ARCHIVELOG ALL;
  DELETE NOPROMPT EXPIRED BACKUP;
  DELETE NOPROMPT EXPIRED ARCHIVELOG ALL;
  BACKUP AS COMPRESSED BACKUPSET INCREMENTAL LEVEL 1 DATABASE
         FILESPERSET 10 SKIP READONLY SKIP OFFLINE TAG 'L1_DAILY';
  BACKUP AS COMPRESSED BACKUPSET ARCHIVELOG ALL NOT BACKED UP 1 TIMES TAG 'ARCH';
  DELETE NOPROMPT OBSOLETE;
}
```

```bash title="crontab: level 0 Chủ nhật, level 1 các ngày khác"
0 1 * * 0   rman target / cmdfile=/home/oracle/scripts/backup_l0.rcv log=/home/oracle/logs/l0_$(date +\%F).log
0 1 * * 1-6 rman target / cmdfile=/home/oracle/scripts/backup_l1.rcv log=/home/oracle/logs/l1_$(date +\%F).log
```

## Điểm hay ra thi

- Image copy chỉ ghi ra disk, không nén binary, không mã hóa; level 0 có thể là image copy nhưng level 1 luôn là backup set.
- Differential (mặc định) so với incremental gần nhất bất kỳ level; cumulative so với level 0 gần nhất.
- BCT dùng một file cho cả database, process CTWR ghi; bật/tắt được khi DB mở.
- Multisection: `SECTION SIZE` không đi cùng `MAXPIECESIZE`; 12c+ dùng được cho image copy và incremental.
- Duplex tối đa 4 bản, chỉ cho backup set.
- `KEEP FOREVER` cần catalog; archival backup không ghi vào FRA.
- `BACKUP VALIDATE` và `RESTORE ... VALIDATE` không tạo backup nào.
- Password-mode encryption khi restore cần `SET DECRYPTION IDENTIFIED BY`.
- Kết nối tới PDB không backup được archived log.
- `CROSSCHECK` không xóa gì; chỉ đổi trạng thái AVAILABLE ↔ EXPIRED.

## Khác biệt 12c → 19c

- 12.1 thêm `SECTION SIZE` cho image copy và incremental, cú pháp `pdb:tablespace`, `BACKUP PLUGGABLE DATABASE`, quyền `SYSBACKUP`, chạy SQL trực tiếp trong RMAN không cần từ khóa `SQL`.
- Từ 12c có `BACKUP ... TO PLATFORM / FOR TRANSPORT` cho cross-platform bằng backup set.
- 19c không đổi cú pháp backup cơ bản; điểm mới chủ yếu ở catalog với PDB (bài 02) và Data Guard.

## Tự kiểm tra

1. Database 4 TB, mỗi ngày thay đổi khoảng 2%. Incremental level 1 mất gần bằng thời gian level 0. Bạn bật gì để cải thiện, và kiểm tra hiệu quả ở đâu?
2. So sánh khối lượng backup và số bước restore giữa chiến lược level 1 differential và level 1 cumulative trong một tuần.
3. Một bigfile tablespace 2 TB backup quá lâu dù có 8 channel. Vì sao, và sửa thế nào?
4. Bạn cần một bản backup giữ 7 năm cho kiểm toán, không bị `DELETE OBSOLETE` xóa. Viết lệnh.
5. Sau khi một kỹ sư xóa nhầm vài backup piece bằng `rm`, `RESTORE DATABASE PREVIEW` vẫn liệt kê chúng. Cần chạy gì?

<details><summary>Đáp án</summary>

1. Bật block change tracking (`ALTER DATABASE ENABLE BLOCK CHANGE TRACKING`), chạy lại level 0 rồi level 1; xem `V$BLOCK_CHANGE_TRACKING` và cột `USED_CHANGE_TRACKING` trong `V$BACKUP_DATAFILE`.
2. Differential: mỗi ngày nhỏ, nhưng restore cuối tuần phải áp level 0 + nhiều level 1. Cumulative: backup lớn dần trong tuần, restore chỉ cần level 0 + level 1 cumulative mới nhất.
3. Một datafile chỉ được một channel đọc nếu không chia section. Dùng `BACKUP SECTION SIZE ... TABLESPACE`.
4. Ví dụ `BACKUP DATABASE FORMAT '/archive/%U' KEEP UNTIL TIME 'SYSDATE+2557' RESTORE POINT audit_2026;` (đích ngoài FRA). `KEEP FOREVER` thì cần catalog.
5. `CROSSCHECK BACKUP;` để đánh dấu EXPIRED, sau đó `DELETE EXPIRED BACKUP;`.

</details>

## Liên kết

- Lab: [/labs/lab-14-backup/](/labs/lab-14-backup/)
- Luyện câu hỏi: [/luyen-thi/?exam=1z0-083&topic=backup-recovery](/luyen-thi/?exam=1z0-083&topic=backup-recovery)
- Backup and Recovery User's Guide 19c: "Backing Up the Database", "Reporting on RMAN Operations", "Transporting Data Across Platforms": https://docs.oracle.com/en/database/oracle/oracle-database/19/bradv/
