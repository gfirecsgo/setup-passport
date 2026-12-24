import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { homedir, arch, platform } from 'node:os';
import { join } from 'node:path';
import { scanPlugins } from './claude.mjs';
import { scanExtensions } from './gemini.mjs';
import { parseJsonc } from './jsonc.mjs';
import { scanPersonalFiles } from './personal.mjs';
import { scanSkills } from './skills.mjs';
import { mcpServersFromToml } from './toml.mjs';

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
  ['gemini', ['--version']],
  ['agy', ['--version']],
  ['blender', ['--version']],
];

// Some agents take a few seconds to print their version the first time.
const TOOL_TIMEOUT = 10000;

const VERSION = /(?:^|\s)v?(\d{1,4}(?:\.\d{1,5}){1,3}(?:\.windows\.\d+|-(?:alpha|beta|rc|canary|nightly|preview)(?:\.\d+)*)?)(?=$|[\s,()+.-])/;

function firstLine(text) {
  return String(text || '').split(/\r?\n/)[0].trim();
}

// Tools can print anything, including credentials, so only the number is kept.
export function cleanVersion(text) {
  return firstLine(text).match(VERSION)?.[1] ?? null;
}

export function detectTool(name, args, runner = execFileSync, targetPlatform = platform()) {
  const candidates = targetPlatform === 'win32' ? [name, `${name}.cmd`, `${name}.exe`] : [name];
  for (const candidate of candidates) {
    try {
      const isWindowsLauncher = targetPlatform === 'win32' && /\.(cmd|bat)$/i.test(candidate);
      const out = isWindowsLauncher
        ? runner('cmd.exe', ['/d', '/s', '/c', `${candidate} ${args.join(' ')}`], {
            encoding: 'utf8',
            timeout: TOOL_TIMEOUT,
            stdio: ['ignore', 'pipe', 'pipe'],
          })
        : runner(candidate, args, {
            encoding: 'utf8',
            timeout: TOOL_TIMEOUT,
            stdio: ['ignore', 'pipe', 'pipe'],
          });
      return { name, found: true, version: cleanVersion(out) };
    } catch (error) {
      if (error?.code === 'ETIMEDOUT') return { name, found: true, version: null };
      const out = firstLine(error?.stdout || error?.stderr);
      if (/version|\d+\.\d+/i.test(out)) return { name, found: true, version: cleanVersion(out) };
    }
  }
  return { name, found: false, version: null };
}

export function envNamesFromText(text) {
  const names = new Set();
  // While set, we are inside a multi-line value, where "ABC=" is data and not a name.
  let valueEnd = null;
  for (const line of String(text).split(/\r?\n/)) {
    if (valueEnd) {
      if (valueEnd.test(line)) valueEnd = null;
      continue;
    }
    const match = line.match(/^\s*(?:export\s+)?([A-Z][A-Z0-9_]*)\s*=\s*(.*)$/);
    if (!match) continue;
    names.add(match[1]);
    valueEnd = multiLineValueEnd(match[2]);
  }
  return [...names].sort();
}

const CLOSING_QUOTE = { '"': /^(?:[^"\\]|\\.)*"/, "'": /'/, '`': /`/ };

function multiLineValueEnd(value) {
  const closing = CLOSING_QUOTE[value[0]];
  if (closing) return closing.test(value.slice(1)) ? null : closing;
  return /-----BEGIN /.test(value) && !/-----END /.test(value) ? /-----END / : null;
}

// Some configs put the arguments, or even credentials, in the command string.
// Keep the program name only, or nothing when the program is not clear.
function commandName(command) {
  if (typeof command !== 'string') return null;
  const isPathWithSpaces = /\s/.test(command) && existsSync(command);
  const program = isPathWithSpaces ? command : command.trim().split(/\s+/)[0];
  if (!isPathWithSpaces && !/^(?:[A-Za-z]:)?[\w.@+~${}%\\/-]+$/.test(program)) return null;
  return program.split(/[\\/]/).pop() || null;
}

export function mcpServersFromConfig(config) {
  const servers = config?.mcpServers || config?.mcp_servers || {};
  return Object.entries(servers).sort(([a], [b]) => a.localeCompare(b)).map(([name, value]) => ({
    name,
    command: commandName(value?.command),
  }));
}

function readJsonIfExists(path) {
  try { return JSON.parse(readFileSync(path, 'utf8')); } catch { return null; }
}

function readTextIfExists(path) {
  try { return readFileSync(path, 'utf8'); } catch { return ''; }
}

// Claude Code keeps servers added to a single project under projects[path].mcpServers.
// Their names are kept, but not the project paths.
function claudeServers(config) {
  const projects = Object.values(config?.projects ?? {});
  return [config, ...projects].flatMap(mcpServersFromConfig);
}

function codexServers(text) {
  return mcpServersFromToml(text).map(({ name, command }) => ({ name, command: commandName(command) }));
}

function jsoncServers(path) {
  return mcpServersFromConfig(parseJsonc(readTextIfExists(path)));
}

function scanMcpServers(cwd, home) {
  const found = [
    ['claude', claudeServers(readJsonIfExists(join(home, '.claude.json')))],
    ['claude', mcpServersFromConfig(readJsonIfExists(join(cwd, '.mcp.json')))],
    ['cursor', mcpServersFromConfig(readJsonIfExists(join(home, '.cursor', 'mcp.json')))],
    ['cursor', mcpServersFromConfig(readJsonIfExists(join(cwd, '.cursor', 'mcp.json')))],
    ['codex', codexServers(readTextIfExists(join(home, '.codex', 'config.toml')))],
    ['codex', codexServers(readTextIfExists(join(cwd, '.codex', 'config.toml')))],
    ['gemini', jsoncServers(join(home, '.gemini', 'settings.json'))],
    ['gemini', jsoncServers(join(cwd, '.gemini', 'settings.json'))],
    ['antigravity', jsoncServers(join(home, '.gemini', 'config', 'mcp_config.json'))],
    ['antigravity', jsoncServers(join(cwd, '.agents', 'mcp_config.json'))],
  ];
  const byName = new Map();
  for (const [agent, servers] of found) {
    for (const { name, command } of servers) {
      const known = byName.get(name) ?? { name, command: null, agents: [] };
      known.command ??= command;
      if (!known.agents.includes(agent)) known.agents.push(agent);
      byName.set(name, known);
    }
  }
  return [...byName.values()].sort((a, b) => a.name.localeCompare(b.name));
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
  const skillSources = scanSkills({ cwd, home, runner });

  const envExample = join(cwd, '.env.example');
  const envNames = existsSync(envExample) ? envNamesFromText(readFileSync(envExample, 'utf8')) : [];

  return {
    schema: 'setup-passport/v1',
    generatedAt: new Date().toISOString(),
    system: { platform: platform(), arch: arch() },
    tools,
    skills: skillSources.map((skill) => skill.name),
    skillSources,
    plugins: scanPlugins({ cwd, home }),
    extensions: scanExtensions(home),
    mcpServers: scanMcpServers(cwd, home),
    instructionFiles: instructionFiles(cwd),
    personalFiles: scanPersonalFiles(home),
    envNames,
    safety: {
      secretsIncluded: false,
      envValuesIncluded: false,
      mcpArgumentsIncluded: false,
      networkUsed: false,
    },
  };
}

// Python answers to different names on each system, so any of them counts.
const PYTHON_NAMES = ['python3', 'python', 'py'];

function findTool(name, tools) {
  const names = PYTHON_NAMES.includes(name) ? [name, ...PYTHON_NAMES] : [name];
  return names.map((item) => tools.find((tool) => tool.name === item && tool.found)).find(Boolean);
}

export function compare(passport, current) {
  const installed = [];
  const missing = [];
  const different = [];
  for (const tool of passport.tools.filter((item) => item.found)) {
    const now = findTool(tool.name, current.tools);
    if (!now) {
      const alreadyListed = PYTHON_NAMES.includes(tool.name) && missing.some((name) => PYTHON_NAMES.includes(name));
      if (!alreadyListed) missing.push(tool.name);
      continue;
    }
    // Older passports saved the whole output line, so clean both sides.
    const before = cleanVersion(tool.version);
    const nowVersion = cleanVersion(now.version);
    if (now.name === tool.name && before && nowVersion && before !== nowVersion) different.push({ name: tool.name, before, now: nowVersion });
    else installed.push(tool.name);
  }

  const missingFrom = (before, now) => (before ?? []).filter((name) => !(now ?? []).includes(name));
  const names = (list) => (list ?? []).map((item) => item.name);
  return {
    installed,
    missing,
    different,
    missingSkills: missingFrom(passport.skills, current.skills),
    missingPlugins: missingFrom(names(passport.plugins), names(current.plugins)),
    missingExtensions: (passport.extensions ?? []).filter((item) => (
      !(current.extensions ?? []).some((now) => now.name === item.name && now.agent === item.agent)
    )),
    missingMcp: missingServers(passport.mcpServers ?? [], current.mcpServers ?? []),
    missingInstructionFiles: missingFrom(names(passport.instructionFiles), names(current.instructionFiles)),
    missingPersonalFiles: missingFrom(passport.personalFiles, current.personalFiles),
    missingEnvNames: missingFrom(passport.envNames, current.envNames),
  };
}

// The same server may be back in one agent and still missing in another.
function missingServers(before, now) {
  return before.flatMap((server) => {
    const match = now.find((item) => item.name === server.name);
    if (!match) return [server];
    const agents = (server.agents ?? []).filter((agent) => !(match.agents ?? []).includes(agent));
    return agents.length ? [{ ...server, agents }] : [];
  });
}

export function isPassport(value) {
  const named = (list) => list === undefined || (Array.isArray(list) && list.every((item) => typeof item?.name === 'string'));
  const strings = (list) => list === undefined || (Array.isArray(list) && list.every((item) => typeof item === 'string'));
  return Array.isArray(value?.tools)
    && [value.tools, value.skillSources, value.plugins, value.extensions, value.mcpServers, value.instructionFiles].every(named)
    && [value.skills, value.personalFiles, value.envNames].every(strings)
    && (value.mcpServers ?? []).every((server) => strings(server.agents));
}

export function toMarkdown(passport) {
  const found = passport.tools.filter((tool) => tool.found);
  const missing = passport.tools.filter((tool) => !tool.found);
  const sources = new Map((passport.skillSources ?? []).map((skill) => [skill.name, skill.repo]));
  const files = passport.instructionFiles ?? [];
  const plugins = passport.plugins ?? [];
  const extensions = passport.extensions ?? [];
  const personal = passport.personalFiles ?? [];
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
    ...(passport.skills.length ? passport.skills.map((name) => `- ${name}${sources.get(name) ? ` (${sources.get(name)})` : ''}`) : ['- None found']),
    '',
    '## Claude Code plugins',
    '',
    ...(plugins.length ? plugins.map((item) => `- ${item.name}${item.repo ? ` (${item.repo})` : ''}`) : ['- None found']),
    '',
    '## Gemini CLI extensions and Antigravity plugins',
    '',
    ...(extensions.length ? extensions.map((item) => `- ${item.name}${item.repo ? ` (${item.repo})` : ''}: ${item.agent}`) : ['- None found']),
    '',
    '## MCP servers',
    '',
    ...(passport.mcpServers.length ? passport.mcpServers.map((item) => `- ${item.name}${item.command ? ` (${item.command})` : ''}${item.agents?.length ? `: ${item.agents.join(', ')}` : ''}`) : ['- None found']),
    '',
    '## Instruction files',
    '',
    ...(files.length ? files.map((file) => `- ${file.name}`) : ['- None found']),
    '',
    '## Personal files (names only, copy them yourself)',
    '',
    ...(personal.length ? personal.map((name) => `- ${name}`) : ['- None found']),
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
