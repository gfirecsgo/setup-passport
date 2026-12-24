import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { cleanRepoUrl } from './skills.mjs';

// Plugins from these origins are not installed from a marketplace.
const NOT_A_MARKETPLACE = ['inline', 'skills-dir', 'synced'];
const PLUGIN_ID = /^(\w[\w.-]*)@(\w[\w.-]*)$/;

function readJson(path) {
  try { return JSON.parse(readFileSync(path, 'utf8')); } catch { return null; }
}

// The id is printed inside a command, so anything unusual is refused.
export function parsePluginId(id) {
  const [, name, marketplace] = String(id).match(PLUGIN_ID) ?? [];
  return name && !NOT_A_MARKETPLACE.includes(marketplace) ? { name, marketplace } : null;
}

function marketplaceRepo(entry) {
  const source = entry?.source;
  if (source?.source === 'github') return cleanRepoUrl(`https://github.com/${source.repo}`);
  return source?.source === 'git' ? cleanRepoUrl(source.url) : null;
}

// Only plugin names, marketplace names and repository addresses leave the settings files.
export function scanPlugins({ cwd, home }) {
  // From lowest to highest precedence: a project can turn off a plugin of the user.
  const settings = [
    join(home, '.claude', 'settings.json'),
    join(cwd, '.claude', 'settings.json'),
    join(cwd, '.claude', 'settings.local.json'),
  ].map(readJson);
  const enabled = Object.assign({}, ...settings.map((item) => item?.enabledPlugins));
  const marketplaces = Object.assign(
    {},
    readJson(join(home, '.claude', 'plugins', 'known_marketplaces.json')),
    ...settings.map((item) => item?.extraKnownMarketplaces),
  );
  return Object.keys(enabled)
    .filter((id) => enabled[id] === true && parsePluginId(id))
    .sort()
    .map((id) => ({ name: id, repo: marketplaceRepo(marketplaces[parsePluginId(id).marketplace]) }));
}

function markdownFiles(folder, shown) {
  let entries;
  try { entries = readdirSync(folder, { withFileTypes: true }); } catch { return []; }
  return entries.flatMap((entry) => {
    if (entry.name.startsWith('.')) return [];
    if (entry.isDirectory()) return markdownFiles(join(folder, entry.name), `${shown}/${entry.name}`);
    return entry.name.endsWith('.md') ? [`${shown}/${entry.name}`] : [];
  });
}

// Files the person wrote for Claude Code in their home. Names only, never the content.
export function scanPersonalFiles(home) {
  const root = join(home, '.claude');
  return [
    ...(existsSync(join(root, 'CLAUDE.md')) ? ['~/.claude/CLAUDE.md'] : []),
    ...markdownFiles(join(root, 'agents'), '~/.claude/agents').sort(),
    ...markdownFiles(join(root, 'commands'), '~/.claude/commands').sort(),
  ];
}
