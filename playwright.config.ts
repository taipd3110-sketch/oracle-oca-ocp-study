import { chromium, defineConfig, devices } from '@playwright/test';
import { existsSync } from 'node:fs';

// Ports and outDirs must match e2e/serve.mjs.
const ROOT = 'http://127.0.0.1:4410/';
const BASE = 'http://127.0.0.1:4411/oracle-oca-ocp-study/';

// Use Playwright's own Chromium when installed; otherwise fall back to PW_CHROMIUM_PATH or a
// preinstalled browser (sandboxes where `npx playwright install` cannot download).
function executablePath(): string | undefined {
  if (process.env.PW_CHROMIUM_PATH) return process.env.PW_CHROMIUM_PATH;
  if (existsSync(chromium.executablePath())) return undefined;
  return ['/opt/pw-browsers/chromium'].find(p => existsSync(p));
}

export default defineConfig({
  testDir: './e2e',
  testMatch: '**/*.e2e.ts', // not *.test.ts / *.spec.ts, so Vitest never picks these up
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? 'github' : 'list',
  use: {
    trace: 'retain-on-failure',
    launchOptions: { executablePath: executablePath() },
  },
  projects: [
    { name: 'base-root', use: { ...devices['Desktop Chrome'], baseURL: ROOT } },
    { name: 'base-repo', use: { ...devices['Desktop Chrome'], baseURL: BASE } },
  ],
  webServer: {
    command: 'node e2e/serve.mjs',
    url: BASE,
    timeout: 600_000,
    reuseExistingServer: !process.env.CI,
    stdout: 'pipe',
  },
});
