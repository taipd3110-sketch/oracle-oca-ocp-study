# C-LAB-19 · Lab 19 SQL tuning (dba-educator)
- File: src/content/docs/labs/lab-19-sql-tuning.mdx (sidebar.order 19, link /lessons/ocp/08-sql-tuning/)
- Nội dung: schema AST tự tạo (CUSTOMERS 50k, SALES 1M), câu SQL hint xấu, DISPLAY_CURSOR, DBMS_SQLTUNE create/execute/report, ACCEPT_SQL_PROFILE, biến thể Index Finding, so sánh V$SQL, DBMS_AUTO_SQLTUNE + DBMS_AUTO_TASK_ADMIN, dọn dẹp.
- Nguồn: lesson-19.txt + P19/ast_* (tóm tắt, không dán ast_wrkl11g.sh); bỏ tham số ẩn _enable_automatic_maintenance, thay EM bằng SQL*Plus.
- Build: astro build Complete!, không lỗi.
- Cần review: autotask SQL tuning chạy ở PDB hay CDB$ROOT trên 19c (đã ghi Aside hướng dẫn kiểm tra); output mẫu là minh họa rút gọn.
