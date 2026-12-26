// The dependency rule of docs/architecture.md holds over src/, and the checker sees each kind of
// break in a fixture tree (#99).
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { after, test } from 'node:test';
import { ALLOWED_FILE, checkLayers, layerOf } from '../tools/layers.mjs';

const made = [];
after(() => {
  for (const folder of made) rmSync(folder, { recursive: true });
});

function tree(files) {
  const root = mkdtempSync(path.join(tmpdir(), 'layers-'));
  made.push(root);
  for (const [file, content] of Object.entries(files)) {
    mkdirSync(path.join(root, path.dirname(file)), { recursive: true });
    writeFileSync(path.join(root, file), content);
  }
  return root;
}

const run = root => spawnSync(process.execPath, [path.join(import.meta.dirname, '..', 'tools', 'layers.mjs'), '--root', root], { encoding: 'utf8' });

// imports go down, and no layer below the views names a browser global, only words that look like one
const CLEAN = {
  'src/theme.js': 'export const INK = 1;\n',
  'src/rhythms/frevo.js': [
    "import { INK } from '../theme.js';",
    "// import { x } from '../score.js'; a comment imports nothing and names no window",
    'export const FREVO = { window: INK, note: "fetch the document", at: s => s.location };',
    '',
  ].join('\n'),
  'src/show.js': "import { FREVO } from './rhythms/frevo.js';\nexport const show = () => FREVO.window;\n",
  'src/score.js': "import { show } from './show.js';\nexport const draw = () => document.title + show();\n",
  'src/main.js': "import { draw } from './score.js';\nexport const start = () => import('./export.js').then(draw);\n",
  'src/export.js': 'export const save = () => fetch(location.href);\n',
};

test('a tree that follows the rule passes', () => {
  const result = run(tree(CLEAN));
  assert.equal(result.status, 0, result.stdout + result.stderr);
});

test('one forbidden import fails the check, with its file and line', () => {
  const result = run(tree({ ...CLEAN, 'src/show.js': `${CLEAN['src/show.js']}import { draw } from './score.js';\n` }));
  assert.equal(result.status, 1, result.stderr);
  assert.match(result.stdout, /^src\/show\.js:3: imports-go-down: imports src\/score\.js \(engine must not import presentation\)$/m);
});

test('every form of import is read', () => {
  for (const line of ["export * from './score.js';", "import './score.js';", "const later = import('./score.js');", "import {\n  draw,\n} from './score.js';"])
    assert.equal(checkLayers(tree({ ...CLEAN, 'src/music.js': `${line}\n` })).length, 1, line);
});

test('a browser global below the views fails, bare or through globalThis', () => {
  const found = checkLayers(tree({ ...CLEAN, 'src/music.js': 'export const at = () => [globalThis.location?.href, window.AudioContext, fetch];\n' }));
  assert.deepEqual(
    found.map(line => line.match(/names (\w+)/)[1]),
    ['location', 'AudioContext', 'fetch'],
  );
});

test('a file the table does not name fails', () => {
  assert.equal(layerOf('src/new-thing.js'), undefined);
  assert.match(checkLayers(tree({ ...CLEAN, 'src/new-thing.js': '' }))[0], /^src\/new-thing\.js:1: unknown-layer/);
});

test('the allowlist passes its listed break, and fails when the count moves either way', () => {
  const broken = { ...CLEAN, 'src/music.js': "import { draw } from './score.js';\n" };
  const listing = count => ({ [ALLOWED_FILE]: JSON.stringify([{ break: 'src/music.js imports src/score.js', count }]) });
  assert.deepEqual(checkLayers(tree({ ...broken, ...listing(1) })), []);
  assert.match(checkLayers(tree({ ...CLEAN, ...listing(1) }))[0], /stale: .* lists 1, found 0/);
  assert.match(checkLayers(tree({ ...broken, ...listing(2) }))[0], /stale: .* lists 2, found 1/);
  const twice = { ...broken, 'src/music.js': `${broken['src/music.js']}export * from './score.js';\n` };
  assert.equal(checkLayers(tree({ ...twice, ...listing(1) })).length, 2);
});

test('a bad root or a bad allowlist is refused, never read as clean', () => {
  assert.equal(run(tree({})).status, 2);
  assert.equal(run(tree({ ...CLEAN, [ALLOWED_FILE]: '{}' })).status, 2);
});

// step 6 of the migration (#29): the helpers that touch the page live in a view module, so the
// engine's helpers run with no browser and the allowlist holds no break of util.js
test('the page helpers sit in src/dom.js, a view, and util.js has no listed break', () => {
  assert.equal(layerOf('src/dom.js'), 'presentation');
  const listed = JSON.parse(readFileSync(path.join(import.meta.dirname, '..', ALLOWED_FILE), 'utf8'));
  assert.deepEqual(
    listed.filter(entry => entry.break.startsWith('src/util.js ')),
    [],
  );
});

test('the repository passes its own check', () => {
  assert.deepEqual(checkLayers(path.join(import.meta.dirname, '..')), []);
});
