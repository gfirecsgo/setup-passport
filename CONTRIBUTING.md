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
