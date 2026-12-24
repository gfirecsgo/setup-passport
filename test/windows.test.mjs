import assert from 'node:assert/strict';
import test from 'node:test';
import { detectTool } from '../src/core.mjs';

test('windows detection falls back to .cmd launchers', () => {
  const runner = (candidate, args) => {
    if (candidate === 'cmd.exe' && args.join(' ').includes('npm.cmd --version')) return '11.0.0\n';
    throw new Error('not found');
  };
  assert.deepEqual(detectTool('npm', ['--version'], runner, 'win32'), {
    name: 'npm',
    found: true,
    version: '11.0.0',
  });
});
