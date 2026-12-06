/**
 * The test fixture every spec uses. It:
 * - resets the database to the sample data once per test file,
 * - fixes the browser's date to the backend's ACCOUNTABLE_TODAY,
 * - fails the test on any console error or warning, or uncaught error,
 * - fails the test on any request that leaves 127.0.0.1.
 */
import { test as base, expect, request as playwrightRequest } from '@playwright/test';

export const BACKEND = 'http://127.0.0.1:8001';
export const TODAY = '2026-06-15';

let lastResetFile: string | null = null;

export async function resetDatabase() {
  const context = await playwrightRequest.newContext();
  const response = await context.post(`${BACKEND}/api/testing/reset`);
  expect(response.status(), 'database reset').toBe(204);
  await context.dispose();
}

/** The fixed "today" at the current local time of day, so times the browser
 * creates line up with times the backend creates. */
export function fixedNow(): Date {
  const real = new Date();
  const [y, m, d] = TODAY.split('-').map(Number);
  return new Date(y, m - 1, d, real.getHours(), real.getMinutes(), real.getSeconds());
}

type Fixtures = {
  problems: string[];
};

export const test = base.extend<Fixtures>({
  problems: [
    async ({ page }, use, testInfo) => {
      if (lastResetFile !== testInfo.file) {
        await resetDatabase();
        lastResetFile = testInfo.file;
      }

      const problems: string[] = [];
      page.on('console', (message) => {
        const type = message.type();
        if (type === 'error' || type === 'warning') {
          problems.push(`console ${type}: ${message.text()}`);
        }
      });
      page.on('pageerror', (error) => problems.push(`page error: ${error.message}`));

      await page.route('**/*', async (route) => {
        const url = new URL(route.request().url());
        const local = ['127.0.0.1', 'localhost'].includes(url.hostname);
        if (!local && !['data:', 'blob:'].includes(url.protocol)) {
          problems.push(`request left 127.0.0.1: ${url.href}`);
          return route.abort();
        }
        if (!local) return route.fallback();
        // Local requests are fetched by Playwright rather than the browser.
        // Chromium aborts loads with ERR_NETWORK_CHANGED whenever a network
        // interface appears or goes away (Docker containers starting, a VPN),
        // which has nothing to do with the app.
        try {
          const response = await route.fetch({ maxRedirects: 0 });
          return await route.fulfill({ response });
        } catch {
          return route.abort('connectionrefused').catch(() => {});
        }
      });

      await page.clock.install({ time: fixedNow() });

      await use(problems);

      expect(problems, 'console errors, warnings or outside requests').toEqual([]);
    },
    { auto: true },
  ],
});

export { expect };
