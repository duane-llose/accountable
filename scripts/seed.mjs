// `npm run seed`: replaces the data with fresh sample data.
// `npm run seed -- --large` loads the large data set for performance checks.
import { fail, portInUse, run } from './lib.mjs';

const BACKEND_PORT = 8000;

if (await portInUse(BACKEND_PORT)) {
  fail(
    'Accountable is running, so the data was not reset.\n' +
      'Stop it first (press Ctrl+C in the terminal where npm run dev is running), then run npm run seed again.',
  );
}

const args = ['run', 'python', '-m', 'accountable.seed'];
if (process.argv.includes('--large')) args.push('--large');
process.exit(run('uv', args));
