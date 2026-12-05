# C-LAB-21 · Lab 21 Oracle Scheduler (dba-educator)
- File: src/content/docs/labs/lab-21-scheduler.mdx (sidebar.order 21, link /lessons/ocp/09-resource-manager-scheduler/)
- Nội dung: user SCHED_LAB, job inline PLSQL_BLOCK + STORED_PROCEDURE, program+schedule+job (đổi schedule), lightweight job (PROG_1/MY_LWT_JOB), job class + consumer group, window + OPEN/CLOSE_WINDOW, RUN_JOB/STOP_JOB, job lỗi, 3 view theo dõi, email chỉ nêu API, dọn dẹp.
- Nguồn: lesson-21.txt + P21/prog_1.sql, my_lwt_job.sql (viết lại, thay EM bằng SQL*Plus, SYSTEM/HR bằng SCHED_LAB).
- Cần review: DEFAULT_PLAN có sẵn trong PDB; có cần GRANT_SWITCH_CONSUMER_GROUP cho job class không (đã thêm cho an toàn); output mẫu là minh họa.
