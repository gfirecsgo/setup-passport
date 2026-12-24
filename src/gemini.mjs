import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { parseJsonc } from './jsonc.mjs';
import { cleanRepoUrl } from './skills.mjs';

const INSTALL_FILE = '.gemini-extension-install.json';

// Only folders that hold one of the marker files count, so leftovers are ignored.
function foldersWith(root, markers) {
  let names;
  try { names = readdirSync(root); } catch { return []; }
  return names.filter((name) => !name.startsWith('.') && markers.some((marker) => existsSync(join(root, name, marker)))).sort();
}

function extensionRepo(folder) {
  let install;
  try { install = parseJsonc(readFileSync(join(folder, INSTALL_FILE), 'utf8')); } catch { return null; }
  return ['git', 'github-release'].includes(install?.type) ? cleanRepoUrl(install.source) : null;
}

// Gemini CLI extensions and Antigravity plugins: folder names, and the repository when
// Gemini CLI recorded one. Antigravity does not document where a plugin came from.
export function scanExtensions(home) {
  const extensions = join(home, '.gemini', 'extensions');
  const plugins = join(home, '.gemini', 'config', 'plugins');
  return [
    ...foldersWith(extensions, ['gemini-extension.json', INSTALL_FILE])
      .map((name) => ({ name, agent: 'gemini', repo: extensionRepo(join(extensions, name)) })),
    ...foldersWith(plugins, ['plugin.json', join('.antigravity-plugin', 'plugin.json')])
      .map((name) => ({ name, agent: 'antigravity', repo: null })),
  ];
}
