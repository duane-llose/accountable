// `npm test`: every suite, even after one fails, then a summary. Exits 1 if
// any suite failed. A stray `.only` counts as a failure, so a focused test
// can't quietly skip the rest.
import { run } from './lib.mjs';

const suites = [
  {
    name: 'Frontend unit (typecheck + Vitest)',
    command: 'npm',
    args: ['run', 'test:unit', '-w', 'frontend', '--', '--allowOnly=false'],
  },
  { name: 'Backend (pytest)', command: 'uv', args: ['run', 'pytest'] },
  {
    name: 'End-to-end (typecheck + Playwright)',
    command: 'npm',
    args: ['test', '-w', 'e2e', '--', '--forbid-only'],
  },
];

const results = [];
for (const suite of suites) {
  console.log(`\n=== ${suite.name} ===\n`);
  const started = Date.now();
  let code;
  try {
    code = run(suite.command, suite.args);
  } catch (error) {
    console.error(`Could not start ${suite.command}: ${error.message}`);
    code = 1;
  }
  results.push({ name: suite.name, passed: code === 0, seconds: (Date.now() - started) / 1000 });
}

console.log('\n=== Summary ===\n');
for (const r of results) {
  console.log(`${r.passed ? 'PASS' : 'FAIL'}  ${r.name} (${r.seconds.toFixed(0)} s)`);
}
const failed = results.filter((r) => !r.passed).length;
console.log(failed ? `\n${failed} of ${results.length} suites failed.` : '\nAll suites passed.');
process.exit(failed ? 1 : 0);
