---
title: Thuật ngữ
description: Từ điển thuật ngữ Oracle DBA 19c từ A đến Z, mỗi mục kèm định nghĩa ngắn và link tới bài liên quan.
---
Giải thích ngắn gọn các thuật ngữ Oracle DBA hay gặp khi ôn OCA/OCP 19c. Thuật ngữ giữ nguyên tiếng Anh, định nghĩa bằng tiếng Việt.

[A](#a) · [B](#b) · [C](#c) · [D](#d) · [E](#e) · [F](#f) · [G](#g) · [H](#h) · [I](#i) · [J](#j) · [K](#k) · [L](#l) · [M](#m) · [N](#n) · [O](#o) · [P](#p) · [Q](#q) · [R](#r) · [S](#s) · [T](#t) · [U](#u) · [V](#v) · [W](#w) · [X](#x)

## A

| Thuật ngữ | Định nghĩa | Xem thêm |
|---|---|---|
| ADDM (Automatic Database Diagnostic Monitor) | Tự phân tích khoảng giữa hai snapshot AWR, đưa ra findings và recommendations kèm ước lượng lợi ích (DB time). | [AWR, ASH, ADDM](/tuning/awr-ash-addm/) |
| ADR (Automatic Diagnostic Repository) | Cây thư mục chẩn đoán dưới `DIAGNOSTIC_DEST`, chứa alert log, trace file, incident; đọc bằng `adrci`. | [Quản lý instance](/lessons/oca/03-quan-ly-instance/) |
| AMM (Automatic Memory Management) | Đặt `MEMORY_TARGET` để Oracle tự chia bộ nhớ giữa SGA và PGA; trên Linux không dùng chung được với HugePages. | [Tham số bộ nhớ](/tuning/tham-so-bo-nho/) |
| Archivelog mode | Chế độ mà online redo log đầy được tiến trình ARCn sao thành archived log; bắt buộc để backup online và recovery tới thời điểm bất kỳ. | [Khái niệm backup & recovery](/lessons/ocp/01-backup-recovery-khai-niem/) |
| ASH (Active Session History) | Lấy mẫu mỗi giây các session đang active vào `V$ACTIVE_SESSION_HISTORY`; 1/10 số mẫu được lưu vào `DBA_HIST_ACTIVE_SESS_HISTORY`. | [AWR, ASH, ADDM](/tuning/awr-ash-addm/) |
| ASM (Automatic Storage Management) | Volume manager và file system chuyên cho file Oracle, quản lý disk group, tự striping và mirroring. | [ASM & Grid Infrastructure](/architectures/asm-grid-infrastructure/) |
| ASMM (Automatic Shared Memory Management) | Đặt `SGA_TARGET` để Oracle tự điều chỉnh kích thước buffer cache, shared pool, large pool, java pool, streams pool. | [Tham số bộ nhớ](/tuning/tham-so-bo-nho/) |
| AWR (Automatic Workload Repository) | Kho thống kê hiệu năng trong SYSAUX, mặc định snapshot mỗi 60 phút và giữ 8 ngày; cần license Diagnostics Pack. | [AWR, ASH, ADDM](/tuning/awr-ash-addm/) |

## B

| Thuật ngữ | Định nghĩa | Xem thêm |
|---|---|---|
| Background process | Tiến trình nền của instance (DBWn, LGWR, CKPT, SMON, PMON, ARCn…) làm việc hệ thống thay cho user. | [Kiến trúc Oracle](/lessons/oca/01-kien-truc/) |
| Backup set | Định dạng backup riêng của RMAN, gồm một hay nhiều backup piece, chỉ chứa block đã dùng và có thể nén. | [RMAN backup & recovery](/commands/rman-backup-recovery/) |
| Bigfile tablespace | Tablespace chỉ có đúng một datafile rất lớn (tới 32 TB với block 8 KB, 128 TB với block 32 KB). | [Storage](/lessons/oca/06-storage/) |
| Bind variable | Biến giữ chỗ trong câu SQL (`:id`) giúp dùng lại cursor đã parse, giảm hard parse. | [SQL tuning](/tuning/sql-tuning/) |
| Block (data block) | Đơn vị lưu trữ và I/O nhỏ nhất của database, kích thước theo `DB_BLOCK_SIZE` (thường 8 KB). | [Storage](/lessons/oca/06-storage/) |
| Block change tracking | File ghi lại block nào đã đổi (tiến trình CTWR) để incremental backup không phải đọc toàn bộ datafile. | [Thực hiện backup](/lessons/ocp/03-thuc-hien-backup/) |
| Buffer cache (database buffer cache) | Vùng SGA giữ bản sao block đọc từ datafile; block đã sửa mà chưa ghi xuống đĩa gọi là dirty buffer. | [Kiến trúc Oracle](/lessons/oca/01-kien-truc/) |

## C

| Thuật ngữ | Định nghĩa | Xem thêm |
|---|---|---|
| Cache Fusion | Cơ chế RAC chuyển block trực tiếp giữa buffer cache của các instance qua interconnect thay vì ghi rồi đọc lại từ đĩa. | [RAC](/architectures/rac/) |
| CDB (Container Database) | Database multitenant gồm CDB$ROOT, PDB$SEED và các PDB; từ 19c non-CDB đã deprecated. | [Multitenant CDB/PDB](/architectures/multitenant-cdb-pdb/) |
| Checkpoint | Sự kiện CKPT yêu cầu DBWn ghi dirty buffer xuống datafile và ghi checkpoint SCN vào header datafile và control file. | [Kiến trúc Oracle](/lessons/oca/01-kien-truc/) |
| Clusterware (Oracle Clusterware) | Thành phần của Grid Infrastructure quản lý thành viên cluster, VIP, SCAN và resource trên các node. | [RAC](/architectures/rac/) |
| Common user | User tạo ở CDB$ROOT, tồn tại trong mọi container, tên mặc định phải bắt đầu bằng `C##`. | [Multitenant](/lessons/ocp/06-multitenant/) |
| Consistent read (read consistency) | Câu truy vấn chỉ thấy dữ liệu đã commit tại thời điểm nó bắt đầu, phần bị sửa sau đó được dựng lại từ undo. | [Undo](/lessons/oca/08-undo/) |
| Control file | File nhị phân nhỏ ghi cấu trúc vật lý database (tên DB, vị trí datafile và redo log, SCN, metadata RMAN); cần để MOUNT. | [Quản lý instance](/lessons/oca/03-quan-ly-instance/) |
| Cursor | Vùng nhớ chứa câu SQL đã parse cùng execution plan; shared cursor nằm trong library cache để dùng lại. | [SQL tuning](/tuning/sql-tuning/) |

## D

| Thuật ngữ | Định nghĩa | Xem thêm |
|---|---|---|
| Data dictionary | Tập bảng và view chỉ đọc thuộc SYS (`DBA_`, `ALL_`, `USER_`, `CDB_`) mô tả metadata của database. | [Công cụ quản trị](/lessons/oca/02-cong-cu-quan-tri/) |
| Data Guard | Giải pháp DR duy trì một hay nhiều standby database bằng cách truyền và apply redo từ primary. | [Data Guard](/architectures/data-guard/) |
| Data Pump | Tiện ích `expdp`/`impdp` export/import logic chạy phía server, ghi dump file vào DIRECTORY object. | [Data Pump & SQL*Loader](/commands/data-pump-sqlloader/) |
| Datafile | File vật lý trên OS hoặc ASM chứa dữ liệu của một tablespace. | [Storage](/lessons/oca/06-storage/) |
| DBCA (Database Configuration Assistant) | Công cụ tạo, xóa, cấu hình database và PDB, chạy giao diện đồ họa hoặc `-silent`. | [Công cụ quản trị](/lessons/oca/02-cong-cu-quan-tri/) |
| DBWn (Database Writer) | Tiến trình ghi dirty buffer từ buffer cache xuống datafile, chủ yếu khi checkpoint hoặc thiếu free buffer. | [Kiến trúc Oracle](/lessons/oca/01-kien-truc/) |
| Deadlock | Hai session chờ khóa của nhau; Oracle tự phát hiện, rollback câu lệnh của một bên với ORA-00060 và ghi trace. | [Concurrency & lock](/lessons/oca/09-concurrency-lock/) |
| DGMGRL | Giao diện dòng lệnh của Data Guard broker để cấu hình, switchover, failover. | [Data Guard broker](/commands/data-guard-broker/) |

## E

| Thuật ngữ | Định nghĩa | Xem thêm |
|---|---|---|
| EM Express (Enterprise Manager Database Express) | Công cụ quản trị web nhẹ có sẵn trong database, bật bằng `DBMS_XDB_CONFIG.SETHTTPSPORT`; 19c dùng giao diện Oracle JET thay Flash. | [Công cụ quản trị](/lessons/oca/02-cong-cu-quan-tri/) |
| Enqueue | Loại lock có hàng đợi (TX, TM…) bảo vệ tài nguyên dùng chung, session chờ theo thứ tự. | [Concurrency & lock](/lessons/oca/09-concurrency-lock/) |
| Execution plan | Chuỗi bước optimizer chọn để thực thi một câu SQL; xem bằng `EXPLAIN PLAN` hoặc `DBMS_XPLAN`. | [SQL tuning](/tuning/sql-tuning/) |
| Extent | Tập block liên tiếp được cấp cho một segment; segment lớn dần bằng cách thêm extent. | [Storage](/lessons/oca/06-storage/) |
| External table | Bảng đọc dữ liệu từ file ngoài OS qua access driver ORACLE_LOADER hoặc ORACLE_DATAPUMP. | [Di chuyển dữ liệu](/lessons/oca/11-data-movement/) |

## F

| Thuật ngữ | Định nghĩa | Xem thêm |
|---|---|---|
| Failover | Chuyển standby thành primary khi primary hỏng hẳn; có thể mất dữ liệu tùy protection mode. | [Data Guard](/architectures/data-guard/) |
| FRA (Fast Recovery Area) | Vùng lưu file phục vụ recovery (archived log, backup, flashback log, autobackup) đặt bằng `DB_RECOVERY_FILE_DEST` và `DB_RECOVERY_FILE_DEST_SIZE`. | [Cấu hình RMAN](/lessons/ocp/02-cau-hinh-rman/) |
| Flashback Database | Tua cả database về thời điểm trước bằng flashback log trong FRA; yêu cầu ARCHIVELOG. | [Flashback](/lessons/ocp/05-flashback/) |
| Flashback Drop | Lấy lại bảng đã DROP từ recycle bin bằng `FLASHBACK TABLE ... TO BEFORE DROP`. | [Flashback](/lessons/ocp/05-flashback/) |
| Flashback Query | Đọc dữ liệu tại thời điểm quá khứ bằng `AS OF TIMESTAMP` hoặc `AS OF SCN`, dựa trên undo. | [Flashback](/lessons/ocp/05-flashback/) |
| Full backup | Backup mọi block đã dùng của file; khác level 0 ở chỗ không làm nền cho incremental. | [Thực hiện backup](/lessons/ocp/03-thuc-hien-backup/) |

## G

| Thuật ngữ | Định nghĩa | Xem thêm |
|---|---|---|
| GCS (Global Cache Service) | Dịch vụ RAC (tiến trình LMSn) điều phối quyền truy cập block giữa các instance, nền tảng của Cache Fusion. | [RAC](/architectures/rac/) |
| Global database name | Tên đầy đủ của database dạng `DB_NAME.DB_DOMAIN`, thường dùng làm service name mặc định. | [Oracle Net](/lessons/oca/04-oracle-net/) |
| GRANT | Lệnh cấp system privilege, object privilege hoặc role cho user hay role khác. | [User & bảo mật](/lessons/oca/05-user-bao-mat/) |
| Granule | Đơn vị cấp phát bộ nhớ SGA, 4 MB, 16 MB hoặc lớn hơn tùy kích thước SGA. | [Tham số bộ nhớ](/tuning/tham-so-bo-nho/) |
| Grid Infrastructure | Bộ phần mềm gồm Oracle Clusterware và ASM; trên máy đơn gọi là Oracle Restart. | [ASM & Grid Infrastructure](/architectures/asm-grid-infrastructure/) |
| Guaranteed restore point | Restore point mà Oracle giữ đủ flashback log để FLASHBACK DATABASE về đó, kể cả khi chưa bật flashback logging. | [Flashback](/lessons/ocp/05-flashback/) |

## H

| Thuật ngữ | Định nghĩa | Xem thêm |
|---|---|---|
| Hard parse | Parse đầy đủ (cú pháp, ngữ nghĩa, tối ưu hóa) khi không có cursor dùng lại được; tốn CPU và latch shared pool. | [SQL tuning](/tuning/sql-tuning/) |
| HWM (High Water Mark) | Ranh giới block đã từng được dùng của segment; full table scan đọc tới HWM, `SHRINK SPACE` hạ HWM. | [Quản lý không gian](/lessons/oca/07-quan-ly-khong-gian/) |
| Hint | Chú thích `/*+ ... */` trong SQL để chỉ dẫn optimizer chọn cách thực thi. | [SQL tuning](/tuning/sql-tuning/) |
| Histogram | Thống kê phân bố giá trị của cột giúp optimizer ước lượng cardinality đúng khi dữ liệu bị lệch. | [SQL tuning](/tuning/sql-tuning/) |
| Hot backup (online backup) | Backup khi database đang OPEN; yêu cầu ARCHIVELOG mode. | [Khái niệm backup & recovery](/lessons/ocp/01-backup-recovery-khai-niem/) |
| HugePages | Trang nhớ lớn (2 MB) của Linux dành cho SGA, giảm page table và không bị swap; không dùng được với AMM. | [Phần cứng & hệ điều hành](/tuning/phan-cung-he-dieu-hanh/) |

## I

| Thuật ngữ | Định nghĩa | Xem thêm |
|---|---|---|
| Incarnation | Một "đời" của database, tạo mới mỗi lần `OPEN RESETLOGS`; RMAN xem bằng `LIST INCARNATION`. | [Recovery](/lessons/ocp/04-recovery/) |
| Incremental backup | Backup chỉ block thay đổi: level 0 làm nền, level 1 differential (mặc định, từ level 0/1 gần nhất) hoặc cumulative (từ level 0 gần nhất). | [Thực hiện backup](/lessons/ocp/03-thuc-hien-backup/) |
| Index | Cấu trúc (B-tree, bitmap…) giúp tìm row nhanh theo giá trị cột mà không phải quét cả bảng. | [SQL tuning](/tuning/sql-tuning/) |
| Instance | Tập SGA cùng các background process dùng để mount và open một database; RAC có nhiều instance cho một database. | [Kiến trúc Oracle](/lessons/oca/01-kien-truc/) |
| Instance recovery | SMON tự chạy khi startup sau crash hoặc `SHUTDOWN ABORT`: roll forward bằng online redo, rồi rollback transaction chưa commit bằng undo. | [Khái niệm backup & recovery](/lessons/ocp/01-backup-recovery-khai-niem/) |
| Interconnect | Mạng riêng tốc độ cao giữa các node RAC, dùng cho heartbeat và Cache Fusion. | [RAC](/architectures/rac/) |

## J

| Thuật ngữ | Định nghĩa | Xem thêm |
|---|---|---|
| Java pool | Vùng SGA cho code Java và JVM chạy trong database. | [Kiến trúc Oracle](/lessons/oca/01-kien-truc/) |
| Job (Scheduler job) | Công việc định lịch tạo bằng `DBMS_SCHEDULER`, gồm program, schedule và các thuộc tính chạy. | [Resource Manager & Scheduler](/lessons/ocp/09-resource-manager-scheduler/) |
| Job queue process (CJQ0, Jnnn) | CJQ0 điều phối và các tiến trình Jnnn chạy job; số tối đa giới hạn bởi `JOB_QUEUE_PROCESSES`. | [Resource Manager & Scheduler](/lessons/ocp/09-resource-manager-scheduler/) |
| Join method | Cách optimizer nối hai nguồn dữ liệu: nested loops, hash join hoặc sort merge join. | [SQL tuning](/tuning/sql-tuning/) |

## K

| Thuật ngữ | Định nghĩa | Xem thêm |
|---|---|---|
| Keep pool | Buffer pool riêng (`DB_KEEP_CACHE_SIZE`) để giữ các object nhỏ hay dùng luôn nằm trong cache. | [Tham số bộ nhớ](/tuning/tham-so-bo-nho/) |
| KEEP (RMAN archival backup) | `BACKUP ... KEEP UNTIL TIME` hoặc `KEEP FOREVER` tạo backup lưu trữ, không bị retention policy coi là obsolete. | [RMAN backup & recovery](/commands/rman-backup-recovery/) |
| Keystore (TDE wallet) | Kho chứa master encryption key cho TDE; 19c cấu hình qua tham số `WALLET_ROOT` và `TDE_CONFIGURATION`. | [User, bảo mật, audit](/commands/user-bao-mat-audit/) |
| Kill session | `ALTER SYSTEM KILL SESSION 'sid,serial#' IMMEDIATE` chấm dứt session, rollback transaction đang dở của nó. | [Concurrency & lock](/lessons/oca/09-concurrency-lock/) |

## L

| Thuật ngữ | Định nghĩa | Xem thêm |
|---|---|---|
| Large pool | Vùng SGA tùy chọn cho buffer I/O của RMAN, UGA của shared server và message của parallel query. | [Tham số bộ nhớ](/tuning/tham-so-bo-nho/) |
| Latch | Cơ chế khóa nhẹ, giữ rất ngắn để bảo vệ cấu trúc bộ nhớ trong SGA; không xếp hàng như enqueue. | [Wait events](/tuning/wait-events/) |
| LGWR (Log Writer) | Ghi redo log buffer xuống online redo log khi commit, khi buffer đầy 1/3, mỗi 3 giây và trước khi DBWn ghi block. | [Kiến trúc Oracle](/lessons/oca/01-kien-truc/) |
| Library cache | Phần của shared pool chứa SQL, PL/SQL đã parse và execution plan để dùng lại. | [Kiến trúc Oracle](/lessons/oca/01-kien-truc/) |
| Listener | Tiến trình nhận kết nối mạng (mặc định cổng 1521) và chuyển tới service của database; cấu hình `listener.ora`, quản lý bằng `lsnrctl`. | [Oracle Net](/lessons/oca/04-oracle-net/) |
| Local undo | Chế độ mặc định từ 12.2 khi tạo CDB: mỗi PDB có undo tablespace riêng (`LOCAL_UNDO_ENABLED`). | [Multitenant](/lessons/ocp/06-multitenant/) |
| Lock | Cơ chế bảo vệ dữ liệu khi truy cập đồng thời: row lock (TX) và table lock (TM); người đọc không chặn người ghi. | [Concurrency & lock](/lessons/oca/09-concurrency-lock/) |
| Log switch | LGWR chuyển sang nhóm online redo log kế tiếp, kéo theo checkpoint và (ở ARCHIVELOG) việc archive nhóm cũ. | [Kiến trúc Oracle](/lessons/oca/01-kien-truc/) |

## M

| Thuật ngữ | Định nghĩa | Xem thêm |
|---|---|---|
| Media recovery | Khôi phục datafile từ backup rồi apply archived log và online redo để đưa về trạng thái mong muốn. | [Recovery](/lessons/ocp/04-recovery/) |
| MMON (Manageability Monitor) | Tiến trình chụp snapshot AWR và phát cảnh báo ngưỡng; MMNL hỗ trợ ghi dữ liệu ASH xuống đĩa. | [AWR, ASH, ADDM](/tuning/awr-ash-addm/) |
| Mount | Trạng thái instance đã đọc control file nhưng chưa mở datafile; dùng để bật ARCHIVELOG, đổi tên file, recovery cả database. | [Quản lý instance](/lessons/oca/03-quan-ly-instance/) |
| MRP (Managed Recovery Process) | Tiến trình MRP0 trên physical standby apply redo nhận từ primary. | [Data Guard](/architectures/data-guard/) |
| MTTR target | Tham số `FAST_START_MTTR_TARGET` (giây) đặt thời gian instance recovery mong muốn, điều khiển tần suất ghi checkpoint. | [Khái niệm backup & recovery](/lessons/ocp/01-backup-recovery-khai-niem/) |
| Multiplexing | Giữ nhiều bản sao giống nhau của control file hoặc member redo log trên các đĩa khác nhau để chống mất file. | [Khái niệm backup & recovery](/lessons/ocp/01-backup-recovery-khai-niem/) |
| Multitenant | Kiến trúc CDB/PDB; từ 19c được tạo tối đa 3 PDB người dùng mỗi CDB mà không cần license Multitenant. | [Multitenant CDB/PDB](/architectures/multitenant-cdb-pdb/) |

## N

| Thuật ngữ | Định nghĩa | Xem thêm |
|---|---|---|
| Naming method | Cách client phân giải tên kết nối: local naming (`tnsnames.ora`), Easy Connect (`host:port/service`) hoặc directory naming (LDAP); thứ tự đặt bằng `NAMES.DIRECTORY_PATH` trong `sqlnet.ora`. | [Oracle Net](/lessons/oca/04-oracle-net/) |
| NOARCHIVELOG mode | Chế độ mặc định khi tạo DB: redo đầy bị ghi đè mà không archive, chỉ backup nhất quán được khi DB đã shutdown sạch và ở MOUNT, restore chỉ về được lần backup gần nhất. | [Khái niệm backup & recovery](/lessons/ocp/01-backup-recovery-khai-niem/) |
| NOLOGGING | Thuộc tính cho thao tác direct-path (CTAS, `INSERT /*+ APPEND */`, tạo index) sinh tối thiểu redo; block đó không recover được từ archived log, nên Data Guard bật `FORCE LOGGING`. | [Data Guard](/architectures/data-guard/) |
| NOMOUNT | Trạng thái instance đã đọc parameter file, cấp SGA và chạy background process nhưng chưa mở control file; dùng để tạo DB hoặc restore control file. | [Quản lý instance](/lessons/oca/03-quan-ly-instance/) |
| Non-CDB | Database kiến trúc truyền thống không multitenant; deprecated từ 12.1.0.2 và bị desupport từ 21c. | [Multitenant CDB/PDB](/architectures/multitenant-cdb-pdb/) |

## O

| Thuật ngữ | Định nghĩa | Xem thêm |
|---|---|---|
| Obsolete (RMAN) | Backup không còn cần theo retention policy, xóa bằng `DELETE OBSOLETE`; khác expired là backup mà `CROSSCHECK` không tìm thấy file. | [RMAN backup & recovery](/commands/rman-backup-recovery/) |
| OMF (Oracle Managed Files) | Đặt `DB_CREATE_FILE_DEST` (và `DB_CREATE_ONLINE_LOG_DEST_n`) để Oracle tự đặt tên, tạo và xóa datafile, tempfile, redo log, control file. | [Storage](/lessons/oca/06-storage/) |
| Optimizer (CBO) | Cost-based optimizer chọn execution plan có chi phí ước lượng thấp nhất dựa trên statistics; `OPTIMIZER_MODE` mặc định `ALL_ROWS`. | [SQL tuning](/tuning/sql-tuning/) |
| Optimizer statistics | Thống kê về bảng, cột, index (số row, NDV, histogram…) thu bằng `DBMS_STATS`; auto task gom trong maintenance window cho object stale (thay đổi trên 10%). | [SQL tuning](/lessons/ocp/08-sql-tuning/) |
| ORACLE_BASE | Thư mục gốc của cây cài đặt theo chuẩn OFA (vd `/u01/app/oracle`), chứa `diag`, `admin` và các Oracle home. | [Cài đặt & nâng cấp](/lessons/ocp/10-cai-dat-nang-cap/) |
| ORACLE_HOME | Thư mục chứa binary của một bản cài phần mềm Oracle, vd `$ORACLE_BASE/product/19.0.0/dbhome_1`. | [Cài đặt & nâng cấp](/lessons/ocp/10-cai-dat-nang-cap/) |
| ORACLE_SID | Biến môi trường chọn instance mà SQL*Plus, RMAN trên cùng máy sẽ kết nối tới qua bequeath (không qua listener). | [Quản lý instance](/lessons/oca/03-quan-ly-instance/) |
| Oracle Scheduler | Bộ lập lịch trong database (`DBMS_SCHEDULER`) gồm job, program, schedule, window, chain; thay thế `DBMS_JOB` cũ. | [Resource Manager & Scheduler](/lessons/ocp/09-resource-manager-scheduler/) |

## P

| Thuật ngữ | Định nghĩa | Xem thêm |
|---|---|---|
| Parameter file (PFILE) | File text `init<SID>.ora` chứa tham số khởi động instance, sửa bằng editor; tạo từ SPFILE bằng `CREATE PFILE FROM SPFILE`. | [Startup, shutdown, tham số](/commands/startup-shutdown-tham-so/) |
| Partitioning | Chia bảng hoặc index lớn thành partition (range, list, hash, interval…) để quản lý và partition pruning; là option tính license riêng của Enterprise Edition. | [SQL tuning](/tuning/sql-tuning/) |
| Password file | File `orapw<SID>` xác thực kết nối từ xa với quyền SYSDBA, SYSOPER, SYSBACKUP, SYSDG, SYSKM; tạo bằng `orapwd`. | [User & bảo mật](/lessons/oca/05-user-bao-mat/) |
| PDB (Pluggable Database) | Database có thể plug/unplug trong CDB, có dictionary, datafile và service riêng nhưng dùng chung instance; tạo từ PDB$SEED, clone hoặc plug-in. | [Multitenant](/lessons/ocp/06-multitenant/) |
| PGA (Program Global Area) | Vùng nhớ riêng của mỗi server/background process (sort area, hash area, session info); điều khiển bằng `PGA_AGGREGATE_TARGET` và trần cứng `PGA_AGGREGATE_LIMIT`. | [Tham số bộ nhớ](/tuning/tham-so-bo-nho/) |
| Physical standby | Bản sao giống từng block của primary, duy trì bằng Redo Apply (MRP0); mở read-only trong khi vẫn apply cần license Active Data Guard. | [Data Guard](/architectures/data-guard/) |
| PMON (Process Monitor) | Tiến trình giám sát process khác; từ 12c đăng ký service với listener chuyển sang LREG, việc dọn process chết do CLMN/CLnn làm dưới sự điều phối của PMON. | [Kiến trúc Oracle](/lessons/oca/01-kien-truc/) |
| Profile | Tập giới hạn tài nguyên và chính sách mật khẩu (`FAILED_LOGIN_ATTEMPTS`, `PASSWORD_LIFE_TIME`…) gán cho user; giới hạn tài nguyên chỉ áp dụng khi `RESOURCE_LIMIT=TRUE` (mặc định). | [User & bảo mật](/lessons/oca/05-user-bao-mat/) |

## Q

| Thuật ngữ | Định nghĩa | Xem thêm |
|---|---|---|
| Quarantine (SQL Quarantine) | Tính năng 19c tự cách ly execution plan đã bị Resource Manager hủy vì vượt ngưỡng, chặn chạy lại; chỉ có trên Exadata và Oracle Cloud. | [SQL tuning](/lessons/ocp/08-sql-tuning/) |
| Query rewrite | Optimizer tự viết lại truy vấn để đọc từ materialized view thay vì bảng gốc; cần `QUERY_REWRITE_ENABLED=TRUE` và MV có `ENABLE QUERY REWRITE`. | [SQL tuning](/tuning/sql-tuning/) |
| Quiesce | `ALTER SYSTEM QUIESCE RESTRICTED` chỉ cho session DBA hoạt động, session khác bị giữ lại tới khi `UNQUIESCE`; yêu cầu Resource Manager bật từ lúc startup. | [Startup, shutdown, tham số](/commands/startup-shutdown-tham-so/) |
| Quota | Hạn mức dung lượng user được dùng trên một tablespace (`ALTER USER ... QUOTA 100M ON users`); quyền `UNLIMITED TABLESPACE` bỏ qua mọi quota. | [User & bảo mật](/lessons/oca/05-user-bao-mat/) |

## R

| Thuật ngữ | Định nghĩa | Xem thêm |
|---|---|---|
| RAC (Real Application Clusters) | Nhiều instance trên nhiều node cùng mở một database trên shared storage, cho tính sẵn sàng cao và mở rộng ngang. | [RAC](/architectures/rac/) |
| Recovery catalog | Schema trong một database riêng lưu metadata RMAN lâu hơn control file (`CONTROL_FILE_RECORD_KEEP_TIME`); cần cho stored script và quản lý tập trung nhiều DB. | [Cấu hình RMAN](/lessons/ocp/02-cau-hinh-rman/) |
| Redo log (online redo log) | Các nhóm file LGWR ghi tuần hoàn mọi thay đổi (redo record); tối thiểu 2 nhóm, mỗi nhóm nên multiplex từ 2 member trở lên. | [Kiến trúc Oracle](/lessons/oca/01-kien-truc/) |
| RESETLOGS | `ALTER DATABASE OPEN RESETLOGS` sau incomplete recovery hoặc khi dùng control file backup; đặt lại log sequence về 1 và tạo incarnation mới. | [Recovery](/lessons/ocp/04-recovery/) |
| Resource Manager (DBRM) | Phân phối CPU, giới hạn session, parallel, thời gian chạy theo consumer group thông qua resource plan; bật bằng `RESOURCE_MANAGER_PLAN`. | [Resource Manager & Scheduler](/lessons/ocp/09-resource-manager-scheduler/) |
| Restore point | Tên gắn với một SCN để flashback hoặc recover về đó; normal restore point có thể bị đẩy khỏi control file, guaranteed thì không. | [Flashback](/lessons/ocp/05-flashback/) |
| RMAN (Recovery Manager) | Công cụ backup, restore, recovery chính thức của Oracle, đọc block ở mức database và lưu metadata trong control file hoặc recovery catalog. | [RMAN backup & recovery](/commands/rman-backup-recovery/) |
| Role | Tập quyền có tên để cấp gọn cho nhiều user (DBA, CONNECT, RESOURCE…); có thể là default role hoặc cần `SET ROLE`, kèm mật khẩu. | [User & bảo mật](/lessons/oca/05-user-bao-mat/) |

## S

| Thuật ngữ | Định nghĩa | Xem thêm |
|---|---|---|
| SCN (System Change Number) | Số tăng dần đánh dấu thời điểm commit, là "đồng hồ logic" cho read consistency, checkpoint và recovery; xem bằng `CURRENT_SCN` trong `V$DATABASE`. | [Khái niệm backup & recovery](/lessons/ocp/01-backup-recovery-khai-niem/) |
| Service | Tên logic client kết nối qua `SERVICE_NAME`, được LREG đăng ký với listener; tạo bằng `srvctl` hoặc `DBMS_SERVICE`, mỗi PDB có service mặc định trùng tên. | [Oracle Net](/lessons/oca/04-oracle-net/) |
| SGA (System Global Area) | Vùng nhớ dùng chung của instance gồm buffer cache, shared pool, redo log buffer, large/java/streams pool; đặt bằng `SGA_TARGET`, trần `SGA_MAX_SIZE`. | [Tham số bộ nhớ](/tuning/tham-so-bo-nho/) |
| Shared pool | Vùng SGA chứa library cache, data dictionary cache và result cache; quá nhỏ hoặc nhiều hard parse sẽ gây ORA-04031 và tranh chấp latch. | [Kiến trúc Oracle](/lessons/oca/01-kien-truc/) |
| SMON (System Monitor) | Tiến trình thực hiện instance recovery lúc startup, dọn temporary segment không dùng và gộp free space. | [Kiến trúc Oracle](/lessons/oca/01-kien-truc/) |
| SPFILE (Server parameter file) | File nhị phân `spfile<SID>.ora` lưu tham số bền vững, sửa bằng `ALTER SYSTEM SET ... SCOPE=MEMORY/SPFILE/BOTH`; startup tìm spfileSID → spfile → initSID. | [Startup, shutdown, tham số](/commands/startup-shutdown-tham-so/) |
| SQL Plan Baseline | Tập plan đã chấp nhận của SQL Plan Management; optimizer chỉ dùng plan accepted, plan mới phải được evolve mới được dùng. | [SQL tuning](/lessons/ocp/08-sql-tuning/) |
| SQL Profile | Bộ hệ số hiệu chỉnh ước lượng do SQL Tuning Advisor đề xuất, giúp optimizer chọn plan tốt hơn mà không sửa code; cần license Tuning Pack. | [SQL tuning](/tuning/sql-tuning/) |

## T

| Thuật ngữ | Định nghĩa | Xem thêm |
|---|---|---|
| Tablespace | Đơn vị lưu trữ logic chứa segment, gồm một hay nhiều datafile; DB luôn có SYSTEM, SYSAUX, undo và temporary tablespace. | [Storage](/lessons/oca/06-storage/) |
| TDE (Transparent Data Encryption) | Mã hóa cột hoặc cả tablespace trên đĩa, giải mã trong suốt với ứng dụng, key nằm trong keystore; thuộc option Advanced Security. | [User, bảo mật, audit](/commands/user-bao-mat-audit/) |
| Temporary tablespace (Temp) | Tablespace chứa temp segment cho sort, hash join, global temporary table; dùng tempfile, RMAN không backup tempfile. | [Storage](/lessons/oca/06-storage/) |
| tnsnames.ora | File local naming ở `$ORACLE_HOME/network/admin` (hoặc `TNS_ADMIN`) ánh xạ net service name sang connect descriptor (host, port, service). | [Oracle Net](/lessons/oca/04-oracle-net/) |
| Trace file | File do server/background process ghi vào thư mục trace của ADR khi gặp lỗi hoặc bật SQL trace (`DBMS_MONITOR`), định dạng lại bằng `tkprof`. | [SQL tuning](/tuning/sql-tuning/) |
| Transportable tablespace | Đặt tablespace READ ONLY, `expdp TRANSPORT_TABLESPACES` lấy metadata rồi copy datafile sang DB đích; khác endian thì `RMAN CONVERT`. | [Di chuyển dữ liệu](/lessons/oca/11-data-movement/) |

## U

| Thuật ngữ | Định nghĩa | Xem thêm |
|---|---|---|
| UGA (User Global Area) | Bộ nhớ trạng thái session; với dedicated server nằm trong PGA, với shared server nằm trong SGA (large pool). | [Kiến trúc Oracle](/lessons/oca/01-kien-truc/) |
| Undo tablespace | Tablespace lưu undo record (ảnh trước của dữ liệu) để rollback, read consistency và flashback; chỉ định bằng `UNDO_TABLESPACE` khi `UNDO_MANAGEMENT=AUTO`. | [Undo](/lessons/oca/08-undo/) |
| UNDO_RETENTION | Số giây (mặc định 900) Oracle cố giữ undo đã commit; `RETENTION GUARANTEE` bắt buộc giữ, đổi lại DML có thể lỗi khi hết chỗ. Thiếu undo gây ORA-01555. | [Undo](/lessons/oca/08-undo/) |
| Unified Auditing | Kiến trúc audit hợp nhất từ 12c: policy tạo bằng `CREATE AUDIT POLICY`, bản ghi ở schema AUDSYS, xem qua `UNIFIED_AUDIT_TRAIL`; 19c mặc định chạy mixed mode. | [Audit](/lessons/oca/10-audit/) |
| Unplug / Plug | `ALTER PLUGGABLE DATABASE ... UNPLUG INTO` ghi metadata ra file XML (hoặc `.pdb`), rồi `CREATE PLUGGABLE DATABASE ... USING` để cắm vào CDB khác. | [Multitenant](/lessons/ocp/06-multitenant/) |

## V

| Thuật ngữ | Định nghĩa | Xem thêm |
|---|---|---|
| V$ view (dynamic performance view) | View động phản ánh trạng thái instance theo thời gian thực (`V$SESSION`, `V$SQL`…), dựng trên bảng X$; dữ liệu mất khi restart. | [Công cụ quản trị](/lessons/oca/02-cong-cu-quan-tri/) |
| VALIDATE (RMAN) | `VALIDATE DATABASE` hoặc `BACKUP VALIDATE` kiểm tra block hỏng vật lý (thêm `CHECK LOGICAL` cho logic) mà không tạo backup; kết quả ở `V$DATABASE_BLOCK_CORRUPTION`. | [Thực hiện backup](/lessons/ocp/03-thuc-hien-backup/) |
| VIP (Virtual IP) | Địa chỉ IP ảo mỗi node RAC, chuyển sang node khác khi node chết để client nhận lỗi ngay thay vì chờ TCP timeout. | [RAC](/architectures/rac/) |
| VPD (Virtual Private Database) | Policy `DBMS_RLS` gắn hàm trả về predicate tự nối vào WHERE, giới hạn row từng user được thấy; tính năng của Enterprise Edition. | [User & bảo mật](/lessons/oca/05-user-bao-mat/) |

## W

| Thuật ngữ | Định nghĩa | Xem thêm |
|---|---|---|
| Wait class | Nhóm wait event cùng loại như User I/O, System I/O, Concurrency, Commit, Configuration, Idle; dùng để nhìn nhanh session đang tốn thời gian vào đâu. | [Wait events](/tuning/wait-events/) |
| Wait event | Sự kiện session phải chờ (vd `db file sequential read`, `log file sync`), ghi trong `V$SESSION_WAIT`, `V$SYSTEM_EVENT`; là điểm khởi đầu khi tuning. | [Wait events](/tuning/wait-events/) |
| Whole database backup | Backup toàn bộ datafile cùng control file (và tùy chọn archived log, SPFILE); có thể nhất quán (DB đóng) hoặc không nhất quán (DB đang mở). | [Thực hiện backup](/lessons/ocp/03-thuc-hien-backup/) |
| Window (Scheduler window) | Khoảng thời gian định sẵn kích hoạt một resource plan; maintenance window chạy các automated task như gom statistics, Segment Advisor, SQL Tuning Advisor. | [Resource Manager & Scheduler](/lessons/ocp/09-resource-manager-scheduler/) |

## X

| Thuật ngữ | Định nghĩa | Xem thêm |
|---|---|---|
| X$ table (fixed table) | Bảng nội bộ ánh xạ cấu trúc bộ nhớ của instance, nền của các view V$; chỉ SYS truy vấn trực tiếp được. | [Công cụ quản trị](/lessons/oca/02-cong-cu-quan-tri/) |
| XDB (Oracle XML DB) | Thành phần lưu trữ XML và cung cấp HTTP/HTTPS listener trong database; EM Express chạy dựa trên cổng XDB. | [Công cụ quản trị](/lessons/oca/02-cong-cu-quan-tri/) |
| XStream | API (XStream Out/In) truyền luồng thay đổi giữa Oracle Database và ứng dụng hoặc hệ thống khác; cần license GoldenGate. | [Di chuyển dữ liệu](/lessons/oca/11-data-movement/) |
| XTTS (Cross-platform Transportable Tablespace) | Chuyển tablespace giữa hai nền tảng (kể cả khác endian) kết hợp incremental backup để giảm downtime khi migrate. | [Di chuyển dữ liệu](/lessons/oca/11-data-movement/) |
