import assert from 'node:assert/strict';
import test from 'node:test';
import { detectTool, envNamesFromText, mcpServersFromConfig, toMarkdown } from '../src/core.mjs';

test('env example keeps names and drops values', () => {
  const names = envNamesFromText('API_KEY=example-value-not-a-secret\nDATABASE_URL=postgres://user:pass@host/db\n# comment\n');
  assert.deepEqual(names, ['API_KEY', 'DATABASE_URL']);
  assert.equal(JSON.stringify(names).includes('example-value-not-a-secret'), false);
});

test('mcp config keeps server and command only', () => {
  const servers = mcpServersFromConfig({
    mcpServers: {
      demo: {
        command: '/usr/local/bin/demo-mcp',
        args: ['--token', 'example-value-not-a-secret'],
        env: { API_KEY: 'example-value-not-a-secret' },
      },
    },
  });
  assert.deepEqual(servers, [{ name: 'demo', command: 'demo-mcp' }]);
  assert.equal(JSON.stringify(servers).includes('example-value-not-a-secret'), false);
});

test('markdown states the safety boundary', () => {
  const md = toMarkdown({
    generatedAt: '2026-12-24T00:00:00.000Z',
    system: { platform: 'win32', arch: 'x64' },
    tools: [{ name: 'git', found: true, version: 'git version 2.0' }],
    skills: [],
    mcpServers: [],
    envNames: ['API_KEY'],
  });
  assert.match(md, /No secret values/);
  assert.equal(md.includes('example-value-not-a-secret'), false);
});
