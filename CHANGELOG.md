# Changelog

## 0.3.0

- `scan` covers Gemini CLI: version, MCP servers, extensions, skills, and the names of your personal files.
- `scan` covers the same for Antigravity CLI, which replaced Gemini CLI for personal Google accounts in June 2026.
- `scan` records the names of your personal Codex files: the global `AGENTS.md`, custom agents, and prompts, never their content.
- `restore` prints the install command for Gemini CLI and for each extension whose repository is known.
- A tool that is slow to print its version is no longer reported as missing.

Passports created by 0.1 and 0.2 still work with `check` and `restore`.

## 0.2.0

First release on npm.

- `restore` and `check` list everything that is missing, not only tools: skills, Claude Code plugins, MCP servers, instruction files, personal Claude Code files, and variable names.
- `scan` never replaces an existing passport unless you add `--force`.
- `scan` finds Claude Code plugins, the MCP servers of Codex, and the ones Claude Code keeps per project.
- `scan` records the names of your global `CLAUDE.md`, subagents, and commands, never their content.
- Skills and plugins keep the address of the repository they came from, without user, password, token, or URL parameters.
- `restore` suggests install commands for Claude Code, Codex, Cursor, Python, Antigravity, and Blender.
- Fixed four ways a secret could reach the passport or the terminal: MCP commands with arguments inside, tool version output, multi-line values in `.env.example`, and error messages about invalid files.

Passports created by 0.1 still work with `check` and `restore`.
