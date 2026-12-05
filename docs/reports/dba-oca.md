# Báo cáo DBA-educator (OCA 1Z0-082), 2026-12-05

Files (src/content/docs/lessons/oca/), số từ xấp xỉ (tính theo khoảng trắng, không tính khối code / có code):
- index.md: trang tổng quan, thông tin đề thi (ghi "tham khảo, kiểm tra trên trang Oracle"), bảng 12 bài, ~500
- 01-kien-truc.mdx ~2.100/2.300 · 02-cong-cu-quan-tri.mdx ~1.500/1.700 · 03-quan-ly-instance.mdx ~1.400/1.700
- 04-oracle-net.mdx ~1.450/1.750 · 05-user-bao-mat.mdx ~1.750/2.000 · 06-storage.mdx ~1.350/1.650
- 07-quan-ly-khong-gian.mdx ~1.450/1.750 · 08-undo.mdx ~1.500/1.700 · 09-concurrency-lock.mdx ~1.550/1.800
- 10-audit.mdx ~1.500/1.800 · 11-data-movement.mdx ~1.750/2.100 · 12-sql-co-ban.mdx ~2.450/3.100
Mỗi bài theo đúng cấu trúc của skill oracle-lesson: 8 mục, 5 câu tự kiểm tra tự viết, liên kết lab/luyện thi/tài liệu 19c.
`npm run build` chạy thành công (67 trang). Một lần build bị lỗi ERR_MODULE_NOT_FOUND ở /roadmap/, có vẻ do nhiều agent build cùng lúc; chạy lại thì qua.

Những điểm cần chuyên gia xem lại:
1. index: số câu/thời gian/điểm đạt (72/90 phút/60%) lấy từ src/data/exams.ts; tên chứng chỉ và đề còn mở hay không cần kiểm tra trên Oracle University.
2. 01: LGWR ghi khi buffer đầy "1/3 hoặc có 1 MB"; giới hạn 3 user PDB không cần license từ 19c.
3. 02: `dbca -createDuplicateDB` có từ 18c hay 19c; SQLcl được đóng gói trong Oracle Home 19c.
4. 04: SERVICE_NAMES deprecated trong 19c chưa chắc chắn (đã ghi "cần kiểm tra"); cú pháp Easy Connect Plus.
5. 05: 19c đặt phần lớn tài khoản do Oracle cung cấp ở dạng schema-only; Privilege Analysis có trong EE không cần mua thêm (vấn đề license).
6. 07: danh sách giới hạn của shrink (function-based/domain/bitmap join index, LONG, cluster); ngưỡng cảnh báo 85/97% tính theo MAXSIZE.
7. 09: mode khóa trên bảng con khi FK không có index (S hay SSX, tùy phiên bản).
8. 10: thời điểm policy có hiệu lực (theo đối tượng: ngay lập tức; theo system: từ session sau); danh sách audit bắt buộc; queued-write deprecated từ 12.2.
9. 11: SQL*Loader direct path: vi phạm UNIQUE/PK làm index UNUSABLE chứ không loại hàng; 19c thêm INCLUDE+EXCLUDE và TTS_CLOSURE_CHECK.
10. 12: ngoại lệ của commit ngầm định khi DDL lỗi; giới hạn của bảng READ ONLY. Link lab đã đối chiếu: các trang lab-02..lab-16 đã có trong src/content/docs/labs/.
Không chép câu hỏi từ dump. Tài liệu trong raw/ chỉ được đọc để tham khảo thuật ngữ và đối chiếu với lab.
