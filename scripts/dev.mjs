// `npm run dev`: installs anything missing, starts the backend and the
// frontend together, and opens the browser on the dashboard.
// Node built-ins only, so it runs before `npm install`.
import { spawn } from 'node:child_process';
import { existsSync, statSync } from 'node:fs';
import path from 'node:path';
import { fail, hasCommand, isWindows, portInUse, root, run, waitForPort } from './lib.mjs';

const BACKEND_PORT = 8000;
const FRONTEND_PORT = 5173;
const URL = `http://127.0.0.1:${FRONTEND_PORT}`;

function newer(a, b) {
  return statSync(a).mtimeMs > statSync(b).mtimeMs;
}

function openBrowser(url) {
  if (process.env.ACCOUNTABLE_NO_BROWSER === '1') return;
  const [command, args] =
    process.platform === 'darwin'
      ? ['open', [url]]
      : isWindows
        ? ['cmd', ['/c', 'start', '', url]]
        : ['xdg-open', [url]];
  try {
    const child = spawn(command, args, { stdio: 'ignore', detached: true });
    child.on('error', () => console.log(`Open ${url} in your browser.`));
    child.unref();
  } catch {
    console.log(`Open ${url} in your browser.`);
  }
}

const major = Number(process.versions.node.split('.')[0]);
if (major < 24) fail(`Accountable needs Node 24 or later. This is Node ${process.versions.node}.`);
if (!hasCommand('uv')) {
  fail('Accountable needs uv to run its backend. Install it from https://docs.astral.sh/uv/ and run npm run dev again.');
}

const npmMarker = path.join(root, 'node_modules', '.package-lock.json');
if (!existsSync(npmMarker) || newer(path.join(root, 'package-lock.json'), npmMarker)) {
  console.log('Installing the frontend packages (first run only)...');
  if (run('npm', ['install']) !== 0) fail('npm install failed. See the messages above.');
}

const venv = path.join(root, '.venv');
if (!existsSync(venv) || newer(path.join(root, 'uv.lock'), venv)) {
  console.log('Installing the backend packages (first run only)...');
  if (run('uv', ['sync']) !== 0) fail('uv sync failed. See the messages above.');
}

for (const [port, what] of [
  [BACKEND_PORT, 'backend'],
  [FRONTEND_PORT, 'frontend'],
]) {
  if (await portInUse(port)) {
    fail(`Port ${port}, used by the ${what}, is already in use. Is Accountable already running in another terminal?`);
  }
}

const concurrently = path.join(root, 'node_modules', 'concurrently', 'dist', 'bin', 'index.js');
const backend = `uv run uvicorn accountable.main:app --host 127.0.0.1 --port ${BACKEND_PORT} --reload --reload-dir backend`;
const frontend = 'npm run dev -w frontend';

const servers = spawn(
  process.execPath,
  [concurrently, '--kill-others', '--names', 'api,web', '--prefix-colors', 'cyan,green', backend, frontend],
  { cwd: root, stdio: 'inherit', env: { ...process.env, ACCOUNTABLE_BACKEND_PORT: String(BACKEND_PORT) } },
);

const stop = () => servers.kill('SIGINT');
process.on('SIGINT', stop);
process.on('SIGTERM', stop);
servers.on('exit', (code) => process.exit(code ?? 0));

const ready = (await waitForPort(BACKEND_PORT, 120_000)) && (await waitForPort(FRONTEND_PORT, 120_000));
if (ready) {
  console.log(`\nAccountable is running at ${URL}  (press Ctrl+C to stop)\n`);
  openBrowser(URL);
} else {
  console.log(`\nThe servers are taking a while to start. When they're ready, open ${URL}\n`);
}
