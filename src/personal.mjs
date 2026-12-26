import { existsSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

// Files a person writes for each agent in their home: single files, then folders and
// the file type to look for. Settings and logins are left out on purpose.
const AGENTS = [
  ['.claude', ['CLAUDE.md'], [['agents', '.md'], ['commands', '.md']]],
  ['.codex', ['AGENTS.md', 'AGENTS.override.md'], [['agents', '.toml'], ['prompts', '.md']]],
  ['.gemini', ['GEMINI.md', 'AGENTS.md'], [['agents', '.md'], ['commands', '.toml'], ['policies', '.toml']]],
  // Shared by the Antigravity CLI, app and editor.
  ['.gemini/config', ['GEMINI.md', 'AGENTS.md'], [['agents', '.md'], ['rules', '.md']]],
];

function filesIn(folder, shown, type) {
  let entries;
  try { entries = readdirSync(folder, { withFileTypes: true }); } catch { return []; }
  return entries.flatMap((entry) => {
    if (entry.name.startsWith('.')) return [];
    if (entry.isDirectory()) return filesIn(join(folder, entry.name), `${shown}/${entry.name}`, type);
    return entry.name.endsWith(type) ? [`${shown}/${entry.name}`] : [];
  });
}

// Names only, never the content.
export function scanPersonalFiles(home) {
  return AGENTS.flatMap(([root, files, folders]) => [
    ...files.filter((name) => existsSync(join(home, root, name))).map((name) => `~/${root}/${name}`),
    ...folders.flatMap(([name, type]) => filesIn(join(home, root, name), `~/${root}/${name}`, type).sort()),
  ]);
}
