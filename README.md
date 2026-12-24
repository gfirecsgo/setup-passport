# SetupPassport

[Português brasileiro](README.pt-BR.md)

Formatted your PC? Get your AI dev setup back, without ever backing up a secret.

![SetupPassport scanning an old PC, then listing on a new PC what is missing and how to get it back](docs/demo.gif)

Most tools of this kind copy your config files and then try to filter the secrets out. SetupPassport never copies them. It writes down what you had, and on the new PC it shows how to get each item back.

SetupPassport creates a small, readable passport of your AI development environment: tools and versions, coding agents, skills, plugins and extensions, MCP server names, instruction files, and environment variable names. On a fresh machine, it shows what is missing and prints the install commands for you to review.

It never stores passwords, tokens, cookies, environment values, or MCP arguments.

## Why

AI development setups are easy to lose. You format a PC, switch machines, or help a teammate, and suddenly nobody remembers which agents, skills, MCP servers, editor tools, and environment variables made the old setup work.

Backing up whole config folders is risky because they can contain secrets, and a filter only removes the secrets it recognizes. SetupPassport records the shape of the setup, not the secrets inside it.

The trade-off: it does not bring back the content of your files. If you need that, back them up separately and use the passport as the checklist.

## Quick start

Requires Node.js 18 or newer.

```bash
npx setup-passport scan
```

This creates:

- `setup-passport.json`
- `setup-passport.md`

Keep both files somewhere outside the PC, such as a private repository or a USB drive.

On the new machine, install Node.js first (`winget install --id OpenJS.NodeJS.LTS -e` on Windows, `brew install node` on macOS, or [nodejs.org](https://nodejs.org)). Then, from your project folder:

```bash
npx setup-passport check setup-passport.json
npx setup-passport restore setup-passport.json --dry-run
```

`check` shows installed tools, missing tools, different versions, and missing skills, plugins, extensions, MCP servers, instruction files, personal files, and variable names.

`restore --dry-run` prints what to do for each missing item: install commands for tools, `git clone` for skills whose repository is known, `claude plugin` commands for plugins, `gemini extensions install` for extensions whose repository is known, and a list of the MCP servers to add again. It installs nothing.

`scan` never replaces an existing passport unless you add `--force`, so running it on the new machine cannot erase the list of your old setup. Use `--out another-name.json` to keep both.

## What it records

- Operating system and architecture
- Tool names and versions, including Git, Node.js, npm, Python, Docker, GitHub CLI, VS Code, Cursor, Claude Code, Codex, Gemini CLI, Antigravity, and Blender when found
- Skill folder names, where they were installed, and the address of the Git repository they came from, without user, password, token, or URL parameters
- Claude Code plugins that are turned on, and the address of the marketplace they came from, cleaned the same way
- Gemini CLI extensions, with the address of their repository cleaned the same way, and the names of Antigravity plugins
- MCP server names, command names, and which agent uses them (Claude Code, Cursor, Codex, Gemini CLI, or Antigravity), including servers Claude Code keeps per project
- Instruction file names and sizes, such as `AGENTS.md`, `CLAUDE.md`, and `GEMINI.md`
- Names of the personal files you wrote for Claude Code, Codex, Gemini CLI, and Antigravity, such as the global `CLAUDE.md`, `AGENTS.md`, and `GEMINI.md`, agents, commands, prompts, and rules, never their content
- Environment variable names from `.env.example`

ChatGPT, Gemini, and Claude conversations are not recorded. They stay in your account, so sign in again on the new PC.

## Safety

- Read-only scan, apart from creating the two passport files
- No network calls
- No secret values
- No `.env` values
- No MCP arguments or environment values
- No automatic installation
- No account, telemetry, or cloud upload

Names are recorded as they are. If you used a secret as the name of a skill, a plugin, an extension, a file, an MCP server, or a variable, it would appear in the passport. The files are small and readable, so take a look before you share them.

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
