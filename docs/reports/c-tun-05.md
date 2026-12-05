# C-TUN-05 · Wait events (dba-educator)
- File: src/content/docs/tuning/wait-events.md (sidebar.order 5; link /tuning/awr-ash-addm/, /commands/awr-ash-sql-tuning/, /labs/lab-monitor/, /tuning/tham-so-bo-nho/)
- Nội dung: wait class, idle/non-idle, V$SESSION (STATE, P1-P3), V$SYSTEM_EVENT, V$SESSION_WAIT_HISTORY, V$EVENT_HISTOGRAM; 21 nhóm event (ý nghĩa, nguyên nhân, chẩn đoán, khắc phục); bảng tra nhanh.
- Độ dài: ~2.700 âm tiết ngoài code (wc), ~1.900-2.100 từ thật. Build: astro build Complete!
- Cần review: wait class của từng PX Deq event; query FK thiếu index chỉ kiểm tra theo cột/vị trí; bug cursor: pin S ghi "cần kiểm tra MOS".
