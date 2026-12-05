---
title: Wait events thường gặp
description: Hiểu wait interface của Oracle 19c và chẩn đoán nhanh hơn 20 wait event phổ biến, từ I/O, commit, lock, latch đến RAC và parallel query.
sidebar:
  order: 5
---

## Định nghĩa và khi nào dùng

Mỗi khi một session không dùng CPU mà phải chờ thứ gì đó (đọc block từ đĩa, chờ lock, chờ LGWR ghi redo), Oracle ghi lại bằng một **wait event**. Thời gian phản hồi của một câu SQL xấp xỉ bằng `DB CPU + tổng thời gian wait non-idle`. Vì vậy, khi database chậm, câu hỏi đầu tiên luôn là: *session đang chờ cái gì, chờ bao lâu?*

Trang này dùng khi bạn đã thấy top wait trong AWR/ASH (xem [AWR, ASH và ADDM](/tuning/awr-ash-addm/)) hoặc đang nhìn `V$SESSION` lúc sự cố và cần biết event đó nghĩa là gì, kiểm tra gì đầu tiên.

## Wait interface cơ bản

### Wait class

Oracle 19c gom hơn 1.900 event vào khoảng 13 **wait class**: `User I/O`, `System I/O`, `Commit`, `Concurrency`, `Application`, `Configuration`, `Cluster`, `Network`, `Administrative`, `Scheduler`, `Queueing`, `Other`, `Idle`. Wait class giúp đọc nhanh: `Application` thường do code (lock hàng), `Configuration` do cấu hình (redo log nhỏ, log buffer), `Concurrency` do tranh chấp tài nguyên nội bộ (latch, mutex, buffer).

### Idle và non-idle

Event lớp `Idle` (ví dụ `SQL*Net message from client`, `rdbms ipc message`, `pmon timer`, `smon timer`, `PX Idle Wait`) nghĩa là process đang rảnh, chờ việc. Luôn loại bỏ lớp này khi phân tích. Một AWR có top event là `SQL*Net message from client` không có nghĩa là database chậm, mà là ứng dụng ít gửi lệnh.

### Xem session đang chờ: V$SESSION

Từ 10g, các cột của `V$SESSION_WAIT` có sẵn trong `V$SESSION`. Ba tham số `P1`, `P2`, `P3` có nghĩa khác nhau tuỳ event; `P1TEXT`, `P2TEXT`, `P3TEXT` cho biết ý nghĩa.

```sql title="Session non-idle đang chờ hoặc đang chạy CPU"
SELECT sid, serial#, username, sql_id, state, event, wait_class,
       p1text, p1, p2text, p2, p3text, p3,
       wait_time_micro/1000 AS wait_ms, blocking_session
FROM   v$session
WHERE  type = 'USER' AND wait_class <> 'Idle'
ORDER  BY wait_time_micro DESC;
```

Chú ý cột `STATE`: chỉ khi `STATE = 'WAITING'` thì `EVENT` là event đang chờ. Nếu `STATE` là `WAITED SHORT TIME` hoặc `WAITED KNOWN TIME`, session đang chạy CPU và `EVENT` chỉ là wait cuối cùng.

### Thống kê tích luỹ: V$SYSTEM_EVENT và V$SESSION_EVENT

```sql title="Top 10 wait non-idle từ lúc startup"
SELECT * FROM (
  SELECT event, wait_class, total_waits,
         ROUND(time_waited_micro/1e6) AS secs,
         ROUND(time_waited_micro/NULLIF(total_waits,0)/1000,2) AS avg_ms
  FROM   v$system_event
  WHERE  wait_class <> 'Idle'
  ORDER  BY time_waited_micro DESC)
WHERE ROWNUM <= 10;
```

Số tích luỹ từ startup che mất sự cố ngắn; để xem theo khoảng thời gian, dùng AWR hoặc `V$ACTIVE_SESSION_HISTORY` (cần Diagnostics Pack). `V$SESSION_EVENT` cho cùng thông tin nhưng theo từng session. `V$SESSION_WAIT_HISTORY` giữ **10 wait gần nhất** của mỗi session, hữu ích khi wait quá ngắn để bắt kịp trong `V$SESSION`. `V$EVENT_HISTOGRAM` cho phân bố thời gian (bao nhiêu wait < 1 ms, < 8 ms...), giúp phân biệt "trung bình cao do vài wait rất lâu" với "tất cả đều chậm".

## Nhóm I/O

### db file sequential read

**Ý nghĩa:** đọc **một block** vào buffer cache, thường qua index (range scan, unique scan) hoặc truy cập bảng theo ROWID. P1 = file#, P2 = block#, P3 = số block (thường 1).
**Nguyên nhân:** SQL dùng index kém chọn lọc, clustering factor cao, buffer cache nhỏ, storage chậm (avg > 10 ms trên đĩa quay, > 1-2 ms trên SSD là đáng ngờ).
**Chẩn đoán:** tìm SQL gây ra trong ASH, map P1/P2 ra object:

```sql
SELECT owner, segment_name, segment_type
FROM   dba_extents
WHERE  file_id = :p1 AND :p2 BETWEEN block_id AND block_id + blocks - 1;
```

**Khắc phục:** tune SQL (giảm số block cần đọc), cân nhắc index phủ (covering index), tăng buffer cache nếu advisor cho thấy giảm physical read rõ rệt, kiểm tra latency storage.

### db file scattered read

**Ý nghĩa:** đọc **nhiều block liên tiếp** vào buffer cache (full table scan, index fast full scan). P3 = số block mỗi lần đọc, tối đa theo `DB_FILE_MULTIBLOCK_READ_COUNT`.
**Nguyên nhân:** thiếu index, statistics sai khiến optimizer chọn full scan, bảng nhỏ-vừa bị quét lặp lại.
**Khắc phục:** xem execution plan, thêm index hoặc partition pruning, gather statistics. Full scan bảng lớn một lần cho báo cáo là bình thường.

### direct path read / direct path write (temp)

**Ý nghĩa:** đọc/ghi bỏ qua buffer cache, vào thẳng PGA. `direct path read` trên bảng thường xuất hiện khi serial full scan bảng lớn (từ 11g Oracle tự quyết định *serial direct read*) hoặc parallel query. `direct path read temp` / `direct path write temp` là sort, hash join tràn ra temp tablespace.
**Chẩn đoán:** với bản `temp`, xem `V$SQL_WORKAREA_ACTIVE` và `V$TEMPSEG_USAGE` để biết SQL nào đang dùng temp; xem `V$PGASTAT` (`over allocation count`).
**Khắc phục:** tăng `PGA_AGGREGATE_TARGET` theo `V$PGA_TARGET_ADVICE` (xem [Bộ nhớ và tham số](/tuning/tham-so-bo-nho/)), sửa SQL để sort/hash ít dữ liệu hơn, đặt temp trên storage nhanh.

## Nhóm redo và commit

### log file sync

**Ý nghĩa:** session đã `COMMIT` (hoặc `ROLLBACK`) và chờ LGWR xác nhận redo đã ghi xuống online redo log. Đây là wait người dùng cảm nhận trực tiếp.
**Nguyên nhân:** ứng dụng commit quá thường xuyên (commit trong vòng lặp từng dòng), LGWR ghi chậm, CPU quá tải khiến LGWR không được lập lịch kịp.
**Chẩn đoán:** so sánh avg `log file sync` với avg `log file parallel write`. Nếu hai số gần nhau, vấn đề là I/O của redo; nếu `log file sync` lớn hơn nhiều, nghi CPU hoặc số commit.

```sql
SELECT name, value FROM v$sysstat
WHERE  name IN ('user commits','user rollbacks','redo size');
```

**Khắc phục:** gom commit theo lô, đặt redo log trên storage độ trễ thấp và không chung đĩa với datafile/archivelog, giảm tải CPU. `COMMIT_WRITE = 'NOWAIT'` hay `BATCH` giảm wait nhưng có rủi ro mất transaction đã commit khi crash, chỉ dùng khi chấp nhận được.

### log file parallel write

**Ý nghĩa:** wait của chính **LGWR** khi ghi redo xuống các member của log group (lớp `System I/O`). Đây là thước đo latency thực của redo storage.
**Khắc phục:** storage nhanh hơn, tránh multiplex member lên đĩa chậm, giảm lượng redo sinh ra (NOLOGGING cho thao tác nạp lại được, tránh update thừa cột).

### log buffer space

**Ý nghĩa:** session muốn chép redo vào log buffer nhưng không còn chỗ.
**Nguyên nhân:** `LOG_BUFFER` nhỏ so với tốc độ sinh redo, hoặc LGWR ghi chậm nên buffer không được giải phóng kịp.
**Khắc phục:** tăng `LOG_BUFFER` (static, cần restart), cải thiện I/O redo. Thường đi cùng `log file parallel write` cao.

### log file switch (checkpoint incomplete) / (archiving needed)

**Ý nghĩa:** LGWR muốn chuyển sang log group tiếp theo nhưng chưa được. *Checkpoint incomplete*: DBWn chưa ghi xong các dirty block được bảo vệ bởi group đó. *Archiving needed*: ARCn chưa archive xong group đó (database ở ARCHIVELOG mode). Trong lúc này **mọi DML bị treo**.
**Chẩn đoán:** đếm số log switch theo giờ trong `V$LOG_HISTORY`; xem alert log có "Checkpoint not complete" hoặc "All online logs need archiving"; kiểm tra chỗ trống ở đích archive (`V$RECOVERY_FILE_DEST`).
**Khắc phục:** thêm group, tăng kích thước redo log (mục tiêu khoảng 3-4 switch/giờ lúc cao điểm), giải phóng FRA, thêm `LOG_ARCHIVE_MAX_PROCESSES` nếu archive chậm. Event `log file switch completion` cũng thuộc nhóm này.

## Nhóm buffer cache

### buffer busy waits

**Ý nghĩa:** session cần một block đang có trong buffer cache nhưng block đó đang bị session khác giữ ở chế độ không tương thích (thường là đang sửa). P1 = file#, P2 = block#, P3 = block class (data block, segment header, undo header...).
**Nguyên nhân:** nhiều session cùng insert vào cùng block (hot block), segment header tranh chấp ở tablespace không dùng ASSM.
**Chẩn đoán:** dùng P1/P2 để map object như ở trên; nhóm ASH theo `CURRENT_OBJ#` và `P3`.
**Khắc phục:** dùng ASSM (mặc định từ 10g với `SEGMENT SPACE MANAGEMENT AUTO`), hash partition bảng/index nóng, giảm số dòng mỗi block cho bảng tranh chấp cao (`PCTFREE` cao hơn) nếu cần.

### read by other session

**Ý nghĩa:** session cần block mà session khác **đang đọc từ đĩa** vào buffer cache; nó chờ thay vì đọc lần nữa. Từ 10g tách khỏi `buffer busy waits`.
**Nguyên nhân:** nhiều session chạy cùng một câu SQL đọc nhiều block cùng lúc.
**Khắc phục:** tune SQL đó để đọc ít block hơn; vấn đề gốc thường là I/O, không phải tranh chấp.

### free buffer waits

**Ý nghĩa:** server process tìm không ra buffer trống để đọc block mới vào, vì quá nhiều dirty buffer chưa được DBWn ghi.
**Khắc phục:** cải thiện tốc độ ghi datafile (storage, async I/O với `FILESYSTEMIO_OPTIONS = SETALL` trên file system), thêm `DB_WRITER_PROCESSES`, kiểm tra buffer cache có quá nhỏ không, giảm full scan không cần thiết.

## Nhóm enqueue (lock)

Enqueue là cơ chế khoá có hàng đợi. Trong 19c tên event có dạng `enq: <loại> - <lý do>`. Với TX/TM, P1 mã hoá loại lock và **mode** được yêu cầu: `MOD(p1, 65536)` cho ra mode.

### enq: TX - row lock contention

**Ý nghĩa:** session muốn sửa một dòng đang bị transaction khác khoá (mode 6). Mode 4 thường là chèn trùng khoá unique/primary key đang chờ transaction khác commit, hoặc thiếu ITL slot.
**Chẩn đoán:**

```sql
SELECT s.sid, s.username, s.sql_id, s.blocking_session,
       s.row_wait_obj#, o.object_name, s.seconds_in_wait
FROM   v$session s LEFT JOIN dba_objects o ON o.object_id = s.row_wait_obj#
WHERE  s.event = 'enq: TX - row lock contention';
```

**Khắc phục:** đây là vấn đề ứng dụng: transaction giữ khoá quá lâu, người dùng mở form rồi đi uống cà phê, `SELECT ... FOR UPDATE` không có `NOWAIT`/`SKIP LOCKED`. Kill session chặn chỉ là chữa cháy. Xem thêm [lab giám sát](/labs/lab-monitor/).

### enq: TX - index contention

**Ý nghĩa:** chờ trong lúc index block bị split. Hay gặp ở index trên cột tăng dần (sequence, timestamp) khi insert đồng thời cao: mọi session cùng chèn vào leaf block bên phải nhất.
**Khắc phục:** hash partition index, reverse key index (mất khả năng range scan), tăng cache sequence; từ 18c có **scalable sequence** (`CREATE SEQUENCE ... SCALE`) thêm tiền tố theo instance/session để phân tán insert.

### enq: TM - contention

**Ý nghĩa:** chờ table-level lock. Nguyên nhân kinh điển: **foreign key không có index**. Khi update khoá chính hoặc delete dòng ở bảng cha, Oracle phải khoá share bảng con (mode 4) nếu cột FK không được index, chặn mọi DML trên bảng con.
**Chẩn đoán:** tìm FK thiếu index:

```sql
SELECT c.owner, c.table_name, c.constraint_name, cc.column_name
FROM   dba_constraints c
JOIN   dba_cons_columns cc
       ON cc.owner = c.owner AND cc.constraint_name = c.constraint_name
WHERE  c.constraint_type = 'R' AND c.owner = 'APP'
AND NOT EXISTS (
       SELECT 1 FROM dba_ind_columns ic
       WHERE  ic.table_owner = c.owner AND ic.table_name = c.table_name
       AND    ic.column_name = cc.column_name
       AND    ic.column_position = cc.position);
```

**Khắc phục:** tạo index trên cột FK của bảng con. Câu trên kiểm tra đơn giản theo cột và vị trí; với FK nhiều cột hãy xác minh lại thủ công.

## Nhóm library cache, mutex và latch

### library cache lock / library cache pin

**Ý nghĩa:** chờ khoá đối tượng trong library cache. *Lock* bảo vệ việc truy cập handle của object; *pin* bảo vệ nội dung (khi thực thi hoặc compile). Hay xảy ra khi chạy DDL, compile package, gather statistics hoặc grant trên object đang được hàng loạt session sử dụng.
**Chẩn đoán:** `V$SESSION.BLOCKING_SESSION` thường chỉ ra session đang DDL/compile; ASH `BLOCKING_SESSION` cũng có.
**Khắc phục:** không compile/DDL trên object nóng giờ cao điểm; dùng Edition-Based Redefinition cho triển khai code online.

### cursor: pin S wait on X

**Ý nghĩa:** session muốn pin một cursor ở chế độ share (để thực thi) nhưng session khác đang giữ chế độ exclusive (thường đang hard parse cursor đó). Đây là wait dạng **mutex** (thay latch library cache từ 10gR2/11g).
**Nguyên nhân:** hard parse nhiều, child cursor nhiều (version count cao trong `V$SQLAREA.VERSION_COUNT`, lý do trong `V$SQL_SHARED_CURSOR`), shared pool thiếu.
**Khắc phục:** dùng bind variable, giảm nguyên nhân sinh child cursor, kiểm tra bug theo phiên bản (cần kiểm tra My Oracle Support với RU cụ thể).

### latch: shared pool

**Ý nghĩa:** tranh chấp latch khi cấp phát bộ nhớ trong shared pool. Gần như luôn do **hard parse** nhiều (SQL dùng literal) hoặc shared pool bị phân mảnh.
**Chẩn đoán:** `V$SYSSTAT` statistic `parse count (hard)` theo thời gian; tìm SQL giống nhau chỉ khác literal qua `V$SQL.FORCE_MATCHING_SIGNATURE`.
**Khắc phục:** bind variable; tạm thời `CURSOR_SHARING = FORCE` khi không sửa được code; tránh resize shared pool liên tục.

### latch: cache buffers chains

**Ý nghĩa:** tranh chấp latch bảo vệ danh sách hash buffer. Nguyên nhân là **hot block**: nhiều session đọc logical cùng một số block rất nhiều lần (nested loop trên index root, bảng tra cứu nhỏ).
**Chẩn đoán:** tìm SQL có `BUFFER_GETS` cao trong `V$SQL`; P1 là địa chỉ latch, có thể nối `V$LATCH_CHILDREN` với `X$BH` (cần quyền SYS) để tìm block.
**Khắc phục:** tune SQL giảm logical read, đổi plan (hash join thay nested loop), phân tán dữ liệu nóng.

### row cache lock

**Ý nghĩa:** chờ khoá trong data dictionary cache (row cache). P1 là cache id, map sang `V$ROWCACHE.CACHE#` để biết cache nào (`dc_sequences`, `dc_users`, `dc_objects`...).
**Nguyên nhân thường gặp:** sequence dùng `NOCACHE` hoặc cache quá nhỏ với insert cao (`dc_sequences`), DDL nhiều, tạo/xoá user liên tục.
**Khắc phục:** `ALTER SEQUENCE ... CACHE 1000` (hoặc lớn hơn), giảm DDL trong giờ cao điểm.

## Nhóm RAC (ngắn gọn)

Trong RAC, block được chuyển giữa các instance qua interconnect (Cache Fusion), sinh wait lớp `Cluster`.

- **gc cr request / gc current request**: chờ nhận block (bản consistent read hoặc bản current) từ instance khác. Thời gian cao gợi ý interconnect chậm, LMS quá tải hoặc instance giữ block phải ghi redo trước khi gửi.
- **gc buffer busy acquire / gc buffer busy release**: *acquire* là session chờ vì session khác **cùng instance** đã yêu cầu block đó từ instance khác; *release* là chờ trên instance đang giữ block, vì session cục bộ chưa nhả. Cả hai chỉ ra hot block giữa các node.

**Khắc phục:** kiểm tra interconnect (dedicated, MTU, latency trong AWR mục Interconnect), phân vùng ứng dụng theo node (service affinity), áp dụng cùng biện pháp với hot block và index contention ở trên.

## Nhóm Resource Manager và parallel

### resmgr:cpu quantum

**Ý nghĩa:** session đang bị **Resource Manager** giới hạn CPU, chờ đến lượt. Wait lớp `Scheduler`.
**Chẩn đoán:** `V$RSRC_CONSUMER_GROUP`, `V$RSRC_PLAN`; kiểm tra plan nào đang active (lưu ý maintenance window tự bật `DEFAULT_MAINTENANCE_PLAN`). Trong CDB, CDB resource plan và `CPU_COUNT` mức PDB cũng có thể gây wait này.
**Khắc phục:** điều chỉnh directive/plan nếu giới hạn không đúng ý; nếu CPU thật sự quá tải, đây là Resource Manager đang làm đúng việc.

### PX Deq waits

Nhiều event `PX Deq...` (ví dụ `PX Deq: Execute Reply`, `PX Deq: Table Q Normal`, `PX Deq Credit: send blkd`) là wait trao đổi message giữa query coordinator và PX server. Phần lớn được xếp lớp `Idle`; `PX Deq Credit: send blkd` nằm ở lớp `Other`. `PX Deq: Execute Reply` của coordinator chỉ phản ánh việc chờ slave làm xong.
**Cách xử lý:** đừng tune trực tiếp event PX Deq; hãy nhìn wait của các **PX server** (thường là `direct path read`, CPU). Kiểm tra degree of parallelism có hợp lý không, có skew dữ liệu giữa các slave không (`V$PQ_TQSTAT` ngay sau khi chạy, trong cùng session).

## Bảng tra nhanh

| Event | Kiểm tra đầu tiên |
| --- | --- |
| db file sequential read | SQL top theo physical read; latency storage; index kém chọn lọc |
| db file scattered read | Execution plan có full scan bất thường; statistics |
| direct path read/write temp | SQL tràn temp; `V$PGA_TARGET_ADVICE` |
| log file sync | Số commit/giây; so với avg `log file parallel write` |
| log file parallel write | Latency đĩa redo |
| log buffer space | `LOG_BUFFER`; tốc độ ghi của LGWR |
| log file switch (...) | Số switch/giờ, kích thước redo log, FRA đầy |
| buffer busy waits | Object nóng từ P1/P2, block class P3 |
| read by other session | SQL đọc nhiều block chạy đồng thời |
| free buffer waits | Tốc độ ghi của DBWn, async I/O |
| enq: TX - row lock contention | `BLOCKING_SESSION`, transaction giữ lâu |
| enq: TX - index contention | Index trên cột tăng dần, insert đồng thời |
| enq: TM - contention | Foreign key thiếu index |
| library cache lock/pin | DDL/compile đang chạy trên object nóng |
| cursor: pin S wait on X | Hard parse, version count cao |
| latch: shared pool | Hard parse do literal |
| latch: cache buffers chains | SQL có buffer gets cao, hot block |
| row cache lock | Sequence NOCACHE, DDL nhiều |
| gc buffer busy / gc cr request | Interconnect, hot block giữa các node |
| resmgr:cpu quantum | Resource plan đang active |
| PX Deq ... | Wait của PX server, DOP, skew |

## Liên kết

- [AWR, ASH và ADDM](/tuning/awr-ash-addm/): tìm top wait theo khoảng thời gian.
- [Sổ tay lệnh AWR, ASH, SQL tuning](/commands/awr-ash-sql-tuning/): các câu lệnh lấy báo cáo và truy vấn ASH.
- [Lab giám sát hằng ngày](/labs/lab-monitor/): thực hành tìm session chặn và wait hiện tại.
- Oracle Database 19c Reference, phụ lục "Oracle Wait Events" và Performance Tuning Guide: docs.oracle.com/en/database/oracle/oracle-database/19/
