# C-TUN-03 · Phần cứng và hệ điều hành (dba-educator)
- File: src/content/docs/tuning/phan-cung-he-dieu-hanh.md (sidebar.order 3; link /tuning/tham-so-bo-nho/, /architectures/asm-grid-infrastructure/, /tuning/sql-tuning/)
- Nội dung: sizing OLTP vs DW, preinstall RPM, kernel params, limits, HugePages 4 bước + THP + alert log, NUMA, swap, I/O (ASM/FS, SETALL, mq-deadline/none, multipath, ORION, CALIBRATE_IO), SDU/jumbo frames, công cụ OS, checklist, 10 lỗi thường gặp.
- Độ dài: ~2.550 âm tiết ngoài code (wc), ~1.900-2.100 từ thật. Build: astro build Complete!
- Cần review: memlock RPM (~90% RAM), RPM thêm numa=off/THP vào boot, shmmax/shmall RPM theo RAM — đã ghi "cần kiểm tra".
