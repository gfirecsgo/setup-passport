#!/usr/bin/env node
import { readFileSync, writeFileSync } from 'node:fs';
import { compare, restoreCommands, scan, toMarkdown } from './core.mjs';

const argv = process.argv.slice(2);
const command = argv[0] || 'help';
const arg = argv[1] && !argv[1].startsWith('--') ? argv[1] : null;
const rest = argv.slice(1);

function option(name, fallback) {
  const index = rest.indexOf(name);
  return index >= 0 && rest[index + 1] ? rest[index + 1] : fallback;
}

function readPassport(path) {
  const text = readFileSync(path, 'utf8');
  try {
    return JSON.parse(text);
  } catch {
    // The parser error quotes the file, which may hold secrets if the wrong file was given.
    console.error(`${path} is not valid JSON. Its content is not shown, in case it holds secrets.`);
    process.exit(1);
  }
}

function help() {
  console.log(`SetupPassport

Usage:
  setup-passport scan [--out setup-passport.json] [--md setup-passport.md]
  setup-passport check setup-passport.json
  setup-passport restore setup-passport.json --dry-run

Safety: read-only scan. No secret values, env values, MCP arguments, or network calls.`);
}

if (command === 'scan') {
  const passport = scan();
  const out = option('--out', 'setup-passport.json');
  const md = option('--md', 'setup-passport.md');
  writeFileSync(out, `${JSON.stringify(passport, null, 2)}\n`);
  writeFileSync(md, toMarkdown(passport));
  console.log(`Created ${out} and ${md}`);
  console.log(`Tools found: ${passport.tools.filter((tool) => tool.found).length}/${passport.tools.length}`);
  console.log(`Skills: ${passport.skills.length} | MCP servers: ${passport.mcpServers.length} | Env names: ${passport.envNames.length}`);
} else if (command === 'check') {
  if (!arg) { console.error('Missing passport file.'); process.exit(2); }
  const passport = readPassport(arg);
  const result = compare(passport, scan());
  console.log('Installed:', result.installed.join(', ') || 'none');
  console.log('Missing:', result.missing.join(', ') || 'none');
  console.log('Different versions:', result.different.map((item) => `${item.name} (${item.before} -> ${item.now})`).join(', ') || 'none');
  console.log('Missing skills:', result.missingSkills.join(', ') || 'none');
  console.log('Missing MCP servers:', result.missingMcp.join(', ') || 'none');
} else if (command === 'restore') {
  if (!arg) { console.error('Missing passport file.'); process.exit(2); }
  if (!rest.includes('--dry-run')) {
    console.error('Prototype safety: restore only runs with --dry-run. It prints commands and installs nothing.');
    process.exit(2);
  }
  const passport = readPassport(arg);
  const commands = restoreCommands(passport, scan());
  if (!commands.length) console.log('Nothing missing. Your setup is back.');
  for (const item of commands) console.log(`# ${item.name}\n${item.command}\n`);
} else {
  help();
}
