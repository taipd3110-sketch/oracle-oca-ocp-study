---
title: AWR, ASH và ADDM
description: Tạo snapshot và baseline, xuất báo cáo AWR/ASH/ADDM, đọc báo cáo AWR theo thứ tự từng bước, truy vấn ASH theo khoảng thời gian và xử lý finding của ADDM trên Oracle 19c (kể cả AWR mức PDB).
sidebar:
  order: 4
---

## Định nghĩa và khi nào dùng

- **AWR** (Automatic Workload Repository): kho thống kê hiệu năng. Theo chu kỳ, background process MMON chụp **snapshot** các số liệu tích lũy (`V$SYSSTAT`, `V$SYSTEM_EVENT`, `V$SQLSTATS`, time model…) và lưu vào tablespace `SYSAUX`. Báo cáo AWR là **hiệu số giữa hai snapshot**.
- **ASH** (Active Session History): mỗi giây lấy mẫu mọi session **đang active** (đang chạy CPU hoặc chờ wait event không idle) vào buffer trong SGA, xem qua `V$ACTIVE_SESSION_HISTORY`. Cứ 10 mẫu giữ lại 1 (tức 10 giây một mẫu) ghi xuống đĩa thành `DBA_HIST_ACTIVE_SESS_HISTORY`.
- **ADDM** (Automatic Database Diagnostic Monitor): advisor tự chạy sau mỗi snapshot AWR, phân tích DB time giữa hai snapshot và đưa ra finding kèm khuyến nghị.

Dùng AWR để trả lời "trong khoảng thời gian này database tốn thời gian vào đâu", ASH để trả lời "ai, câu SQL nào, chờ gì, vào phút nào", ADDM để có bản tóm tắt tự động trước khi đào sâu. Phương pháp tổng thể theo DB time xem ở [Tổng quan tuning](/tuning/), bài học lý thuyết ở [Ngày OCP 07 · Performance và AWR](/lessons/ocp/07-performance-awr/).

## License: Diagnostics Pack và Statspack

AWR, ASH, ADDM, các view `DBA_HIST_*`, `V$ACTIVE_SESSION_HISTORY` và các script `awr*.sql`, `ashrpt.sql`, `addmrpt.sql` thuộc **Oracle Diagnostics Pack**, chỉ có trên Enterprise Edition và phải mua thêm license. MMON vẫn chụp snapshot dù bạn không có license; chính việc **truy vấn hoặc xuất báo cáo** mới là sử dụng tính năng.

Tham số `CONTROL_MANAGEMENT_PACK_ACCESS` (mặc định `DIAGNOSTIC+TUNING`) khai báo pack nào được dùng. Nếu không có license, đặt `NONE` để tránh vô tình dùng:

```sql title="Tắt Diagnostics và Tuning Pack khi không có license"
ALTER SYSTEM SET control_management_pack_access = 'NONE' SCOPE = BOTH;
```

Thay thế miễn phí là **Statspack** (có cả trên Standard Edition): cài bằng `@?/rdbms/admin/spcreate.sql`, chụp snapshot bằng `EXEC statspack.snap;` (lên lịch qua `spauto.sql` hoặc DBMS_SCHEDULER), xuất báo cáo bằng `@?/rdbms/admin/spreport.sql`. Báo cáo Statspack có bố cục gần giống AWR (Load Profile, Top 5 Timed Events, SQL ordered by…) nên phương pháp đọc bên dưới áp dụng được gần như nguyên vẹn; chỉ không có ASH và ADDM.

## Snapshot và baseline

### Interval và retention

Mặc định 19c: snapshot mỗi **60 phút**, giữ **8 ngày**. Với hệ thống production, nên giữ ít nhất một chu kỳ nghiệp vụ (thường 30-35 ngày để so sánh cuối tháng) và interval 15-30 phút để báo cáo đủ chi tiết. Đổi bằng `MODIFY_SNAPSHOT_SETTINGS` (đơn vị **phút**):

```sql title="Xem và đổi cấu hình snapshot"
SELECT snap_interval, retention, topnsql FROM dba_hist_wr_control;

BEGIN
  DBMS_WORKLOAD_REPOSITORY.MODIFY_SNAPSHOT_SETTINGS(
    retention => 35 * 24 * 60,   -- 35 ngày
    interval  => 30);            -- 30 phút
END;
/

-- Chụp snapshot thủ công trước và sau một bài test
EXEC DBMS_WORKLOAD_REPOSITORY.CREATE_SNAPSHOT;

SELECT snap_id, begin_interval_time, end_interval_time
FROM   dba_hist_snapshot
ORDER  BY snap_id DESC FETCH FIRST 10 ROWS ONLY;
```

Retention dài làm `SYSAUX` lớn lên; theo dõi bằng `@?/rdbms/admin/awrinfo.sql` hoặc `V$SYSAUX_OCCUPANTS` (occupant `SM/AWR`).

### Baseline

**Baseline** là một cặp snapshot được đánh dấu để không bị xóa khi hết retention, dùng làm mốc "lúc bình thường" để so sánh. Có sẵn baseline `SYSTEM_MOVING_WINDOW` (cửa sổ trượt bằng retention, dùng cho adaptive threshold).

```sql title="Tạo và xóa baseline"
BEGIN
  DBMS_WORKLOAD_REPOSITORY.CREATE_BASELINE(
    start_snap_id => 1200,
    end_snap_id   => 1204,
    baseline_name => 'PEAK_MONDAY_OK');
END;
/

SELECT baseline_name, start_snap_id, end_snap_id FROM dba_hist_baseline;

EXEC DBMS_WORKLOAD_REPOSITORY.DROP_BASELINE(baseline_name => 'PEAK_MONDAY_OK', cascade => FALSE);
```

Có thể tạo baseline định kỳ bằng `CREATE_BASELINE_TEMPLATE` (ví dụ tự giữ lại mỗi sáng thứ Hai 8h-10h).

### AWR ở mức CDB và PDB (19c)

Trong kiến trúc multitenant, snapshot mặc định được chụp ở **CDB root** và chứa số liệu của mọi container. Từ 12.2 (vẫn áp dụng trên 19c) có thể bật thêm snapshot riêng trong từng PDB:

```sql title="Bật AWR snapshot tự động trong một PDB"
ALTER SESSION SET CONTAINER = pdb1;
ALTER SYSTEM SET awr_pdb_autoflush_enabled = TRUE;

BEGIN
  DBMS_WORKLOAD_REPOSITORY.MODIFY_SNAPSHOT_SETTINGS(interval => 60);
END;
/
```

`AWR_PDB_AUTOFLUSH_ENABLED` mặc định `FALSE`. Bật nó ở PDB nào thì PDB đó có snapshot riêng; snapshot ở root vẫn tiếp tục. Khi chạy `awrrpt.sql` trong PDB, script hỏi nguồn dữ liệu: `AWR_ROOT` (dữ liệu của PDB lấy từ snapshot root) hay `AWR_PDB` (snapshot riêng của PDB). Các view tương ứng: `AWR_ROOT_SNAPSHOT`, `AWR_PDB_SNAPSHOT`, `AWR_CDB_SNAPSHOT`; trong PDB, `DBA_HIST_*` hiển thị dữ liệu của chính PDB đó. Báo cáo ở root cho thấy tổng thể instance (CPU, I/O, memory dùng chung); báo cáo PDB giúp chủ ứng dụng thấy phần của mình.

## Xuất báo cáo

Các script nằm ở `$ORACLE_HOME/rdbms/admin` (trong SQL*Plus gõ `?` thay cho `$ORACLE_HOME`). Script hỏi định dạng (`html` hoặc `text`), số ngày liệt kê snapshot, snap đầu, snap cuối và tên file.

| Script | Dùng khi |
| --- | --- |
| `awrrpt.sql` | Báo cáo AWR cho database/instance hiện tại |
| `awrrpti.sql` | Như trên nhưng chọn DBID và instance cụ thể (RAC, dữ liệu AWR import từ nơi khác) |
| `awrddrpt.sql` | So sánh hai khoảng thời gian (Compare Periods), ví dụ hôm nay chậm và tuần trước bình thường |
| `awrsqrpt.sql` | Báo cáo cho một `SQL_ID`: thống kê theo từng plan hash value và execution plan |
| `awrgrpt.sql` | Báo cáo toàn cluster RAC (global) |
| `ashrpt.sql` | Báo cáo ASH cho khoảng thời gian tính bằng phút, kể cả khoảng ngắn hơn một snapshot |
| `addmrpt.sql` | Báo cáo ADDM giữa hai snapshot |

```bash title="Ví dụ xuất báo cáo AWR dạng HTML"
cd /tmp
sqlplus / as sysdba
SQL> @?/rdbms/admin/awrrpt.sql
-- report_type: html, num_days: 1, begin_snap: 1530, end_snap: 1532, report_name: awr_1530_1532.html
```

Có thể gọi trực tiếp hàm `DBMS_WORKLOAD_REPOSITORY.AWR_REPORT_HTML(dbid, inst_num, bid, eid)` hoặc `ASH_REPORT_HTML` khi cần tự động hóa. Nguyên tắc chọn khoảng: **càng sát khoảng sự cố càng tốt**. Một báo cáo 24 giờ làm loãng sự cố 15 phút đến mức không thấy gì.

## Đọc báo cáo AWR từng bước

Đọc theo thứ tự dưới đây, mỗi bước trả lời một câu hỏi. Đừng bắt đầu từ Instance Efficiency.

### 1. Header: DB time so với Elapsed

Header ghi phiên bản, số CPU, RAM, thời gian snapshot, **Elapsed** (thời gian đồng hồ) và **DB Time**. Tính **Average Active Sessions (AAS)** = DB Time / Elapsed.

- AAS nhỏ hơn nhiều so với số CPU: database gần như rảnh; nếu người dùng vẫn kêu chậm, vấn đề có thể nằm ngoài database (mạng, application server) hoặc khoảng báo cáo chọn sai.
- AAS xấp xỉ hoặc vượt số CPU core: database đang bận thật, đọc tiếp để biết bận vì CPU hay vì chờ.

### 2. Load Profile

Cho biết khối lượng công việc trên giây và trên transaction: `DB Time(s)`, `DB CPU(s)`, `Redo size`, `Logical read (blocks)`, `Physical read (blocks)`, `User calls`, `Parses (SQL)`, `Hard parses (SQL)`, `Executes (SQL)`, `Transactions`. Giá trị tuyệt đối ít ý nghĩa; hãy so với báo cáo lúc bình thường (`awrddrpt.sql`). Dấu hiệu đáng chú ý: hard parse vài chục/giây trở lên (thiếu bind variable), logical read tăng vọt trong khi transaction không đổi (plan tệ đi), redo tăng bất thường (batch mới, thiếu `NOLOGGING` có chủ đích).

### 3. Instance Efficiency Percentages và vì sao hit ratio đánh lừa

Gồm `Buffer Hit %`, `Library Hit %`, `Soft Parse %`, `Execute to Parse %`, `Latch Hit %`, `% Non-Parse CPU`… Hit ratio **không** đo trải nghiệm người dùng. Một câu SQL đọc lặp 50 triệu block trong buffer cache cho Buffer Hit 99,9% nhưng vẫn ngốn CPU và chậm; ngược lại, một hệ DW quét bảng lớn bằng direct path read có Buffer Hit thấp mà vẫn khỏe. Chỉ dùng phần này để nhận dấu hiệu phụ: `Soft Parse %` thấp (dưới khoảng 90%) gợi ý hard parse nhiều; `Execute to Parse %` thấp gợi ý ứng dụng parse lại mỗi lần chạy.

### 4. Top 10 Foreground Events by Total Wait Time

Phần quan trọng nhất. Mỗi dòng có `Total Wait Time`, `Avg Wait`, `% DB time`, `Wait Class`. `DB CPU` cũng xuất hiện trong bảng này.

- Chỉ quan tâm event chiếm phần lớn DB time; event 2% không đáng tối ưu.
- Xem `Avg Wait`: `db file sequential read` 0,5 ms (flash) khác hẳn 20 ms (storage có vấn đề).
- Phân biệt "chờ nhiều lần vì SQL đọc quá nhiều" (sửa SQL) với "mỗi lần chờ quá lâu" (xem I/O, OS).

Ý nghĩa và cách xử lý từng event: [Wait events](/tuning/wait-events/).

### 5. Time Model Statistics

Chia DB time theo loại công việc: `sql execute elapsed time`, `DB CPU`, `parse time elapsed`, `hard parse elapsed time`, `PL/SQL execution elapsed time`, `connection management call elapsed time`… Các dòng chồng lên nhau nên tổng phần trăm vượt 100%. Nếu `parse time elapsed` chiếm 20-30% DB time, vấn đề là parse chứ không phải thực thi; nếu `connection management call` cao, ứng dụng mở/đóng kết nối liên tục (cần connection pool).

### 6. SQL ordered by…

Chọn bảng theo kết luận của bước 4:

| Top event / triệu chứng | Bảng SQL cần xem |
| --- | --- |
| Tổng thể chậm | SQL ordered by Elapsed Time |
| `DB CPU` cao | SQL ordered by CPU Time, SQL ordered by Gets |
| `db file sequential/scattered read`, `direct path read` | SQL ordered by User I/O Wait Time, SQL ordered by Reads |
| Hard parse nhiều | SQL ordered by Parse Calls, SQL ordered by Version Count |

Với mỗi `SQL_ID` đứng đầu: xem `Executions`, `Elapsed per Exec`, `%Total`. Một câu chạy 1 lần mất 40 phút và một câu chạy 2 triệu lần mỗi lần 1 ms là hai bài toán khác nhau (sửa plan và giảm số lần gọi). Tiếp theo chạy `awrsqrpt.sql` cho `SQL_ID` đó để thấy có bao nhiêu plan hash value và plan nào tệ. Cách sửa plan xem [SQL tuning](/tuning/sql-tuning/).

### 7. Segments by Logical Reads / Physical Reads

Cho biết object (bảng, index, partition) nào chịu tải. Khớp với SQL ở bước 6: nếu bảng `ORDERS` đứng đầu Physical Reads và câu SQL top đọc `ORDERS`, giả thuyết được củng cố. Các bảng `Segments by Row Lock Waits`, `Segments by ITL Waits`, `Segments by Buffer Busy Waits` hữu ích khi top event là tranh chấp.

### 8. IO Stats

`IOStat by Function summary` (ai đọc/ghi: Buffer Cache Reads, Direct Reads, LGWR, DBWR, RMAN…), `Tablespace IO Stats` và `File IO Stats` với `Av Rd(ms)`. Một datafile có thời gian đọc gấp nhiều lần các file khác gợi ý LUN/đĩa có vấn đề; đối chiếu `iostat` ở [Phần cứng và hệ điều hành](/tuning/phan-cung-he-dieu-hanh/).

### 9. Memory advisories

`Buffer Pool Advisory`, `PGA Memory Advisory`, `Shared Pool Advisory`, `SGA Target Advisory`. Đọc dòng có size factor 1.0 (hiện tại), rồi xem tăng bộ nhớ có giảm đáng kể physical read / DB time ước tính không. Nếu đường cong phẳng, thêm RAM không giúp gì. Chi tiết định cỡ: [Bộ nhớ và tham số khởi tạo](/tuning/tham-so-bo-nho/).

### 10. init.ora Parameters

Cuối báo cáo liệt kê tham số khác mặc định. Kiểm tra nhanh các giá trị lạ: `optimizer_*` bị đổi, `_` (underscore parameter) không rõ nguồn gốc, `cursor_sharing`, `sga_target`, `pga_aggregate_limit`. Khi so sánh hai giai đoạn, `awrddrpt.sql` chỉ ra tham số nào đã đổi.

## Ví dụ: một khoảng chậm giả định

Người dùng báo màn hình tra cứu đơn hàng chậm từ 9h đến 10h sáng thứ Ba. DBA chạy `awrrpt.sql` cho snapshot 9h00-10h00 (interval 30 phút, hai khoảng).

1. **Header**: Elapsed 60 phút, DB Time 410 phút, máy 8 core. AAS khoảng 6,8, cao gấp ba lần sáng thứ Ba tuần trước (khoảng 2,1). Database bận thật.
2. **Load Profile**: Transactions/giây gần như không đổi, nhưng Physical read tăng 9 lần và Logical read tăng 4 lần. Cùng khối lượng nghiệp vụ mà đọc nhiều hơn hẳn: nghi plan thay đổi.
3. **Top events**: `db file sequential read` 58% DB time, Avg Wait 6 ms (bình thường với storage này); `DB CPU` 27%. Thời gian mỗi lần đọc không xấu, số lần đọc tăng: không phải storage hỏng.
4. **SQL ordered by User I/O Wait Time**: một `SQL_ID` chiếm 64% DB time, 1.800 executions, mỗi lần khoảng 13 giây (tuần trước 0,2 giây).
5. **Segments by Physical Reads**: index `ORDERS_STATUS_IX` và bảng `ORDERS` đứng đầu.
6. **awrsqrpt.sql** cho `SQL_ID` đó: có hai plan hash value. Plan cũ dùng index trên `CUSTOMER_ID`; plan mới, xuất hiện từ sau job gather statistics đêm thứ Hai, dùng `ORDERS_STATUS_IX` và đọc hàng trăm nghìn row mỗi lần.
7. **ADDM** cho cùng khoảng có finding "Top SQL Statements" trỏ đúng `SQL_ID` này, khuyến nghị chạy SQL Tuning Advisor.

Xử lý: tạm thời nạp plan cũ từ AWR vào SQL Plan Baseline để cố định plan tốt, sau đó tìm nguyên nhân gốc (histogram trên cột `STATUS` sau khi dữ liệu lệch). Đo lại bằng AWR sáng thứ Tư và `awrddrpt.sql` so với thứ Ba. Thực hành tình huống tương tự ở [Lab 18 · Performance](/labs/lab-18-performance/).

## Truy vấn ASH

ASH cho phép khoanh vùng tới từng phút và từng session. Với `V$ACTIVE_SESSION_HISTORY` (mẫu 1 giây), `COUNT(*)` xấp xỉ số giây DB time; với `DBA_HIST_ACTIVE_SESS_HISTORY` (mẫu 10 giây), nhân `COUNT(*)` với 10.

```sql title="Top event trong 30 phút gần nhất (V$ASH)"
SELECT NVL(event, 'ON CPU') AS event, wait_class,
       COUNT(*) AS samples,
       ROUND(100 * RATIO_TO_REPORT(COUNT(*)) OVER (), 1) AS pct
FROM   v$active_session_history
WHERE  sample_time > SYSTIMESTAMP - INTERVAL '30' MINUTE
GROUP  BY NVL(event, 'ON CPU'), wait_class
ORDER  BY samples DESC FETCH FIRST 10 ROWS ONLY;
```

```sql title="Top SQL trong khoảng thời gian quá khứ (DBA_HIST)"
SELECT sql_id, sql_plan_hash_value,
       COUNT(*) * 10 AS est_db_time_s,
       SUM(CASE WHEN session_state = 'ON CPU' THEN 10 ELSE 0 END) AS cpu_s
FROM   dba_hist_active_sess_history
WHERE  sample_time BETWEEN TIMESTAMP '2026-12-01 09:00:00'
                       AND TIMESTAMP '2026-12-01 10:00:00'
AND    sql_id IS NOT NULL
GROUP  BY sql_id, sql_plan_hash_value
ORDER  BY est_db_time_s DESC FETCH FIRST 10 ROWS ONLY;
```

```sql title="Top session và session đang block (V$ASH)"
SELECT session_id, session_serial#, user_id, program, module,
       blocking_session, COUNT(*) AS samples
FROM   v$active_session_history
WHERE  sample_time BETWEEN SYSTIMESTAMP - INTERVAL '15' MINUTE AND SYSTIMESTAMP
GROUP  BY session_id, session_serial#, user_id, program, module, blocking_session
ORDER  BY samples DESC FETCH FIRST 10 ROWS ONLY;
```

```sql title="Phân bố theo phút để tìm đúng lúc bắt đầu chậm"
SELECT TRUNC(sample_time, 'MI') AS minute,
       COUNT(*) AS active_samples,
       ROUND(COUNT(*) / 60, 1) AS aas
FROM   v$active_session_history
WHERE  sample_time > SYSTIMESTAMP - INTERVAL '1' HOUR
GROUP  BY TRUNC(sample_time, 'MI')
ORDER  BY minute;
```

Các cột hữu ích khác: `CURRENT_OBJ#` (object đang chờ, nối với `DBA_OBJECTS.OBJECT_ID`), `SQL_EXEC_ID`, `TOP_LEVEL_SQL_ID` (câu gọi PL/SQL bên ngoài), `MACHINE`, `IN_HARD_PARSE`. Nhớ rằng `V$ACTIVE_SESSION_HISTORY` chỉ giữ được vài giờ (tùy kích thước buffer ASH); sự cố cũ hơn phải dùng `DBA_HIST_ACTIVE_SESS_HISTORY`.

## ADDM: finding và cách hành động

ADDM tự chạy sau mỗi snapshot. Mỗi **finding** có mức ảnh hưởng (phần trăm DB time), một hoặc nhiều **recommendation** (kèm lợi ích ước tính) và **rationale** (lý do). Xem bằng `addmrpt.sql` hoặc truy vấn:

```sql title="Finding ADDM gần nhất"
SELECT t.task_name, f.finding_name, f.type,
       f.impact_type, f.impact, f.message
FROM   dba_advisor_tasks t
JOIN   dba_advisor_findings f ON f.task_id = t.task_id
WHERE  t.advisor_name = 'ADDM'
AND    t.execution_end > SYSDATE - 1
ORDER  BY f.impact DESC;
```

Chạy ADDM cho khoảng tùy chọn bằng `DBMS_ADDM.ANALYZE_DB` rồi lấy báo cáo bằng `DBMS_ADDM.GET_REPORT`:

```sql title="ADDM thủ công cho snapshot 1530-1532"
VAR tname VARCHAR2(60)
BEGIN
  :tname := 'ADDM_1530_1532';
  DBMS_ADDM.ANALYZE_DB(:tname, 1530, 1532);
END;
/
SET LONG 1000000 PAGESIZE 0
SELECT DBMS_ADDM.GET_REPORT(:tname) FROM dual;
```

Cách hành động:

- **Top SQL Statements**: chạy SQL Tuning Advisor cho `SQL_ID` được nêu (cần Tuning Pack), hoặc tự phân tích plan.
- **Undersized SGA / PGA / buffer cache**: đối chiếu memory advisory trong AWR trước khi tăng; ADDM ước tính lợi ích dựa trên advisory đó.
- **Commits and Rollbacks** (`log file sync` cao): kiểm tra ứng dụng commit từng dòng, rồi tới tốc độ ghi của redo log.
- **Hard Parse**: tìm câu không dùng bind variable (cùng `FORCE_MATCHING_SIGNATURE` trong `V$SQL`).
- **Row Lock Waits**: tìm câu và ứng dụng giữ lock, thường là vấn đề thiết kế.
- Finding có impact nhỏ (vài phần trăm) thì ghi nhận, chưa cần làm.

ADDM chỉ thấy những gì có trong snapshot; nó không biết người dùng phàn nàn chức năng nào. Luôn đối chiếu với báo cáo AWR và ASH trước khi thay đổi.

## Checklist

| Bước | Việc cần làm | Đạt khi |
| --- | --- | --- |
| 1 | Kiểm tra license Diagnostics Pack, đặt `CONTROL_MANAGEMENT_PACK_ACCESS` đúng | Không dùng AWR/ASH khi không có license; nếu không có thì dùng Statspack |
| 2 | Đặt interval 15-30 phút, retention đủ chu kỳ nghiệp vụ | `DBA_HIST_WR_CONTROL` đúng giá trị mong muốn |
| 3 | Tạo baseline cho giai đoạn bình thường | Có ít nhất một baseline trong `DBA_HIST_BASELINE` |
| 4 | Multitenant: quyết định có bật `AWR_PDB_AUTOFLUSH_ENABLED` cho PDB quan trọng | PDB cần phân tích riêng có snapshot riêng |
| 5 | Chọn khoảng báo cáo sát sự cố | Báo cáo không quá dài so với thời gian chậm |
| 6 | Tính AAS = DB time / Elapsed, so với số CPU | Biết database bận hay rảnh |
| 7 | Xem Top 10 Foreground Events, `Avg Wait` | Xác định 1-2 event chiếm phần lớn DB time |
| 8 | Chọn bảng SQL ordered by… phù hợp, chạy `awrsqrpt.sql` | Có `SQL_ID` và plan hash value gây tải |
| 9 | Đối chiếu Segments, IO Stats, advisories, tham số | Giả thuyết được nhiều phần báo cáo xác nhận |
| 10 | Dùng ASH khoanh vùng phút, session, blocking | Biết thời điểm bắt đầu và nguồn phát sinh |
| 11 | Đọc ADDM, chỉ làm finding có impact lớn | Mỗi thay đổi có lý do từ số liệu |
| 12 | Đo lại và so sánh bằng `awrddrpt.sql` | DB time của chức năng bị phàn nàn giảm |

## Liên kết

- [Ngày OCP 07 · Performance và AWR](/lessons/ocp/07-performance-awr/)
- [Wait events](/tuning/wait-events/)
- [Lab 18 · Performance](/labs/lab-18-performance/)
- [Sổ tay AWR, ASH và SQL tuning](/commands/awr-ash-sql-tuning/)
- Oracle Database 19c Performance Tuning Guide: docs.oracle.com/en/database/oracle/oracle-database/19/tgdba/
