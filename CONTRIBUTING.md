# Contributing

Thanks for helping SetupPassport.

## Safety boundary

SetupPassport records the shape of a development setup, never its secrets.

Please do not add code that:

- reads or stores secret values;
- copies `.env` values;
- records MCP arguments or environment values;
- uploads data or adds telemetry;
- installs software automatically.

## Development

```bash
npm test
node src/cli.mjs scan
```

Keep changes small, add tests for safety-sensitive behavior, and explain the user problem in the pull request.

## Releasing

Only the npm account owner can do this, from an up-to-date `main`:

1. Update `version` in `package.json` and merge it.
2. Run `npm login`, then `npm publish`. The tests run first, and npm asks for two-factor authentication.
