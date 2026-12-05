---
name: site-dev
description: Stack, structure and commands of the Oracle study website (Astro + Starlight + React islands, GitHub Pages + Supabase).
---
# Phát triển web

- Stack: Astro 5 + Starlight, React islands (`client:only="react"`), deploy tĩnh lên GitHub Pages; backend Supabase (Auth email OTP, Postgres + RLS).
- Lệnh: `npm run dev`, `npm run build`, `npm test` (Vitest), `npx tsc --noEmit`.
- Base path: `astro.config.mjs` đọc `BASE_PATH` (CI đặt `/<repo>/`) và `SITE_URL`; `trailingSlash: 'always'`. Link tuyệt đối trong component dùng `url()` từ `src/lib/base.ts`; link trong Markdown/MDX được `src/plugins/rehype-base.mjs` tự thêm base.
- Nội dung: `src/content/docs/**` (Markdown/MDX). Sidebar trong `astro.config.mjs`.
- Dữ liệu: `src/data/roadmap.ts` (30 ngày), `src/data/exams.ts` (cấu hình đề, nhãn topic), `src/data/topic-lessons.ts` (topic → bài học).
- Supabase client: `src/lib/supabase.ts` (`PUBLIC_SUPABASE_URL`, `PUBLIC_SUPABASE_ANON_KEY`; `null` khi chưa cấu hình → chạy local không đăng nhập).
- Component: `PracticePage.tsx` = `AuthGate` (đăng nhập mã OTP email, `PUBLIC_ALLOW_SIGNUP`) + `Quiz.tsx` (luyện tập, câu sai, đánh dấu) → `ExamSim.tsx` (thi mô phỏng, lưu/tiếp tục qua `exam-state.ts` trong localStorage). `AdminImport.tsx` (trang `luyen-thi/admin`) upsert JSON vào bảng `question_banks`. `RoadmapTracker.tsx`, `TodayCard.tsx`. Logic thuần trong `quiz-logic.ts`.
- `banks.ts` `loadBank()`: đọc `question_banks` từ Supabase (RLS), không cấu hình thì fetch `public/dump/<exam>.json`. `sync.ts`: gộp tiến độ localStorage với bảng `progress`.
- DB: `supabase/schema.sql` (bảng `allowed_emails`, `question_banks`, `progress`; hàm `is_allowed()`; RLS chỉ cho email đã xác minh trong allowlist).
- Bảo vệ ngân hàng câu hỏi: integration `strip-dump` xoá `dist/dump/` sau build; `.github/workflows/deploy.yml` chặn deploy nếu `dist/` còn dump/JSON câu hỏi.
- CI (`deploy.yml`): `npm ci` → test → `tsc` → kiểm tra biến repo → build → guard → deploy GitHub Pages (chỉ trên `main`).
- Không commit: dump gốc, .vce, .exe, .zip, .pfx, .rtf, Password.txt, file ~$, `raw/`, `public/dump/`, `.env*`.
