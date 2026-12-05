// @ts-check
import { defineConfig } from 'astro/config';
import starlight from '@astrojs/starlight';
import react from '@astrojs/react';
import rehypeBase from './src/plugins/rehype-base.mjs';

const BASE = process.env.BASE_PATH ?? '/';

export default defineConfig({
  site: process.env.SITE_URL ?? 'https://taipd3110-sketch.github.io',
  base: BASE,
  trailingSlash: 'always',
  markdown: { rehypePlugins: [[rehypeBase, BASE]] },
  integrations: [
    react(),
    starlight({
      title: 'Oracle DBA Study',
      description: 'Lộ trình 30 ngày ôn thi OCA/OCP Oracle 19c, lab và sổ tay DBA',
      defaultLocale: 'root',
      locales: { root: { label: 'Tiếng Việt', lang: 'vi' } },
      customCss: ['./src/styles/theme.css'],
      sidebar: [
        { label: 'Bắt đầu', items: [{ label: 'Trang chủ', slug: 'index' }, { label: 'Lộ trình 30 ngày', slug: 'roadmap' }] },
        { label: 'Luyện thi', items: [{ label: 'Luyện tập & thi mô phỏng', slug: 'luyen-thi' }, { label: 'Nhập ngân hàng câu hỏi', slug: 'luyen-thi/admin' }] },
        { label: 'Bài học OCA (1Z0-082)', items: [{ autogenerate: { directory: 'lessons/oca' } }] },
        { label: 'Bài học OCP (1Z0-083)', items: [{ autogenerate: { directory: 'lessons/ocp' } }] },
        { label: 'Lab thực hành', items: [{ autogenerate: { directory: 'labs' } }] },
        { label: 'Mô hình triển khai', items: [{ autogenerate: { directory: 'architectures' } }] },
        { label: 'Tuning', items: [{ autogenerate: { directory: 'tuning' } }] },
        { label: 'Sổ tay lệnh', items: [{ autogenerate: { directory: 'commands' } }] },
        { label: 'Thuật ngữ', slug: 'glossary' },
      ],
    }),
  ],
});
