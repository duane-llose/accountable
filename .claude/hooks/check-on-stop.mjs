// Claude Code Stop hook: runs `npm run check:quick` when the agent finishes a
// turn. On failure it blocks the stop (exit 2) and sends the failing steps back
// to the agent to fix. It blocks only once: when the agent is already continuing
// because of this hook, it lets the agent stop, so it can never loop.
import { spawnSync } from 'node:child_process';
import { closeSync, mkdtempSync, openSync, readFileSync, rmSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const linesPerFailedStep = 60;

const event = JSON.parse(readFileSync(0, 'utf8') || '{}');
if (event.stop_hook_active) process.exit(0);

const { passed, output } = runQuickCheck();
if (passed) process.exit(0);

process.stderr.write(
  `npm run check:quick failed. Fix these, then finish (this hook will not block again this turn).\n\n${failureReport(output)}\n`,
);
process.exit(2);

/** Runs the check with stdout and stderr in one file, so each step's errors stay under its header. */
function runQuickCheck() {
  const dir = mkdtempSync(path.join(os.tmpdir(), 'check-on-stop-'));
  const logPath = path.join(dir, 'check.log');
  const log = openSync(logPath, 'w');
  try {
    const check = spawnSync('npm', ['run', 'check:quick'], {
      cwd: repoRoot,
      stdio: ['ignore', log, log],
      shell: process.platform === 'win32',
    });
    closeSync(log);
    const output = readFileSync(logPath, 'utf8') + (check.error?.message ?? '');
    return { passed: check.status === 0, output };
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

/** The summary plus the tail of each failed step's output, so the report stays short. */
function failureReport(output) {
  const sections = splitIntoSteps(output);
  const summary = sections.get('Summary');
  if (!summary) return lastLines(output, linesPerFailedStep * 2);

  const failedNames = [...summary.matchAll(/^FAIL {2}(.+) \(\d+ s\)$/gm)].map((match) => match[1]);
  const details = failedNames.map(
    (name) => `=== ${name} ===\n${lastLines(sections.get(name) ?? '', linesPerFailedStep)}`,
  );
  return [...details, `=== Summary ===\n${summary.trim()}`].join('\n\n');
}

/** Splits check output on its `=== Step name ===` headers. */
function splitIntoSteps(output) {
  const sections = new Map();
  const parts = output.split(/^=== (.+) ===$/m);
  for (let i = 1; i < parts.length; i += 2) sections.set(parts[i], parts[i + 1]);
  return sections;
}

function lastLines(text, count) {
  const lines = text.trim().split('\n');
  const dropped = lines.length - count;
  return dropped > 0
    ? [`... (${dropped} earlier lines left out)`, ...lines.slice(-count)].join('\n')
    : lines.join('\n');
}
