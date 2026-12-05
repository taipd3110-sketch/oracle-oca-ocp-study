# Báo cáo SA, đợt 1 (2026-12-05)

**Deliverables:** `docs/architecture.md`, `docs/design-detail.md`, `docs/adr/0001..0006-*.md`, `docs/security-review.md`. Không sửa code/nội dung (đợt này chỉ ghi finding). Không commit.

## Finding cho Dev (xếp theo mức độ)
| # | Mức | Finding | File |
| --- | --- | --- | --- |
| SEC-01 | High | `npm run build` local copy `public/dump/` → `dist/dump/*.json` (đã kiểm chứng). Chuyển dữ liệu dev ra ngoài `public/` hoặc xoá `dist/dump` ở hook `astro:build:done` | `astro.config.mjs`, `src/components/banks.ts`, README |
| RLS-01 | High* | `is_allowed()` tin claim email; thêm kiểm `auth.users.email_confirmed_at` theo `auth.uid()`, revoke anon, `(select is_allowed())` | `supabase/schema.sql` (SQL mẫu: design-detail §3) |
| SYNC-02 | Medium | `pushProgress` ghi đè server không pull trước; RoadmapTracker push khi chưa sync ⇒ mất tiến độ thiết bị khác | `src/components/sync.ts`, `RoadmapTracker.tsx` |
| SYNC-01 | Medium | Merge grow-only: bỏ sao/bỏ tick/gỡ câu sai bị hồi sinh. Cần per-key LWW + tombstone (Progress v2 + migrate) | `src/components/sync.ts`, `quiz-logic.ts` |
| SYNC-03 | Medium | Debounce push mất khi rời trang; flush ở `visibilitychange` | `src/components/sync.ts` |
| CI-01 | Medium | Thiếu `PUBLIC_SUPABASE_*` vẫn build/deploy, AuthGate bị bỏ qua. Fail build trên main hoặc báo lỗi khi `PROD` | `.github/workflows/deploy.yml`, `src/lib/supabase.ts`, `AuthGate.tsx` |
| SEC-02 | Medium | Guard CI chỉ theo tên file; thêm grep nội dung `"altAnswers"`/`"stem":` và `git ls-files` check | `.github/workflows/deploy.yml` |
| AUTH-03/04 | Medium | Magic link PKCE lỗi khi khác trình duyệt (cần thông báo + bắt lỗi); `shouldCreateUser:false` sau lần đăng nhập đầu; `emailRedirectTo` bỏ query/hash | `src/components/AuthGate.tsx` |
| MODEL-01 | Medium | Type `Question` thiếu `note`/`reviewed`; UI không hiển thị giải thích tiếng Việt + nhãn AI (quyết định 7) | `quiz-logic.ts`, `Quiz.tsx`, `ExamSim.tsx` |
| VAL-01 | Low | Validate schema bank khi import/load (JSON thiếu `flags`/`options` làm crash) | `AdminImport.tsx`, `banks.ts` |
| SYNC-04 | Low | Bỏ qua lỗi upsert; báo “đã đồng bộ” cả khi RLS chặn | `sync.ts`, `Quiz.tsx` |
| RLS-03 | Low | So email phân biệt hoa/thường phía bảng | `supabase/schema.sql` |
| BASE-01 | Low | `rehype-base` không xử lý JSX trong MDX (`<a href="/x">`, `LinkCard`); hiện build sạch | `src/plugins/rehype-base.mjs` |
| CI-02/04 | Low | `astro check \|\| true` vô tác dụng (thiếu `@astrojs/check`); thu hẹp permissions theo job | `deploy.yml`, `package.json` |
| LOGIC-01, DEBT-01 | Low | `buildExam` không phân bổ theo topic như comment; code timer mode exam cũ trong Quiz là dead code | `quiz-logic.ts`, `Quiz.tsx` |
\* High nếu owner tắt “Confirm email”; hiện là hardening.

## Việc cho owner (cấu hình, không phải code)
1. **ADR-0005:** Pages trên repo private cần GitHub Pro; chọn A (public), B (Pro), C (repo public chỉ chứa build, SA khuyến nghị) hoặc D (Netlify/Vercel).
2. Supabase: Redirect URLs `https://taipd3110-sketch.github.io/oracle-oca-ocp-study/**` + `http://localhost:4321/**`; thêm `{{ .Token }}` vào template Magic Link và Confirm signup; giữ Confirm email ON; tắt signup sau lần đầu (checklist design-detail §4.4).
3. Supabase free pause sau ~7 ngày không dùng; SMTP mặc định chỉ gửi tới email thành viên team.

## Ghi chú cho agent khác
- DOC-01: `.claude/skills/site-dev/SKILL.md` và `question-bank/SKILL.md` còn mô tả Cloudflare/Astro 5/`functions/_middleware.ts`/`build_banks.sh` (không tồn tại). Coordinator nên cập nhật.
- Tester: kiểm thử mergeProgress cho các edge case SYNC-01..08 (design-detail §6) và guard dump trong dist.
- Không deploy `dist/` build từ máy local.
