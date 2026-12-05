# C-LAB-23 · Lab 23 Kiểm tra sức khỏe database hằng ngày (dba-educator)
- File: src/content/docs/labs/lab-monitor.mdx (sidebar.order 23), link tới /commands/monitor-hang-ngay/ thay vì lặp lại.
- Nội dung: A instance/PDB/alert log (V$DIAG_ALERT_EXT, ADRCI)/listener; B session, wait, blocking giả lập 2 session + kill an toàn; C top SQL V$SQLSTATS; D tablespace/temp/undo/FRA/archive theo giờ (ngưỡng 85/97); E RMAN, job lỗi, object invalid; bảng báo cáo sáng 14 dòng.
- Nguồn: raw/sources/1.Monitor DB_Daily.sql (đã bỏ user, host, sql_id nội bộ; user thử nghiệm LAB23).
- Cần review: output mẫu là minh họa; thông báo lỗi phía S1 sau kill (ORA-00028 hoặc ORA-03113) tùy client.
