// Runs a list of steps, every one even after one fails, then prints a summary.
import { run } from './lib.mjs';

/** The test suites `npm test` runs. Unit suites enforce 80% coverage. */
export function testSuites({ e2e = true } = {}) {
  const suites = [
    {
      name: 'Frontend unit (typecheck + Vitest, coverage)',
      command: 'npm',
      args: ['run', 'test:unit', '-w', 'frontend', '--', '--allowOnly=false', '--coverage'],
    },
    { name: 'Backend (pytest, coverage)', command: 'uv', args: ['run', 'pytest', '--cov'] },
  ];
  if (e2e) {
    suites.push({
      name: 'End-to-end (typecheck + Playwright)',
      command: 'npm',
      args: ['test', '-w', 'e2e', '--', '--forbid-only'],
    });
  }
  return suites;
}

/** Runs each step and returns the process exit code: 1 if any step failed. */
export function runSteps(steps) {
  const results = [];
  for (const step of steps) {
    console.log(`\n=== ${step.name} ===\n`);
    const started = Date.now();
    let code;
    try {
      code = run(step.command, step.args);
    } catch (error) {
      console.error(`Could not start ${step.command}: ${error.message}`);
      code = 1;
    }
    results.push({ name: step.name, passed: code === 0, seconds: (Date.now() - started) / 1000 });
  }

  console.log('\n=== Summary ===\n');
  for (const r of results) {
    console.log(`${r.passed ? 'PASS' : 'FAIL'}  ${r.name} (${r.seconds.toFixed(0)} s)`);
  }
  const failed = results.filter((r) => !r.passed).length;
  console.log(failed ? `\n${failed} of ${results.length} steps failed.` : '\nAll steps passed.');
  return failed ? 1 : 0;
}
