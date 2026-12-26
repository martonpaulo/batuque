#!/usr/bin/env node
// Check the dependency rule of docs/architecture.md over src/: no file imports a higher layer, and
// no tokens, data or engine file names a browser global (#99).
// Each known break is one line of tools/layers-allowed.json with its count; a count above or below
// the listed one fails, so the list only goes down.
// Usage: node tools/layers.mjs [--root DIR]
// Exit status: 0 clean, 1 with findings, 2 on a bad root or a bad allowlist.

import { existsSync, readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const ALLOWED_FILE = 'tools/layers-allowed.json';
const EXIT_FINDINGS = 1;
const EXIT_BAD_INPUT = 2;

// from the bottom up: a file may import its own layer and the layers before it in this list
const LAYERS = ['tokens', 'data', 'engine', 'presentation', 'platform', 'app'];
const rank = layer => LAYERS.indexOf(layer);
const BROWSER_FREE_UP_TO = rank('engine');

// `rhythms/` files told apart by their suffix; the other files of src/ are named one by one
const SUFFIXES = {
  engine: ['-sounds', '-synth'],
  presentation: ['-readout', '-background', '-backdrop', '-graphics'],
};
const FILES = {
  tokens: ['theme'],
  data: [
    'rhythms/brega',
    'rhythms/bregafunk',
    'rhythms/coco-xamba',
    'rhythms/forro',
    'rhythms/frevo',
    'rhythms/index',
    'rhythms/manguebeat',
    'rhythms/maracatu',
    'rhythms/meter',
    'rhythms/preparing',
    'rhythms/recorded-takes',
    'rhythms/studio-kit',
  ],
  engine: ['audio', 'music', 'show', 'studio', 'util'],
  presentation: [
    'background',
    'controls',
    'copy',
    'dom',
    'graphics',
    'lanes',
    'readout',
    'readout-markup',
    'report',
    'roll',
    'scope',
    'score',
    'title',
    'waves',
    'word-fade',
  ],
  platform: ['export', 'stage-capture'],
  app: ['main'],
};

/** The layer of a file of src/ (`src/rhythms/frevo.js`), or undefined when the table does not name it. */
export function layerOf(file) {
  const name = file.match(/^src\/(.+)\.js$/)?.[1];
  if (!name) return undefined;
  if (name.startsWith('rhythms/')) {
    const bySuffix = Object.keys(SUFFIXES).find(layer => SUFFIXES[layer].some(suffix => name.endsWith(suffix)));
    if (bySuffix) return bySuffix;
  }
  return Object.keys(FILES).find(layer => FILES[layer].includes(name));
}

// a comment or a string, whichever starts first, so `//` inside a string is no comment
const COMMENT_OR_STRING = /\/\/[^\n]*|\/\*[\s\S]*?\*\/|'(?:\\.|[^'\\\n])*'|"(?:\\.|[^"\\\n])*"|`(?:\\.|[^`\\])*`/g;
const blank = text => text.replace(/[^\n]/g, ' ');
const withoutComments = source => source.replace(COMMENT_OR_STRING, found => (found.startsWith('/') ? blank(found) : found));
// shortcut: a template literal is blanked whole, its `${}` too; read those when a global hides in one
const codeOnly = source => source.replace(COMMENT_OR_STRING, blank);

// `import … from`, `export … from`, `import '…'` and `import('…')`
const IMPORT = /(?:^[ \t]*(?:import|export)\b(?:[\w$*{}\s,]*?\bfrom\b)?\s*|\bimport\s*\(\s*)(['"`])([^'"`\n]+)\1/gm;
// a use of the global, bare or through `window`/`globalThis`: never a property, `x.window`, or a key, `window:`
const GLOBAL =
  /(?<![\w$.])(?:(?:globalThis|window)\??\.)?(?<name>window|document|location|localStorage|fetch|AudioContext|OfflineAudioContext)(?![\w$])(?!\s*:)/g;

const lineAt = (text, index) => text.slice(0, index).split('\n').length;

function findBreaks(file, source) {
  const layer = layerOf(file);
  const found = [];
  const text = withoutComments(source);
  for (const match of text.matchAll(IMPORT)) {
    const specifier = match[2];
    if (!specifier.startsWith('.')) continue;
    const target = path.posix.join(path.posix.dirname(file), specifier);
    const above = layerOf(target);
    if (above && rank(above) > rank(layer))
      found.push({
        key: `${file} imports ${target}`,
        line: lineAt(text, match.index + match[0].length),
        rule: 'imports-go-down',
        text: `imports ${target} (${layer} must not import ${above})`,
      });
  }
  if (rank(layer) > BROWSER_FREE_UP_TO) return found;
  const code = codeOnly(source);
  for (const match of code.matchAll(GLOBAL)) {
    const { name } = match.groups;
    found.push({ key: `${file} uses ${name}`, line: lineAt(code, match.index), rule: 'browser-global', text: `names ${name} (${layer} runs with no browser)` });
  }
  return found;
}

function readAllowed(root) {
  const file = path.join(root, ALLOWED_FILE);
  if (!existsSync(file)) return new Map();
  const entries = JSON.parse(readFileSync(file, 'utf8'));
  const valid = entry => typeof entry?.break === 'string' && Number.isInteger(entry.count) && entry.count > 0;
  if (!Array.isArray(entries) || !entries.every(valid)) throw new Error(`${ALLOWED_FILE}: each entry needs a "break" and a "count" of 1 or more`);
  const allowed = new Map(entries.map(entry => [entry.break, entry.count]));
  if (allowed.size !== entries.length) throw new Error(`${ALLOWED_FILE}: a break is listed twice`);
  return allowed;
}

/** One line per finding of the tree at `root`; an empty list is a clean tree. */
export function checkLayers(root) {
  const allowed = readAllowed(root);
  const findings = [];
  const breaks = new Map();
  const files = readdirSync(path.join(root, 'src'), { recursive: true, withFileTypes: true })
    .filter(entry => entry.isFile())
    .map(entry => path.relative(root, path.join(entry.parentPath, entry.name)).split(path.sep).join('/'))
    .sort();
  for (const file of files) {
    if (!layerOf(file)) {
      findings.push(`${file}:1: unknown-layer: name its layer in tools/layers.mjs`);
      continue;
    }
    for (const found of findBreaks(file, readFileSync(path.join(root, file), 'utf8'))) breaks.set(found.key, [...(breaks.get(found.key) ?? []), found]);
  }
  for (const [key, found] of breaks) {
    const listed = allowed.get(key) ?? 0;
    if (found.length <= listed) continue;
    const beyond = listed ? `; ${ALLOWED_FILE} lists ${listed}, found ${found.length}` : '';
    for (const { line, rule, text } of found) findings.push(`${key.split(' ')[0]}:${line}: ${rule}: ${text}${beyond}`);
  }
  for (const [key, listed] of allowed) {
    const now = breaks.get(key)?.length ?? 0;
    if (now < listed) findings.push(`${ALLOWED_FILE}: stale: "${key}" lists ${listed}, found ${now}; lower or remove the entry`);
  }
  return findings;
}

// the platform's own flag, never a comparison of paths (tests/linked-tools.test.js)
if (import.meta.main) {
  const [flag, dir, ...rest] = process.argv.slice(2);
  const root = flag === '--root' && dir && !rest.length ? path.resolve(dir) : flag ? null : path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
  try {
    if (!root || !existsSync(path.join(root, 'src'))) throw new Error('usage: node tools/layers.mjs [--root DIR], DIR holding src/');
    const findings = checkLayers(root);
    for (const finding of findings) console.log(finding);
    console.log(`layers: ${findings.length ? `${findings.length} finding(s)` : 'ok'}`);
    process.exitCode = findings.length ? EXIT_FINDINGS : 0;
  } catch (error) {
    console.error(`layers: ${error.message}`);
    process.exitCode = EXIT_BAD_INPUT;
  }
}
