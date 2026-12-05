# Graph Report - oracle-oca-ocp-study  (2026-12-05)

## Corpus Check
- 110 files · ~89,817 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 3 file(s) not represented in the graph (top: (none) 2, .ponytail 1)

## Summary
- 908 nodes · 1029 edges · 80 communities (57 shown, 23 thin omitted)
- Extraction: 96% EXTRACTED · 4% INFERRED · 0% AMBIGUOUS · INFERRED: 46 edges (avg confidence: 0.95)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `34e72f30`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- Quiz.tsx
- package.json
- mergeProgress
- steps
- merge.py
- monitor-hang-ngay.md
- AdminImport.tsx
- Ponytail Help
- tsconfig.json
- Viết bài học Oracle (OCA/OCP 19c)
- ponytail-audit/SKILL.md
- Ponytail Gain
- ponytail-review/SKILL.md
- Ponytail
- Viết lab thực hành
- ponytail-debt/SKILL.md
- env.d.ts
- CLAUDE.md
- .claude/CLAUDE.md
- site-dev/SKILL.md
- decisions.md
- README.md
- docs/index.mdx
- commands/index.md
- architecture.md
- Thiết kế chi tiết
- rman-backup-recovery.md
- Khái niệm chính
- 03-thuc-hien-backup.md
- Khái niệm chính
- Khái niệm chính
- 4. Wireframe
- Khái niệm chính
- Khái niệm chính
- Yêu cầu sản phẩm: Oracle DBA Study (OCA/OCP 19c)
- multitenant-pdb.md
- Khái niệm chính
- Khái niệm chính
- Khái niệm chính
- 01-backup-recovery-khai-niem.md
- Khái niệm chính
- data-guard-broker.md
- storage-tablespace.md
- user-bao-mat-audit.md
- 02-cong-cu-quan-tri.mdx
- 03-quan-ly-instance.mdx
- 04-oracle-net.mdx
- asm-grid.md
- awr-ash-sql-tuning.md
- listener-network.md
- startup-shutdown-tham-so.md
- data-pump-sqlloader.md
- Luồng người dùng
- lab-02-kien-truc.mdx
- lab-11-audit.mdx
- lab-03-cong-cu.mdx
- lab-04-instance.mdx
- lab-05-network.mdx
- lab-06-security.mdx
- lab-07-storage.mdx
- lab-08-space.mdx
- lab-09-undo.mdx
- lab-10-lock.mdx
- lab-12-br-concepts.mdx
- board.md

## God Nodes (most connected - your core abstractions)
1. `Quiz()` - 24 edges
2. `Khái niệm chính` - 14 edges
3. `pushProgress()` - 14 edges
4. `Khái niệm chính` - 13 edges
5. `buildExam()` - 13 edges
6. `syncProgress()` - 13 edges
7. `Product backlog` - 12 edges
8. `1. Module và trách nhiệm` - 12 edges
9. `isCorrect()` - 12 edges
10. `loadProgress()` - 12 edges

## Surprising Connections (you probably didn't know these)
- `Hệ quả` --references--> `Question`  [INFERRED]
  docs/adr/0004-question-pipeline.md → src/components/quiz-logic.ts
- `2.3 Exam config (`src/data/exams.ts`)` --references--> `buildExam()`  [INFERRED]
  docs/design-detail.md → src/components/quiz-logic.ts
- `5. Base-path handling` --references--> `url()`  [INFERRED]
  docs/design-detail.md → src/lib/base.ts
- `E6. Đăng nhập và đồng bộ` --references--> `AuthGate()`  [INFERRED]
  docs/backlog.md → src/components/AuthGate.tsx
- `1. Module và trách nhiệm` --references--> `AuthGate()`  [INFERRED]
  docs/design-detail.md → src/components/AuthGate.tsx

## Import Cycles
- None detected.

## Communities (80 total, 23 thin omitted)

### Community 0 - "Quiz.tsx"
Cohesion: 0.06
Nodes (66): Câu hỏi mở cho chủ dự án (Tai), E1. Lộ trình và học hằng ngày, E2. Nội dung học (công khai), E3. Luyện tập, E4. Thi mô phỏng, E5. Ôn câu sai và câu gắn sao, E6. Đăng nhập và đồng bộ, E7. Quản trị ngân hàng câu hỏi (+58 more)

### Community 1 - "package.json"
Cohesion: 0.08
Nodes (29): dependencies, astro@^7.4.14, @astrojs/markdown-remark@^7.3.10, @astrojs/react@^7.1.9, @astrojs/starlight@^0.43.2, react@^19.3.1, react-dom@^19.3.1, @supabase/supabase-js@^2.120.0 (+21 more)

### Community 2 - "mergeProgress"
Cohesion: 0.15
Nodes (11): ADR-0006: Progress local-first, đồng bộ bằng merge phía client, Bối cảnh, Hệ quả, Phương án đã cân nhắc, Quyết định, 10 khoảng trống ưu tiên cho Dev (xếp hạng), Báo cáo BA, đợt 1 (2026-12-05), Câu hỏi mở cho chủ dự án (+3 more)

### Community 3 - "steps"
Cohesion: 0.05
Nodes (39): runs-on, steps, concurrency, cancel-in-progress, group, environment, if, needs (+31 more)

### Community 4 - "merge.py"
Cohesion: 0.17
Nodes (9): Ngân hàng câu hỏi, main(), norm(), sig(), topic(), clean_lines(), finalize(), norm() (+1 more)

### Community 5 - "monitor-hang-ngay.md"
Cohesion: 0.05
Nodes (41): 10. Object invalid, index unusable, statistics, 11. Distributed transaction treo (ORA-01591), 1. Instance và database, 2. Session, 3. Blocking và lock, 4. Top SQL, 5. Wait event, 6. Dung lượng: tablespace, temp, undo, FRA (+33 more)

### Community 6 - "AdminImport.tsx"
Cohesion: 0.22
Nodes (8): @supabase/supabase-js, AdminImport(), Importer(), AuthGate(), PracticePage(), KEY, supabase, URL_

### Community 7 - "Ponytail Help"
Cohesion: 0.22
Nodes (8): Band (Claude Code), Configure Default Mode, Deactivate, Levels, More, Ponytail Help, Skills, Update

### Community 8 - "tsconfig.json"
Cohesion: 0.25
Nodes (7): astro/tsconfigs/strict, compilerOptions, jsx, jsxImportSource, exclude, extends, include

### Community 9 - "Viết bài học Oracle (OCA/OCP 19c)"
Cohesion: 0.29
Nodes (6): Cấu trúc bài học (lessons), Frontmatter, Quy tắc chung, Trang mô hình (architectures) và tuning, Trang sổ tay lệnh (commands), Viết bài học Oracle (OCA/OCP 19c)

### Community 10 - "ponytail-audit/SKILL.md"
Cohesion: 0.40
Nodes (4): 1. Map first, 2. Look for, 3. Check before you report, 4. Output

### Community 11 - "Ponytail Gain"
Cohesion: 0.40
Nodes (4): Boundaries, Honesty boundary, Ponytail Gain, Scoreboard

### Community 12 - "ponytail-review/SKILL.md"
Cohesion: 0.40
Nodes (4): 1. Understand first, 2. Look for, 3. Check before you report, 4. Output

### Community 13 - "Ponytail"
Cohesion: 0.40
Nodes (4): Before you write, Levels, Ponytail, The smallest complete change

### Community 14 - "Viết lab thực hành"
Cohesion: 0.50
Nodes (3): Frontmatter và khung, Quy tắc, Viết lab thực hành

### Community 15 - "ponytail-debt/SKILL.md"
Cohesion: 0.50
Nodes (3): Boundaries, Output, Scan

### Community 30 - "commands/index.md"
Cohesion: 0.40
Nodes (4): Các trang, License cần lưu ý, Quy ước, Tham khảo

### Community 39 - "architecture.md"
Cohesion: 0.05
Nodes (35): ADR-0001: Static site trên GitHub Pages, project-site base path, Bối cảnh, Hệ quả, Phương án đã cân nhắc, Quyết định, ADR-0002: Supabase cho auth, đồng bộ tiến độ và gated question banks, Bối cảnh, Hệ quả (+27 more)

### Community 40 - "Thiết kế chi tiết"
Cohesion: 0.08
Nodes (21): 2.1 Question (JSON trong `question_banks.questions`), 2.2 Progress (localStorage key `oracle-study-progress-v1`, và `progress.data` jsonb), 2.3 Exam config (`src/data/exams.ts`), 2. Data model, 4.1 Luồng hiện tại (`AuthGate.tsx`), 4.2 Vấn đề và khuyến nghị, 4.3 Sequence (OTP), 4.4 Checklist cấu hình Supabase (owner, một lần) (+13 more)

### Community 41 - "rman-backup-recovery.md"
Cohesion: 0.09
Nodes (21): Backup, Báo cáo và bảo trì backup, Chuẩn bị: archivelog và FRA, Các tình huống recovery, Cấu hình (CONFIGURE), Data Recovery Advisor (single instance), Duplicate database, Flashback (+13 more)

### Community 42 - "Khái niệm chính"
Cohesion: 0.09
Nodes (21): Application container, Backup và recovery PDB (nhắc lại), Chuyển non-CDB thành PDB, Clone local và remote, Common và local user/role, Các cách tạo PDB, Cấu trúc CDB, Khác biệt 12c → 19c (+13 more)

### Community 43 - "03-thuc-hien-backup.md"
Cohesion: 0.10
Nodes (20): Archival backup (KEEP), Backup set và image copy, Backup trong CDB và PDB, Backup để transport sang nền tảng khác, Block change tracking (BCT), Duplexed backup set và backup của backup, Incremental backup, Incrementally updated backup (+12 more)

### Community 44 - "Khái niệm chính"
Cohesion: 0.10
Nodes (20): Block media recovery, Critical và noncritical, Data Recovery Advisor (DRA), Incomplete recovery (PITR) cho cả database, Khác biệt 12c → 19c, Khái niệm chính, Khôi phục datafile noncritical, Khôi phục trong CDB/PDB (+12 more)

### Community 45 - "Khái niệm chính"
Cohesion: 0.10
Nodes (19): Automatic Undo Management, Chuyển undo tablespace, Hai lỗi kinh điển, Khác biệt 12c → 19c, Khái niệm chính, Kích thước undo tablespace, Liên kết, Lệnh và view thường dùng (+11 more)

### Community 46 - "4. Wireframe"
Cohesion: 0.11
Nodes (17): 1. Nguyên tắc, 2. Design tokens, 3. Component specs, 4. Wireframe, 5. Checklist accessibility, Bài học (Starlight), Chữ, Ghi chú mobile (< 640px) (+9 more)

### Community 47 - "Khái niệm chính"
Cohesion: 0.11
Nodes (17): Background process quan trọng, Cấu trúc logic và vật lý, File vật lý, Khác biệt 12c → 19c, Khái niệm chính, Kết nối và phiên làm việc, Liên kết, Lệnh và view thường dùng (+9 more)

### Community 48 - "Khái niệm chính"
Cohesion: 0.11
Nodes (17): Bức tranh tổng thể, Flashback Data Archive (FDA), Flashback Database, Flashback Drop và recycle bin, Flashback PDB (12.2+), Flashback Query, Flashback Table, Flashback Transaction Query và backout (+9 more)

### Community 49 - "Yêu cầu sản phẩm: Oracle DBA Study (OCA/OCP 19c)"
Cohesion: 0.12
Nodes (16): 1. Mục tiêu, 2. Phạm vi, 3. Persona, 4. Yêu cầu chức năng, 5. Yêu cầu phi chức năng, 6. Ngoài phạm vi, 7. Ràng buộc và giả định, 8. Câu hỏi mở cho chủ dự án (+8 more)

### Community 50 - "multitenant-pdb.md"
Cohesion: 0.12
Nodes (16): Backup và recovery PDB (RMAN), Chuyển container, Chuyển non-CDB thành PDB, Clone PDB, Common và local object, EM Express, Giữ trạng thái mở sau khi restart CDB, Khác biệt 12c → 19c (+8 more)

### Community 51 - "Khái niệm chính"
Cohesion: 0.12
Nodes (15): Common user và local user (CDB), Khác biệt 12c → 19c, Khái niệm chính, Liên kết, Lệnh và view thường dùng, Mục tiêu, Profile, Quyền hệ thống (system privilege) (+7 more)

### Community 52 - "Khái niệm chính"
Cohesion: 0.12
Nodes (15): Data block, Datafile: resize, move, rename, Extent và segment, Khác biệt 12c → 19c, Khái niệm chính, Liên kết, Lệnh và view thường dùng, Mục tiêu (+7 more)

### Community 53 - "Khái niệm chính"
Cohesion: 0.12
Nodes (15): Các cách thu hồi khác, Cảnh báo ngưỡng tablespace, Deferred segment creation, High water mark, Khác biệt 12c → 19c, Khái niệm chính, Liên kết, Lệnh và view thường dùng (+7 more)

### Community 54 - "01-backup-recovery-khai-niem.md"
Cohesion: 0.12
Nodes (15): Backup/recovery trong multitenant, Checkpoint và thời gian recovery, Các loại lỗi (failure categories), Instance recovery, Khác biệt 12c → 19c, Khái niệm chính, Liên kết, Lệnh và view thường dùng (+7 more)

### Community 55 - "Khái niệm chính"
Cohesion: 0.12
Nodes (15): Bật ARCHIVELOG mode, Cấu hình bền vững với CONFIGURE, Fast Recovery Area (FRA), Khác biệt 12c → 19c, Khái niệm chính, Kết nối RMAN, Liên kết, Lệnh và view thường dùng (+7 more)

### Community 56 - "data-guard-broker.md"
Cohesion: 0.14
Nodes (13): Active Data Guard (license riêng), Bật broker, Bằng SQL trên standby, Failover (primary mất), Fast-Start Failover (tự động), Kiểm tra sức khỏe, Liên kết, Snapshot standby (+5 more)

### Community 57 - "storage-tablespace.md"
Cohesion: 0.14
Nodes (13): Cảnh báo dung lượng (server-generated alert), Di chuyển hoặc đổi tên datafile online (12c+), Khác biệt 12c → 19c, Liên kết, Mở rộng và thu nhỏ, Resumable space allocation, Segment Advisor, Segment, extent và block (+5 more)

### Community 58 - "user-bao-mat-audit.md"
Cohesion: 0.14
Nodes (13): Bảo mật khác thường dùng, Dọn audit trail, Khác biệt 12c → 19c, Kiểm tra ai có quyền gì, Liên kết, Privilege Analysis (19c: miễn phí trong EE), Privilege và role, Profile và mật khẩu (+5 more)

### Community 59 - "02-cong-cu-quan-tri.mdx"
Cohesion: 0.14
Nodes (13): Data dictionary, DBCA, NETCA và các công cụ khác, Dynamic performance view (V$), Enterprise Manager Database Express (EM Express), Khác biệt 12c → 19c, Khái niệm chính, Liên kết, Lệnh và view thường dùng (+5 more)

### Community 60 - "03-quan-ly-instance.mdx"
Cohesion: 0.14
Nodes (13): Alert log và ADR, Khác biệt 12c → 19c, Khái niệm chính, Liên kết, Lệnh và view thường dùng, Mục tiêu, pfile và spfile, Quy trình startup (+5 more)

### Community 61 - "04-oracle-net.mdx"
Cohesion: 0.14
Nodes (13): Database link, Dedicated server và shared server, Khác biệt 12c → 19c, Khái niệm chính, Listener và đăng ký service, Liên kết, Lệnh và view thường dùng, Mục tiêu (+5 more)

### Community 62 - "asm-grid.md"
Cohesion: 0.15
Nodes (12): asmcmd, Bật, tắt stack (root), Chuẩn bị disk cho ASM, Diskgroup (SQL trên instance ASM, kết nối SYSASM), Kiểm tra nhanh cluster, Kiểm tra trước/sau cài đặt (cluvfy), Liên kết, Log quan trọng (+4 more)

### Community 63 - "awr-ash-sql-tuning.md"
Cohesion: 0.15
Nodes (12): ADDM, ASH truy vấn trực tiếp, Automatic Indexing (19c, chỉ Exadata/Autonomous), AWR snapshot và cấu hình, Execution plan, Liên kết, Optimizer statistics, SQL Monitor (Tuning Pack) (+4 more)

### Community 64 - "listener-network.md"
Cohesion: 0.17
Nodes (11): Database link, Dynamic registration (LREG), Easy Connect, Kiểm tra kết nối, listener.ora, Liên kết, lsnrctl, Lỗi kết nối thường gặp (+3 more)

### Community 65 - "startup-shutdown-tham-so.md"
Cohesion: 0.17
Nodes (11): Alert log, trace và ADR, Khác biệt 12c → 19c, Kết nối với quyền quản trị, Liên kết, Parameter file (pfile và spfile), Password file, Quiesce và suspend, Shutdown (+3 more)

### Community 66 - "data-pump-sqlloader.md"
Cohesion: 0.18
Nodes (10): Chuẩn bị directory object, Export (expdp), External table, Giám sát và điều khiển job, Import (impdp), Khác biệt 12c → 19c, Liên kết, SQL*Loader (+2 more)

### Community 67 - "Luồng người dùng"
Cohesion: 0.25
Nodes (7): L1. Học hằng ngày (lộ trình 30 ngày), L2. Luyện tập theo chủ đề, L3. Thi mô phỏng (giống phòng thi), L4. Ôn câu sai và câu gắn sao, L5. Đăng nhập và đồng bộ, L6. Nhập ngân hàng câu hỏi (quản trị), Luồng người dùng

### Community 68 - "lab-02-kien-truc.mdx"
Cohesion: 0.25
Nodes (7): Chuẩn bị, Các bước, Câu hỏi suy ngẫm, Câu hỏi ôn tập (thay cho Practice 2-1), Dọn dẹp, Kiểm tra kết quả, Mục tiêu

### Community 69 - "lab-11-audit.mdx"
Cohesion: 0.25
Nodes (7): Chuẩn bị, Các bước, Câu hỏi suy ngẫm, Dọn dẹp, Kiểm tra kết quả, Mục tiêu, Tùy chọn: bật pure unified auditing

### Community 70 - "lab-03-cong-cu.mdx"
Cohesion: 0.29
Nodes (6): Chuẩn bị, Các bước, Câu hỏi suy ngẫm, Dọn dẹp, Kiểm tra kết quả, Mục tiêu

### Community 71 - "lab-04-instance.mdx"
Cohesion: 0.29
Nodes (6): Chuẩn bị, Các bước, Câu hỏi suy ngẫm, Dọn dẹp, Kiểm tra kết quả, Mục tiêu

### Community 72 - "lab-05-network.mdx"
Cohesion: 0.29
Nodes (6): Chuẩn bị, Các bước, Câu hỏi suy ngẫm, Dọn dẹp, Kiểm tra kết quả, Mục tiêu

### Community 73 - "lab-06-security.mdx"
Cohesion: 0.29
Nodes (6): Chuẩn bị, Các bước, Câu hỏi suy ngẫm, Dọn dẹp, Kiểm tra kết quả, Mục tiêu

### Community 74 - "lab-07-storage.mdx"
Cohesion: 0.29
Nodes (6): Chuẩn bị, Các bước, Câu hỏi suy ngẫm, Dọn dẹp, Kiểm tra kết quả, Mục tiêu

### Community 75 - "lab-08-space.mdx"
Cohesion: 0.29
Nodes (6): Chuẩn bị, Các bước, Câu hỏi suy ngẫm, Dọn dẹp, Kiểm tra kết quả, Mục tiêu

### Community 76 - "lab-09-undo.mdx"
Cohesion: 0.29
Nodes (6): Chuẩn bị, Các bước, Câu hỏi suy ngẫm, Dọn dẹp, Kiểm tra kết quả, Mục tiêu

### Community 77 - "lab-10-lock.mdx"
Cohesion: 0.29
Nodes (6): Chuẩn bị, Các bước, Câu hỏi suy ngẫm, Dọn dẹp, Kiểm tra kết quả, Mục tiêu

### Community 78 - "lab-12-br-concepts.mdx"
Cohesion: 0.29
Nodes (6): Chuẩn bị, Các bước, Câu hỏi suy ngẫm, Dọn dẹp, Kiểm tra kết quả, Mục tiêu

## Knowledge Gaps
- **1 isolated node(s):** `astro/tsconfigs/strict`
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 662 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **23 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `react` connect `Quiz.tsx` to `package.json`, `AdminImport.tsx`?**
  _High betweenness centrality (0.011) - this node is a cross-community bridge._
- **Are the 5 inferred relationships involving `pushProgress()` (e.g. with `Nợ kỹ thuật ghi nhận khi rà code (cho Dev, không phải story)` and `1. Module và trách nhiệm`) actually correct?**
  _`pushProgress()` has 5 INFERRED edges - model-reasoned connections that need verification._
- **What connects `astro/tsconfigs/strict` to the rest of the system?**
  _1 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `Quiz.tsx` be split into smaller, more focused modules?**
  _Cohesion score 0.06282271944922548 - nodes in this community are weakly interconnected._
- **Why does `Question` connect `Quiz.tsx` to `architecture.md`?**
  _High betweenness centrality (0.010) - this node is a cross-community bridge._
- **Are the 7 inferred relationships involving `buildExam()` (e.g. with `E4. Thi mô phỏng` and `E8. Phi chức năng`) actually correct?**
  _`buildExam()` has 7 INFERRED edges - model-reasoned connections that need verification._
- **Should `package.json` be split into smaller, more focused modules?**
  _Cohesion score 0.0784313725490196 - nodes in this community are weakly interconnected._