---
title: Tổng quan tuning
description: Phương pháp tuning Oracle 19c theo DB time, từ phần cứng, bộ nhớ, wait event tới từng câu SQL, và bản đồ các trang tuning.
sidebar:
  order: 0
---

Tuning không phải là đổi tham số theo cảm tính. Oracle khuyến nghị phương pháp dựa trên **DB time**: tổng thời gian các session user ở trong database (đang chạy CPU hoặc đang chờ wait event không idle). Giảm DB time cho đúng phần việc người dùng phàn nàn là mục tiêu.

## Phương pháp 6 bước

1. **Xác định vấn đề bằng số liệu từ người dùng**: chức năng nào, chậm bao nhiêu, từ khi nào, so với bình thường.
2. **Thu thập bằng chứng đúng khoảng thời gian**: AWR/ASH (Diagnostics Pack) hoặc Statspack, OS metric (`vmstat`, `iostat`, `sar`, OSWatcher).
3. **Tìm nơi tốn DB time nhiều nhất**: top wait event, top SQL, top session. Đọc theo thứ tự ở [AWR, ASH và ADDM](/tuning/awr-ash-addm/).
4. **Phân loại nguyên nhân**: SQL tệ (plan), thiếu tài nguyên (CPU, RAM, I/O), tranh chấp (lock, latch, gc), cấu hình (redo nhỏ, bộ nhớ thiếu).
5. **Thay đổi một thứ một lần**, có kế hoạch rollback.
6. **Đo lại** cùng khối lượng công việc và so sánh (AWR compare `awrddrpt.sql`).

## Lớp nào tác động lớn nhất

| Lớp | Ví dụ | Mức cải thiện thường gặp |
| --- | --- | --- |
| Thiết kế ứng dụng | Gọi SQL từng dòng trong vòng lặp, không dùng bind variable, commit mỗi dòng | Rất lớn (10-100 lần) |
| SQL và schema | Thiếu index, statistics cũ, plan sai, kiểu dữ liệu không khớp | Lớn (2-100 lần cho câu đó) |
| Cấu hình instance | SGA/PGA thiếu, redo log nhỏ, `processes` quá lớn | Trung bình |
| OS và phần cứng | Không dùng HugePages, I/O chậm, NUMA, mạng | Trung bình, có khi là nguyên nhân gốc |

## Các trang

| Trang | Nội dung |
| --- | --- |
| [SQL tuning](/tuning/sql-tuning/) | Execution plan, DBMS_XPLAN, statistics, index, hint, SQL Tuning Advisor, SPM, SQL Monitor |
| [Tham số bộ nhớ](/tuning/tham-so-bo-nho/) | SGA/PGA, AMM/ASMM, tham số khởi tạo quan trọng và giá trị khởi điểm |
| [Phần cứng và hệ điều hành](/tuning/phan-cung-he-dieu-hanh/) | CPU, RAM, HugePages, kernel, I/O, ASM/filesystem, NUMA, mạng |
| [AWR, ASH và ADDM](/tuning/awr-ash-addm/) | Đọc báo cáo AWR từng bước |
| [Wait events](/tuning/wait-events/) | Các wait event hàng đầu, nghĩa là gì, làm gì |

## Công cụ theo license

| Không cần pack | Diagnostics Pack | Tuning Pack (cần Diagnostics Pack) |
| --- | --- | --- |
| `V$` view, Statspack, `DBMS_XPLAN.DISPLAY_CURSOR`, SQL trace + tkprof, `DBMS_STATS`, SPM (EE) | AWR, ASH, ADDM, `DBA_HIST_*` | SQL Tuning Advisor, SQL Access Advisor, SQL Monitor, SQL Profile |

Lệnh cụ thể: [Sổ tay AWR, ASH và SQL tuning](/commands/awr-ash-sql-tuning/).

## Tham khảo

- [Database Performance Tuning Guide 19c](https://docs.oracle.com/en/database/oracle/oracle-database/19/tgdba/)
- [SQL Tuning Guide 19c](https://docs.oracle.com/en/database/oracle/oracle-database/19/tgsql/)
