# UX-03a: Demo giao diện kiểu khóa học, màu ocean blue

Yêu cầu của Tai: "Làm giao diện giống Udemy" và "màu ocean blue". Cách hiểu: lấy **bố cục kiểu nền tảng khóa học online** (trang khóa học, danh sách bài theo phần, màn học có sidebar nội dung, nút bài trước/bài tiếp). Thiết kế là của riêng site: không dùng tên, logo, font, hình minh họa hay mã màu của Udemy. Không có đánh giá sao, số học viên hay review giả.

- Demo bấm được: `/mnt/project-files/Project/ui-demo/course-ocean/index.html` (một file, CSS/JS inline, không gọi mạng). Mở trực tiếp bằng trình duyệt. Thêm `?theme=dark` để mở sẵn chế độ tối.
- Ảnh chụp: cùng thư mục, `*.png` (desktop 1440px, mobile 390px).
- Site thật **chưa đổi**. Việc áp vào site là UX-03b, chờ Tai duyệt.

## 1. Các màn trong demo

| # | Hash | Màn | Điểm chính |
| --- | --- | --- | --- |
| 1 | `#home` | Trang chủ | Hero gradient navy → ocean → teal, nút "Tiếp tục học", thẻ "Đang học" có tiến độ và bài kế tiếp. Lưới 6 khóa: 1Z0-082, 083, 071, 062, 061, 053, mỗi thẻ có số bài, số lab, số câu/thời gian thi, nhãn ("Đang học", "Học sau OCA", "Dùng chung bài OCA 19c", "Chủ yếu luyện đề"), thanh tiến độ. Bộ lọc 19c / SQL / 12c / 11g. Khối "Mỗi ngày học thế nào". |
| 2 | `#course` | Trang khóa học OCA | Header gradient với breadcrumb, tên khóa, số bài/lab/quiz/tổng giờ. Thẻ tiến độ (%, bài học x/12, lab x/10, quiz x/5) và nút "Tiếp tục học". Accordion 4 tuần, mỗi dòng: checkbox hoàn thành, icon bài học/lab/quiz, tên, thời lượng ước tính. Dòng đang học có viền trái. Cột phải: thông tin kỳ thi + lưu ý "chỉ để luyện tập". |
| 3 | `#player` | Màn học bài | Thanh trên tối (logo, tên khóa, vòng tiến độ, sáng/tối, về khóa học). Nội dung bài: chữ 17px, tối đa 75ch, code SQL có nút Sao chép, bảng so sánh, callout "Mẹo thi". "Đánh dấu hoàn thành", "Bài trước/Bài tiếp". Tab Tổng quan / Ghi chú (lưu localStorage) / Lệnh liên quan. Sidebar nội dung khóa ở bên phải: thu gọn được trên desktop, thành drawer trên mobile (nút danh sách, Esc hoặc bấm nền để đóng). |
| 4 | `#practice` | Luyện đề | Chip chế độ (Theo chủ đề, Ngẫu nhiên, Ôn câu sai, Câu gắn sao). Thẻ câu hỏi nhiều lựa chọn (chọn 2), nút Kiểm tra chỉ bật khi đủ số đáp án, trạng thái Đúng / Sai / Đáp án đúng bằng chữ + màu. Khung giải thích có badge **AI** và câu "Do AI soạn… Báo lỗi nếu thấy sai", link về bài học. Cột phải: thẻ bắt đầu thi mô phỏng (72 câu, 90 phút, 60%) và lưới trạng thái phiên luyện. |
| 5 | mọi màn | Sáng/tối | Nút mặt trăng/mặt trời ở header, nhớ lựa chọn, mặc định theo hệ điều hành. |

Thanh "Demo UX-03a" trên cùng chỉ để chuyển màn khi duyệt, không đưa vào site.

Ảnh: `home-desktop-light/dark`, `home-mobile-light`, `course-desktop-light`, `course-mobile-light`, `player-desktop-light/dark`, `player-desktop-collapsed-light`, `player-mobile-light/dark`, `player-mobile-drawer-dark`, `practice-desktop-light/dark`, `practice-mobile-light`.

## 2. Design tokens

### Màu: primitive

| Token | Hex | Ghi chú |
| --- | --- | --- |
| `--ocean-900` | `#0A2540` | navy đậm, đầu hero, thanh player |
| `--ocean-700` | `#0B4F8A` | giữa hero, chữ trên nền tint |
| `--ocean-600` | `#0B5FA5` | **primary** (sáng) |
| `--ocean-500` | `#1D74C4` | focus ring (sáng) |
| `--ocean-100` | `#E3F0FB` | tint nền chọn / đang học |
| `--ocean-50` | `#F4F8FC` | nền trang (sáng) |
| `--teal-700` | `#0E7490` | accent (lab, cuối gradient) |
| `--teal-400` | `#4FC3D6` | accent (tối) |

### Màu: semantic (đã đo tương phản WCAG)

| Token | Sáng | Tối | Tương phản |
| --- | --- | --- | --- |
| `--bg` | `#F4F8FC` | `#07131F` | |
| `--surface` / `--surface-2` | `#FFFFFF` / `#EEF4FA` | `#0E1F31` / `#132A42` | |
| `--ink` (chữ chính) | `#0B1F33` | `#E6F0F8` | 15.6:1 / 14.4:1 |
| `--muted` (chữ phụ) | `#4F6680` | `#93AAC1` | 5.9:1 trên surface, 5.4:1 trên surface-2 / 7.0:1, 6.1:1 |
| `--primary` + chữ trắng | `#0B5FA5` | `#1D6FB8` | 6.6:1 / 5.2:1 |
| `--primary-hover` | `#094E89` | `#185F9E` | 8.5:1 / 6.6:1 |
| `--link` | `#0B5FA5` | `#7CC0F5` | 6.6:1 / 8.5:1 |
| `--accent` | `#0E7490` | `#4FC3D6` | 5.4:1 / 8.0:1 |
| `--tint` / `--tint-ink` | `#E3F0FB` / `#0B4F8A` | `#12304D` / `#A9D4F7` | 7.3:1 / 8.6:1 |
| `--ok` | `#15803D` | `#46C37B` | 5.0:1 / 7.4:1 |
| `--bad` | `#B42318` | `#F28B82` | 6.6:1 / 7.0:1 |
| `--warn` (trên `--warn-bg`) | `#8A5A00` | `#E8B341` | 5.4:1 / 8.7:1 |
| `--border` / `--border-strong` | `#D6E2EE` / `#B5C8DB` | `#1E3A57` / `#2C5072` | viền trang trí |
| `--code-bg` / chữ code | `#0B1F33` / `#E6F0F8` (comment `#8FB3D1`) | `#050E18` | 14.5:1 / comment 7.6:1 |
| `--hero` | `linear-gradient(115deg, #0A2540, #0B4F8A 58%, #0E7490)` | tối hơn một bậc | chữ trắng ≥ 5.4:1 ở điểm nhạt nhất |

Không dùng mỗi màu để báo trạng thái: đúng/sai/đã xong luôn có chữ hoặc dấu tick đi kèm (giữ nguyên tắc của `docs/ui-ux.md`).

### Chữ

- Font: system UI (không tải font ngoài), mono: `ui-monospace, Menlo, Consolas`. Mã kỳ thi trên thẻ khóa học dùng mono đậm để nhận diện nhanh.
- Thang: `xs 12` · `sm 14` · `md 16` · `lg 18` · `xl 22` · `2xl 28` · `3xl 36` px. Nội dung bài và đề câu hỏi 17px, line-height 1.65–1.7, tối đa 75ch.
- Số đếm (%, x/12, câu 3/15) dùng `tabular-nums`.

### Khoảng cách, bo góc, bóng

- Spacing: 4 · 8 · 12 · 16 · 24 · 32 · 48 · 64 px (`--sp-1..8`).
- Radius: 6 (nút, input) · 10 (option, code, callout) · 14 (card) · 999 (chip, badge).
- Shadow: `--shadow-1` cho card, `--shadow-2` cho card nổi (hero card, drawer). Card khóa học nhấc 2px khi hover.
- Touch target ≥ 44px (nút, checkbox có vùng bấm 44px, tab 52px). Focus ring 3px `--focus`. Tắt chuyển động khi `prefers-reduced-motion`.
- Breakpoint: 1080 (ẩn nav chữ), 960 (một cột, sidebar thành drawer), 640 (mobile: nút rộng hết, ẩn ô tìm kiếm).

## 3. Danh sách component

| Component | Class trong demo | Ghi chú |
| --- | --- | --- |
| Nút | `.btn`, `.primary`, `.ghost`, `.light`, `.on-dark`, `.lg`, `.block` | Một nút primary mỗi vùng. |
| Chip lọc / chế độ | `.chip[aria-pressed]` | Lọc khóa học, chế độ luyện. |
| Badge | `.badge`, `.ok`, `.bad`, `.warn`, `.ai` | `.ai` là gradient ocean → teal, chữ trắng. |
| Thanh tiến độ | `.bar > i`, `.bar.thin` | Gradient primary → accent, `role="progressbar"`. |
| Vòng tiến độ | `.ring` (`--p`) | Trên thanh player. |
| Hero | `.hero`, `.continue-card` | Trang chủ. |
| Thẻ khóa học | `.course-card`, `.thumb.t1..t6`, `.motif` | Ảnh bìa vẽ bằng CSS gradient + SVG nét mảnh (database, sóng, lưới), không dùng ảnh. |
| Header khóa học | `.course-hero`, `.progress-card` | |
| Accordion nội dung | `.accordion`, `.acc-btn[aria-expanded]`, `.lesson-row`, `.type-ic.lab/.quiz`, `.check` | Dùng chung cho trang khóa học và sidebar player (`compact`). |
| Thanh player | `.player-top` | Luôn tối ở cả hai theme. |
| Sidebar / drawer | `.side`, `.reopen`, `.scrim` | |
| Bài học | `.article`, `.codeblock` (+ nút Sao chép), `.callout`, `.table-wrap` | |
| Footer bài học | `.lesson-actions` | Hoàn thành + Bài trước/Bài tiếp. |
| Tabs | `.tablist`, `.tab[role=tab]`, `.tabpanel` | Phím mũi tên trái/phải. |
| Câu hỏi | `.q-card`, `.opt.sel/.right/.wrong`, `.state`, `.verdict`, `.explain` | |
| Thẻ thi mô phỏng | `.sim-card`, `.qgrid` | |

## 4. Áp vào Starlight như thế nào

Site dùng Starlight 0.43 với `customCss: ['./src/styles/theme.css']`. Starlight mặc định **tối** ở `:root` và sáng ở `:root[data-theme='light']`, nên hai bộ token ở trên phải đổi chỗ khi chép vào (bộ tối vào `:root`, bộ sáng vào `[data-theme='light']`). Nút sáng/tối dùng `ThemeSelect` sẵn có của Starlight.

| Phần | Cách làm | Loại |
| --- | --- | --- |
| Bảng màu, chữ, bo góc | Map token: `--sl-color-accent-low/accent/high` ← tint / primary / tint-ink; `--sl-color-gray-1..7` và `--sl-color-black/white` ← dải navy; `--btn-primary-*`, `--card-bg`, `--ok/--bad/--warn` ← bảng trên. Bỏ tông đỏ hiện tại. | `theme.css` override |
| Header site | Restyle header Starlight (nền surface, bóng nhẹ, ô Search dạng pill). Logo: icon sóng/giọt nước tự vẽ qua `logo` trong config. | `theme.css` + SVG mới |
| Trang chủ: hero | Giữ `template: splash` + `hero` frontmatter, restyle `.hero` bằng gradient. Thẻ "Đang học" là `TodayCard` đổi markup trình bày. | `theme.css` + chỉnh JSX trình bày |
| Trang chủ: thẻ khóa học | Component mới `CourseCards.astro` (hoặc `.tsx` nếu cần tiến độ client), dữ liệu từ `src/data/exams.ts` + số bài/lab đếm từ content collection. Tiến độ đọc localStorage phía client. | Component mới |
| Trang khóa học | Trang mới `/khoa-hoc/oca/` (và `/ocp/`): header + accordion sinh từ `ROADMAP` (nhóm theo tuần) hoặc từ thư mục `lessons/oca` + `labs`. Checkbox dùng lại `toggleDay`/progress hiện có. | Component mới (React island) |
| Màn học bài: sidebar | **Sidebar Starlight restyle**: nhóm = accordion (`details` sẵn có), thêm icon loại bài qua `badge` của sidebar hoặc CSS theo đường dẫn (`/labs/` → icon lab). Dấu hoàn thành: override `Sidebar` bằng wrapper nhỏ đọc localStorage và gắn class `done`. Việc đổi sidebar sang bên phải là tùy chọn; giữ bên trái nếu muốn ít rủi ro. | `theme.css` + override `Sidebar` (tùy chọn) |
| Màn học bài: thanh trên | Override `Header` khi ở trang bài học (thêm tên khóa + vòng tiến độ), hoặc chỉ restyle header chung cho đơn giản. | Override component (tùy chọn) |
| Footer bài: Bài trước/Bài tiếp | Dùng `Pagination` sẵn có của Starlight (theo thứ tự sidebar), restyle thành nút. Nút "Đánh dấu hoàn thành" là island nhỏ đặt qua override `Footer` hoặc chèn cuối mỗi bài. | `theme.css` + component nhỏ mới |
| Tabs dưới bài | Starlight có `<Tabs>` sẵn; tab Ghi chú cần island React (localStorage). "Lệnh liên quan" lấy link từ `commands/`. | Dùng `Tabs` + island nhỏ |
| Code block | Expressive Code của Starlight đã có nút copy; chỉnh theme màu (frame tối navy, keyword xanh). | Config `expressiveCode` + CSS |
| Luyện đề | `Quiz.tsx`, `PracticePage.tsx` chỉ đổi class/markup trình bày: `.opt` states, khung `.explain` với badge AI (đã có `.badge-ai`). Thẻ thi mô phỏng restyle. Không đổi logic. | `theme.css` + JSX trình bày |
| Thi mô phỏng (phòng thi) | Giữ bảng màu cố định kiểu trung tâm thi như UX-01; chỉ đổi primary sang ocean cho đồng bộ. | `theme.css` |
| Tiến độ | Hiện lưu `oracle-study-progress-v1` theo **ngày** (`days`). Tiến độ theo từng bài/lab cần thêm trường (ví dụ `items: Record<slug, true>`) và sync như `days`. Đây là thay đổi dữ liệu, giao cho Dev, không phải UI. | Dev (logic) |

## 5. Chia việc UX-03b (mỗi màn một task nhỏ)

| Task | Nội dung | Phụ thuộc |
| --- | --- | --- |
| UX-03b-1 Token | Thay token trong `theme.css` sang ocean (đổi chỗ sáng/tối cho đúng Starlight), header, link, focus, badge, progress. Kiểm tra AA. Chạy build + test. | Không |
| UX-03b-2 Trang chủ | Restyle hero splash, `TodayCard` thành thẻ "Đang học", thêm `CourseCards` (6 kỳ thi, số bài/lab, tiến độ, bộ lọc). | 1 |
| UX-03b-3 Trang khóa học | Trang `/khoa-hoc/oca/` và `/ocp/`: header + thẻ tiến độ + accordion theo tuần từ `ROADMAP`, checkbox. | 1, (6 nếu cần tiến độ theo bài) |
| UX-03b-4 Màn học bài | Restyle sidebar Starlight thành danh sách nội dung (icon loại, dòng đang học), `Pagination` thành nút Bài trước/Bài tiếp, nút "Đánh dấu hoàn thành", tabs dưới bài, theme code block. | 1 |
| UX-03b-5 Luyện đề | Đổi trình bày `Quiz`/`PracticePage`: option states, verdict, khung giải thích AI, thẻ thi mô phỏng, lưới phiên. | 1 |
| UX-03b-6 Tiến độ theo bài (Dev) | Thêm `items` vào progress localStorage + sync Supabase; giữ tương thích `days`. | Không |
| UX-03b-7 Kiểm tra | Chụp ảnh lại 4 màn sáng/tối, desktop/mobile; kiểm tra bàn phím (accordion, tabs, drawer, quiz) và tương phản. | 2–5 |

## 6. Ghi chú

- Nội dung mẫu (tên bài, thời lượng, số liệu kỳ thi) lấy từ `src/data/roadmap.ts` và `src/data/exams.ts`; thời lượng mỗi bài là ước tính cho demo. Số liệu kỳ thi chỉ để luyện tập, cần kiểm tra trên trang chính thức của Oracle.
- Câu hỏi mẫu về `SHUTDOWN IMMEDIATE` (đáp án A, C) khớp bảng bốn chế độ shutdown trong bài học mẫu.
- Demo kiểm tra bằng Playwright + Chrome headless: không có lỗi console, không tràn ngang ở 390px.
