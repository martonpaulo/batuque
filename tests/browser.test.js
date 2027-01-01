// The helper every browser test starts from (tests/support/browser.js).
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { test } from 'node:test';

test('a browser that does not start ends the test file, with no server left open', () => {
  const helper = new URL('./support/browser.js', import.meta.url).href;
  const code = `import { openBrowser } from ${JSON.stringify(helper)}; await openBrowser({ executablePath: '/no/browser' }).catch(() => console.log('refused'));`;
  const run = spawnSync(process.execPath, ['--input-type=module', '-e', code], { encoding: 'utf8', timeout: 20_000 });
  assert.equal(run.signal, null, 'it hung until the time limit');
  assert.equal(run.stdout.trim(), 'refused', run.stderr);
});
