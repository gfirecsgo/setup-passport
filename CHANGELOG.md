# Changelog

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
