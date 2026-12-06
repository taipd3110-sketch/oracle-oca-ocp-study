// @ts-check
import { defineConfig } from 'astro/config';
import starlight from '@astrojs/starlight';
import react from '@astrojs/react';
import rehypeBase from './src/plugins/rehype-base.mjs';
import { rmSync } from 'node:fs';

/** public/dump/ is for local dev only: never ship question banks in dist/.
 * @type {import('astro').AstroIntegration} */
const stripDump = {
  name: 'strip-dump',
  hooks: { 'astro:build:done': ({ dir }) => rmSync(new URL('dump/', dir), { recursive: true, force: true }) },
};

const BASE = process.env.BASE_PATH ?? '/';

/** UX-03b-4: ocean/navy code theme (matches ui-demo course-player). One dark theme for both
 * site modes, like the demo's always-dark code block. Keeps Expressive Code's copy button. */
const oceanCode = {
  name: 'ocean-navy',
  type: 'dark',
  colors: { 'editor.background': '#0B1F33', 'editor.foreground': '#E6F0F8' },
  tokenColors: [
    { scope: ['comment', 'punctuation.definition.comment'], settings: { foreground: '#8FB3D1', fontStyle: 'italic' } },
    { scope: ['keyword', 'storage', 'storage.type', 'storage.modifier', 'keyword.other', 'keyword.control', 'keyword.operator.sql'], settings: { foreground: '#7DC4FF', fontStyle: 'bold' } },
    { scope: ['string', 'string.quoted', 'constant.other.symbol'], settings: { foreground: '#9BE3B4' } },
    { scope: ['entity.name.function', 'support.function', 'meta.function-call', 'variable.function'], settings: { foreground: '#F7C873' } },
    { scope: ['constant.numeric', 'constant.language'], settings: { foreground: '#F7C873' } },
    { scope: ['variable', 'variable.other', 'entity.name', 'support.type', 'support.class'], settings: { foreground: '#E6F0F8' } },
  ],
};

export default defineConfig({
  site: process.env.SITE_URL ?? 'https://taipd3110-sketch.github.io',
  base: BASE,
  trailingSlash: 'always',
  markdown: { rehypePlugins: [[rehypeBase, BASE]] },
  integrations: [
    react(),
    stripDump,
    starlight({
      title: 'Oracle DBA Study',
      description: 'Lộ trình 30 ngày ôn thi OCA/OCP Oracle 19c, lab và sổ tay DBA',
      defaultLocale: 'root',
      locales: { root: { label: 'Tiếng Việt', lang: 'vi' } },
      customCss: ['./src/styles/theme.css', './src/styles/practice.css', './src/styles/home.css', './src/styles/lesson.css', './src/styles/course.css', './src/styles/gate.css'],
      expressiveCode: {
        themes: [oceanCode],
        useStarlightDarkModeSwitch: false,
        styleOverrides: { borderColor: '#1E3A57', borderRadius: '0.625rem' },
      },
      components: {
        Head: './src/components/overrides/Head.astro',
        Sidebar: './src/components/overrides/Sidebar.astro',
        Pagination: './src/components/overrides/Pagination.astro',
        Footer: './src/components/overrides/Footer.astro',
      },
      sidebar: [
        { label: 'Bắt đầu', items: [{ label: 'Trang chủ', slug: 'index' }, { label: 'Lộ trình 30 ngày', slug: 'roadmap' }] },
        { label: 'Luyện thi', items: [{ label: 'Luyện tập & thi mô phỏng', slug: 'luyen-thi' }, { label: 'Lịch sử thi thử', slug: 'luyen-thi/lich-su' }, { label: 'Nhập ngân hàng câu hỏi', slug: 'luyen-thi/admin' }] },
        { label: 'Bài học OCA (1Z0-082)', items: [{ autogenerate: { directory: 'lessons/oca' } }] },
        { label: 'Bài học OCP (1Z0-083)', items: [{ autogenerate: { directory: 'lessons/ocp' } }] },
        { label: 'Lab thực hành', items: [{ autogenerate: { directory: 'labs' } }] },
        { label: 'Mô hình triển khai', items: [{ autogenerate: { directory: 'architectures' } }] },
        { label: 'Tuning', items: [{ autogenerate: { directory: 'tuning' } }] },
        { label: 'Sổ tay lệnh', items: [{ autogenerate: { directory: 'commands' } }] },
        { label: 'Thuật ngữ', slug: 'glossary' },
        { label: 'Trang khóa học', items: [{ label: 'OCA (1Z0-082)', slug: 'khoa-hoc/oca' }, { label: 'OCP (1Z0-083)', slug: 'khoa-hoc/ocp' }] },
      ],
    }),
  ],
});
