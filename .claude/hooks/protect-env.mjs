// Claude Code PreToolUse hook: blocks any edit to a `.env` file, which holds
// real keys. File tools are blocked by path; shell commands are blocked when
// they name a `.env` file at all, since a command's effect can't be read
// reliably from its text. `.env.example` and similar files stay editable.
import { readFileSync } from 'node:fs';
import path from 'node:path';

const envFileInCommand = /(^|[\s/'"=:;&|(<>])\.env(?=$|[\s'";&|)<>])/;

const { tool_name: toolName, tool_input: input = {} } = JSON.parse(readFileSync(0, 'utf8'));

if (touchesEnvFile(toolName, input)) {
  process.stderr.write(
    'Blocked by .claude/hooks/protect-env.mjs: .env holds real keys and must not be edited by the agent. Ask the user to change it.\n',
  );
  process.exit(2);
}

function touchesEnvFile(tool, toolInput) {
  if (tool === 'Bash') return envFileInCommand.test(toolInput.command ?? '');
  const filePath = toolInput.file_path ?? toolInput.notebook_path ?? '';
  return path.basename(filePath) === '.env';
}
