---
title: "Ngày 15 · Khái niệm Backup & Recovery"
description: Hiểu các loại lỗi, cơ chế instance recovery, checkpoint, redo và archivelog để chọn đúng chiến lược backup/recovery cho CDB 19c.
sidebar:
  order: 1
---

## Mục tiêu

Sau bài này bạn:

- Phân loại được các loại lỗi (failure) trong Oracle và biết loại nào DBA phải can thiệp.
- Giải thích được instance recovery gồm những pha nào, do process nào thực hiện, và tham số nào điều khiển thời gian của nó.
- Nắm vai trò của checkpoint, online redo log, archived redo log và control file trong khả năng khôi phục.
- Phân biệt các thuật ngữ backup: whole/partial, full/incremental, consistent/inconsistent, RMAN/user-managed.
- Biết những điểm riêng của backup/recovery trong kiến trúc multitenant (CDB/PDB).

## Khái niệm chính

### Các loại lỗi (failure categories)

Oracle chia lỗi thành sáu nhóm. Nhớ nhóm nào tự xử lý được và nhóm nào cần DBA là điểm hay bị hỏi.

| Loại lỗi | Ví dụ | Ai/cái gì xử lý |
|---|---|---|
| Statement failure | Vi phạm constraint, hết quota, thiếu quyền, tablespace hết chỗ | Oracle tự rollback câu lệnh; DBA cấp quota/thêm dung lượng nếu cần (có thể bật resumable) |
| User process failure | Client bị kill, mất phiên bất thường | PMON (trong 12c+ có thêm các process cleanup như CLMN/CLnn) rollback transaction và giải phóng lock |
| Network failure | Listener chết, card mạng lỗi | Cấu hình nhiều listener, connect-time failover, nhiều đường mạng |
| User error | `DELETE` nhầm, `DROP TABLE` nhầm, `TRUNCATE` nhầm | Flashback (Query/Table/Drop/Database), Data Pump, RMAN table recovery |
| Instance failure | Mất điện, `SHUTDOWN ABORT`, lỗi background process | Tự động: instance recovery khi `STARTUP` |
| Media failure | Mất hoặc hỏng datafile, control file, redo log | DBA: restore + recover bằng RMAN |

Chỉ **media failure** (và một phần user error) thực sự cần backup. Instance failure không cần backup nhưng cần online redo log còn nguyên vẹn.

### Instance recovery

**Instance recovery** là quá trình Oracle tự đưa database về trạng thái nhất quán sau khi instance dừng không sạch (không checkpoint đầy đủ). Nó diễn ra tự động khi mở database lần kế tiếp.

Trình tự:

1. Instance khởi động (`NOMOUNT`), đọc control file (`MOUNT`). Oracle phát hiện datafile header và control file không đồng bộ checkpoint SCN.
2. **Roll forward (cache recovery)**: SMON áp dụng redo từ online redo log, bắt đầu từ vị trí checkpoint gần nhất, vào datafile. Cả thay đổi đã commit và chưa commit đều được áp dụng (vì undo cũng được bảo vệ bằng redo).
3. Database **mở được ngay** sau khi roll forward xong.
4. **Roll back (transaction recovery)**: các transaction chưa commit được rollback bằng undo. Việc này chạy nền (SMON và các server process theo nhu cầu, có thể song song), user đã vào làm việc được.

Online redo log là thứ không thể thiếu cho instance recovery; archived log thì không cần.

### Checkpoint và thời gian recovery

**Checkpoint** là thời điểm DBWn ghi các dirty buffer xuống datafile và CKPT cập nhật checkpoint SCN vào header datafile và control file. Vị trí checkpoint (checkpoint position) quyết định redo phải đọc lại từ đâu khi instance recovery.

- **Incremental checkpoint**: chạy liên tục, đẩy checkpoint position tiến dần lên; CKPT ghi vị trí vào control file khoảng mỗi 3 giây.
- **Full checkpoint**: khi `SHUTDOWN NORMAL/IMMEDIATE/TRANSACTIONAL`, `ALTER SYSTEM CHECKPOINT`.
- **Partial checkpoint**: khi tablespace offline normal, read only, `BEGIN BACKUP`.
- Log switch **không** còn gây full checkpoint (từ 8i đã chuyển sang incremental).

Tham số **`FAST_START_MTTR_TARGET`** (giây, tối đa 3600) đặt mục tiêu thời gian instance recovery. Oracle tự điều chỉnh tần suất ghi của DBWn để đạt mục tiêu. Giá trị 0 tắt MTTR advisor và cơ chế này. View `V$INSTANCE_RECOVERY` cho biết `TARGET_MTTR`, `ESTIMATED_MTTR` và lượng redo cần đọc hiện tại; `V$MTTR_TARGET_ADVICE` dự báo I/O khi đổi mục tiêu.

Đặt MTTR thấp → recovery nhanh hơn nhưng DBWn ghi nhiều hơn (tăng I/O lúc chạy bình thường).

### Redo log, archivelog và control file

| Thành phần | Vai trò trong recovery | Cách bảo vệ |
|---|---|---|
| Control file | Chứa cấu trúc DB, checkpoint SCN, lịch sử log, metadata backup RMAN | Multiplex ≥ 2 bản trên đĩa khác nhau (`CONTROL_FILES`), bật controlfile autobackup |
| Online redo log | Bắt buộc cho instance recovery và complete recovery | ≥ 2 group, mỗi group ≥ 2 member trên đĩa khác nhau |
| Archived redo log | Cho phép media recovery tới thời điểm bất kỳ, backup online | Nhiều đích `LOG_ARCHIVE_DEST_n`, backup archivelog bằng RMAN |
| Datafile | Dữ liệu | Backup định kỳ |
| FRA | Nơi tập trung backup, archived log, flashback log, bản control file/redo | Đặt trên đĩa riêng, theo dõi dung lượng |

**NOARCHIVELOG**: khi redo group được ghi đè, redo cũ mất. Chỉ backup được khi database đóng sạch (consistent, ở `MOUNT`), và khi hỏng media chỉ restore về thời điểm backup.

**ARCHIVELOG**: ARCn sao redo đầy sang archived log trước khi group được dùng lại. Cho phép backup online (inconsistent), complete recovery và point-in-time recovery. Mọi database production nên chạy ở chế độ này.

### Thuật ngữ backup

- **Whole database backup**: tất cả datafile + control file (thường kèm spfile, archived log). **Partial**: một hoặc vài tablespace/datafile.
- **Full backup**: sao chép mọi block đã dùng của file đó. **Incremental**: chỉ block thay đổi kể từ backup trước (level 0 là gốc, level 1 là phần thay đổi). Lưu ý: "full" khác "whole" — full nói về nội dung block, whole nói về phạm vi file. Một full backup không thể làm cha cho incremental level 1; phải là level 0.
- **Consistent (offline/cold)**: lấy khi DB đã shutdown sạch và ở `MOUNT`; datafile có cùng checkpoint SCN, restore xong mở được ngay không cần recover.
- **Inconsistent (online/hot)**: lấy khi DB mở; cần archived log để recover sau khi restore. Bắt buộc ARCHIVELOG mode.
- **RMAN backup**: có backup set (định dạng riêng, bỏ block chưa dùng, nén được) và image copy (bản sao y file). RMAN kiểm tra block corruption khi đọc.
- **User-managed backup**: dùng lệnh OS (`cp`) kết hợp `ALTER DATABASE BEGIN BACKUP` / `END BACKUP`. Trong backup mode, lần đầu một block thay đổi thì cả block được ghi vào redo, nên redo tăng.

### Backup/recovery trong multitenant

Trong CDB 19c, các thành phần sau thuộc **cả CDB** (dùng chung): control file, online redo log, archived log, chế độ ARCHIVELOG, FRA, flashback database log. Mỗi PDB có datafile riêng (SYSTEM, SYSAUX, undo nếu dùng local undo, dữ liệu user).

Hệ quả:

- Bật ARCHIVELOG chỉ làm ở root, áp dụng cho mọi PDB.
- Instance recovery luôn là của toàn CDB.
- Backup/restore/recover có thể làm ở mức CDB, root, hoặc từng PDB.
- Mất file SYSTEM/UNDO của **root** → toàn CDB phải xuống MOUNT. Mất file của một PDB → thường chỉ PDB đó bị đóng, PDB khác vẫn chạy.
- **Local undo** (mặc định khi tạo CDB bằng DBCA từ 12.2) giúp hot clone, PDB flashback và PDB point-in-time recovery đơn giản hơn. Kiểm tra bằng `DATABASE_PROPERTIES` với `PROPERTY_NAME = 'LOCAL_UNDO_ENABLED'`.

### Maximum Availability Architecture (MAA) - nhìn tổng quan

Oracle khuyến nghị kết hợp: RMAN + FRA cho media failure, Flashback cho user error, Data Guard cho mất site, RAC cho lỗi node. Bài 11 sẽ nói tổng quan Data Guard và RAC.

## Sơ đồ: dòng chảy redo

```text
 Server process ──> Log buffer (SGA) ──LGWR──> Online redo group N (member a, b)
                                                    │ đầy -> log switch
                                                    ▼
                                       ARCn ──> Archived log (LOG_ARCHIVE_DEST_n / FRA)

 DBWn ──> datafiles        CKPT ──> ghi checkpoint SCN vào datafile header + control file
```

## Lệnh và view thường dùng

| Mục đích | Lệnh/View |
|---|---|
| Xem chế độ log | `ARCHIVE LOG LIST`, `SELECT log_mode FROM v$database` |
| Xem redo group/member | `V$LOG`, `V$LOGFILE` |
| Xem control file | `V$CONTROLFILE`, `SHOW PARAMETER control_files` |
| Ước lượng thời gian recovery | `V$INSTANCE_RECOVERY` |
| Ép checkpoint | `ALTER SYSTEM CHECKPOINT` |
| Ép log switch | `ALTER SYSTEM SWITCH LOGFILE`, `ALTER SYSTEM ARCHIVE LOG CURRENT` |
| Thêm member redo | `ALTER DATABASE ADD LOGFILE MEMBER '...' TO GROUP n` |
| Kiểm tra local undo | `SELECT property_value FROM database_properties WHERE property_name='LOCAL_UNDO_ENABLED'` |

Ví dụ kiểm tra nhanh trước khi lên chiến lược backup:

```sql title="Kiểm tra cấu hình bảo vệ cơ bản"
SQL> ARCHIVE LOG LIST
Database log mode              Archive Mode
Automatic archival             Enabled
Archive destination            USE_DB_RECOVERY_FILE_DEST
Oldest online log sequence     41
Next log sequence to archive   43
Current log sequence           43

SQL> SELECT group#, members, status, archived FROM v$log;
    GROUP#    MEMBERS STATUS           ARC
---------- ---------- ---------------- ---
         1          2 INACTIVE         YES
         2          2 CURRENT          NO
         3          2 INACTIVE         YES

SQL> SELECT target_mttr, estimated_mttr, recovery_estimated_ios FROM v$instance_recovery;
TARGET_MTTR ESTIMATED_MTTR RECOVERY_ESTIMATED_IOS
----------- -------------- ----------------------
         60             12                   1630
```

```sql title="Multiplex redo log (mỗi group thêm 1 member trên đĩa khác)"
ALTER DATABASE ADD LOGFILE MEMBER '/u02/oradata/ORCL/redo01b.log' TO GROUP 1;
ALTER DATABASE ADD LOGFILE MEMBER '/u02/oradata/ORCL/redo02b.log' TO GROUP 2;
ALTER DATABASE ADD LOGFILE MEMBER '/u02/oradata/ORCL/redo03b.log' TO GROUP 3;
-- Member mới có STATUS = INVALID trong V$LOGFILE cho tới khi group đó được ghi lần đầu
ALTER SYSTEM SWITCH LOGFILE;
```

```sql title="Thêm bản control file (cần restart vì CONTROL_FILES là tham số static)"
ALTER SYSTEM SET control_files='/u01/oradata/ORCL/control01.ctl','/u02/oradata/ORCL/control02.ctl' SCOPE=SPFILE;
SHUTDOWN IMMEDIATE
-- copy control01.ctl sang /u02/oradata/ORCL/control02.ctl bằng lệnh OS
STARTUP
```

## Điểm hay ra thi

- Instance recovery dùng **online redo log** và undo; không cần archived log, không cần backup.
- Database mở được ngay sau pha roll forward; rollback transaction chưa commit chạy sau khi đã OPEN.
- Roll forward áp dụng cả thay đổi chưa commit, vì undo segment cũng được sinh redo.
- `FAST_START_MTTR_TARGET` tối đa 3600 giây; đặt 0 là tắt. Nó tác động tới tần suất ghi của DBWn, không phải LGWR.
- Log switch không gây full checkpoint.
- Backup consistent của DB ở NOARCHIVELOG phải lấy khi DB ở `MOUNT` sau shutdown sạch (không phải sau `SHUTDOWN ABORT`).
- Mất toàn bộ member của **current** redo group là tình huống nghiêm trọng nhất: thường phải incomplete recovery.
- Trong CDB, ARCHIVELOG mode, control file, redo log là của cả CDB; không bật ARCHIVELOG riêng cho một PDB.
- "Full backup" có thể chỉ của một datafile; "whole backup" là toàn database. Full backup không làm nền cho incremental level 1.

## Khác biệt 12c → 19c

- 12.1 chỉ có shared undo; từ 12.2 có **local undo** và DBCA 19c tạo CDB với local undo mặc định.
- 19c: non-CDB vẫn được hỗ trợ nhưng đã deprecated (từ 12.1.0.2); 21c bỏ hẳn. Bài học và đề thi 1Z0-083 giả định CDB.
- 19c cho phép tối đa 3 PDB người dùng mà không cần license Multitenant (trước đó chỉ 1).

## Tự kiểm tra

1. Một session bị kill giữa transaction. Process nào dọn dẹp, và có cần DBA làm gì không?
2. Vì sao database có thể OPEN trước khi các transaction chưa commit được rollback xong?
3. Bạn đặt `FAST_START_MTTR_TARGET = 30`. Điều gì thay đổi trong hoạt động bình thường của instance?
4. Database chạy NOARCHIVELOG bị mất một datafile. Bạn có thể khôi phục tới thời điểm nào?
5. Trong CDB, một datafile của PDB `SALES` bị mất. PDB `HR` có bị ảnh hưởng không? Còn nếu mất datafile SYSTEM của root?

<details><summary>Đáp án</summary>

1. PMON (cùng các process cleanup) rollback transaction, giải phóng lock và tài nguyên. Đây là user process failure, DBA không cần can thiệp.
2. Vì sau roll forward, các block đã nhất quán ở mức vật lý và undo đã có mặt; transaction chưa commit được rollback nền (transaction recovery), session nào đụng block chưa rollback sẽ tự rollback phần đó theo nhu cầu.
3. DBWn ghi dirty buffer thường xuyên hơn để giữ lượng redo cần áp dụng nhỏ; recovery nhanh hơn nhưng I/O ghi tăng.
4. Chỉ tới thời điểm của backup consistent gần nhất (restore toàn bộ database), mọi thay đổi sau đó mất — trừ khi redo cần thiết vẫn còn nằm trong online redo log chưa bị ghi đè.
5. HR không bị ảnh hưởng; chỉ SALES (hoặc datafile đó) bị offline/đóng để khôi phục. Mất SYSTEM của root thì cả CDB không chạy được, phải restore/recover ở trạng thái MOUNT.

</details>

## Liên kết

- Lab: [/labs/lab-12-br-concepts/](/labs/lab-12-br-concepts/)
- Luyện câu hỏi: [/luyen-thi/?exam=1z0-083&topic=backup-recovery](/luyen-thi/?exam=1z0-083&topic=backup-recovery)
- Oracle 19c Backup and Recovery User's Guide, chương "Introduction to Backup and Recovery": https://docs.oracle.com/en/database/oracle/oracle-database/19/bradv/
- Oracle 19c Concepts, chương "Oracle Database Instance" (instance recovery, checkpoint): https://docs.oracle.com/en/database/oracle/oracle-database/19/cncpt/
