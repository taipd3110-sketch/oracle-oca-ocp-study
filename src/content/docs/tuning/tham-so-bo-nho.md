---
title: Bộ nhớ và tham số khởi tạo
description: Cách chia SGA/PGA, chọn AMM hay ASMM, đặt giá trị khởi đầu hợp lý cho các tham số quan trọng và dùng advisor view để định cỡ bộ nhớ trên Oracle 19c, kể cả ở mức PDB.
sidebar:
  order: 2
---

## Định nghĩa và khi nào dùng

Instance Oracle gồm hai vùng bộ nhớ chính: **SGA** (System Global Area, dùng chung cho mọi process) và **PGA** (Program Global Area, riêng của từng server/background process). Định cỡ bộ nhớ là chọn kích thước hai vùng này và cách Oracle tự điều chỉnh chúng, cùng với một số tham số khởi tạo ảnh hưởng tới tài nguyên (process, cursor, I/O).

Khi nào cần xem lại: khi cài database mới, khi chuyển sang máy khác cấu hình, khi AWR cho thấy wait liên quan bộ nhớ (`db file sequential read` tăng vì buffer cache nhỏ, `library cache` / `shared pool` latch, `direct path read temp` / `write temp` vì PGA thiếu), hoặc khi gặp lỗi ORA-04031, ORA-04036, ORA-00845.

Quy tắc trước tiên: tham số bộ nhớ chỉ giải quyết được vấn đề cấu hình. Câu SQL đọc 10 triệu block mỗi lần chạy sẽ vẫn chậm dù SGA lớn gấp đôi; trường hợp đó xem [SQL tuning](/tuning/sql-tuning/).

## Thành phần SGA

| Thành phần | Tham số | Chứa gì | Auto-tune bởi ASMM |
| --- | --- | --- | --- |
| Database buffer cache (DEFAULT) | `DB_CACHE_SIZE` | Block dữ liệu đọc từ datafile | Có |
| KEEP / RECYCLE cache, cache nK | `DB_KEEP_CACHE_SIZE`, `DB_RECYCLE_CACHE_SIZE`, `DB_nK_CACHE_SIZE` | Buffer pool riêng, block size khác | Không (đặt tay) |
| Shared pool | `SHARED_POOL_SIZE` | Library cache (cursor, plan), data dictionary cache, result cache | Có |
| Large pool | `LARGE_POOL_SIZE` | UGA của shared server, buffer RMAN, message buffer của parallel execution | Có |
| Java pool | `JAVA_POOL_SIZE` | Code và dữ liệu Java trong JVM | Có |
| Streams pool | `STREAMS_POOL_SIZE` | Oracle Streams/GoldenGate integrated, Data Pump dùng AQ | Có |
| Redo log buffer | `LOG_BUFFER` | Redo entry trước khi LGWR ghi | Không (static) |
| In-Memory column store | `INMEMORY_SIZE` | Dữ liệu dạng cột cho Database In-Memory | Không |
| Fixed SGA | (không có) | Thông tin trạng thái nội bộ | Không |

SGA được cấp phát theo **granule** (đơn vị cấp phát; 4 MB nếu SGA ≤ 1 GB, 16 MB nếu SGA ≤ 8 GB, lớn hơn cho SGA lớn hơn). Xem granule thực tế ở `V$SGA_DYNAMIC_COMPONENTS.GRANULE_SIZE`.

## PGA

PGA chứa stack, thông tin session (UGA khi dùng dedicated server), private SQL area và **SQL work area** cho sort, hash join, bitmap merge. Phần work area là phần *tunable*: khi `PGA_AGGREGATE_TARGET` khác 0 (mặc định `WORKAREA_SIZE_POLICY = AUTO`), Oracle tự chia work area cho các câu SQL sao cho tổng PGA bám quanh target. Phần còn lại (PL/SQL collection, biến package lớn) là *untunable*, Oracle không thu nhỏ được.

Một thao tác sort/hash có ba chế độ: **optimal** (chạy hoàn toàn trong bộ nhớ), **one-pass** (ghi temp một lần), **multi-pass** (ghi temp nhiều lần, rất chậm). Mục tiêu là gần như toàn bộ optimal, multi-pass gần 0.

## AMM, ASMM và manual

| Chế độ | Tham số bật | Oracle tự chỉnh | Phù hợp |
| --- | --- | --- | --- |
| **AMM** (Automatic Memory Management) | `MEMORY_TARGET` (và `MEMORY_MAX_TARGET`) > 0 | Chuyển bộ nhớ qua lại giữa SGA và PGA, và giữa các pool trong SGA | Lab, máy nhỏ (< khoảng 4 GB cho Oracle), không dùng HugePages |
| **ASMM** (Automatic Shared Memory Management) | `SGA_TARGET` > 0, `MEMORY_TARGET` = 0 | Các pool trong SGA; PGA quản lý riêng bằng `PGA_AGGREGATE_TARGET` | Khuyến nghị cho production trên Linux |
| **Manual** | `SGA_TARGET` = 0, `MEMORY_TARGET` = 0 | Không tự chuyển giữa các pool | Hiếm khi cần; chỉ khi có lý do rõ ràng |

### Vì sao AMM không dùng được với HugePages trên Linux

Trên Linux, AMM cấp phát bộ nhớ dưới dạng các file trong `/dev/shm` (tmpfs) để có thể trả bộ nhớ về OS khi chuyển từ SGA sang PGA. HugePages (trang 2 MB, được ghim, không swap) lại được cấp qua cơ chế shared memory System V (`shmget`) và không thể trả lại từng phần như vậy. Vì vậy hai thứ loại trừ nhau: đặt `MEMORY_TARGET` thì SGA không dùng HugePages.

Hệ quả: với SGA vài chục GB, không có HugePages nghĩa là page table rất lớn (mỗi process map SGA bằng trang 4 KB), tốn RAM và CPU, dễ gây swap. Do đó production Linux nên dùng **ASMM + HugePages**. Lỗi ORA-00845 `MEMORY_TARGET not supported on this system` xuất hiện khi `/dev/shm` nhỏ hơn `MEMORY_TARGET`. Cấu hình HugePages ở OS xem [Phần cứng và hệ điều hành](/tuning/phan-cung-he-dieu-hanh/).

## Tham số quan trọng và giá trị khởi đầu

Giá trị dưới đây là điểm xuất phát cho một server **dành riêng cho một instance**, sau đó chỉnh theo advisor. Quy tắc kinh điển trong tài liệu Oracle: dành khoảng 80% RAM cho Oracle; OLTP chia khoảng 80% SGA / 20% PGA, DSS/data warehouse khoảng 50/50.

Ví dụ server 64 GB, OLTP: Oracle khoảng 50 GB, SGA 40 GB, PGA 10 GB.

### SGA_TARGET và SGA_MAX_SIZE

- `SGA_TARGET`: tổng SGA mà ASMM quản lý. Đổi động được trong giới hạn `SGA_MAX_SIZE`. Ví dụ trên: `40G`.
- `SGA_MAX_SIZE`: static, trần của SGA. Khi dùng HugePages, đặt bằng `SGA_TARGET`: phần chênh lệch vẫn chiếm HugePages mà không dùng tới.

### PGA_AGGREGATE_TARGET và PGA_AGGREGATE_LIMIT

- `PGA_AGGREGATE_TARGET`: mục tiêu, **không phải giới hạn cứng**. Mặc định là 10 MB hoặc 20% SGA, lấy giá trị lớn hơn. Ví dụ trên: `10G`.
- `PGA_AGGREGATE_LIMIT` (có từ 12.1): giới hạn cứng. Mặc định là giá trị lớn nhất trong 2 GB, 200% `PGA_AGGREGATE_TARGET` và 3 MB × `PROCESSES` (không vượt quá 120% RAM trừ SGA). Khi vượt, Oracle hủy call hoặc kết thúc các session dùng nhiều untunable PGA nhất (ORA-04036). Đặt `0` là tắt giới hạn; không khuyến nghị. Nên để mặc định hoặc khoảng 2 lần target, và đảm bảo SGA + LIMIT vẫn nhỏ hơn RAM.

### MEMORY_TARGET

Production Linux: `MEMORY_TARGET = 0` và `MEMORY_MAX_TARGET = 0` (mặc định khi không đặt). Lab nhỏ có thể dùng AMM cho tiện.

### Giá trị tối thiểu dưới ASMM

Khi `SGA_TARGET` > 0, nếu bạn đặt `DB_CACHE_SIZE`, `SHARED_POOL_SIZE`, `LARGE_POOL_SIZE`, `JAVA_POOL_SIZE`, `STREAMS_POOL_SIZE` thì giá trị đó trở thành **mức tối thiểu**; ASMM có thể tăng nhưng không giảm dưới mức đó. Đặt tối thiểu hợp lý giúp tránh việc ASMM bóp buffer cache để nuôi shared pool khi ứng dụng không dùng bind variable.

- `DB_CACHE_SIZE`: khoảng 40-50% `SGA_TARGET` cho OLTP (ví dụ `16G`).
- `SHARED_POOL_SIZE`: khoảng 10-15% SGA, tối thiểu vài GB cho ứng dụng nhiều SQL (ví dụ `4G`). ORA-04031 lặp lại thường là dấu hiệu thiếu bind variable chứ không chỉ do pool nhỏ.
- `LARGE_POOL_SIZE`: cần khi dùng shared server, RMAN với I/O slave, parallel execution. Vài trăm MB là đủ cho đa số.

### USE_LARGE_PAGES

Giá trị: `TRUE` (mặc định: dùng HugePages nếu có, thiếu thì dùng trang thường cho phần còn lại), `ONLY` (không đủ HugePages thì instance **không khởi động**), `FALSE`, `AUTO`, `AUTO_ONLY`. Khuyến nghị production: `ONLY`, để phát hiện ngay cấu hình HugePages sai thay vì chạy chậm âm thầm. Kiểm tra trong alert log đoạn "Large Pages Information" khi startup.

### INMEMORY_SIZE

Mặc định 0. Database In-Memory là option có phí; riêng từ 19.8 có chế độ Base Level (`INMEMORY_FORCE = BASE_LEVEL`) cho tối đa 16 GB không cần license. Vùng này nằm trong SGA nhưng ASMM không tự chỉnh, nên phải cộng thêm vào `SGA_TARGET`. Không bật nếu chưa có kế hoạch dùng.

### PROCESSES và SESSIONS

- `PROCESSES` (static): số OS process tối đa (cả background). Đặt theo nhu cầu thực tế cộng dư khoảng 20-30%, ví dụ `600`. Đặt quá lớn (5000 "cho chắc") làm tăng semaphore, tăng mặc định `PGA_AGGREGATE_LIMIT` và cho phép connection storm làm cạn RAM.
- `SESSIONS`: mặc định suy ra từ `PROCESSES` (công thức (1.5 × `PROCESSES`) + 22). Thường để mặc định.
- Theo dõi bằng `V$RESOURCE_LIMIT` (cột `MAX_UTILIZATION` so với `LIMIT_VALUE`). Nếu ứng dụng mở quá nhiều connection, giải pháp là connection pool phía ứng dụng chứ không phải tăng `PROCESSES` mãi.

### OPEN_CURSORS và SESSION_CACHED_CURSORS

- `OPEN_CURSORS`: số cursor mở tối đa mỗi session, mặc định 50. Giá trị 300-1000 phổ biến; chỉ là giới hạn, không cấp phát trước. Lỗi ORA-01000 thường do ứng dụng quên đóng cursor.
- `SESSION_CACHED_CURSORS`: số cursor được cache trong session để tránh cả soft parse lặp lại, mặc định 50. Thường đặt 100-300. Ở mức instance chỉ đổi được bằng `SCOPE=SPFILE` rồi restart; mức session dùng `ALTER SESSION`.

### CURSOR_SHARING: cẩn thận

Mặc định `EXACT`. `FORCE` thay literal bằng bind variable hệ thống, giảm hard parse cho ứng dụng viết tệ, nhưng có thể làm plan kém với dữ liệu lệch và khó chẩn đoán. Chỉ dùng như giải pháp tạm thời, tốt nhất ở mức session hoặc trigger logon cho đúng ứng dụng. `SIMILAR` đã deprecated, từ 12c không còn tác dụng như cũ.

### DB_FILE_MULTIBLOCK_READ_COUNT

**Không đặt.** Khi không đặt, Oracle tự chọn giá trị ứng với kích thước I/O lớn nhất hiệu quả của platform (thường 1 MB, tức 128 block 8 KB) cho thực thi, đồng thời costing dùng giá trị thấp hơn để không thiên vị full table scan. Đặt tay sẽ đổi luôn cách optimizer tính cost và có thể làm hàng loạt plan chuyển sang full scan.

### FILESYSTEMIO_OPTIONS

Chỉ có ý nghĩa khi datafile nằm trên filesystem (không phải ASM). Giá trị: `NONE`, `ASYNCH`, `DIRECTIO`, `SETALL`. Khuyến nghị `SETALL` (asynchronous I/O + direct I/O) trên Linux ext4/XFS. Lưu ý: direct I/O bỏ qua page cache của OS, nên trước đây "được" page cache bù cho buffer cache nhỏ thì sau khi đổi phải **tăng buffer cache** tương ứng, nếu không sẽ thấy đọc vật lý tăng.

### OPTIMIZER_*: để mặc định

`OPTIMIZER_MODE = ALL_ROWS`, `OPTIMIZER_INDEX_COST_ADJ = 100`, `OPTIMIZER_INDEX_CACHING = 0`, `OPTIMIZER_FEATURES_ENABLE` bằng phiên bản đang chạy, `OPTIMIZER_ADAPTIVE_PLANS = TRUE`, `OPTIMIZER_ADAPTIVE_STATISTICS = FALSE` (mặc định của 19c). Đổi các tham số này ở mức instance ảnh hưởng tới mọi câu SQL; vấn đề plan nên xử lý bằng statistics, SQL Plan Baseline hoặc SQL Profile cho từng câu. Sau upgrade, việc hạ `OPTIMIZER_FEATURES_ENABLE` chỉ nên là biện pháp tạm.

## Quy trình định cỡ bằng advisor

Các advisor view được cập nhật khi `STATISTICS_LEVEL` là `TYPICAL` (mặc định) hoặc `ALL`. Đọc chúng sau khi hệ thống đã chạy tải thật một thời gian.

1. Xem hiện trạng SGA và PGA:

```sql title="Hiện trạng bộ nhớ"
SELECT component, ROUND(current_size/1024/1024) cur_mb,
       ROUND(min_size/1024/1024) min_mb, ROUND(user_specified_size/1024/1024) user_mb
FROM   v$sga_dynamic_components
WHERE  current_size > 0;

SELECT name, ROUND(value/1024/1024) mb
FROM   v$pgastat
WHERE  name IN ('aggregate PGA target parameter','total PGA allocated',
                'maximum PGA allocated','over allocation count');
```

`over allocation count` > 0 nghĩa là target quá nhỏ so với nhu cầu tối thiểu, Oracle phải cấp vượt.

2. Hỏi advisor SGA: tìm điểm mà tăng thêm không còn giảm DB time đáng kể.

```sql title="V$SGA_TARGET_ADVICE"
SELECT sga_size, sga_size_factor, estd_db_time_factor, estd_physical_reads
FROM   v$sga_target_advice
ORDER  BY sga_size;
```

Đọc: dòng `sga_size_factor = 1` là hiện tại. Nếu ở factor 1.5 `estd_db_time_factor` giảm còn 0.8 thì tăng SGA đáng giá; nếu chỉ còn 0.99 thì không.

3. Hỏi advisor PGA:

```sql title="V$PGA_TARGET_ADVICE"
SELECT ROUND(pga_target_for_estimate/1024/1024) target_mb, pga_target_factor,
       estd_pga_cache_hit_percentage, estd_overalloc_count
FROM   v$pga_target_advice
ORDER  BY pga_target_for_estimate;
```

Chọn giá trị nhỏ nhất có `estd_overalloc_count = 0` và cache hit percentage không tăng đáng kể khi tăng tiếp. Nếu dùng AMM, xem thêm `V$MEMORY_TARGET_ADVICE`.

4. Kiểm tra ASMM/AMM có đang "giằng co" không:

```sql title="Lịch sử resize"
SELECT component, oper_type, oper_mode,
       ROUND(initial_size/1024/1024) init_mb, ROUND(final_size/1024/1024) final_mb,
       status, start_time
FROM   v$sga_resize_ops
ORDER  BY start_time DESC
FETCH FIRST 30 ROWS ONLY;
```

Với AMM dùng `V$MEMORY_RESIZE_OPS` (cùng cấu trúc cột). Nếu buffer cache và shared pool liên tục chuyển qua lại (GROW/SHRINK nhiều lần mỗi giờ), đặt mức tối thiểu cho `DB_CACHE_SIZE` và `SHARED_POOL_SIZE`, và tìm nguyên nhân hard parse.

5. Đổi một tham số, ghi lại, đo lại bằng AWR cùng tải. Phân tích AWR xem [Ngày 7 · Performance và AWR](/lessons/ocp/07-performance-awr/).

```sql title="Đổi tham số bộ nhớ"
ALTER SYSTEM SET sga_target = 40G SCOPE=BOTH;          -- trong giới hạn SGA_MAX_SIZE
ALTER SYSTEM SET pga_aggregate_target = 10G SCOPE=BOTH;
ALTER SYSTEM SET sga_max_size = 40G SCOPE=SPFILE;      -- static, cần restart
```

## Tham số bộ nhớ ở mức PDB (19c)

Từ 12.2 có thể đặt bộ nhớ cho từng PDB, giúp một PDB không chiếm hết buffer cache hay PGA của các PDB khác. Trong PDB đặt được: `SGA_TARGET`, `SGA_MIN_SIZE`, `DB_CACHE_SIZE`, `SHARED_POOL_SIZE`, `PGA_AGGREGATE_TARGET`, `PGA_AGGREGATE_LIMIT`, `INMEMORY_SIZE`.

```sql title="Giới hạn bộ nhớ cho một PDB"
ALTER SESSION SET CONTAINER = pdb1;
ALTER SYSTEM SET sga_target = 8G SCOPE=BOTH;
ALTER SYSTEM SET sga_min_size = 2G SCOPE=BOTH;
ALTER SYSTEM SET pga_aggregate_target = 2G SCOPE=BOTH;
ALTER SYSTEM SET pga_aggregate_limit = 4G SCOPE=BOTH;
```

Ý nghĩa: `SGA_TARGET` của PDB là **trần** SGA PDB đó được dùng; `SGA_MIN_SIZE` là phần **bảo đảm**. Điều kiện chính: CDB root dùng ASMM (`SGA_TARGET` > 0 ở root), giá trị ở PDB không vượt giá trị ở root, và `NONCDB_COMPATIBLE = FALSE`. Các ngưỡng phần trăm chi tiết (ví dụ tổng `SGA_MIN_SIZE` của các PDB so với SGA root) cần kiểm tra trong Multitenant Administrator's Guide 19c trước khi áp dụng.

Theo dõi mức dùng theo PDB:

```sql title="Bộ nhớ đang dùng theo PDB"
SELECT con_id, ROUND(sga_bytes/1024/1024) sga_mb, ROUND(pga_bytes/1024/1024) pga_mb,
       ROUND(buffer_cache_bytes/1024/1024) cache_mb, ROUND(shared_pool_bytes/1024/1024) sp_mb
FROM   v$rsrcpdbmetric;
```

## Checklist

| Mục | Khuyến nghị | Kiểm tra |
| --- | --- | --- |
| Chế độ quản lý | ASMM trên production Linux | `MEMORY_TARGET = 0`, `SGA_TARGET > 0` |
| HugePages | Bật, `USE_LARGE_PAGES = ONLY` | Alert log "Large Pages Information" |
| SGA_MAX_SIZE | Bằng `SGA_TARGET` khi dùng HugePages | `SHOW PARAMETER sga` |
| Tổng bộ nhớ | SGA + PGA_AGGREGATE_LIMIT < RAM, để lại phần cho OS | `free -g`, `V$SGAINFO` |
| PGA | Không over allocation, multi-pass ≈ 0 | `V$PGASTAT`, `V$PGA_TARGET_ADVICE` |
| Mức tối thiểu | Đặt `DB_CACHE_SIZE`, `SHARED_POOL_SIZE` hợp lý | `V$SGA_RESIZE_OPS` ít dao động |
| PROCESSES | Thực tế + 20-30% | `V$RESOURCE_LIMIT` |
| Cursor | `OPEN_CURSORS` 300-1000, `SESSION_CACHED_CURSORS` 100-300 | ORA-01000, parse trong AWR |
| CURSOR_SHARING | `EXACT` | `SHOW PARAMETER cursor_sharing` |
| I/O | Không đặt `DB_FILE_MULTIBLOCK_READ_COUNT`; `FILESYSTEMIO_OPTIONS = SETALL` nếu filesystem | `V$PARAMETER.ISDEFAULT` |
| Optimizer | Để mặc định | `V$PARAMETER` với `ISDEFAULT = 'FALSE'` |
| PDB | Đặt trần cho PDB "ồn ào" | `V$RSRCPDBMETRIC` |

Câu lệnh nhanh để liệt kê mọi tham số đã đổi khỏi mặc định:

```sql
SELECT name, value FROM v$parameter WHERE isdefault = 'FALSE' ORDER BY name;
```

## Lỗi thường gặp

- **Dùng AMM với SGA lớn trên Linux**: mất HugePages, page table phình to, hệ thống swap. Chuyển sang ASMM + HugePages.
- **ORA-00845 khi startup**: `/dev/shm` nhỏ hơn `MEMORY_TARGET`. Hoặc tăng kích thước tmpfs, hoặc (tốt hơn) bỏ AMM.
- **`SGA_MAX_SIZE` lớn hơn nhiều `SGA_TARGET` với HugePages**: lãng phí HugePages, hoặc instance không lên khi `USE_LARGE_PAGES = ONLY`.
- **Quên PGA khi tính RAM**: SGA 80% RAM cộng PGA thực tế làm hết bộ nhớ, OOM killer giết process. Luôn tính SGA + `PGA_AGGREGATE_LIMIT`.
- **Tăng shared pool để chữa ORA-04031** trong khi gốc rễ là literal SQL. Kiểm tra số câu SQL giống nhau chỉ khác literal (`V$SQL.FORCE_MATCHING_SIGNATURE`).
- **Đặt `CURSOR_SHARING = FORCE` toàn instance** rồi gặp plan tệ khó giải thích.
- **Đặt `DB_FILE_MULTIBLOCK_READ_COUNT` hoặc `OPTIMIZER_INDEX_COST_ADJ`** theo bài viết cũ, làm thay đổi plan hàng loạt.
- **Đổi `FILESYSTEMIO_OPTIONS = SETALL` nhưng giữ buffer cache cũ**: đọc vật lý tăng vọt vì mất page cache của OS.
- **`PROCESSES` quá lớn**: connection storm làm cạn RAM thay vì bị chặn sớm bằng ORA-00020.
- **Sửa nhiều tham số cùng lúc**: không biết thay đổi nào có tác dụng; luôn đổi một thứ và đo lại.

## Tài liệu tham khảo

- Database Performance Tuning Guide 19c, phần "Tuning Database Memory": docs.oracle.com/en/database/oracle/oracle-database/19/tgdba/
- Database Reference 19c (mô tả từng tham số): docs.oracle.com/en/database/oracle/oracle-database/19/refrn/
- Multitenant Administrator's Guide 19c, phần quản lý bộ nhớ PDB: docs.oracle.com/en/database/oracle/oracle-database/19/multi/
- Liên quan: [Ngày 7 · Performance và AWR](/lessons/ocp/07-performance-awr/), [Phần cứng và hệ điều hành](/tuning/phan-cung-he-dieu-hanh/), [SQL tuning](/tuning/sql-tuning/)
