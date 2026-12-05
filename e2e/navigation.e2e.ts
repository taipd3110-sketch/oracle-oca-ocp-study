// Lessons, navigation and base path (test plan 4.2: NV-05, NV-08) plus the 404 page.
import { expect, test, type Page } from '@playwright/test';
import { basePath, clickAndGetStatus, watchErrors } from './helpers';

const sidebar = (page: Page) => page.locator('#starlight__sidebar');

const SECTIONS = [
  { name: 'OCA lesson', dir: 'lessons/oca/' },
  { name: 'OCP lesson', dir: 'lessons/ocp/' },
  { name: 'lab', dir: 'labs/' },
  { name: 'command', dir: 'commands/' },
  { name: 'architecture', dir: 'architectures/' },
  { name: 'tuning', dir: 'tuning/' },
];

for (const s of SECTIONS) {
  test(`sidebar → ${s.name} page returns 200 with a title`, async ({ page }, info) => {
    const err = watchErrors(page);
    const prefix = `${basePath(info)}${s.dir}`;
    await page.goto('roadmap/');
    // First page of the group that is not the section index.
    const link = sidebar(page).locator(`a[href^="${prefix}"]:not([href="${prefix}"])`).first();
    await expect(link).toBeVisible();
    const label = (await link.innerText()).trim();
    expect(await clickAndGetStatus(page, link)).toBe(200);
    await expect(page).toHaveURL(new RegExp(`^[^?#]*${prefix}[^/]+/$`));
    const h1 = page.locator('main h1, h1#_top').first();
    await expect(h1).toBeVisible();
    expect((await h1.innerText()).trim().length).toBeGreaterThan(0);
    await expect(page).toHaveTitle(/\| Oracle DBA Study$/);
    expect(await page.title()).toContain(label.split('\n')[0].trim());
    // Current page is marked in the sidebar.
    await expect(sidebar(page).locator('a[aria-current="page"]')).toHaveAttribute('href', new URL(page.url()).pathname);
    // NV-08: public study pages do not require login.
    await expect(page.locator('input[type="email"]')).toHaveCount(0);
    err.assertClean();
  });
}

test('every sidebar link returns 200', async ({ page, request }, info) => {
  await page.goto('roadmap/');
  const hrefs = [...new Set(await sidebar(page).locator('a[href]').evaluateAll(as => as.map(a => (a as HTMLAnchorElement).getAttribute('href')!)))];
  expect(hrefs.length).toBeGreaterThan(50);
  const bad: string[] = [];
  for (const h of hrefs) {
    expect(h.startsWith(basePath(info)), `${h} starts with base`).toBe(true);
    const r = await request.get(new URL(h, page.url()).href);
    if (r.status() !== 200) bad.push(`${r.status()} ${h}`);
  }
  expect(bad).toEqual([]);
});

test('NV-05 all same-origin links and assets are prefixed with the base path', async ({ page }, info) => {
  const base = basePath(info);
  const pages = ['', 'roadmap/', 'lessons/oca/01-kien-truc/', 'labs/', 'commands/monitor-hang-ngay/', 'architectures/rac/', 'tuning/', 'glossary/', 'luyen-thi/'];
  const offenders: string[] = [];
  for (const p of pages) {
    await page.goto(p);
    await page.waitForLoadState('networkidle');
    const urls = await page.evaluate(() => {
      const out: string[] = [];
      document.querySelectorAll('a[href], link[href], script[src], img[src], source[srcset], form[action]').forEach(el => {
        const raw = el.getAttribute('href') ?? el.getAttribute('src') ?? el.getAttribute('action') ?? el.getAttribute('srcset')!;
        if (raw.startsWith('#') || /^(mailto|tel|javascript|data):/.test(raw)) return;
        out.push(raw);
      });
      return out;
    });
    for (const raw of urls) {
      const u = new URL(raw, page.url());
      if (u.origin !== new URL(page.url()).origin) continue;
      if (!u.pathname.startsWith(base)) offenders.push(`${p || '/'}: ${raw}`);
    }
  }
  expect(offenders).toEqual([]);
});

test('NV-05 React island links (TodayCard, RoadmapTracker) use the base', async ({ page }, info) => {
  const base = basePath(info);
  await page.goto('');
  const todayHrefs = await page.locator('section.today-card a').evaluateAll(as => as.map(a => a.getAttribute('href')!));
  await page.goto('roadmap/');
  const roadmapHrefs = await page.locator('.roadmap a').evaluateAll(as => as.map(a => a.getAttribute('href')!));
  expect(roadmapHrefs.length).toBeGreaterThan(60);
  for (const h of [...todayHrefs, ...roadmapHrefs]) expect(h.startsWith(base), h).toBe(true);
});

test('404 page: unknown URL returns 404 with Starlight 404 and working base-prefixed links', async ({ page }, info) => {
  const base = basePath(info);
  // Deep path: on GitHub Pages 404.html is served at any depth, so relative links would break.
  const resp = await page.goto('khong-ton-tai/sau/hon/');
  expect(resp?.status()).toBe(404);
  await expect(page.locator('h1')).toHaveText('404');
  await expect(page).toHaveTitle(/Oracle DBA Study/);
  const sameOrigin = await page.locator('a[href], link[rel="stylesheet"]').evaluateAll(els =>
    els.map(e => e.getAttribute('href')!).filter(h => !h.startsWith('#') && !/^https?:/.test(h)));
  for (const h of sameOrigin) expect(new URL(h, page.url()).pathname.startsWith(base), h).toBe(true);
  // Styles loaded (CSS path resolved from a deep URL).
  const bg = await page.evaluate(() => getComputedStyle(document.body).getPropertyValue('--sl-color-bg'));
  expect(bg.trim()).not.toBe('');
  // A link back home works.
  const home = page.locator(`a[href="${base}"]`).first();
  expect(await clickAndGetStatus(page, home)).toBe(200);
  await expect(page.locator('section.today-card')).toBeVisible();
});
