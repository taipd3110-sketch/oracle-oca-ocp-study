---
name: site-dev
description: Stack, structure and commands of the Oracle study website (Astro + Starlight + React islands + Cloudflare Pages Functions).
---
# Phát triển web

- Stack: Astro 5 + Starlight, React islands (`client:only="react"`), Cloudflare Pages + Pages Functions + KV, Cloudflare Access (email OTP).
- Lệnh: `npm run dev`, `npm run build`, `npm test` (Vitest), `npx tsc -p functions/tsconfig.json`.
- Nội dung: `src/content/docs/**` (Markdown/MDX). Sidebar trong `astro.config.mjs`.
- Dữ liệu: `src/data/roadmap.ts` (30 ngày, slug bài/lab), `src/data/exams.ts` (cấu hình đề, nhãn topic).
- Component: `Quiz.tsx` (luyện tập, câu sai, đánh dấu), `ExamSim.tsx` (thi mô phỏng), `RoadmapTracker.tsx`, `TodayCard.tsx`; logic thuần trong `quiz-logic.ts`, đồng bộ trong `sync.ts`.
- Bảo vệ: `functions/_middleware.ts` chặn `/luyen-thi/*`, `/dump/*`, `/api/*` nếu JWT Access không hợp lệ hoặc email không thuộc `ALLOWED_EMAILS`.
- Không commit: dump gốc, .vce, .exe, .zip, .pfx, Password.txt, file ~$, thư mục `raw/`.
- Mỗi thay đổi đi qua PR; CI chạy test + build.
