import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

const css = readFileSync(new URL('../styles.css', import.meta.url), 'utf8');

/** The declarations of the first rule whose selector list is exactly `selector`. */
function rule(selector) {
  const escaped = selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const match = css.match(new RegExp(`(?:^|\\n)${escaped} \\{([^}]*)\\}`));
  assert.ok(match, `no rule for ${selector}`);
  return match[1];
}

// #8: the phone toolbar resizes the dynamic viewport; the stage must follow the small one.
test('the stage is sized from the small viewport height', () => {
  assert.match(rule('.stage'), /100svh/);
  assert.doesNotMatch(css, /100dvh/);
});

// #11: the fonts are served from the site; no page asks another origin for them.
test('no page loads a font from Google', () => {
  for (const file of ['../index.html', '../404.html', '../styles.css']) {
    assert.doesNotMatch(readFileSync(new URL(file, import.meta.url), 'utf8'), /fonts\.(googleapis|gstatic)\.com/, file);
  }
  assert.match(css, /src: url\("fonts\/space-grotesk-latin\.woff2"\)/);
  assert.match(css, /src: url\("fonts\/jetbrains-mono-latin\.woff2"\)/);
  assert.equal((css.match(/font-display: swap;/g) || []).length, 2);
});

// #10: the palette has one owner, src/theme.js; the CSS custom properties mirror it.
test('the :root colours of styles.css equal the palette of src/theme.js', async () => {
  const { COLORS, ROLES } = await import('../src/theme.js');
  const root = rule(':root');
  const hex = Object.fromEntries([...root.matchAll(/--([a-z-]+): (#[0-9a-f]{6});/g)].map(([, name, value]) => [name, value]));
  assert.ok(Object.keys(hex).length >= 6, 'the palette is in :root');
  for (const [name, value] of Object.entries(hex)) assert.equal(value, COLORS[name], `--${name}`);
  // every translucent colour is built from a palette colour's channels
  const channels = new Set(Object.values(COLORS).map(value => [1, 3, 5].map(i => parseInt(value.slice(i, i + 2), 16)).join(', ')));
  for (const [, name, value] of root.matchAll(/--([a-z-]+): rgba\((\d+, \d+, \d+), [\d.]+\);/g))
    assert.ok(channels.has(value), `--${name}: rgba(${value}) is not a palette colour`);
  // roles point at the palette
  const roles = { accent: 'accent', 'main-hand': 'mainHand', 'answer-hand': 'answerHand' };
  for (const [css, js] of Object.entries(roles)) {
    const target = root.match(new RegExp(`--${css}: var\\(--([a-z]+)\\);`));
    assert.ok(target, `--${css} points at a palette colour`);
    assert.equal(COLORS[target[1]], ROLES[js], `--${css}`);
  }
});

test('the mono stack is spelled once, the same in CSS and JavaScript', async () => {
  const { MONO_FONT } = await import('../src/theme.js');
  assert.equal(rule(':root').match(/--f-mono: ([^;]+);/)[1], MONO_FONT);
});

test('the stage uses at most five cqw text sizes, all tokens', () => {
  const sizes = new Set([...css.matchAll(/font-size: ([^;]+);/g)].map(([, value]) => value).filter(value => value.includes('cqw')));
  assert.deepEqual(
    [...sizes].filter(value => /\d(\.\d+)?cqw/.test(value)),
    [],
    'a literal cqw font size',
  );
  const steps = [...rule(':root').matchAll(/--stage-[a-z-]+: [\d.]+cqw;/g)];
  assert.ok(steps.length <= 5, `${steps.length} stage text steps`);
});

test('controls use rem tokens for space, text and radius', () => {
  const controls = css.slice(css.indexOf('/* ---------- controls'), css.indexOf('@media (max-width: 899px)'));
  const literal = [...controls.matchAll(/(gap|padding[a-z-]*|margin[a-z-]*|font-size|border-radius|outline-offset): ([^;]+);/g)]
    .filter(([, , value]) => /\d+px/.test(value))
    .map(([declaration]) => declaration);
  assert.deepEqual(literal, []);
});

// Layout lives in styles.css; an inline style in the readout markup carries only a per-hit value
// (a colour, a meter's side and length, a fade).
test('the readout markup keeps layout out of its inline styles', () => {
  const source = readFileSync(new URL('../src/readout.js', import.meta.url), 'utf8');
  const inline = [...source.matchAll(/style="([^"]*)"/g)].map(([, value]) => value);
  assert.ok(inline.length > 0, 'the readout has inline styles to check');
  for (const value of inline) assert.doesNotMatch(value, /\b(position|display|height|margin|padding|grid-template-columns|top)\s*:/, value);
});

// The desktop breakpoint and the phone stage size are spelled in three files: the stylesheet, the
// zoom script in index.html (it runs before the first paint) and src/main.js. They must agree.
test('the breakpoint and the phone stage size agree in styles.css, index.html and main.js', () => {
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8'),
    main = readFileSync(new URL('../src/main.js', import.meta.url), 'utf8');
  const desktop = Number(css.match(/@media \(min-width: (\d+)px\) \{/)[1]);
  assert.equal(Number(css.match(/@media \(max-width: (\d+)px\) \{/)[1]), desktop - 1, 'the phone query ends where the desktop one starts');
  const [, width, height] = css.match(/\.stage \{\n {4}width: (\d+)px;\n {4}height: (\d+)px;/);
  assert.match(css, new RegExp(`--stage-ratio: calc\\(${width} / ${height}\\)`));
  assert.match(main, new RegExp(`DESKTOP_QUERY = '\\(min-width: ${desktop}px\\)'`));
  assert.match(main, new RegExp(`PHONE_STAGE_WIDTH = ${width};`));
  assert.match(html, new RegExp(`matchMedia\\('\\(min-width: ${desktop}px\\)'\\)`));
  assert.match(html, new RegExp(`clientWidth / ${width}\\)`));
});

// #77: the stage has one scale of room, beside its type scale; a graphic takes the same steps
// (src/graphics.js STEPS), so the centre and the readout keep one rule.
test('the stage’s steps of room are in :root, grow from step to step, and equal the graphics’ steps', async () => {
  const { STEPS } = await import('../src/graphics.js');
  const steps = Object.fromEntries([...rule(':root').matchAll(/--gap-([a-z]+): ([\d.]+)cqw;/g)].map(([, name, value]) => [name, Number(value)]));
  assert.deepEqual(steps, STEPS);
  const sizes = Object.values(steps);
  assert.ok(sizes.length >= 5 && sizes.length <= 6, `${sizes.length} steps`);
  assert.deepEqual(
    sizes,
    [...sizes].sort((a, b) => a - b),
    'each step is larger than the one before',
  );
});

// #77: every gap, margin and padding of the stage takes a step of the scale. The numbers below were
// there before the scale and stay as they are: the maracatu's rows, table and waves are its approved
// look and move onto the scale only after the owner's look; the tall stage shares out its room in
// parts of --room; the Play button keeps its size in px on a 393 px stage. The list only gets shorter.
const BARE_ROOM = [
  '.inner { padding: var(--gap-edge) var(--gap-edge) 4.5cqw }',
  '.head { gap: 0.6cqw }',
  '.scope { margin-block: -1cqw }',
  '.notation.swing { gap: 0.2cqw 1.6cqw }',
  '.meter { margin: 0.3cqw 0 }',
  '.notation.tight { gap: 0.1cqw var(--gap-pair) }',
  '.wave { gap: 0.6cqw 3cqw }',
  '.read > .wave { margin-top: 2.5cqw }',
  '.score .scur { margin-left: -0.2cqw }',
  '.tap { gap: max(var(--space-5), 2.54cqw) }',
  '.tap-label { padding: max(var(--space-8), 4.07cqw) max(var(--space-11), 10.18cqw) }',
  'html:not(.video-export) .inner { padding-bottom: calc(4.5cqw + min(3.5cqw, var(--room) * 0.1)) }',
  'html:not(.video-export) .scope { margin-top: calc(-1cqw + min(12cqw, var(--room) * 0.25)) }',
  'html:not(.video-export) .lanes { margin-top: min(6cqw, var(--room) * 0.15) }',
  'html:not(.video-export) .notation.tight { row-gap: calc(0.1cqw + min(1.2cqw, var(--room) * 0.03)) }',
  'html:not(.video-export) .notation.swing { gap: var(--swing-row-gap) 4cqw }',
  'html:not(.video-export) .read:has(> .score:not(.roll)) { gap: calc(0.4cqw + min(2.6cqw, var(--room) * 0.08)) }',
  'html:not(.video-export) .stage:not(.grouped) .read > .stats { margin-bottom: min(3cqw, var(--room) * 0.08) }',
  '.inner { padding-bottom: max(calc(4.5cqw + min(3.5cqw, var(--room) * 0.1)), calc(env(safe-area-inset-bottom, 0px) + var(--gap-groups))) }',
  '.has-graphic .graphic { margin-block: -1cqw }',
  'html:not(.video-export) .has-graphic .graphic { margin-top: calc(-1cqw + min(12cqw, var(--room) * 0.25)) }',
];
test('no gap, margin or padding of the stage is a bare cqw number outside the scale', () => {
  const bare = [];
  const rules = css.replace(/\/\*[\s\S]*?\*\//g, '');
  for (const [, selector, body] of rules.matchAll(/(?<=^|[;{}])\s*([^;{}@]+?)\s*\{([^{}]*)\}/g))
    for (const [, property, value] of body.matchAll(/(?<=^|;)\s*((?:row-|column-)?gap|margin[a-z-]*|padding[a-z-]*): ([^;]+);/g))
      if (/\d(\.\d+)?cqw/.test(value)) bare.push(`${selector.replace(/\s+/g, ' ')} { ${property}: ${value} }`);
  assert.ok(bare.length > 0 || BARE_ROOM.length === 0, 'the stylesheet was read');
  assert.deepEqual(
    bare.filter(declaration => !BARE_ROOM.includes(declaration)),
    [],
    'a gap, a margin or a padding with a number of its own: take a step of the scale (--gap-*)',
  );
  assert.deepEqual(
    BARE_ROOM.filter(declaration => !bare.includes(declaration)),
    [],
    'a number that left the stylesheet: take it off the list',
  );
});
