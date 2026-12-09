// `npm run check`: formatting, lint, complexity, types, secrets, then every
// test suite with coverage. `--quick` leaves out the end-to-end tests.
// Every step runs even after one fails; exits 1 if any failed.
import { fail, hasCommand } from './lib.mjs';
import { runSteps, testSuites } from './steps.mjs';

const quick = process.argv.includes('--quick');

if (!hasCommand('gitleaks', ['version'])) {
  fail('npm run check needs gitleaks. Install it from https://github.com/gitleaks/gitleaks and run it again.');
}

const gitleaks = ['detect', '--no-banner', '--redact', '--config', '.gitleaks.toml'];

const checks = [
  { name: 'Frontend format (Prettier)', command: 'npm', args: ['run', 'format:check', '-w', 'frontend'] },
  { name: 'Frontend lint and complexity (ESLint)', command: 'npm', args: ['run', 'lint', '-w', 'frontend'] },
  { name: 'Frontend types (tsc)', command: 'npm', args: ['run', 'typecheck', '-w', 'frontend'] },
  { name: 'Backend format (ruff format)', command: 'uv', args: ['run', 'ruff', 'format', '--check'] },
  { name: 'Backend lint and complexity (ruff check)', command: 'uv', args: ['run', 'ruff', 'check'] },
  { name: 'Backend types (ty)', command: 'uv', args: ['run', 'ty', 'check'] },
  { name: 'Secrets in git history (gitleaks)', command: 'gitleaks', args: gitleaks },
  { name: 'Secrets in working files (gitleaks)', command: 'gitleaks', args: [...gitleaks, '--no-git'] },
];

process.exit(runSteps([...checks, ...testSuites({ e2e: !quick })]));
