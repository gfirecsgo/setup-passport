import { execFileSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { homedir, arch, platform } from 'node:os';
import { basename, join, relative } from 'node:path';

export const TOOLS = [
  ['git', ['--version']],
  ['node', ['--version']],
  ['npm', ['--version']],
  ['python3', ['--version']],
  ['python', ['--version']],
  ['py', ['--version']],
  ['docker', ['--version']],
  ['gh', ['--version']],
  ['code', ['--version']],
  ['cursor', ['--version']],
  ['claude', ['--version']],
  ['codex', ['--version']],
  ['agy', ['--version']],
  ['blender', ['--version']],
];

const INSTALL_HINTS = {
  git: { win32: 'winget install --id Git.Git -e', darwin: 'brew install git', linux: 'sudo apt install git' },
  node: { win32: 'winget install --id OpenJS.NodeJS.LTS -e', darwin: 'brew install node', linux: 'Install Node.js LTS from nodejs.org' },
  docker: { win32: 'winget install --id Docker.DockerDesktop -e', darwin: 'brew install --cask docker', linux: 'Install Docker Engine from docs.docker.com' },
  gh: { win32: 'winget install --id GitHub.cli -e', darwin: 'brew install gh', linux: 'Install GitHub CLI from cli.github.com' },
  code: { win32: 'winget install --id Microsoft.VisualStudioCode -e', darwin: 'brew install --cask visual-studio-code', linux: 'Install VS Code from code.visualstudio.com' },
};

export function cleanVersion(text) {
  return String(text || '').split(/\r?\n/)[0].trim().slice(0, 120);
}

export function detectTool(name, args, runner = execFileSync, targetPlatform = platform()) {
  const candidates = targetPlatform === 'win32' ? [name, `${name}.cmd`, `${name}.exe`] : [name];
  for (const candidate of candidates) {
    try {
      const isWindowsLauncher = targetPlatform === 'win32' && /\.(cmd|bat)$/i.test(candidate);
      const out = isWindowsLauncher
        ? runner('cmd.exe', ['/d', '/s', '/c', `${candidate} ${args.join(' ')}`], {
            encoding: 'utf8',
            timeout: 3000,
            stdio: ['ignore', 'pipe', 'pipe'],
          })
        : runner(candidate, args, {
            encoding: 'utf8',
            timeout: 3000,
            stdio: ['ignore', 'pipe', 'pipe'],
          });
      return { name, found: true, version: cleanVersion(out) };
    } catch (error) {
      const out = cleanVersion(error?.stdout || error?.stderr || '');
      if (out && /version|\d+\.\d+/i.test(out)) return { name, found: true, version: out };
    }
  }
  return { name, found: false, version: null };
}

export function envNamesFromText(text) {
  const names = new Set();
  for (const line of String(text).split(/\r?\n/)) {
    const match = line.match(/^\s*(?:export\s+)?([A-Z][A-Z0-9_]*)\s*=/);
    if (match) names.add(match[1]);
  }
  return [...names].sort();
}

export function mcpServersFromConfig(config) {
  const servers = config?.mcpServers || config?.mcp_servers || {};
  return Object.entries(servers).sort(([a], [b]) => a.localeCompare(b)).map(([name, value]) => ({
    name,
    command: value?.command ? basename(String(value.command)) : null,
  }));
}

function readJsonIfExists(path) {
  try { return JSON.parse(readFileSync(path, 'utf8')); } catch { return null; }
}

function listSkillNames(root) {
  if (!existsSync(root)) return [];
  try {
    return readdirSync(root, { withFileTypes: true })
      .filter((entry) => entry.isDirectory())
      .map((entry) => entry.name)
      .filter((name) => !name.startsWith('.'))
      .sort();
  } catch { return []; }
}

function instructionFiles(cwd) {
  return ['AGENTS.md', 'CLAUDE.md', 'GEMINI.md', '.cursorrules']
    .map((name) => {
      const path = join(cwd, name);
      return existsSync(path) ? { name, bytes: statSync(path).size } : null;
    })
    .filter(Boolean);
}

export function scan({ cwd = process.cwd(), home = homedir(), runner } = {}) {
  const tools = TOOLS.map(([name, args]) => detectTool(name, args, runner));
  const skillRoots = [
    join(home, '.claude', 'skills'),
    join(home, '.codex', 'skills'),
    join(home, '.agents', 'skills'),
    join(cwd, '.claude', 'skills'),
    join(cwd, 'skills'),
  ];
  const skills = [...new Set(skillRoots.flatMap(listSkillNames))].sort();

  const mcpPaths = [
    join(home, '.claude.json'),
    join(home, '.cursor', 'mcp.json'),
    join(cwd, '.mcp.json'),
    join(cwd, '.cursor', 'mcp.json'),
  ];
  const mcpByName = new Map();
  for (const path of mcpPaths) {
    const config = readJsonIfExists(path);
    if (!config) continue;
    for (const server of mcpServersFromConfig(config)) mcpByName.set(server.name, server);
  }

  const envExample = join(cwd, '.env.example');
  const envNames = existsSync(envExample) ? envNamesFromText(readFileSync(envExample, 'utf8')) : [];

  return {
    schema: 'setup-passport/v1',
    generatedAt: new Date().toISOString(),
    system: { platform: platform(), arch: arch() },
    tools,
    skills,
    mcpServers: [...mcpByName.values()].sort((a, b) => a.name.localeCompare(b.name)),
    instructionFiles: instructionFiles(cwd),
    envNames,
    safety: {
      secretsIncluded: false,
      envValuesIncluded: false,
      mcpArgumentsIncluded: false,
      networkUsed: false,
    },
  };
}

export function compare(passport, current) {
  const currentTools = new Map(current.tools.map((tool) => [tool.name, tool]));
  const installed = [];
  const missing = [];
  const different = [];
  for (const tool of passport.tools.filter((item) => item.found)) {
    const now = currentTools.get(tool.name);
    if (!now?.found) missing.push(tool.name);
    else if (tool.version && now.version && tool.version !== now.version) different.push({ name: tool.name, before: tool.version, now: now.version });
    else installed.push(tool.name);
  }
  const missingSkills = passport.skills.filter((name) => !current.skills.includes(name));
  const missingMcp = passport.mcpServers.map((item) => item.name).filter((name) => !current.mcpServers.some((item) => item.name === name));
  return { installed, missing, different, missingSkills, missingMcp };
}

export function restoreCommands(passport, current, targetPlatform = platform()) {
  const result = compare(passport, current);
  return result.missing.map((name) => ({
    name,
    command: INSTALL_HINTS[name]?.[targetPlatform] || `Install ${name} from its official site, then run setup-passport check again.`,
  }));
}

export function toMarkdown(passport) {
  const found = passport.tools.filter((tool) => tool.found);
  const missing = passport.tools.filter((tool) => !tool.found);
  const lines = [
    '# SetupPassport',
    '',
    `Generated: ${passport.generatedAt}`,
    `System: ${passport.system.platform} ${passport.system.arch}`,
    '',
    '## Tools found',
    '',
    ...(found.length ? found.map((tool) => `- ${tool.name}: ${tool.version || 'version unknown'}`) : ['- None']),
    '',
    '## Tools not found',
    '',
    ...(missing.length ? missing.map((tool) => `- ${tool.name}`) : ['- None']),
    '',
    '## Skills',
    '',
    ...(passport.skills.length ? passport.skills.map((name) => `- ${name}`) : ['- None found']),
    '',
    '## MCP servers',
    '',
    ...(passport.mcpServers.length ? passport.mcpServers.map((item) => `- ${item.name}${item.command ? ` (${item.command})` : ''}`) : ['- None found']),
    '',
    '## Environment variable names',
    '',
    ...(passport.envNames.length ? passport.envNames.map((name) => `- ${name}`) : ['- None found']),
    '',
    '## Safety',
    '',
    'No secret values, environment values, MCP arguments, passwords, tokens, or cookies are included.',
    '',
  ];
  return lines.join('\n');
}
