#!/usr/bin/env node
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { compare, isPassport, scan, toMarkdown } from './core.mjs';
import { mcpLabel, printable, restoreText } from './restore.mjs';

const argv = process.argv.slice(2);
const command = argv[0] || 'help';
const arg = argv[1] && !argv[1].startsWith('--') ? argv[1] : null;
const rest = argv.slice(1);

function option(name, fallback) {
  const value = rest[rest.indexOf(name) + 1];
  if (!rest.includes(name)) return fallback;
  if (!value || value.startsWith('--')) { console.error(`${name} needs a file name.`); process.exit(2); }
  return value;
}

function list(names) {
  return names.map(printable).join(', ') || 'none';
}

function readPassport(path) {
  const text = readFileSync(path, 'utf8');
  let passport;
  try {
    passport = JSON.parse(text);
  } catch {
    // The parser error quotes the file, which may hold secrets if the wrong file was given.
    console.error(`${path} is not valid JSON. Its content is not shown, in case it holds secrets.`);
    process.exit(1);
  }
  if (!isPassport(passport)) {
    console.error(`${path} is not a SetupPassport file.`);
    process.exit(1);
  }
  return passport;
}

function help() {
  console.log(`SetupPassport

Usage:
  setup-passport scan [--out setup-passport.json] [--md setup-passport.md] [--force]
  setup-passport check setup-passport.json
  setup-passport restore setup-passport.json --dry-run

scan never replaces an existing passport unless you add --force.

Safety: read-only scan. No secret values, env values, MCP arguments, or network calls.`);
}

if (command === 'scan') {
  const out = option('--out', 'setup-passport.json');
  const md = option('--md', `${out.replace(/\.json$/i, '')}.md`);
  const existing = [out, md].filter((path) => existsSync(path));
  if (existing.length && !rest.includes('--force')) {
    console.error(`${existing.join(' and ')} already exist${existing.length === 1 ? 's' : ''}. Nothing was changed.`);
    console.error('On a new PC this may be your only list of the old setup. To see what is missing, run:');
    console.error(`  setup-passport check ${out}`);
    console.error('To keep both, use --out with another name. To replace, add --force.');
    process.exit(1);
  }
  const passport = scan();
  writeFileSync(out, `${JSON.stringify(passport, null, 2)}\n`);
  writeFileSync(md, toMarkdown(passport));
  console.log(`Created ${out} and ${md}`);
  console.log(`Tools found: ${passport.tools.filter((tool) => tool.found).length}/${passport.tools.length}`);
  console.log(`Skills: ${passport.skills.length} | Plugins and extensions: ${passport.plugins.length + passport.extensions.length} | MCP servers: ${passport.mcpServers.length} | Env names: ${passport.envNames.length}`);
} else if (command === 'check') {
  if (!arg) { console.error('Missing passport file.'); process.exit(2); }
  const passport = readPassport(arg);
  const result = compare(passport, scan());
  console.log('Installed:', list(result.installed));
  console.log('Missing:', list(result.missing));
  console.log('Different versions:', list(result.different.map((item) => `${item.name} (${item.before} -> ${item.now})`)));
  console.log('Missing skills:', list(result.missingSkills));
  console.log('Missing Claude Code plugins:', list(result.missingPlugins));
  console.log('Missing Gemini CLI extensions and Antigravity plugins:', list(result.missingExtensions.map((item) => `${item.name} (${item.agent})`)));
  console.log('Missing MCP servers:', result.missingMcp.map(mcpLabel).join(', ') || 'none');
  console.log('Missing instruction files in this folder:', list(result.missingInstructionFiles));
  console.log('Missing personal files:', list(result.missingPersonalFiles));
  console.log('Missing names in .env.example:', list(result.missingEnvNames));
} else if (command === 'restore') {
  if (!arg) { console.error('Missing passport file.'); process.exit(2); }
  if (!rest.includes('--dry-run')) {
    console.error('Prototype safety: restore only runs with --dry-run. It prints commands and installs nothing.');
    process.exit(2);
  }
  const passport = readPassport(arg);
  console.log(restoreText(passport, scan()));
} else {
  help();
}
