import { execFileSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';

const HOST = /^[a-z0-9-]+(?:\.[a-z0-9-]+)+$/i;
const PATH = /^[\w.@+-]+(?:\/[\w.@+-]+)*$/;
const TOKEN = /(?:gh[a-z]_|github_pat_|glpat-|sk-|xox[a-z]-|AKIA)[\w-]{8,}/;

function safePath(path) {
  if (!PATH.test(path) || TOKEN.test(path)) return null;
  // A leading dash could be read as a command option.
  return path.split('/').some((part) => /^\.{1,2}$|^-/.test(part)) ? null : path;
}

// Git addresses can hold a user, a password or a token. Only host and repository path
// survive, and an address that is not clearly a hosted repository is dropped.
// The result is also safe to print inside a command: it has no spaces or shell characters.
export function cleanRepoUrl(url) {
  if (typeof url !== 'string') return null;
  const text = url.trim().split(/[?#]/)[0];
  const web = text.match(/^(https?|ssh|git):\/\/(?:[^/]*@)?([^/:@]+)(?::(\d+))?\/(.+)$/i);
  const scp = web ? null : text.match(/^(?:[^@/\s]+@)?([^/:@\s]+):(?!\/)(.+)$/);
  if (!web && !scp) return null;

  const scheme = web?.[1].toLowerCase() === 'http' ? 'http' : 'https';
  const host = (web ? web[2] : scp[1]).toLowerCase();
  const port = web?.[3] && /^https?$/i.test(web[1]) ? `:${web[3]}` : '';
  const path = safePath((web ? web[4] : scp[2]).replace(/\/+$/, '').replace(/\.git$/i, ''));
  if (!HOST.test(host) || !path?.includes('/')) return null;
  return `${scheme}://${host}${port}/${path}`;
}

export function cleanRepoPath(path) {
  if (typeof path !== 'string') return null;
  const folder = path.replace(/\\/g, '/').replace(/^\.\//, '').replace(/(?:^|\/)SKILL\.md$/i, '').replace(/\/+$/, '');
  return folder ? safePath(folder) : null;
}

function skillFolders(root) {
  if (!existsSync(root)) return [];
  try {
    return readdirSync(root, { withFileTypes: true })
      .filter((entry) => !entry.name.startsWith('.'))
      .filter((entry) => entry.isDirectory() || (entry.isSymbolicLink() && isDirectory(join(root, entry.name))))
      .map((entry) => entry.name);
  } catch { return []; }
}

function isDirectory(path) {
  try { return statSync(path).isDirectory(); } catch { return false; }
}

// Written by the "skills" installer (npx skills add).
function sourcesFromLock(path) {
  const sources = new Map();
  let lock;
  try { lock = JSON.parse(readFileSync(path, 'utf8')); } catch { return sources; }
  for (const [name, entry] of Object.entries(lock?.skills ?? {})) {
    if (!['github', 'gitlab', 'git'].includes(entry?.sourceType)) continue;
    const url = entry.sourceUrl ?? (entry.sourceType === 'github' ? `https://github.com/${entry.source}` : null);
    const repo = cleanRepoUrl(url);
    if (repo) sources.set(name, { repo, path: cleanRepoPath(entry.skillPath) });
  }
  return sources;
}

function sourceFromGit(folder, runner) {
  const git = (...args) => String(runner('git', ['-C', folder, ...args], {
    encoding: 'utf8',
    timeout: 3000,
    stdio: ['ignore', 'pipe', 'ignore'],
  })).trim();
  try {
    // The folder may only sit inside someone else's repository without being part of it.
    if (!git('ls-files', '--', 'SKILL.md')) return null;
    const repo = cleanRepoUrl(git('config', '--get', 'remote.origin.url'));
    return repo && { repo, path: cleanRepoPath(git('rev-parse', '--show-prefix')) };
  } catch { return null; }
}

export function scanSkills({ cwd, home, runner = execFileSync }) {
  const homeLock = sourcesFromLock(join(home, '.agents', '.skill-lock.json'));
  const projectLock = sourcesFromLock(join(cwd, 'skills-lock.json'));
  const roots = [
    ['~/.claude/skills', join(home, '.claude', 'skills'), homeLock],
    ['~/.codex/skills', join(home, '.codex', 'skills'), homeLock],
    ['~/.gemini/skills', join(home, '.gemini', 'skills'), homeLock],
    ['~/.gemini/config/skills', join(home, '.gemini', 'config', 'skills'), homeLock],
    ['~/.gemini/antigravity-cli/skills', join(home, '.gemini', 'antigravity-cli', 'skills'), homeLock],
    ['~/.agents/skills', join(home, '.agents', 'skills'), homeLock],
    ['.claude/skills', join(cwd, '.claude', 'skills'), projectLock],
    ['.gemini/skills', join(cwd, '.gemini', 'skills'), projectLock],
    ['.agents/skills', join(cwd, '.agents', 'skills'), projectLock],
    ['skills', join(cwd, 'skills'), projectLock],
  ];
  const found = new Map();
  for (const [folder, root, lock] of roots) {
    for (const name of skillFolders(root)) {
      if (found.get(name)?.repo) continue;
      const source = lock.get(name) ?? sourceFromGit(join(root, name), runner);
      if (found.has(name) && !source) continue;
      found.set(name, { name, folder: found.get(name)?.folder ?? folder, repo: source?.repo ?? null, path: source?.path ?? null });
    }
  }
  return [...found.values()].sort((a, b) => (a.name < b.name ? -1 : 1));
}
