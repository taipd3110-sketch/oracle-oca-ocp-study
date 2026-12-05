# C-TUN-02 · Bộ nhớ và tham số khởi tạo (dba-educator)
- File: src/content/docs/tuning/tham-so-bo-nho.md (sidebar.order 2; link /lessons/ocp/07-performance-awr/, /tuning/phan-cung-he-dieu-hanh/, /tuning/sql-tuning/)
- Nội dung: SGA/PGA, AMM vs ASMM vs manual (AMM dùng /dev/shm nên loại trừ HugePages), giá trị khởi đầu cho ~20 tham số, quy trình advisor (V$SGA_TARGET_ADVICE, V$PGA_TARGET_ADVICE, V$SGA/MEMORY_RESIZE_OPS), bộ nhớ mức PDB, checklist, lỗi thường gặp.
- Độ dài: ~2.500 token theo wc ngoài code (tiếng Việt đếm theo âm tiết, nên dài hơn số từ thật một chút).
- Build: astro build Complete! (lần đầu lỗi ERR_MODULE_NOT_FOUND ở trang 01-kien-truc do build chạy song song, chạy lại thì sạch).
- Cần review: ngưỡng phần trăm của SGA_MIN_SIZE/PGA ở mức PDB (đã ghi "cần kiểm tra"); trang /tuning/phan-cung-he-dieu-hanh/ chưa tồn tại.
