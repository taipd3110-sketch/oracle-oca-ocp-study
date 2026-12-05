// Roadmap, RoadmapTracker and TodayCard (test plan 4.1: RM-01..07, RM-09).
// No Supabase: progress lives only in localStorage `oracle-study-progress-v1`.
import { expect, test, type Page } from '@playwright/test';
import { basePath, clickAndGetStatus, watchErrors } from './helpers';

const KEY = 'oracle-study-progress-v1';
const today = (page: Page) => page.locator('section.today-card');
const dayBox = (page: Page, d: number) => page.getByRole('checkbox', { name: `Hoàn thành ngày ${d}`, exact: true });

async function storedDays(page: Page): Promise<string[]> {
  return page.evaluate(k => Object.keys(JSON.parse(localStorage.getItem(k) ?? '{}').days ?? {}), KEY);
}

test('RM-01 home shows TodayCard on day 1 with 0/30 when there is no progress', async ({ page }) => {
  const err = watchErrors(page);
  const resp = await page.goto('');
  expect(resp?.status()).toBe(200);
  await expect(today(page).locator('#today-title')).toHaveText(/^Ngày 1: Kiến trúc Oracle Database$/);
  await expect(today(page)).toContainText('Instance, SGA/PGA');
  await expect(today(page).getByRole('img')).toHaveAttribute('aria-label', 'Hoàn thành 0/30 ngày');
  err.assertClean();
});

test('home hero link "Bắt đầu lộ trình" opens the roadmap (RM-03: 30 days, OCA 1-14, OCP 15-30)', async ({ page }, info) => {
  const err = watchErrors(page);
  await page.goto('');
  const link = page.getByRole('link', { name: 'Bắt đầu lộ trình' });
  expect(await clickAndGetStatus(page, link)).toBe(200);
  await expect(page).toHaveURL(new RegExp(`${basePath(info)}roadmap/$`));
  await expect(page.locator('h1')).toHaveText('Lộ trình 30 ngày');
  const oca = page.locator('.roadmap section').filter({ has: page.getByRole('heading', { name: 'OCA: 1Z0-082' }) });
  const ocp = page.locator('.roadmap section').filter({ has: page.getByRole('heading', { name: 'OCP: 1Z0-083' }) });
  await expect(oca.locator('ol.days > li')).toHaveCount(14);
  await expect(ocp.locator('ol.days > li')).toHaveCount(16);
  await expect(oca.locator('li').first()).toHaveAttribute('id', 'ngay-1');
  await expect(ocp.locator('ol.days > li').first()).toHaveAttribute('id', 'ngay-15');
  // Every day except 30 has lesson/lab/practice links.
  for (let d = 1; d <= 29; d++) {
    await expect(page.locator(`#ngay-${d} .links a`).first(), `day ${d} has links`).toBeVisible();
  }
  await expect(page.locator('#ngay-30 .links a')).toHaveCount(0);
  err.assertClean();
});

test('RM-02 TodayCard "Mở ngày 1 →" goes to the roadmap anchor #ngay-1', async ({ page }, info) => {
  await page.goto('');
  const btn = today(page).getByRole('link', { name: /Mở ngày 1/ });
  await expect(btn).toHaveAttribute('href', `${basePath(info)}roadmap/#ngay-1`);
  expect(await clickAndGetStatus(page, btn)).toBe(200);
  await expect(page).toHaveURL(new RegExp(`${basePath(info)}roadmap/#ngay-1$`));
  await expect(page.locator('#ngay-1')).toBeInViewport();
});

test('RM-04/05/06 tick day 1 persists after reload, TodayCard follows; untick reverts', async ({ page }) => {
  const err = watchErrors(page);
  await page.goto('roadmap/');
  await expect(page.locator('.summary')).toContainText('Đã xong 0/30 ngày');
  await dayBox(page, 1).check();
  await expect(page.locator('#ngay-1')).toHaveClass(/done/);
  await expect(page.locator('#ngay-1 .badge')).toHaveText('Đã xong');
  expect(await storedDays(page)).toEqual(['1']);

  await page.reload();
  await expect(dayBox(page, 1)).toBeChecked();
  await expect(dayBox(page, 2)).not.toBeChecked();
  await expect(page.locator('.summary')).toContainText('Đã xong 1/30 ngày');
  await expect(page.getByRole('progressbar', { name: 'Tiến độ lộ trình' })).toHaveAttribute('aria-valuenow', '1');

  // RM-05: home now suggests day 2.
  await page.goto('');
  await expect(today(page).locator('#today-title')).toHaveText(/^Ngày 2: /);
  await expect(today(page).getByRole('img')).toHaveAttribute('aria-label', 'Hoàn thành 1/30 ngày');
  await expect(today(page).getByRole('link', { name: /Mở ngày 2/ })).toBeVisible();

  // RM-06: untick day 1, home goes back to day 1.
  await page.goto('roadmap/');
  await dayBox(page, 1).uncheck();
  await page.reload();
  await expect(dayBox(page, 1)).not.toBeChecked();
  await expect(page.locator('.summary')).toContainText('Đã xong 0/30 ngày');
  await page.goto('');
  await expect(today(page).locator('#today-title')).toHaveText(/^Ngày 1: /);
  await expect(today(page).getByRole('img')).toHaveAttribute('aria-label', 'Hoàn thành 0/30 ngày');
  err.assertClean();
});

test('TodayCard skips a gap: days 1-3 and 5 done suggests day 4', async ({ page }) => {
  await page.goto('roadmap/');
  for (const d of [1, 2, 3, 5]) await dayBox(page, d).check();
  await page.goto('');
  await expect(today(page).locator('#today-title')).toHaveText(/^Ngày 4: Oracle Net Services$/);
  await expect(today(page).getByRole('img')).toHaveAttribute('aria-label', 'Hoàn thành 4/30 ngày');
});

test('RM-09 ticking all 30 days gives 30/30 without errors', async ({ page }) => {
  const err = watchErrors(page);
  await page.goto('roadmap/');
  for (let d = 1; d <= 30; d++) await dayBox(page, d).check();
  await page.reload();
  await expect(page.locator('.summary')).toContainText('Đã xong 30/30 ngày');
  await expect(page.getByRole('progressbar', { name: 'Tiến độ lộ trình' })).toHaveAttribute('aria-valuenow', '30');
  await page.goto('');
  await expect(today(page).getByRole('img')).toHaveAttribute('aria-label', 'Hoàn thành 30/30 ngày');
  // Current behaviour: card falls back to the last day (no "completed" message, see BUG-T03-01).
  await expect(today(page).locator('#today-title')).toHaveText(/^Ngày 30: /);
  err.assertClean();
});

// Expected failure until BUG-T03-01 is fixed; Playwright flags it as soon as it starts passing.
test('RM-09 TodayCard reports completion at 30/30 instead of "Ngày 30" (BUG-T03-01)', async ({ page }) => {
  test.fail(true, 'BUG-T03-01: TodayCard has no completed state');
  await page.addInitScript(([k, days]) => {
    if (!localStorage.getItem(k)) localStorage.setItem(k, JSON.stringify({ days }));
  }, [KEY, Object.fromEntries(Array.from({ length: 30 }, (_, i) => [String(i + 1), true]))] as const);
  await page.goto('');
  await expect(today(page).getByRole('img')).toHaveAttribute('aria-label', 'Hoàn thành 30/30 ngày');
  await expect(today(page).locator('#today-title')).not.toHaveText(/^Ngày \d+: /, { timeout: 2000 });
  await expect(today(page).getByRole('link', { name: /Mở ngày 30/ })).toHaveCount(0, { timeout: 2000 });
});

test('RM-07 (link part) roadmap lesson/lab/practice links carry the base and open', async ({ page }, info) => {
  const base = basePath(info);
  await page.goto('roadmap/');
  const links = page.locator('#ngay-3 .links a');
  await expect(links).toHaveCount(3);
  await expect(links.nth(0)).toHaveAttribute('href', `${base}lessons/oca/03-quan-ly-instance/`);
  await expect(links.nth(1)).toHaveAttribute('href', `${base}labs/lab-04-instance/`);
  await expect(links.nth(2)).toHaveAttribute('href', `${base}luyen-thi/?exam=1z0-082&topic=instance`);
  expect(await clickAndGetStatus(page, links.nth(0))).toBe(200);
  await expect(page.locator('h1')).toContainText('Ngày 3');
  await page.goBack();
  expect(await clickAndGetStatus(page, page.locator('#ngay-3 .links a').nth(2))).toBe(200);
  await expect(page).toHaveURL(/\/luyen-thi\/\?exam=1z0-082&topic=instance$/);
});
