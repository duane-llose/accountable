// Generates frontend/src/api/schema.d.ts from the backend's OpenAPI description.
// No server is needed: the app object describes itself.
import { mkdtempSync, rmSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fail, root, run } from './lib.mjs';

const tmp = mkdtempSync(path.join(os.tmpdir(), 'accountable-openapi-'));
const specFile = path.join(tmp, 'openapi.json');
const output = path.join(root, 'frontend', 'src', 'api', 'schema.d.ts');

try {
  const code = run('uv', [
    'run',
    'python',
    '-c',
    'import json, sys; from accountable.main import app; json.dump(app.openapi(), open(sys.argv[1], "w"), indent=2)',
    specFile,
  ]);
  if (code !== 0) fail('Could not read the API description from the backend.');

  const cli = path.join(root, 'node_modules', 'openapi-typescript', 'bin', 'cli.js');
  const genCode = run(process.execPath, [cli, specFile, '--output', output], { shell: false });
  if (genCode !== 0) fail('openapi-typescript failed.');
  console.log(`Wrote ${path.relative(root, output)}`);
} finally {
  rmSync(tmp, { recursive: true, force: true });
}
