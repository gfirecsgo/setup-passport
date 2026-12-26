import { platform } from 'node:os';
import { parsePluginId } from './claude.mjs';
import { compare } from './core.mjs';
import { cleanRepoPath, cleanRepoUrl } from './skills.mjs';

const CODEX = 'npm install -g @openai/codex';
const GEMINI = 'npm install -g @google/gemini-cli';
const PYTHON = { win32: 'winget install 9NQ7512CXL7T', darwin: 'brew install python', linux: 'sudo apt install python3' };

const INSTALL_HINTS = new Map(Object.entries({
  git: { win32: 'winget install --id Git.Git -e', darwin: 'brew install git', linux: 'sudo apt install git' },
  node: { win32: 'winget install --id OpenJS.NodeJS.LTS -e', darwin: 'brew install node', linux: '# Install Node.js LTS from nodejs.org' },
  python3: PYTHON,
  python: PYTHON,
  py: PYTHON,
  docker: { win32: 'winget install --id Docker.DockerDesktop -e', darwin: 'brew install --cask docker', linux: '# Install Docker Engine from docs.docker.com' },
  gh: { win32: 'winget install --id GitHub.cli -e', darwin: 'brew install gh', linux: '# Install GitHub CLI from cli.github.com' },
  code: { win32: 'winget install --id Microsoft.VisualStudioCode -e', darwin: 'brew install --cask visual-studio-code', linux: '# Install VS Code from code.visualstudio.com' },
  cursor: { win32: 'winget install --id Anysphere.Cursor -e', darwin: 'brew install --cask cursor', linux: '# Install Cursor from cursor.com' },
  claude: { win32: 'winget install --id Anthropic.ClaudeCode -e', darwin: 'brew install --cask claude-code', linux: 'curl -fsSL https://claude.ai/install.sh | bash' },
  codex: { win32: CODEX, darwin: CODEX, linux: CODEX },
  gemini: { win32: GEMINI, darwin: GEMINI, linux: GEMINI },
  agy: { win32: 'irm https://antigravity.google/cli/install.ps1 | iex', darwin: 'brew install --cask antigravity-cli', linux: 'curl -fsSL https://antigravity.google/cli/install.sh | bash' },
  blender: { win32: 'winget install --id BlenderFoundation.Blender -e', darwin: 'brew install --cask blender', linux: '# Install Blender from blender.org' },
}));

const NOTES = new Map([
  ['gemini', '# Personal Google accounts now use Antigravity CLI (agy). Gemini CLI needs a company license or a paid API key'],
]);

// A passport can come from someone else. Without this, a line break inside a name
// would put a line of its own among the commands.
export function printable(text) {
  return String(text).replace(/[\p{Cc}\p{Cf}\u2028\u2029]/gu, '?');
}

export function restoreCommands(passport, current, targetPlatform = platform()) {
  return compare(passport, current).missing.map((name) => ({
    name: printable(name),
    command: name === 'npm'
      ? '# npm comes with Node.js'
      : INSTALL_HINTS.get(name)?.[targetPlatform] || `# Install ${printable(name)} from its official site, then run setup-passport check again.`,
  }));
}

function skillLines(skills, sources) {
  const byName = new Map(sources.map((item) => [item?.name, item]));
  const byRepo = new Map();
  const unknown = [];
  for (const name of skills) {
    const source = byName.get(name);
    // Cleaned again here because the passport file may have been edited.
    const repo = cleanRepoUrl(source?.repo);
    const target = `${source?.folder || 'your skills folder'}/${name}`;
    if (!repo) {
      unknown.push(`# ${printable(name)}: origin unknown. Copy it back to ${printable(target)}`);
      continue;
    }
    if (!byRepo.has(repo)) byRepo.set(repo, []);
    const path = cleanRepoPath(source.path);
    byRepo.get(repo).push(`# then copy ${path || `the folder of ${printable(name)}`} to ${printable(target)}`);
  }
  return [...[...byRepo].flatMap(([repo, copies]) => [`git clone ${repo}`, ...copies]), ...unknown];
}

function pluginLines(ids, plugins) {
  const add = new Set();
  const install = [];
  for (const id of ids) {
    if (!parsePluginId(id)) {
      install.push(`# ${printable(id)}: install it again from /plugin in Claude Code`);
      continue;
    }
    // Cleaned again here because the passport file may have been edited.
    const repo = cleanRepoUrl(plugins.find((item) => item.name === id)?.repo);
    if (repo) add.add(`claude plugin marketplace add ${repo}${repo.startsWith('https://github.com/') ? '' : '.git'}`);
    else install.push(`# the address of ${parsePluginId(id).marketplace} was not recorded. Add that marketplace first`);
    install.push(`claude plugin install ${id}`);
  }
  return [...add, ...install];
}

function extensionLines(extensions) {
  return extensions.map(({ name, agent, repo }) => {
    const label = `# ${printable(name)} (${printable(agent)})`;
    if (agent === 'antigravity') return `${label}: install it again from /plugin in Antigravity CLI`;
    // Cleaned again here because the passport file may have been edited.
    const source = agent === 'gemini' ? cleanRepoUrl(repo) : null;
    return source ? `gemini extensions install ${source}` : `${label}: origin unknown. Install it again from where you got it`;
  });
}

function section(title, lines) {
  return lines.length ? [`## ${title}`, '', ...lines, ''] : [];
}

export function restoreText(passport, current, targetPlatform = platform()) {
  const result = compare(passport, current);
  const lines = [
    ...section('Tools', restoreCommands(passport, current, targetPlatform).flatMap((item) => [`# ${item.name}`, ...(NOTES.has(item.name) ? [NOTES.get(item.name)] : []), item.command])),
    ...section('Skills', skillLines(result.missingSkills, passport.skillSources ?? [])),
    ...section('Claude Code plugins', pluginLines(result.missingPlugins, passport.plugins ?? [])),
    ...section('Gemini CLI extensions and Antigravity plugins', extensionLines(result.missingExtensions)),
    ...section('MCP servers (add them again with your own keys, which were never recorded)', result.missingMcp.map((item) => (
      `# ${mcpLabel(item)}${item.command ? `, ran with ${printable(item.command)}` : ''}`
    ))),
    ...section('Instruction files missing from this folder', result.missingInstructionFiles.map((name) => `# ${printable(name)}`)),
    ...section('Personal files (copy them back from your own backup)', result.missingPersonalFiles.map((name) => `# ${printable(name)}`)),
    ...section('Variable names missing from .env.example in this folder', result.missingEnvNames.map((name) => `# ${printable(name)}`)),
  ];
  if (!lines.length) lines.push('Nothing missing. Your setup is back.', '');
  if (passport.envNames?.length) {
    lines.push(`Remember to fill in your variables. Their values are never recorded or checked: ${passport.envNames.map(printable).join(', ')}`, '');
  }
  return lines.join('\n');
}

export function mcpLabel({ name, agents }) {
  return printable(agents?.length ? `${name} (${agents.join(', ')})` : name);
}
