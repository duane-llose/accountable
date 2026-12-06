// Small helpers shared by the scripts. Node built-ins only.
import { spawnSync } from 'node:child_process';
import net from 'node:net';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const isWindows = process.platform === 'win32';

/** Runs a command, inheriting the terminal, and returns its exit code. */
export function run(command, args, options = {}) {
  const result = spawnSync(command, args, {
    cwd: root,
    stdio: 'inherit',
    shell: isWindows,
    ...options,
  });
  if (result.error) throw result.error;
  return result.status ?? 1;
}

/** True when the command can be found and runs. */
export function hasCommand(command, args = ['--version']) {
  const result = spawnSync(command, args, { stdio: 'ignore', shell: isWindows });
  return !result.error && result.status === 0;
}

/** True when something is listening on 127.0.0.1:port. */
export function portInUse(port, host = '127.0.0.1') {
  return new Promise((resolve) => {
    const socket = net.connect({ port, host });
    socket.once('connect', () => {
      socket.destroy();
      resolve(true);
    });
    socket.once('error', () => resolve(false));
    socket.setTimeout(1000, () => {
      socket.destroy();
      resolve(false);
    });
  });
}

/** Waits until something listens on the port, or gives up after `timeoutMs`. */
export async function waitForPort(port, timeoutMs = 60_000) {
  const started = Date.now();
  while (Date.now() - started < timeoutMs) {
    if (await portInUse(port)) return true;
    await new Promise((r) => setTimeout(r, 300));
  }
  return false;
}

export function fail(message) {
  console.error(`\n${message}\n`);
  process.exit(1);
}
