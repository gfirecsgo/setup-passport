import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { chmodSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { delimiter, dirname, join } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { cleanVersion, compare, detectTool, envNamesFromText, mcpServersFromConfig, scan, toMarkdown } from '../src/core.mjs';

const CLI = fileURLToPath(new URL('../src/cli.mjs', import.meta.url));
// Fake values only. Every planted secret contains this marker.
const MARK = 'FAKESECRET';

function assertClean(value, label) {
  const text = typeof value === 'string' ? value : JSON.stringify(value);
  assert.equal(text.includes(MARK), false, `${label} leaked a planted secret:\n${text}`);
}

function tempDir(t) {
  const root = mkdtempSync(join(tmpdir(), 'setup-passport-test-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  return root;
}

function write(path, content) {
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, typeof content === 'string' ? content : JSON.stringify(content));
}

// A home and a project with a secret in every place that scan looks at.
function plantedSetup(t) {
  const root = tempDir(t);
  const home = join(root, 'home');
  const cwd = join(root, 'project');
  const server = (id) => ({
    command: `npx -y demo --token ${MARK}-command-${id} --url https://example.test/${MARK}-path-${id}`,
    args: ['--token', `${MARK}-arg-${id}`],
    env: { API_KEY: `${MARK}-env-${id}` },
    url: `https://user:${MARK}-url-${id}@example.test/mcp?key=${MARK}-query-${id}`,
    headers: { Authorization: `Bearer ${MARK}-header-${id}` },
  });
  write(join(home, '.claude.json'), { oauthAccount: `${MARK}-oauth`, mcpServers: { claude: server('claude') }, projects: { [`/work/${MARK}-project-path`]: { mcpServers: { local: server('local') } } } });
  write(join(home, '.codex', 'config.toml'), `[mcp_servers.codex]
command = "npx demo --token ${MARK}-codex-command"
args = ["--token", "${MARK}-codex-arg"]
notes = """
[mcp_servers.${MARK}-inside-a-string]
"""
[mcp_servers.codex.env]
API_KEY = "${MARK}-codex-env"
`);
  write(join(home, '.agents', '.skill-lock.json'), { skills: { 'my-skill': { sourceType: 'git', sourceUrl: `https://user:${MARK}-lock@github.com/acme/skills.git?token=${MARK}-query`, skillPath: 'my-skill/SKILL.md' } } });
  write(join(home, '.cursor', 'mcp.json'), { mcpServers: { cursor: server('cursor') } });
  write(join(cwd, '.mcp.json'), { mcp_servers: { project: server('project') } });
  write(join(cwd, '.cursor', 'mcp.json'), `{ "mcpServers": "${MARK}-broken-json`);
  for (const name of ['AGENTS.md', 'CLAUDE.md', 'GEMINI.md', '.cursorrules']) write(join(cwd, name), `token: ${MARK}-${name}\n`);
  write(join(home, '.claude', 'skills', 'my-skill', 'SKILL.md'), `password: ${MARK}-skill\n`);
  write(join(home, '.claude', 'settings.json'), {
    env: { KEY: `${MARK}-settings-env` },
    enabledPlugins: { 'tools@market': true, [`x ${MARK}@market`]: true },
    extraKnownMarketplaces: { market: { source: { source: 'git', url: `https://u:${MARK}-market@github.com/acme/market.git` } } },
  });
  for (const name of ['CLAUDE.md', 'agents/reviewer.md', 'commands/deploy.md']) write(join(home, '.claude', name), `token: ${MARK}-personal`);
  // Gemini CLI and Antigravity accept comments, which can hold secrets too.
  write(join(home, '.gemini', 'settings.json'), `// ${MARK}-comment\n${JSON.stringify({ security: { auth: `${MARK}-gemini-auth` }, mcpServers: { gemini: server('gemini') } })}`);
  write(join(home, '.gemini', 'config', 'mcp_config.json'), { mcpServers: { antigravity: server('antigravity') } });
  write(join(cwd, '.gemini', 'settings.json'), `{ "mcpServers": { "${MARK}-broken-gemini": {}`);
  write(join(home, '.gemini', 'oauth_creds.json'), { access_token: `${MARK}-gemini-oauth` });
  const extensions = join(home, '.gemini', 'extensions');
  write(join(extensions, 'ext', 'gemini-extension.json'), { name: `${MARK}-manifest`, mcpServers: { x: server('extension') } });
  write(join(extensions, 'ext', '.gemini-extension-install.json'), { type: 'git', source: `https://user:${MARK}-ext@github.com/acme/ext.git?token=${MARK}` });
  write(join(extensions, 'ext', '.env'), `KEY=${MARK}-extension-env\n`);
  write(join(extensions, 'local', '.gemini-extension-install.json'), { type: 'link', source: `/home/me/${MARK}-folder` });
  write(join(home, '.gemini', 'config', 'plugins', 'plug', 'plugin.json'), { name: 'plug', repository: `https://${MARK}@github.com/acme/plug` });
  write(join(home, '.gemini', 'config', 'plugins', 'plug', 'mcp_config.json'), { mcpServers: { y: server('plugin') } });
  for (const name of ['.gemini/GEMINI.md', '.gemini/commands/ask.toml', '.codex/AGENTS.md', '.codex/agents/helper.toml']) write(join(home, name), `token = "${MARK}-personal"`);
  write(join(home, '.codex', 'auth.json'), { OPENAI_API_KEY: `${MARK}-codex-auth` });
  write(join(cwd, '.env'), `REAL_KEY=${MARK}-dotenv\n`);
  write(join(cwd, '.env.example'), `API_KEY=${MARK}-example\nPRIVATE_KEY="-----BEGIN KEY-----\n${MARK}=\n-----END KEY-----"\nLAST=1\n`);
  return { root, home, cwd };
}

function runCli(args, { home, cwd, path = process.env.PATH }) {
  const result = spawnSync(process.execPath, [CLI, ...args], {
    cwd,
    encoding: 'utf8',
    env: { ...process.env, HOME: home, USERPROFILE: home, PATH: path, SHELL_TOKEN: `${MARK}-process-env` },
  });
  return { ...result, output: `${result.stdout}${result.stderr}` };
}

test('scan keeps names and no planted secret', (t) => {
  const { home, cwd } = plantedSetup(t);
  const runner = () => { throw Object.assign(new Error(`${MARK}-message`), { stderr: `bad token ${MARK} for version 1.2.3\n` }); };
  const passport = scan({ home, cwd, runner });
  assertClean(passport, 'passport');
  assertClean(toMarkdown(passport), 'markdown');
  assert.deepEqual(passport.mcpServers, [
    { name: 'antigravity', command: 'npx', agents: ['antigravity'] },
    { name: 'claude', command: 'npx', agents: ['claude'] },
    { name: 'codex', command: 'npx', agents: ['codex'] },
    { name: 'cursor', command: 'npx', agents: ['cursor'] },
    { name: 'gemini', command: 'npx', agents: ['gemini'] },
    { name: 'local', command: 'npx', agents: ['claude'] },
    { name: 'project', command: 'npx', agents: ['claude'] },
  ]);
  assert.deepEqual(passport.plugins, [{ name: 'tools@market', repo: 'https://github.com/acme/market' }]);
  assert.deepEqual(passport.extensions, [
    { name: 'ext', agent: 'gemini', repo: 'https://github.com/acme/ext' },
    { name: 'local', agent: 'gemini', repo: null },
    { name: 'plug', agent: 'antigravity', repo: null },
  ]);
  assert.deepEqual(passport.personalFiles, [
    '~/.claude/CLAUDE.md', '~/.claude/agents/reviewer.md', '~/.claude/commands/deploy.md',
    '~/.codex/AGENTS.md', '~/.codex/agents/helper.toml',
    '~/.gemini/GEMINI.md', '~/.gemini/commands/ask.toml',
  ]);
  assert.equal(passport.skillSources[0].repo, 'https://github.com/acme/skills');
  assert.deepEqual(passport.envNames, ['API_KEY', 'LAST', 'PRIVATE_KEY']);
  assert.deepEqual(passport.skills, ['my-skill']);
  assert.deepEqual(passport.instructionFiles.map((file) => file.name), ['AGENTS.md', 'CLAUDE.md', 'GEMINI.md', '.cursorrules']);
});

test('cli scan, check and restore write and print no planted secret', (t) => {
  const setup = plantedSetup(t);
  const bin = join(setup.root, 'bin');
  write(join(bin, 'git'), `#!/bin/sh\necho "login ${MARK}-tool failed, version 1.2.3" >&2\nexit 1\n`);
  chmodSync(join(bin, 'git'), 0o755);
  setup.path = `${bin}${delimiter}${process.env.PATH}`;

  const scanned = runCli(['scan', '--out', 'p.json', '--md', 'p.md'], setup);
  assert.equal(scanned.status, 0, scanned.output);
  assertClean(scanned.output, 'scan output');
  assertClean(readFileSync(join(setup.cwd, 'p.json'), 'utf8'), 'p.json');
  assertClean(readFileSync(join(setup.cwd, 'p.md'), 'utf8'), 'p.md');

  for (const args of [['check', 'p.json'], ['restore', 'p.json', '--dry-run'], ['restore', 'p.json']]) {
    assertClean(runCli(args, setup).output, args.join(' '));
  }
});

test('check and restore do not echo the content of a file that is not valid JSON', (t) => {
  const setup = plantedSetup(t);
  write(join(setup.cwd, 'wrong.json'), `${MARK}=1\n`);
  for (const args of [['check', 'wrong.json'], ['restore', 'wrong.json', '--dry-run']]) {
    const result = runCli(args, setup);
    assert.equal(result.status, 1);
    assertClean(result.output, args[0]);
    assert.match(result.stderr, /wrong\.json is not valid JSON/);
  }
});

test('mcp command keeps the program name and drops everything else', (t) => {
  const spaced = join(tempDir(t), 'Program Files', 'server');
  write(spaced, '');
  const cases = [
    [`npx -y demo --token ${MARK}`, 'npx'],
    [`/usr/bin/demo https://example.test/${MARK}`, 'demo'],
    [`API_KEY=${MARK} npx demo`, null],
    [`API_KEY=/x/${MARK} npx demo`, null],
    [`https://example.test/mcp/${MARK}`, null],
    [`"npx" --token ${MARK}`, null],
    [['npx', '--token', MARK], null],
    [{ token: MARK }, null],
    ['C:\\tools\\demo.cmd', 'demo.cmd'],
    ['${HOME}/bin/demo', 'demo'],
    [spaced, 'server'],
  ];
  for (const [command, expected] of cases) {
    assert.deepEqual(mcpServersFromConfig({ mcpServers: { demo: { command } } }), [{ name: 'demo', command: expected }]);
  }
});

test('tool version keeps only the version number', () => {
  const cases = [
    ['git version 2.43.0', '2.43.0'],
    ['git version 2.45.1.windows.1', '2.45.1.windows.1'],
    ['v24.22.1', '24.22.1'],
    ['Python 3.12.3', '3.12.3'],
    ['Docker version 24.0.7, build afdd53b', '24.0.7'],
    ['codex-cli 0.164.0-alpha.9', '0.164.0-alpha.9'],
    ['2.1.3 (Claude Code)', '2.1.3'],
    [`1.2.3-${MARK}`, '1.2.3'],
    [`token ${MARK} rejected by 1.2.3`, '1.2.3'],
    [`postgres://user:${MARK}@10.0.0.1/db`, null],
    [`token ${MARK}`, null],
    ['', null],
  ];
  for (const [text, expected] of cases) assert.equal(cleanVersion(text), expected, text);
});

test('a failing tool is still found but its message is not recorded', () => {
  const runner = () => { throw Object.assign(new Error('failed'), { stderr: `cannot read version, token ${MARK}` }); };
  assert.deepEqual(detectTool('git', ['--version'], runner, 'linux'), { name: 'git', found: true, version: null });
});

test('a tool that is slow to answer is found, not missing', () => {
  const runner = () => { throw Object.assign(new Error('timed out'), { code: 'ETIMEDOUT', stdout: '', stderr: '' }); };
  assert.deepEqual(detectTool('gemini', ['--version'], runner, 'linux'), { name: 'gemini', found: true, version: null });
});

test('check hides text around versions saved by an older release', () => {
  const setup = (version) => ({ tools: [{ name: 'git', found: true, version }], skills: [], mcpServers: [] });
  assert.deepEqual(compare(setup(`token ${MARK} 2.42.0`), setup('2.43.0')).different, [{ name: 'git', before: '2.42.0', now: '2.43.0' }]);
  assert.deepEqual(compare(setup('git version 2.43.0'), setup('2.43.0')).installed, ['git']);
});

test('env example ignores lines inside multi-line values', () => {
  const cases = [
    [`A="first\n${MARK}=\nend"\nB=2`, ['A', 'B']],
    [`A='first\n${MARK}=\nend' # note\nB=2`, ['A', 'B']],
    [`A="say \\"hi\n${MARK}=\nend"\nB=2`, ['A', 'B']],
    [`A=-----BEGIN KEY-----\n${MARK}=\n-----END KEY-----\nB=2`, ['A', 'B']],
    [`A="never closed\n${MARK}=\nB=2`, ['A']],
    [`A="one line"\nB=''\nC=it's\nexport D=4`, ['A', 'B', 'C', 'D']],
  ];
  for (const [text, expected] of cases) assert.deepEqual(envNamesFromText(text), expected, text);
});
