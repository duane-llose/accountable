import { existsSync, mkdirSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig, devices } from '@playwright/test';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

export const BACKEND_PORT = 8001;
export const FRONTEND_PORT = 5174;
export const TODAY = '2026-06-15';

// One database for the whole run, in a temp folder. The variable is set once
// in the main process and inherited by the workers.
process.env.ACCOUNTABLE_E2E_DIR ??= path.join(os.tmpdir(), `accountable-e2e-${Date.now()}`);
const dataDir = process.env.ACCOUNTABLE_E2E_DIR;
mkdirSync(dataDir, { recursive: true });

const serverEnv = {
  ACCOUNTABLE_DB: path.join(dataDir, 'accountable.db'),
  ACCOUNTABLE_TEST: '1',
  ACCOUNTABLE_TODAY: TODAY,
  ACCOUNTABLE_BACKEND_PORT: String(BACKEND_PORT),
  ACCOUNTABLE_FRONTEND_PORT: String(FRONTEND_PORT),
};

function installed(paths: string[]): boolean {
  return paths.some((p) => existsSync(p));
}

const chromeInstalled = installed([
  '/opt/google/chrome/chrome',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
]);
const edgeInstalled = installed([
  '/opt/microsoft/msedge/msedge',
  '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge',
  'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
  'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe',
]);

const desktop = { ...devices['Desktop Chrome'], viewport: { width: 1440, height: 900 } };

const projects = [
  chromeInstalled
    ? { name: 'chrome', use: { ...desktop, channel: 'chrome' } }
    : // Google Chrome isn't installed here: use Playwright's own Chromium build.
      { name: 'chromium', use: desktop },
];
if (edgeInstalled) projects.push({ name: 'edge', use: { ...desktop, channel: 'msedge' } });

export default defineConfig({
  testDir: './tests',
  // Every file shares one database and resets it when it starts.
  workers: 1,
  fullyParallel: false,
  forbidOnly: !!process.env.CI,
  retries: 0,
  timeout: 30_000,
  expect: { timeout: 5_000 },
  // CI also writes an HTML report, which the workflow uploads when a run fails.
  reporter: process.env.CI ? [['list'], ['html', { open: 'never' }]] : [['list']],
  use: {
    baseURL: `http://127.0.0.1:${FRONTEND_PORT}`,
    timezoneId: Intl.DateTimeFormat().resolvedOptions().timeZone,
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  projects,
  webServer: [
    {
      command: `uv run uvicorn accountable.main:app --host 127.0.0.1 --port ${BACKEND_PORT}`,
      cwd: root,
      url: `http://127.0.0.1:${BACKEND_PORT}/api/meta`,
      env: serverEnv,
      reuseExistingServer: false,
      timeout: 120_000,
    },
    {
      // A production build, served with the same /api proxy as `npm run dev`:
      // no live-reload socket, and it runs alongside a running `npm run dev`.
      command: 'npm run build -w frontend && npm run preview -w frontend',
      cwd: root,
      url: `http://127.0.0.1:${FRONTEND_PORT}`,
      env: serverEnv,
      reuseExistingServer: false,
      timeout: 120_000,
    },
  ],
});
