# UI/UX: Design system và wireframe

Người dùng: DBA người Việt, học 1–3 giờ/ngày, chủ yếu trên laptop, đôi khi trên điện thoại. Mục tiêu giao diện: đọc lâu không mỏi, biết ngay hôm nay học gì, luyện đề nhanh, thi thử giống phòng thi thật.

Nguồn: hướng dẫn của skill `ui-ux-pro-max` (checklist accessibility, touch target, reduced motion). Gợi ý tự động của skill (Claymorphism, font Baloo/Comic Neue, tông tím) **không dùng** vì hợp với trẻ em hơn người đi làm; giữ hướng Oracle đỏ trên nền trung tính, font mặc định của Starlight.

Code: toàn bộ token và style trong `src/styles/theme.css`.

## 1. Nguyên tắc

1. **Nội dung trước, trang trí sau.** Không ảnh nền, không hiệu ứng nặng. Màu nhấn chỉ cho hành động chính, tiến độ và focus.
2. **Một hành động chính trên mỗi màn.** Nút primary (đỏ, hoặc xanh navy trong phòng thi) chỉ có một cái mỗi vùng.
3. **Không dùng mỗi màu để báo trạng thái.** Đúng/sai luôn đi kèm chữ ("Đáp án", "Bạn chọn", "Đúng", "Sai", "Đạt").
4. **Phòng thi tách khỏi theme site.** Thi mô phỏng dùng bảng màu sáng cố định giống Pearson VUE, không phụ thuộc chế độ sáng/tối.
5. **Bàn phím đi được mọi nơi.** Focus ring 3px luôn nhìn thấy, thứ tự Tab theo thứ tự đọc.
6. **Mobile dưới 640px:** một cột, nút cao 44px, nút chính rộng toàn màn.

## 2. Design tokens

### Màu (biến CSS)

| Token | Dark (mặc định) | Light | Dùng cho |
| --- | --- | --- | --- |
| `--sl-color-accent` | `#e0463a` | `#c0362c` | focus ring, thanh tiến độ, viền chọn |
| `--sl-color-accent-low` | `#3d1310` | `#ffe1dd` | nền đáp án đang chọn, mode đang chọn |
| `--sl-color-accent-high` | `#ffd2cc` | `#5c1510` | chữ accent |
| `--btn-primary-bg` | `#cf3d32` | `#c0362c` | nút chính (chữ trắng ≥ 4.7:1) |
| `--btn-danger-bg` | `#b42318` | `#b42318` | End Exam, xác nhận nguy hiểm |
| `--ok` / `--ok-bg` | `#2fb36a` | `#15803d` | đúng, đã xong, đạt |
| `--bad` / `--bad-bg` | `#f07070` | `#b42318` | sai, chưa đạt, hết giờ |
| `--warn` / `--warn-bg` | `#e5a823` | `#9a6700` | cờ đáng ngờ, gợi ý, gắn sao |
| `--card-bg` | gray-6 | `#fff` | nền card |
| `--surface-2` | black | gray-7 | nền input, khối giải thích |
| `--border` / `--border-strong` | gray-5 / gray-4 | gray-5 / gray-4 | viền |
| `--text-muted` | gray-2 | gray-3 | chữ phụ (≥ 4.5:1) |

Phòng thi (`.sim`, cố định): nền `#f4f5f7`, chữ `#1b1f24`, thanh đầu `#1d2b3a`, primary `#1d4f91`, chọn `#e8f0fb`, đánh dấu `#fff4d6`/`#8a5a00`, đã trả lời `#e7f5ec`/`#15803d`, danger `#b42318`.

### Chữ

- Font: mặc định của Starlight (system UI sans, mono cho code). Phòng thi: `system-ui, Segoe UI, Roboto, Arial`.
- Thang: 0.78 (badge) · 0.82–0.9 (phụ) · 1 (thân) · 1.0625 (đề câu hỏi, line-height 1.65, tối đa 75ch) · 1.35 (tiêu đề card) · 1.6 (verdict).
- Số đếm và đồng hồ dùng `font-variant-numeric: tabular-nums` để không nhảy.

### Khoảng cách, bo góc, đổ bóng, chuyển động

- Spacing: `--space-1..6` = 4, 8, 12, 16, 24, 32px.
- Radius: 6 (nhỏ), 8 (nút, input), 12 (card), 999 (pill). Phòng thi: 4px, vuông vức hơn.
- Shadow: `--shadow-1` (card), `--shadow-2` (nổi). Modal phòng thi có bóng lớn.
- Motion: 180ms `cubic-bezier(.2,.7,.3,1)` cho màu/viền; thanh tiến độ 300ms. Tắt hết khi `prefers-reduced-motion: reduce`.
- Touch target: `--tap: 44px`.

## 3. Component specs

| Component | Class | Spec |
| --- | --- | --- |
| Nút | `button`, `.primary`, `.danger`, `.link` | Cao ≥ 44px, padding 8×16, radius 8. Hover đổi viền accent; active dịch 1px; disabled opacity .5. Style chỉ áp trong island (`:where(.quiz-card, .sim, …)`) để không đụng nút của Starlight. |
| Hàng nút | `.btn-row` | flex wrap, gap 8px. |
| Card | `.quiz-card`, `.today-card`, `.sim-page` | Nền `--card-bg`, viền 1px, radius 12, padding 24 (16 trên mobile). |
| Badge | `.badge.ok/.bad/.warn` | Pill, chữ 0.78rem đậm, viền + nền nhạt cùng màu. |
| Thanh tiến độ | `.progress` | Cao 6px (roadmap 10px), track `--border`, fill accent; có `role="progressbar"` ở roadmap. |
| Vòng tiến độ | `.ring` | 104px (88 mobile), conic-gradient theo `--p`; `role="img"` + `aria-label`. |
| Code block | Starlight Expressive Code | Giữ mặc định, có nút copy. Giải thích câu hỏi dùng `<pre class="expl">` 0.875rem, cuộn tối đa 24rem. |
| Thẻ câu hỏi | `.quiz-card` | Thanh trên: "Câu N/M · chủ đề", nút sao 44×44, progress. Đề: 1.0625rem, pre-wrap. |
| Trạng thái đáp án | `.opt` | Vòng chữ cái + nội dung. Mặc định: viền. `.selected`: viền + nền accent-low, vòng đặc. `.correct`: xanh + badge "Đáp án". `.wrong`: đỏ + badge "Bạn chọn". |
| Giải thích | `.explain` | Nền surface-2; dòng đáp án có badge Đúng/Sai; cờ đáng ngờ trong hộp vàng. |
| Đồng hồ | `.timer`, `.sim-time` | Tabular-nums. Dưới 5 phút (luyện) / 10 phút (thi): đỏ đậm; trong phòng thi là pill đỏ chữ trắng. |
| Lưới review | `.grid`, `.sim-grid`, `.cell` | Ô 3rem, cao 44px. Đã trả lời: xanh; đánh dấu: vàng + ⚑; chưa trả lời: trắng + "·"; câu hiện tại: viền trong 2px. Có chú giải màu và `aria-label` đầy đủ cho từng ô. |
| Mark for Review | `.sim .mark` | Nút dạng checkbox 44px, khi bật nền vàng nhạt. |
| Modal End Exam | `.sim-modal` | Lớp phủ 55%, hộp trắng 30rem, tiêu đề + mô tả nối `aria-labelledby/describedby`; focus mặc định vào "Không". |

## 4. Wireframe

### Trang chủ: Hôm nay học gì

```
+------------------------------------------------------------+
| Oracle DBA Study      [ Tìm kiếm  Ctrl K ]        [Theme v] |
+------------------------------------------------------------+
|  Oracle DBA Study (hero)                                    |
|  [Bắt đầu lộ trình ->]   Luyện đề (cần đăng nhập)           |
|                                                             |
| |HÔM NAY HỌC GÌ                                    .----.   |
| |Ngày 4: Oracle Net Services                      / 3/30 \  |
| |Listener, tnsnames, EZConnect                    \ ngày /  |
| |[ Mở ngày 4 -> ]                                  '----'   |
|                                                             |
|  Học theo mục tiêu: [card] [card] [card] ...                |
+------------------------------------------------------------+
```

### Lộ trình

```
| Lộ trình 30 ngày                                            |
| [=========-----------------------------]  Đã xong 9/30 ngày |
| OCA: 1Z0-082                                                |
| +--------------------------------------------------------+ |
| |[x] Ngày 1: Kiến trúc Oracle Database   (Đã xong)       | |  <- viền trái xanh
| |    Instance, SGA/PGA, background process               | |
| |    (Bài học) (Lab) (Luyện câu hỏi)                      | |  <- chip 36px
| +--------------------------------------------------------+ |
| |[ ] Ngày 2: Công cụ quản trị                            | |  <- :target viền đỏ
```

### Bài học (Starlight)

```
| Sidebar        | # Ngày 3: Quản lý instance        | Trên trang |
| > Bài học OCA  | Mục tiêu · Lý thuyết · Lệnh mẫu   | - Mục tiêu |
|   Ngày 1       | ```sql  (copy)                    | - Lý thuyết|
|   Ngày 2       | :::note / :::caution              | - Lab      |
|   *Ngày 3*     | [<- Trước]            [Tiếp ->]   |            |
```

### Luyện tập: chọn đề và thẻ câu hỏi

```
+-- Mã thi [ [19c] 1Z0-082 · 201 câu      v ] --------------+
| [*Luyện tập*] [Thi mô phỏng] [Câu sai (3)] [Đánh dấu (5)]   |
| Chủ đề [ Tất cả chủ đề v ]   [ ] Bỏ qua câu đáng ngờ        |
| [ Bắt đầu ]                    Tiến độ đã đồng bộ           |
+-------------------------------------------------------------+

+-------------------------------------------------------------+
| Câu 12/201 · Instance & kiến trúc                    [ ☆ ] |
| [====------------------------------------------------]      |
| Which two statements are true about ...                     |
| Chọn 2 đáp án                                               |
| (A) option text ...                              [Đáp án]   |
| (B) option text ...                             [Bạn chọn]  |
| (C) option text ...                                         |
| +- Đáp án: A, D  [Bạn trả lời sai] ----------------------+  |
| | ⚠ Các nguồn dump cho đáp án khác nhau                  |  |
| | > Giải thích / tham khảo (AI)                          |  |
| +---------------------------------------------------------+  |
| [<- Trước]          [ Kiểm tra ]               [Tiếp ->]    |
+-------------------------------------------------------------+
```

### Thi mô phỏng (kiểu phòng thi)

```
+=============================================================+
| Oracle Database Administration I   Time Remaining: 1:29:59  Question 1 of 72 |
+=============================================================+
|                                         [x ⚑ Mark for Review] |
|  Which is the default column for sorting output ...          |
|  ( ) A. the first column in the first select ...             |
|  (o) B. the first varchar2 column ...         <- nền xanh nhạt |
|  ( ) C. ...                                                  |
+-------------------------------------------------------------+
| [« Previous]          [Review Screen]               [Next »] |
+-------------------------------------------------------------+

Review Screen
| 60 đã trả lời · 12 chưa trả lời · 4 đánh dấu                 |
| [Review All] [Review Marked] [Review Incomplete]             |
| ■ Đã trả lời  □ Chưa trả lời ·  ■ Đánh dấu ⚑                |
| [1 ⚑][2][3 ·][4] ...                                         |
| [Quay lại câu 1]                               [End Exam]    |
   +---------------- End Exam ----------------+
   | Kết thúc bài thi? Còn 12 câu chưa trả lời.|
   | [Không]  [Có, kết thúc]                   |
   +-------------------------------------------+
```

### Score Report

```
+-------------------------------------------------------------+
| Score Report                                                |
| +---------------------------------------------------------+ |
| | PASS   68% (49/72), cần 60%                             | |  <- xanh / đỏ
| +---------------------------------------------------------+ |
| Theo chủ đề (yếu nhất trước)                                |
| Chủ đề          Đúng    %                                   |
| Backup          3/8     [===-------] 38%                    |
| SQL             18/23   [========--] 78%                    |
| [Xem chi tiết từng câu]  [ Về màn hình chọn ]               |
+-------------------------------------------------------------+
```

### Đăng nhập

```
+--------------------------------------+
| Đăng nhập để luyện đề                |
| Phần luyện dump chỉ dành cho email...|
| Email                                |
| [ you@example.com                  ] |
| [ Gửi mã đăng nhập ]                 |
|--- bước 2 ---                        |
| Mã trong email                       |
| [ 1 2 3 4 5 6 ]  (chữ giãn, số lớn)  |
| [ Đăng nhập ]  [Đổi email]           |
| Đã gửi email... (role=status)        |
+--------------------------------------+
```

### Ghi chú mobile (< 640px)

- Today card: vòng tiến độ lên trên, nút "Mở ngày N" rộng toàn màn.
- Chọn chế độ: 4 nút xếp một cột; nút Bắt đầu rộng toàn màn.
- Thẻ câu hỏi: padding 16px, nút điều hướng chia đều.
- Phòng thi: thanh đầu xuống 2 dòng (tên đề cắt "…", dòng 2 là giờ + số câu); footer 3 nút chia đều; Mark for Review nằm trên đề, không float.
- Bảng điểm: bọc `.table-wrap` cuộn ngang nếu cần.

## 5. Checklist accessibility

- [x] Tương phản chữ ≥ 4.5:1 ở cả light và dark (đã tính cho ok/bad/warn/muted/nút primary). Focus ring và viền chọn ≥ 3:1.
- [x] Focus nhìn thấy: `:focus-visible` 3px cho nút, input, select; trong phòng thi viền focus bao cả nhãn đáp án (`:focus-within`).
- [x] Trạng thái không chỉ bằng màu: badge chữ cho đúng/sai/đạt, ký hiệu ⚑ và · ở lưới review.
- [x] Emoji trang trí có `aria-hidden`; nút sao có `aria-label`; vòng tiến độ `role="img"`.
- [x] Thông báo động có `role="status"`/`aria-live` (đồng bộ, lỗi tải, thông báo đăng nhập, log import, gợi ý số đáp án).
- [x] Modal End Exam: `role="dialog"`, `aria-modal`, tiêu đề + mô tả, focus đầu vào nút an toàn "Không".
- [x] Touch target 44px; chip lộ trình 36px nhưng cách nhau 6px.
- [x] `prefers-reduced-motion` tắt chuyển động.
- [ ] (Dev) Bẫy focus trong modal và trả focus về nút End Exam khi đóng.
- [ ] (Dev) Phím tắt phòng thi: N/P (câu sau/trước), M (mark), 1–5 hoặc A–E chọn đáp án.

Luồng bàn phím:
- Luyện tập: Tab → Mã thi → 4 nút chế độ → Chủ đề → checkbox → Bắt đầu. Trong câu: sao → các đáp án (Enter/Space chọn) → Kiểm tra → Tiếp.
- Thi: Mark for Review → nhóm radio/checkbox (mũi tên chuyển trong nhóm radio, Space chọn) → Previous → Review Screen → Next. Review: bộ lọc → ô câu (Enter vào câu) → Quay lại → End Exam → modal.
