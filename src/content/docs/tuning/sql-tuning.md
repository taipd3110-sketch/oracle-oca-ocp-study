---
title: SQL tuning
description: Cách đọc execution plan, dùng DBMS_XPLAN, quản lý optimizer statistics, chọn index, dùng hint có kiểm soát, SQL Tuning Advisor, SQL Plan Management và SQL Monitor trên Oracle 19c.
sidebar:
  order: 1
---

## Định nghĩa và khi nào dùng

**SQL tuning** là làm cho một câu SQL dùng ít tài nguyên hơn (logical read, CPU, I/O, thời gian) để trả về cùng kết quả. Thường là bước mang lại hiệu quả cao nhất vì phần lớn DB time đến từ vài câu SQL.

Khi nào: AWR/ASH cho thấy một vài `sql_id` chiếm phần lớn DB time; người dùng báo một chức năng chậm; plan của câu SQL đột ngột thay đổi.

## Cost-based optimizer (CBO) hoạt động thế nào

1. **Parse**: kiểm tra cú pháp, quyền, tìm cursor trong shared pool (soft parse). Không có thì **hard parse**.
2. **Optimizer**: biến đổi câu lệnh (query transformation: view merging, subquery unnesting, predicate pushing), ước lượng **cardinality** (số dòng) và **cost** cho từng cách truy cập, chọn plan rẻ nhất.
3. **Row source generator** tạo plan thực thi; **execution** chạy plan.

Ước lượng dựa trên **statistics** (số dòng, số block, số giá trị khác nhau, histogram, clustering factor). Sai cardinality là nguyên nhân số một của plan tệ.

## Đọc execution plan

```sql
SELECT /*+ GATHER_PLAN_STATISTICS */ c.name, SUM(o.amount)
FROM   app.orders o JOIN app.customers c ON c.id = o.customer_id
WHERE  o.order_date >= DATE '2026-11-01'
GROUP  BY c.name;

SELECT * FROM TABLE(DBMS_XPLAN.DISPLAY_CURSOR(NULL, NULL, 'ALLSTATS LAST'));
```

Output rút gọn:

```text
-----------------------------------------------------------------------------------------
| Id | Operation                     | Name          | Starts | E-Rows | A-Rows | Buffers |
-----------------------------------------------------------------------------------------
|  0 | SELECT STATEMENT              |               |      1 |        |    120 |   15890 |
|  1 |  HASH GROUP BY                |               |      1 |    100 |    120 |   15890 |
|* 2 |   HASH JOIN                   |               |      1 |   5000 |  48210 |   15890 |
|* 3 |    TABLE ACCESS BY INDEX ROWID| ORDERS        |      1 |   5000 |  48210 |   15120 |
|* 4 |     INDEX RANGE SCAN          | ORDERS_DT_IX  |      1 |   5000 |  48210 |     140 |
|  5 |    TABLE ACCESS FULL          | CUSTOMERS     |      1 |   2000 |   2000 |     770 |
-----------------------------------------------------------------------------------------
Predicate Information (identified by operation id):
   2 - access("C"."ID"="O"."CUSTOMER_ID")
   4 - access("O"."ORDER_DATE">=TO_DATE(' 2026-11-01 00:00:00', ...))
```

Cách đọc:
- **Thứ tự thực thi**: thao tác thụt sâu nhất chạy trước; trong cùng mức, trên trước dưới sau. Ở ví dụ: 4 → 3 → 5 → 2 → 1 → 0.
- **E-Rows vs A-Rows**: ước lượng 5.000 nhưng thực tế 48.210 dòng (lệch gần 10 lần). Lệch lớn → statistics cũ, thiếu histogram, cột tương quan, hoặc bind peeking.
- **Buffers**: logical read. 15.120 buffer cho bước 3 cho thấy truy cập bảng qua index tốn kém; với 48 nghìn dòng có thể full scan rẻ hơn.
- **Predicate Information**: `access` dùng để tìm (index), `filter` lọc sau khi đọc. Một filter có hàm trên cột (`TRUNC(order_date)`) làm mất khả năng dùng index thường.
- **Starts**: số lần thao tác chạy. Starts lớn ở nhánh trong của nested loop là dấu hiệu nested loop sai.

### Các định dạng DBMS_XPLAN hữu ích

| Hàm / format | Dùng khi |
| --- | --- |
| `DISPLAY` sau `EXPLAIN PLAN` | Xem plan dự kiến, chưa chạy (có thể khác plan thật do bind và kiểu dữ liệu) |
| `DISPLAY_CURSOR(sql_id, child, 'TYPICAL')` | Plan thật trong shared pool |
| `'ALLSTATS LAST'` | Số dòng, buffer, thời gian thật của lần chạy cuối (cần `GATHER_PLAN_STATISTICS` hoặc `statistics_level=ALL`) |
| `'+PEEKED_BINDS'`, `'+OUTLINE'`, `'+ADAPTIVE'` | Giá trị bind lúc hard parse, bộ hint tái tạo plan, phần adaptive plan |
| `DISPLAY_WORKLOAD_REPOSITORY(sql_id)` (trước đây `DISPLAY_AWR`) | Mọi plan lịch sử trong AWR |
| `DISPLAY_SQL_PLAN_BASELINE(sql_handle)` | Plan trong SPM |

## Phương thức truy cập và join

| Thao tác | Tốt khi | Dấu hiệu sai |
| --- | --- | --- |
| `TABLE ACCESS FULL` | Lấy phần lớn bảng, bảng nhỏ, multiblock read nhanh | Lấy vài dòng từ bảng lớn |
| `INDEX UNIQUE / RANGE SCAN` | Điều kiện chọn lọc cao (ít dòng) | Range scan trả rất nhiều dòng rồi truy cập bảng từng dòng |
| `INDEX FAST FULL SCAN` | Mọi cột cần có trong index | |
| `INDEX SKIP SCAN` | Cột đầu index có ít giá trị khác nhau | Thường là dấu hiệu thiếu index phù hợp |
| `NESTED LOOPS` | Tập ngoài nhỏ, tập trong có index | Tập ngoài lớn (Starts rất cao) |
| `HASH JOIN` | Hai tập lớn, điều kiện bằng | Thiếu PGA → tràn temp (`direct path write temp`) |
| `MERGE JOIN` | Dữ liệu đã sắp xếp, điều kiện không bằng | Sort lớn |

## Optimizer statistics

```sql
-- Mặc định 19c: job tự động trong maintenance window gather stats STALE (thay đổi > 10%)
SELECT client_name, status FROM dba_autotask_client WHERE client_name = 'auto optimizer stats collection';

EXEC DBMS_STATS.GATHER_TABLE_STATS('APP', 'ORDERS');   -- mặc định AUTO_SAMPLE_SIZE, histogram theo usage
SELECT table_name, num_rows, last_analyzed, stale_stats FROM dba_tab_statistics WHERE owner = 'APP';
```

Nguyên tắc:
- Để `estimate_percent` mặc định (`AUTO_SAMPLE_SIZE`): từ 11g thuật toán approximate NDV nhanh và chính xác gần 100%.
- Gather sau khi nạp dữ liệu lớn (ETL), trước khi chạy truy vấn. Bảng tạm/staging biến động: gather ngay trong job hoặc khóa stats đại diện.
- **Histogram** giúp với dữ liệu lệch (ví dụ 95% đơn hàng `status='DONE'`). 12c+ có frequency, top-frequency, hybrid histogram.
- **Extended statistics** cho cột tương quan (`city`, `country`) hoặc biểu thức (`UPPER(email)`):

```sql
SELECT DBMS_STATS.CREATE_EXTENDED_STATS('APP', 'CUSTOMERS', '(CITY, COUNTRY)') FROM dual;
EXEC DBMS_STATS.GATHER_TABLE_STATS('APP', 'CUSTOMERS', method_opt => 'FOR ALL COLUMNS SIZE AUTO');
```

- Bảng partition lớn: bật `INCREMENTAL` để global stats tính từ synopsis, không quét lại toàn bảng.
- 19c: **Real-time statistics** và **high-frequency automatic stats** chỉ có trên Exadata/Cloud.

## Index

| Loại | Khi dùng |
| --- | --- |
| B-tree | Mặc định, điều kiện chọn lọc, OLTP |
| Composite (nhiều cột) | Cột hay dùng với `=` đặt trước, cột range đặt sau; có thể phục vụ cả `ORDER BY` |
| Function-based | `WHERE UPPER(email) = :x` → index trên `UPPER(email)` |
| Bitmap | Data warehouse, cột ít giá trị, ít DML đồng thời (tránh trong OLTP vì lock) |
| Reverse key | Giảm tranh chấp block cuối index khi key tăng dần trong RAC; mất range scan |
| Invisible index | Thử index mà không ảnh hưởng plan hiện có (`optimizer_use_invisible_indexes`) |
| Partitioned (local/global) | Bảng partition lớn |

Kiểm tra index có được dùng không:

```sql
ALTER INDEX app.orders_status_ix MONITORING USAGE;
SELECT * FROM dba_object_usage WHERE index_name = 'ORDERS_STATUS_IX';
-- 12.2+: theo dõi tự động
SELECT name, total_access_count, last_used FROM dba_index_usage WHERE owner = 'APP';
```

Lỗi thường gặp khiến index không được dùng: hàm trên cột, chuyển đổi kiểu ngầm (`VARCHAR2` so với số), `LIKE '%abc'`, `!=`/`NOT IN`, `IS NULL` với B-tree một cột (NULL không được lưu), statistics sai.

## Hint: dùng có kiểm soát

Hint là chỉ thị cho optimizer. Nên dùng để **chẩn đoán** (thử xem plan khác có tốt hơn không) hoặc trong code khi hiểu rõ dữ liệu; để cố định plan lâu dài nên dùng SPM.

```sql
SELECT /*+ LEADING(c o) USE_NL(o) INDEX(o orders_cust_ix) */ ...
SELECT /*+ FULL(o) PARALLEL(o 4) */ ...
SELECT /*+ OPT_PARAM('optimizer_adaptive_plans' 'false') */ ...
SELECT /*+ NO_MERGE(v) */ ...
SELECT /*+ CARDINALITY(t 1000) */ ...     -- không có tài liệu chính thức, chỉ để thử
```

Hint sai cú pháp hoặc sai alias bị bỏ qua im lặng. 19c có **hint usage report** trong `DBMS_XPLAN` (format `+HINT_REPORT`) cho biết hint nào được dùng hay lỗi.

## Bind variable, cursor sharing và adaptive feature

- Dùng bind variable để tránh hard parse liên tục (wait `library cache`, CPU parse cao). `cursor_sharing = FORCE` chỉ là biện pháp tạm cho ứng dụng không sửa được.
- **Bind peeking**: optimizer nhìn giá trị bind ở lần hard parse đầu. **Adaptive cursor sharing** (11g+) tạo child cursor mới khi phát hiện giá trị bind khác cần plan khác (`IS_BIND_SENSITIVE`, `IS_BIND_AWARE` trong `V$SQL`).
- **Adaptive plans** (12c+): optimizer có thể chuyển từ nested loop sang hash join khi chạy. 12.2+ mặc định `optimizer_adaptive_plans = TRUE`, `optimizer_adaptive_statistics = FALSE`.

## SQL Tuning Advisor (Tuning Pack)

Phân tích một câu SQL và đề xuất: gather statistics, tạo index, viết lại SQL, chấp nhận **SQL profile** (bộ hint điều chỉnh ước lượng). Lệnh: [sổ tay](/commands/awr-ash-sql-tuning/#sql-tuning-advisor). SQL profile không cố định plan tuyệt đối; nó sửa ước lượng để optimizer chọn plan tốt hơn.

**SQL Access Advisor** đề xuất index, materialized view, partition cho một tập SQL (SQL Tuning Set).

## SQL Plan Management (SPM)

SPM đảm bảo một câu SQL chỉ dùng các plan đã được **chấp nhận** (accepted) trong **SQL plan baseline**. Plan mới được ghi vào lịch sử nhưng chỉ dùng sau khi được kiểm chứng (evolve) là tốt hơn. Có trong EE, không cần Tuning Pack (trừ một số tính năng auto evolve dùng SQL Tuning Advisor).

Quy trình thường dùng khi plan bị đổi xấu:
1. Tìm plan tốt trong cursor cache hoặc AWR (`DBA_HIST_SQLSTAT` theo `plan_hash_value`).
2. Nạp làm baseline `fixed` (`DBMS_SPM.LOAD_PLANS_FROM_CURSOR_CACHE` hoặc `LOAD_PLANS_FROM_AWR`).
3. Xác nhận câu SQL dùng baseline: cột `SQL_PLAN_BASELINE` trong `V$SQL`, hoặc dòng "SQL plan baseline ... used for this statement" trong `DISPLAY_CURSOR`.

Lệnh: [sổ tay SPM](/commands/awr-ash-sql-tuning/#sql-plan-management-spm).

## SQL Monitor (Tuning Pack)

Theo dõi thời gian thực câu SQL chạy lâu (trên 5 giây) hoặc chạy song song: từng bước plan đang xử lý bao nhiêu dòng, tốn bao nhiêu thời gian, wait gì. Là công cụ tốt nhất để tune câu batch và câu parallel. Báo cáo `DBMS_SQLTUNE.REPORT_SQL_MONITOR(type => 'ACTIVE')` hoặc trong EM Express.

## Quy trình tune một câu SQL

1. Lấy `sql_id`, plan thật và số liệu (`DISPLAY_CURSOR` với `ALLSTATS LAST`, hoặc SQL Monitor).
2. Tìm bước có A-Rows lệch E-Rows lớn nhất và bước tốn nhiều Buffers/thời gian nhất.
3. Kiểm tra statistics của các bảng/cột liên quan; gather lại nếu cũ, thêm histogram hoặc extended stats.
4. Kiểm tra predicate: hàm trên cột, chuyển đổi kiểu, OR phức tạp.
5. Xem index hiện có; cân nhắc index mới (thử bằng invisible index).
6. Thử plan khác bằng hint để chứng minh có plan tốt hơn.
7. Cố định bằng cách sửa SQL/thống kê; nếu không sửa được code, dùng SQL profile hoặc SPM baseline.
8. Đo lại và theo dõi trong AWR.

## Lỗi thường gặp

| Hiện tượng | Nguyên nhân hay gặp |
| --- | --- |
| Plan đổi đột ngột sau gather stats | Histogram mới, giá trị bind khác ở hard parse; dùng `DBMS_STATS.RESTORE_TABLE_STATS` tạm thời, rồi SPM |
| Câu chạy nhanh trên SQL Developer nhưng chậm từ ứng dụng | Khác bind/kiểu dữ liệu, khác NLS, khác optimizer environment (`V$SQL_SHARED_CURSOR`) |
| `ORA-01652` khi chạy | Hash join/sort lớn thiếu PGA, plan sai cardinality |
| Nhiều child cursor | Bind mismatch, khác NLS, adaptive cursor sharing (`V$SQL_SHARED_CURSOR` cho lý do) |

## Liên kết

- [Sổ tay AWR, ASH và SQL tuning](/commands/awr-ash-sql-tuning/)
- Bài học: [SQL tuning](/lessons/ocp/08-sql-tuning/)
- [SQL Tuning Guide 19c](https://docs.oracle.com/en/database/oracle/oracle-database/19/tgsql/)
