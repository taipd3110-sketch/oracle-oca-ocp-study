---
name: oracle-lab
description: Format for turning Oracle 12c Admin Activity Guide practices and lab scripts into step-by-step Vietnamese labs adapted for 19c.
---
# Viết lab thực hành

Áp dụng cho `src/content/docs/labs/*.mdx`. Nguồn: Activity Guide (`raw/activity-guide/lesson-NN.txt`), script `raw/sources/12c_admin_labs/`, lời giải `raw/sources/12c_admin_solns/`.

## Quy tắc
- Viết lại bằng lời của mình, tiếng Việt; không sao chép nguyên văn đoạn dài của Activity Guide (bản quyền Oracle). Lệnh có thể giữ nguyên.
- Môi trường giả định: Oracle Linux 7/8, Oracle Database 19c, CDB `ORCLCDB` với PDB `ORCLPDB1`, user OS `oracle`. Ghi chú nơi Activity Guide 12c dùng tên khác (orcl, pdb1…).
- Mỗi bước phải có: lệnh, kết quả mong đợi (rút gọn), cách kiểm tra.
- Có bước dọn dẹp ở cuối để chạy lại được.
- Bước nguy hiểm (xóa file, shutdown abort) đặt trong `<Aside type="caution">`.

## Frontmatter và khung
```mdx
---
title: "Lab NN · Tên lab"
description: Làm gì, mất bao lâu.
sidebar:
  order: NN
---
import { Aside, Steps } from '@astrojs/starlight/components';

**Thời lượng:** ~45 phút · **Bài học:** [/lessons/oca/..](/lessons/oca/../) · **Chủ đề thi:** ...

## Mục tiêu
## Chuẩn bị
## Các bước
<Steps>
1. **Tên bước** …
</Steps>
## Kiểm tra kết quả
## Dọn dẹp
## Câu hỏi suy ngẫm
```
