# SetupPassport

[Português brasileiro](README.pt-BR.md)

Formatted your PC? Get your AI dev setup back, without ever backing up a secret.

SetupPassport creates a small, readable passport of your AI development environment: tools and versions, coding agents, skills, MCP server names, instruction files, and environment variable names. On a fresh machine, it shows what is missing and prints the install commands for you to review.

It never stores passwords, tokens, cookies, environment values, or MCP arguments.

## Why

AI development setups are easy to lose. You format a PC, switch machines, or help a teammate, and suddenly nobody remembers which agents, skills, MCP servers, editor tools, and environment variables made the old setup work.

Backing up whole config folders is risky because they can contain secrets. SetupPassport records the shape of the setup, not the secrets inside it.

## Quick start

Requires Node.js 18 or newer.

```bash
npx setup-passport scan
```

This creates:

- `setup-passport.json`
- `setup-passport.md`

On the new machine:

```bash
npx setup-passport check setup-passport.json
npx setup-passport restore setup-passport.json --dry-run
```

`check` shows installed tools, missing tools, different versions, missing skills, and missing MCP servers.

`restore --dry-run` only prints suggested install commands. It installs nothing.

## What it records

- Operating system and architecture
- Tool names and versions, including Git, Node.js, npm, Python, Docker, GitHub CLI, VS Code, Cursor, Claude Code, Codex, Antigravity, and Blender when found
- Skill folder names
- MCP server names and command names only
- Instruction file names and sizes, such as `AGENTS.md`, `CLAUDE.md`, and `GEMINI.md`
- Environment variable names from `.env.example`

## Safety

- Read-only scan, apart from creating the two passport files
- No network calls
- No secret values
- No `.env` values
- No MCP arguments or environment values
- No automatic installation
- No account, telemetry, or cloud upload

## Status

Early prototype. It was first tested on Windows after a real PC format, where it found 4 of 14 tracked tools and showed how much of the old AI setup was missing.

## Development

```bash
npm test
node src/cli.mjs scan
```

## Contributing

Issues and pull requests are welcome. Please keep the safety boundary intact: SetupPassport must never record secret values or install software without an explicit, reviewed command.

## License

MIT
