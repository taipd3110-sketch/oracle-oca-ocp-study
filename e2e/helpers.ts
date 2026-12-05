import { expect, type Page, type TestInfo } from '@playwright/test';

/** Deploy base of the current project, e.g. "/" or "/oracle-oca-ocp-study/". */
export function basePath(info: TestInfo): string {
  return new URL(info.project.use.baseURL as string).pathname;
}

/** Collects uncaught page errors and console errors; call `assertClean()` at the end. */
export function watchErrors(page: Page) {
  const errors: string[] = [];
  page.on('pageerror', e => errors.push(`pageerror: ${e.message}`));
  page.on('console', m => { if (m.type() === 'error') errors.push(`console: ${m.text()}`); });
  return { errors, assertClean: () => expect(errors, errors.join('\n')).toEqual([]) };
}

/** Clicks `link` and returns the HTTP status of the document it navigates to. */
export async function clickAndGetStatus(page: Page, link: ReturnType<Page['locator']>): Promise<number> {
  const href = await link.getAttribute('href');
  const target = new URL(href!, page.url()).href.split('#')[0];
  const [resp] = await Promise.all([
    page.waitForResponse(r => r.request().isNavigationRequest() && r.url() === target),
    link.click(),
  ]);
  await page.waitForLoadState('domcontentloaded');
  return resp.status();
}
