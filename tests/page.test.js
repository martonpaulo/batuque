// Smoke tests of the real page in headless Chromium (#9): the page loads without errors, keeps the
// `window.baque` contract the exporter drives, and the playback fixes of 00919fb and the phone
// layout of #4 hold.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { after, before, test } from 'node:test';
import { COPY } from '../src/copy.js';
import { STEPS } from '../src/graphics.js';
import { BARS_PER_PAGE } from '../src/rhythms/frevo-graphics.js';
import { RHYTHMS, redirectFor } from '../src/rhythms/index.js';
import { createShow, SCENES } from '../src/show.js';
import { buildSite } from '../tools/build-site.mjs';
import { startStaticServer } from '../tools/static-server.mjs';
import { openBrowser } from './support/browser.js';
import { spacingInPage, spacingProblems } from './support/spacing.js';

// The shipped rhythm registry with its list replaced, served in its place: maracatu and the
// tests-only 2/4 fixture, or maracatu alone.
const SHIPPED_REGISTRY = readFileSync(new URL('../src/rhythms/index.js', import.meta.url), 'utf8');
const SHIPPED_LIST = /export const RHYTHMS = \[.*\];/;
const SHIPPED_ROUTES = /export const ROUTES = \[.*\];/;
const TWO_FOUR_ROUTES = ['maracatu', 'dois-por-quatro']; // tests/support/browser.js serves both paths
const REGISTRY_ROUTES = { twoFour: TWO_FOUR_ROUTES, maracatuOnly: ['maracatu'] };
const REGISTRIES = {
  twoFour: SHIPPED_REGISTRY.replace(
    SHIPPED_LIST,
    "import { TWO_FOUR } from '../../tests/support/rhythm-two-four.js';\nexport const RHYTHMS = [MARACATU, TWO_FOUR];",
  ).replace(SHIPPED_ROUTES, `export const ROUTES = ${JSON.stringify(TWO_FOUR_ROUTES)};`),
  maracatuOnly: SHIPPED_REGISTRY.replace(SHIPPED_LIST, 'export const RHYTHMS = [MARACATU];').replace(SHIPPED_ROUTES, "export const ROUTES = ['maracatu'];"),
};

const PHONES = [
  { width: 375, height: 667 },
  { width: 375, height: 812 },
];
const DESKTOP = { width: 1440, height: 900 };
const SIDE_WIDTHS = [900, 1024, 1440, 1920]; // desktop windows, narrowest first, at which the sound options are measured (#81)
const EXPORT_FRAME = { width: 1080, height: 1920 }; // tools/export-video.mjs, the owner's 9:16 frame
const COPY_ALFAIA = COPY.read.alfaia.toUpperCase(),
  COPY_PRINCIPAL = COPY.voices.main.toUpperCase();
const SOUND_DELAY_MS = 600; // holds every sample back, so Space lands while they decode
const NAME_SPACING_PX = 3; // between the letters of a card's name, in the test of its fit: a width that follows no size (#89)
const ROUNDS_UP_PX = 0.49; // under a whole pixel, the width that still rounds up to it: the head's width in the test of the title's fit (#90)
// A loaded machine takes over half a minute to open a page (a landing gate beside other builds failed
// twice on the browser's own 30 seconds): the limit is for a page that is stuck, never for a slow one.
const PAGE_OPEN_MS = 120000;
// And the browser may take minutes to answer one call there (a new tab took over the 180 seconds it allows by default).
const BROWSER_CALL_MS = 600000;
const DETERMINISM_POSITION = 20.3; // bars: a baque scene, wheel, score and background all busy
const BAQUE_SCENES = SCENES.filter(scene => scene.named && scene.id !== 'summary').map(scene => scene.id);

let session;
before(async () => {
  session = await openBrowser({ protocolTimeout: BROWSER_CALL_MS });
});
after(async () => {
  await session?.close();
});

/**
 * A fresh page on the site. Every request must stay on the local server. `errors` collects page
 * errors and console errors; `contexts()` counts the audio contexts the page opened. `videoExport`
 * sets the class tools/export-video.mjs sets. `still` gives a page that draws only when asked: a
 * frame at a fixed show position drawn through `window.baque`, as the video export draws (#78), and no
 * WebGL, as on a device without it. For a test that measures the layout of many pages: the software
 * renderer takes seconds to compile the kaleidoscope and to draw a moving background at a desktop's
 * size. `reducedMotion` sets the browser's own motion setting, which the stage must not read.
 */
async function openPage(viewport, { delaySounds = false, videoExport = false, query = '', registry = null, still = false, reducedMotion = false } = {}) {
  const page = await session.browser.newPage();
  page.setDefaultNavigationTimeout(PAGE_OPEN_MS);
  page.setDefaultTimeout(PAGE_OPEN_MS);
  if (still)
    await page.evaluateOnNewDocument(() => {
      const getContext = HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext = function (kind, ...rest) {
        return kind === 'webgl' ? null : getContext.call(this, kind, ...rest);
      };
    });
  // the same hook tools/export-video.mjs installs
  if (videoExport) await page.evaluateOnNewDocument(() => addEventListener('DOMContentLoaded', () => document.documentElement.classList.add('video-export')));
  const errors = [];
  page.on('pageerror', error => errors.push(`page error: ${error.message}`));
  page.on('console', message => {
    if (message.type() === 'error') errors.push(`console error: ${message.text()}`);
  });
  await page.evaluateOnNewDocument(() => {
    window.__audioContexts = 0;
    const Original = window.AudioContext;
    window.AudioContext = class extends Original {
      constructor(...args) {
        super(...args);
        window.__audioContexts++;
      }
    };
  });
  await page.setRequestInterception(true);
  page.on('request', async request => {
    const url = request.url();
    // a data: URL never leaves the page (the video export draws each frame from one)
    if (!url.startsWith(session.server.url) && !url.startsWith('data:')) {
      errors.push(`request off the site: ${url}`);
      await request.abort();
      return;
    }
    if (delaySounds && url.includes('/sounds/')) await new Promise(resolve => setTimeout(resolve, SOUND_DELAY_MS));
    if (registry && url.endsWith('/src/rhythms/index.js')) {
      await request.respond({ contentType: 'text/javascript', body: REGISTRIES[registry] });
      return;
    }
    await request.continue();
  });
  await page.setViewport(viewport);
  // Headless Chrome takes the machine's own Reduce Motion setting, which the owner's Mac has on and
  // CI has off: every page test states it, so both run the same page.
  await page.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: reducedMotion ? 'reduce' : 'no-preference' }]);
  await page.goto(session.server.url + query, { waitUntil: 'load' });
  // `?ritmo=<id>` of a rhythm path reloads the page there: wait for the page at the final address
  const path = redirectFor(query, REGISTRY_ROUTES[registry]) ?? '/';
  await page.waitForFunction(at => location.pathname === at && window.baque && document.readyState === 'complete', {}, path);
  await page.evaluate(() => document.fonts.ready);
  // the exporter's clock: the live loop stops, and the page draws again only when a test asks; each
  // frame shows the stage at rest at its position, a readout that fades in whole, as
  // tools/render-stage.mjs draws it
  if (still)
    await page.evaluate(() => {
      const render = window.baque.render.bind(window.baque);
      window.baque.render = at => {
        render(at);
        for (const animation of document.getAnimations()) animation.finish();
      };
      window.baque.render(0);
    });
  return { page, errors, contexts: () => page.evaluate(() => window.__audioContexts) };
}

/** Render the scene `id` of a show's `scenes` at `offset` bars in, through the exporter API. */
const drawAt = (page, scenes, id, offset) =>
  page.evaluate(
    async start => {
      window.baque.render(start);
      await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    },
    scenes.find(scene => scene.id === id).start + offset,
  );
const showScene = (page, id, offset = 0.5) => drawAt(page, SCENES, id, offset);
const scenesOf = id => createShow(RHYTHMS.find(rhythm => rhythm.id === id)).SCENES;

test('the page loads with no error and exposes the exporter contract', async () => {
  const { page, errors } = await openPage(DESKTOP);
  const contract = await page.evaluate(() =>
    Object.fromEntries(['render', 'renderAudio', 'TOTAL', 'BAR', 'audioOffset'].map(key => [key, typeof window.baque[key]])),
  );
  assert.deepEqual(contract, { render: 'function', renderAudio: 'function', TOTAL: 'number', BAR: 'number', audioOffset: 'number' });
  for (const scene of SCENES) await showScene(page, scene.id);
  // #11: both fonts come from the site and load (any request off the site is an error above)
  const fonts = await page.evaluate(() => [...document.fonts].filter(font => font.status === 'loaded').map(font => font.family.replaceAll('"', '')));
  assert.deepEqual([...new Set(fonts)].sort(), ['JetBrains Mono', 'Space Grotesk']);
  assert.deepEqual(errors, []);
  await page.close();
});

// #78: the stage animates the same for everyone. With Reduce Motion on, the forró's bellows rested,
// no flag or spark flew, and the paused page held its background still.
test('the background moves the same with the browser’s Reduce Motion on and off', async () => {
  const CELLS = 16, // the background canvas read as a grid of CELLS × CELLS cells
    CHANGED = 2, // a cell changed: its mean brightness moved by more than this, of 255
    MOVING = 0.2; // the share of the cells that must change between two moments of one scene: the bellows open, then closed
  const { start } = scenesOf('forro').find(scene => scene.id === 'fole');
  const seen = [];
  for (const reducedMotion of [true, false]) {
    const { page, errors } = await openPage(DESKTOP, { query: '?ritmo=forro', reducedMotion });
    const found = await page.evaluate(
      (start, cells) => {
        const canvas = document.getElementById('bg'),
          copy = document.createElement('canvas');
        copy.width = cells;
        copy.height = cells;
        const ctx = copy.getContext('2d', { willReadFrequently: true });
        /** The background at `at` bars, as the mean brightness of each cell. */
        const cellsAt = at => {
          window.baque.render(at);
          ctx.drawImage(canvas, 0, 0, cells, cells);
          const { data } = ctx.getImageData(0, 0, cells, cells);
          return Array.from({ length: cells * cells }, (_, i) => (data[4 * i] + data[4 * i + 1] + data[4 * i + 2]) / 3);
        };
        return { before: cellsAt(start + 1.25), after: cellsAt(start + 1.75), reduced: matchMedia('(prefers-reduced-motion: reduce)').matches };
      },
      start,
      CELLS,
    );
    assert.equal(found.reduced, reducedMotion, 'the browser states the setting asked for');
    const changed = found.before.filter((value, i) => Math.abs(value - found.after[i]) > CHANGED).length;
    assert.ok(changed >= MOVING * CELLS * CELLS, `Reduce Motion ${reducedMotion ? 'on' : 'off'}: ${changed} of ${CELLS * CELLS} cells changed`);
    seen.push(found.after);
    assert.deepEqual(errors, []);
    await page.close();
  }
  assert.deepEqual(seen[0], seen[1], 'the same picture with the setting on and off');
});

// The frame is read in the same task as the render: every canvas (the WebGL one through a 2D copy,
// before the compositor presents and clears it) and the stage's markup. A compositor screenshot is
// not used here: under load, headless Chromium can capture a stale WebGL frame (#15).
test('render(p) from cold gives the same frame twice', async () => {
  const frames = [];
  for (let run = 0; run < 2; run++) {
    const { page, errors } = await openPage(DESKTOP);
    const frame = await page.evaluate(position => {
      window.baque.render(position);
      const pixels = id => {
        const source = document.getElementById(id),
          copy = document.createElement('canvas');
        copy.width = source.width;
        copy.height = source.height;
        copy.getContext('2d').drawImage(source, 0, 0);
        return copy.toDataURL();
      };
      return ['fx', 'bg', 'lanes'].map(pixels).join('|') + document.querySelector('.inner').innerHTML;
    }, DETERMINISM_POSITION);
    frames.push(createHash('sha256').update(frame).digest('hex'));
    assert.deepEqual(errors, []);
    await page.close();
  }
  assert.equal(frames[0], frames[1]);
});

test('two Space presses while the samples decode open one audio context', async () => {
  const { page, errors, contexts } = await openPage(DESKTOP, { delaySounds: true });
  await page.keyboard.press('Space');
  await page.keyboard.press('Space');
  await page.waitForFunction(() => document.getElementById('tap').dataset.state === 'pause');
  assert.equal(await contexts(), 1);
  assert.deepEqual(errors, []);
  await page.close();
});

test('Space after a scene click pauses, and the paused scene shows its full title', async () => {
  const { page, errors } = await openPage(DESKTOP);
  await page.click('#stage'); // the stage is the Play button (mobile first)
  await page.waitForFunction(() => document.getElementById('tap').dataset.state === 'pause');
  const name = COPY.scenes.trovao.chip;
  await page.evaluate(text => [...document.querySelectorAll('#scenes .step')].find(button => button.querySelector('.name').textContent === text).click(), name);
  await page.keyboard.press('Space');
  await page.waitForFunction(() => document.getElementById('tap').dataset.state !== 'pause');
  await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
  assert.equal(await page.$eval('.title', element => element.textContent), COPY.scenes.trovao.title.toUpperCase());
  assert.deepEqual(errors, []);
  await page.close();
});

/** In each baque scene: does the wheel's 9 label overlap the readout's stats? */
async function nineOverlaps(page) {
  const overlapping = [];
  for (const id of BAQUE_SCENES) {
    await showScene(page, id);
    const overlap = await page.evaluate(() => {
      const nine = [...document.querySelectorAll('#scope text')].find(text => text.textContent.trim() === '9');
      const stats = document.querySelector('.read .stats');
      if (!nine || !stats) return 'missing';
      const a = nine.getBoundingClientRect(),
        b = stats.getBoundingClientRect();
      return a.bottom > b.top && a.top < b.bottom && a.right > b.left && a.left < b.right;
    });
    if (overlap) overlapping.push(`${id}: ${overlap}`);
  }
  return overlapping;
}

test('the wheel’s 9 label never overlaps the readout stats', async () => {
  for (const viewport of [PHONES[0], DESKTOP]) {
    const { page, errors } = await openPage(viewport);
    assert.deepEqual(await nineOverlaps(page), [], `${viewport.width}x${viewport.height}`);
    assert.deepEqual(errors, []);
    await page.close();
  }
});

test('on phones every stage label stays readable and every readout fits its box', async () => {
  for (const viewport of PHONES) {
    const { page, errors } = await openPage(viewport);
    const problems = [];
    for (const scene of SCENES) {
      await showScene(page, scene.id);
      const found = await page.evaluate(() => {
        const small = [];
        const floor = 9; // px: the smallest a phone label may render (iPhone SE)
        for (const selector of ['.hud', '.read .k', '.notation .n', '.strokes .n', '.strokes .legend'])
          for (const element of document.querySelectorAll(selector)) {
            const size = parseFloat(getComputedStyle(element).fontSize);
            if (size < floor) small.push(`${selector} ${size}px`);
          }
        const read = document.querySelector('.read');
        const overflow = read.scrollHeight - read.clientHeight;
        return [...small, ...(overflow > 0 ? [`.read overflows by ${overflow}px`] : [])];
      });
      problems.push(...found.map(problem => `${viewport.width}x${viewport.height} ${scene.id}: ${problem}`));
    }
    assert.deepEqual(problems, []);
    assert.deepEqual(errors, []);
    await page.close();
  }
});

// #13: on desktop a baque scene's stats and score overflowed the readout by 8 px at 1440x900 and
// by 19 px on a larger stage. The first and last bar of every scene (the waves show in the last) of
// every rhythm, at that viewport and a larger stage.
test('on desktop every readout fits its box in every rhythm', async () => {
  const viewports = [DESKTOP, { width: 1146, height: 1330 }];
  const problems = [];
  for (const rhythm of RHYTHMS) {
    const bars = createShow(rhythm).SCENES.flatMap(scene => [scene.start, scene.start + scene.bars - 1]);
    for (const viewport of viewports) {
      const { page, errors } = await openPage(viewport, { query: `?ritmo=${rhythm.id}`, still: true });
      await page.evaluate(paintNothing);
      const found = await page.evaluate(bars => {
        const overflows = [];
        for (const bar of bars) {
          window.baque.render(bar + 0.5);
          const read = document.querySelector('.read');
          const overflow = read.scrollHeight - read.clientHeight;
          if (overflow > 0) overflows.push(`bar ${bar}: .read overflows by ${overflow}px`);
        }
        return overflows;
      }, bars);
      problems.push(...found.map(problem => `${rhythm.id} ${viewport.width}x${viewport.height} ${problem}`));
      assert.deepEqual(errors, []);
      await page.close();
    }
  }
  assert.deepEqual(problems, []);
});

// Found by these tests: a stage measured at 0 px (before layout, or hidden) made the background
// draw a 0-px canvas, which throws.
test('a stage of zero size draws nothing and throws nothing', async () => {
  const { page, errors } = await openPage(DESKTOP);
  await page.evaluate(async () => {
    document.getElementById('stage').style.display = 'none';
    for (let i = 0; i < 6; i++) await new Promise(resolve => requestAnimationFrame(resolve));
    document.getElementById('stage').style.display = '';
    for (let i = 0; i < 6; i++) await new Promise(resolve => requestAnimationFrame(resolve));
  });
  assert.deepEqual(errors, []);
  await page.close();
});

// #8: the feedback tunnel renders at half the device resolution on a 3x phone, and its hue filter
// runs at most every third frame.
test('the feedback canvases are at most half the device resolution, filtered every third frame', async () => {
  const phone = { width: 390, height: 844, deviceScaleFactor: 3 };
  const page = await session.browser.newPage();
  await page.evaluateOnNewDocument(() => {
    window.__filters = 0;
    const descriptor = Object.getOwnPropertyDescriptor(CanvasRenderingContext2D.prototype, 'filter');
    Object.defineProperty(CanvasRenderingContext2D.prototype, 'filter', {
      get: descriptor.get,
      set(value) {
        if (value !== 'none') window.__filters++;
        descriptor.set.call(this, value);
      },
    });
  });
  await page.setViewport(phone);
  await page.goto(session.server.url, { waitUntil: 'load' });
  await page.waitForFunction(() => window.baque);
  const sizes = await page.evaluate(() => {
    const stage = document.getElementById('stage').getBoundingClientRect();
    return { bg: document.getElementById('bg').width, stage: stage.width };
  });
  assert.ok(sizes.bg <= Math.ceil(sizes.stage * phone.deviceScaleFactor * 0.5), JSON.stringify(sizes));
  const counted = await page.evaluate(async () => {
    const before = window.__filters;
    for (let i = 0; i < 30; i++) await new Promise(resolve => requestAnimationFrame(resolve));
    return window.__filters - before;
  });
  assert.ok(counted <= 11, `${counted} filter assignments in 30 frames`);
  await page.close();
});

test('the swing moiré strokes no ring wholly outside the canvas', async () => {
  const { page, errors } = await openPage(PHONES[0]);
  await page.evaluate(() => {
    window.__outside = [];
    const arc = CanvasRenderingContext2D.prototype.arc;
    CanvasRenderingContext2D.prototype.arc = function (x, y, radius, ...rest) {
      const { width, height } = this.canvas;
      const farthest = Math.hypot(Math.max(x, width - x), Math.max(y, height - y));
      if (radius - this.lineWidth / 2 > farthest)
        window.__outside.push(`${this.canvas.id} r${Math.round(radius)} at ${Math.round(x)},${Math.round(y)} in ${width}x${height} lw${this.lineWidth}`);
      return arc.call(this, x, y, radius, ...rest);
    };
  });
  const swing = SCENES.find(scene => scene.id === 'swing');
  for (let frame = 0; frame < 10; frame++) await showScene(page, 'swing', swing.bars - 1 + frame / 30);
  assert.deepEqual(await page.evaluate(() => window.__outside), []);
  assert.deepEqual(errors, []);
  await page.close();
});

test('the exporter rebuilds the wheel only on a new bar or after a jump', async () => {
  const { page, errors } = await openPage(DESKTOP);
  // A rebuild replaces the wheel's dots and shapes, so the nodes drawn at the bar's start disconnect.
  const rebuilds = await page.evaluate(async () => {
    const step = 1 / 30 / window.baque.BAR; // one exported frame, in bars
    window.baque.render(20); // the jump into export mode
    let nodes = [...document.querySelectorAll('#scope circle, #scope path')];
    let count = 0;
    for (let frame = 1; frame < 20; frame++) {
      window.baque.render(20 + frame * step); // still bar 20
      await Promise.resolve();
      if (nodes.some(node => !node.isConnected)) {
        count++;
        nodes = [...document.querySelectorAll('#scope circle, #scope path')];
      }
    }
    return count;
  });
  assert.equal(rebuilds, 0);
  assert.deepEqual(errors, []);
  await page.close();
});

// #12: the key fits its one line in every bar, the stage keeps its size, and the lanes name the
// hands as the alfaia's.
test('the colour key fits on one line and the lanes name the alfaia hands', async () => {
  for (const viewport of [{ width: 320, height: 568 }, ...PHONES, DESKTOP]) {
    const { page, errors } = await openPage(viewport);
    await page.evaluate(() => {
      window.__labels = [];
      const fillText = CanvasRenderingContext2D.prototype.fillText;
      CanvasRenderingContext2D.prototype.fillText = function (text, ...rest) {
        if (this.canvas.id === 'lanes') window.__labels.push(text);
        return fillText.call(this, text, ...rest);
      };
    });
    const problems = await page.evaluate(async total => {
      const found = [];
      for (let bar = 0; bar < total; bar++) {
        window.baque.render(bar + 0.5);
        const key = document.getElementById('key'),
          inner = document.querySelector('.inner');
        if (key.scrollWidth > key.clientWidth) found.push(`bar ${bar}: the key overflows (${key.textContent})`);
        if (inner.scrollHeight > inner.clientHeight) found.push(`bar ${bar}: the stage content overflows`);
      }
      return found;
    }, SCENES.at(-1).start + SCENES.at(-1).bars);
    assert.deepEqual(problems, [], `${viewport.width}x${viewport.height}`);
    const labels = await page.evaluate(() => window.__labels);
    const principal = labels.indexOf(COPY_PRINCIPAL);
    assert.ok(principal > 0 && labels[principal - 1] === COPY_ALFAIA, 'ALFAIA is drawn over PRINCIPAL');
    assert.deepEqual(errors, []);
    await page.close();
  }
});

// ---------- every show, at a phone's, a desktop's and a large desktop's size (#59, #61, #62) ----------
const TABLET = { width: 820, height: 1180 }; // under the desktop breakpoint: the stage alone, in a column as wide as its height allows (#77)
const STAGE_SIZES = [PHONES[0], TABLET, DESKTOP, { width: 1920, height: 1200 }];

/** In the page: every key of the show, each measured once. */
function keyInPage(scenes) {
  const key = document.getElementById('key'),
    canvas = document.getElementById('lanes'),
    inner = document.querySelector('.inner');
  const problems = new Set(),
    heights = new Set(),
    measured = new Set();
  let most = 0,
    nameSize = 0; // the largest the lanes' names are drawn, in the canvas's pixels
  for (const scene of scenes)
    for (let bar = scene.start; bar < scene.start + scene.bars; bar++) {
      window.baque.render(bar + 0.5);
      nameSize = Math.max(nameSize, parseFloat(canvas.getContext('2d').font));
      // reading a box lays the page out, and a show has a hundred bars: a key is measured once
      if (measured.has(key.textContent)) continue;
      measured.add(key.textContent);
      const box = key.getBoundingClientRect();
      // a name: a part of the key with text of its own, in view
      const names = [...key.querySelectorAll('span')].filter(
        part => part.textContent && !part.firstElementChild && getComputedStyle(part).visibility === 'visible',
      );
      most = Math.max(most, names.length);
      for (const name of names) {
        const at = name.getBoundingClientRect();
        if (at.right > box.right + 0.5 || at.bottom > box.bottom + 0.5) problems.add(`${scene.id}: «${name.textContent}» is cut`);
      }
      if (key.scrollWidth > key.clientWidth) problems.add(`${scene.id}: the key is wider than its box`);
      if (inner.scrollHeight > inner.clientHeight) problems.add(`${scene.id}: the stage content overflows`);
      heights.add(canvas.getBoundingClientRect().height.toFixed(1));
    }
  if (heights.size > 1) problems.add(`the lanes change height through the show: ${[...heights].join(', ')} px`);
  const lines = Math.round(key.offsetHeight / parseFloat(getComputedStyle(key).lineHeight)); // both before the desktop zoom
  // the room over the key and the room between it and the canvas, both in the page's pixels (a desktop zooms the stage)
  const zoom = canvas.getBoundingClientRect().width / parseFloat(getComputedStyle(canvas).width),
    over = parseFloat(getComputedStyle(key).marginTop),
    under = (canvas.getBoundingClientRect().top - key.getBoundingClientRect().bottom) / zoom;
  return { problems: [...problems], most, lines, nameSize, over, under };
}

/**
 * In the page: its canvases take every call and paint nothing. For a page whose boxes, words and
 * measured letters are read, and no pixel: the browser painted hundreds of frames nobody read, and
 * the checks waited for them, most of the test's time.
 */
function paintNothing() {
  for (const paint of ['drawImage', 'fill', 'fillRect', 'fillText', 'stroke', 'strokeRect', 'strokeText']) CanvasRenderingContext2D.prototype[paint] = () => {};
}

/** In the page, before anything is measured: keep the ink box of every text the lanes draw. */
function keepLaneTexts() {
  // A canvas gives the ink's height in whole pixels, rounded one way or the other by the browser and the
  // system: at 8 px a rounded accent read as an overlap (#110). The height is read many times larger.
  const LARGER = 100;
  const heights = new Map(), // by font, baseline and text: the same few names are drawn thousands of times
    ruler = document.createElement('canvas').getContext('2d');
  const heightOf = (text, font, baseline) => {
    const kept = `${font} ${baseline} ${text}`;
    if (!heights.has(kept)) {
      ruler.font = font.replace(/([\d.]+)px/, (_, size) => `${size * LARGER}px`);
      ruler.textBaseline = baseline;
      const { actualBoundingBoxAscent: over, actualBoundingBoxDescent: under } = ruler.measureText(text);
      heights.set(kept, { over: over / LARGER, under: under / LARGER });
    }
    return heights.get(kept);
  };
  window.__laneTexts = [];
  const fillText = CanvasRenderingContext2D.prototype.fillText;
  CanvasRenderingContext2D.prototype.fillText = function (text, x, y, ...rest) {
    if (this.canvas.id === 'lanes') {
      const ink = this.measureText(text),
        { over, under } = heightOf(text, this.font, this.textBaseline);
      window.__laneTexts.push({
        text,
        size: parseFloat(this.font),
        left: x - ink.actualBoundingBoxLeft,
        right: x + ink.actualBoundingBoxRight,
        top: y - over,
        bottom: y + under,
      });
    }
    return fillText.call(this, text, x, y, ...rest);
  };
}

/** In the page: the lanes' texts in small steps through each scene change, and in the middle of each scene. */
function laneTextsInPage(scenes) {
  const AROUND = 0.3, // bars each side of a scene's start: wider than the half bar the rows take to move
    STEP = 0.02;
  const PLOT = { left: 0.2, right: 0.9 }; // src/lanes.js: where the plot starts and ends, as shares of the canvas's width
  const NAMES_APART = 2; // two rows' names are at least this many times as far apart as a name's own two lines
  const canvas = document.getElementById('lanes'),
    key = document.getElementById('key');
  // the stage's label size, the key's, in the canvas's own pixels (a desktop zooms the stage)
  const label = (parseFloat(getComputedStyle(key).fontSize) * canvas.width) / parseFloat(getComputedStyle(canvas).width);
  const problems = new Map(),
    inPlot = new Set(),
    unnamed = new Set(),
    crowded = new Set(),
    keyRoom = [];
  const column = document.querySelector('.column').getBoundingClientRect(),
    ruler = document.createElement('canvas').getContext('2d');
  /** The lowest ink of the key's last line, in the page's px, or null for a key with no name: each name's letters under its baseline. */
  const keyInkBottom = () => {
    let bottom = null;
    for (const name of document.querySelectorAll('.key > span:not([aria-hidden="true"]) > span')) {
      const style = getComputedStyle(name),
        zoom = name.currentCSSZoom ?? 1,
        size = parseFloat(style.fontSize) * zoom,
        letters = name.textContent.toUpperCase();
      ruler.font = `${style.fontWeight} 100px ${style.fontFamily}`;
      const measured = ruler.measureText(letters),
        ascent = (measured.fontBoundingBoxAscent * size) / 100,
        descent = (measured.fontBoundingBoxDescent * size) / 100,
        ink = (measured.actualBoundingBoxDescent * size) / 100;
      const range = document.createRange();
      range.selectNodeContents(name);
      for (const line of range.getClientRects()) {
        const baseline = line.top + (line.height - (ascent + descent)) / 2 + ascent;
        bottom = Math.max(bottom ?? -Infinity, baseline + ink);
      }
    }
    return bottom;
  };
  let most = 0,
    smallest = Number.POSITIVE_INFINITY;
  const drawAt = (scene, offset) => {
    window.__laneTexts.length = 0;
    window.baque.render(scene.start + offset);
    const texts = window.__laneTexts;
    // in the middle of a scene every row is named: each hand's name holds its instrument's, on a line of its own or in the same line
    if (offset === scene.bars / 2)
      for (const instrument of new Set(scene.hands)) {
        const rows = scene.hands.filter(hand => hand === instrument).length,
          named = texts.filter(({ text }) => text.includes(instrument)).length;
        if (named < rows) unnamed.add(`${scene.id}: ${rows} hands of «${instrument}», ${named} named with it`);
      }
    // and a name's own two lines are nearer each other than any two names are: a row's texts are its
    // name's one or two lines, then its count, in the order the lanes draw them
    if (offset === scene.bars / 2) {
      const names = [[]];
      for (const text of texts) text.left < canvas.width / 2 ? names.at(-1).push(text) : names.push([]);
      const rows = names.filter(lines => lines.length).sort((a, b) => a[0].top - b[0].top);
      const within = Math.max(0, ...rows.filter(lines => lines.length > 1).map(([first, second]) => second.top - first.bottom));
      for (const [i, lines] of rows.slice(1).entries()) {
        const between = lines[0].top - rows[i].at(-1).bottom;
        if (within > 0 && between < NAMES_APART * within)
          crowded.add(
            `${scene.id}: «${rows[i].at(-1).text}» is ${between.toFixed(1)} px over «${lines[0].text}», and a name's lines ${within.toFixed(1)} px apart`,
          );
      }
      // #105: the key's last line over the first row's name, ink to ink, in cqw; and the nearest two rows' names
      const key = keyInkBottom(),
        box = canvas.getBoundingClientRect(),
        toCqw = px => (px * box.height) / canvas.height / (column.width / 100);
      if (key !== null && rows.length)
        keyRoom.push({
          scene: scene.id,
          name: rows[0][0].text,
          gap: (box.top + (rows[0][0].top * box.height) / canvas.height - key) / (column.width / 100),
          apart: rows.length > 1 ? Math.min(...rows.slice(1).map((lines, i) => toCqw(lines[0].top - rows[i].at(-1).bottom))) : null,
        });
    }
    most = Math.max(most, texts.length);
    for (const text of texts) {
      smallest = Math.min(smallest, text.size);
      // a name is written from the canvas's left edge, a count up to its right edge
      const name = text.left < canvas.width / 2;
      if (name ? text.right > PLOT.left * canvas.width : text.left < PLOT.right * canvas.width) inPlot.add(`${scene.id}: «${text.text}» reaches the plot`);
    }
    for (const [i, a] of texts.entries())
      for (const b of texts.slice(i + 1)) {
        if (!(a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom)) continue;
        const pair = `${scene.id}: «${a.text}» and «${b.text}» overlap`;
        if (!problems.has(pair)) problems.set(pair, `${pair}, ${offset.toFixed(2)} bars in`);
      }
  };
  for (const scene of scenes) {
    if (scene.start > 0) for (let step = -Math.round(AROUND / STEP); step <= Math.round(AROUND / STEP); step++) drawAt(scene, step * STEP);
    drawAt(scene, scene.bars / 2);
  }
  return { problems: [...problems.values()], most, smallest, label, inPlot: [...inPlot], unnamed: [...unnamed], crowded: [...crowded], keyRoom };
}

/**
 * In the page: every row of strokes of every scene's readout, against its name and the readout's
 * edge; and every block the shared builder drew (`.strokes`, #73): a name for each row, on one
 * line, and a legend that lists the marks the block uses and no other, each with its word.
 */
function notationInPage(scenes) {
  /** The box of an element's own text, whatever its lines. */
  const textBox = element => {
    const range = document.createRange();
    range.selectNodeContents(element);
    const lines = [...range.getClientRects()].filter(line => line.width > 0);
    return lines.length ? { left: Math.min(...lines.map(line => line.left)), right: Math.max(...lines.map(line => line.right)) } : null;
  };
  const problems = new Set();
  let rows = 0,
    blocks = 0,
    own = 0; // rows a package drew with markup of its own
  for (const scene of scenes) {
    window.baque.render(scene.start + 0.5);
    const read = document.getElementById('read').getBoundingClientRect();
    for (const strokes of document.querySelectorAll('#read .notation .seq, #read .strokes .seq')) {
      const part = strokes.previousElementSibling,
        name = textBox(part),
        marks = textBox(strokes);
      rows++;
      if (!strokes.closest('.strokes')) own++;
      if (name && name.right > marks.left) problems.add(`${scene.id}: «${part.textContent}» runs ${(name.right - marks.left).toFixed(1)} px under its strokes`);
      if (marks.right > read.right + 0.5 || strokes.getBoundingClientRect().right > read.right + 0.5)
        problems.add(`${scene.id}: the strokes of «${part.textContent}» leave the readout`);
      const count = strokes.nextElementSibling.getBoundingClientRect();
      if (count.right > read.right + 0.5) problems.add(`${scene.id}: the count of «${part.textContent}» leaves the readout`);
    }
    for (const block of document.querySelectorAll('#read .strokes')) {
      blocks++;
      const used = new Set();
      for (const strokes of block.querySelectorAll('.seq')) {
        const part = strokes.previousElementSibling;
        if (!part.matches('.k') || !part.textContent.trim()) problems.add(`${scene.id}: a row of strokes has no name`);
        else if (part.getClientRects().length !== 1) problems.add(`${scene.id}: «${part.textContent}» takes ${part.getClientRects().length} lines`);
        for (const mark of strokes.children) used.add(mark.textContent);
      }
      const legend = block.querySelector('.legend'),
        items = [...legend.children].map(item => item.textContent.split(/\s/));
      if (legend !== block.lastElementChild) problems.add(`${scene.id}: the legend is not the last line of its block`);
      const listed = items.map(([mark]) => mark);
      if ([...used].sort().join('') !== [...listed].sort().join(''))
        problems.add(`${scene.id}: the block uses ${[...used].join(' ')} and its legend lists ${listed.join(' ')}`);
      for (const [mark, ...word] of items) if (!word.join('') || word.join('') === 'undefined') problems.add(`${scene.id}: the legend has no word for ${mark}`);
      const box = legend.getBoundingClientRect();
      if (box.right > read.right + 0.5 || [...legend.children].some(item => item.getBoundingClientRect().right > read.right + 0.5))
        problems.add(`${scene.id}: the legend leaves the readout`);
    }
  }
  return { problems: [...problems], rows, blocks, own };
}

/** In the page: what each scene's readout draws, in its first and last bar, against its box and the lanes under it. */
function readoutFitsInPage(scenes) {
  const problems = new Set();
  for (const scene of scenes)
    for (const bar of new Set([0, scene.bars - 1])) {
      window.baque.render(scene.start + bar + 0.5);
      const read = document.getElementById('read'),
        box = (read.closest('.has-graphic .below') || read).getBoundingClientRect(), // beside the wheel, the two share one box
        lanes = document.querySelector('.lanes').getBoundingClientRect();
      const drawn = [...read.querySelectorAll('*')].filter(part => part.getClientRects().length).map(part => part.getBoundingClientRect());
      if (!drawn.length) continue;
      const top = Math.min(...drawn.map(part => part.top)),
        bottom = Math.max(...drawn.map(part => part.bottom));
      if (top < box.top - 0.5 || bottom > box.bottom + 0.5)
        problems.add(
          `${scene.id}: the readout is drawn from ${top.toFixed(0)} to ${bottom.toFixed(0)} px, and its box goes from ${box.top.toFixed(0)} to ${box.bottom.toFixed(0)}`,
        );
      if (bottom > lanes.top + 0.5) problems.add(`${scene.id}: the readout runs ${(bottom - lanes.top).toFixed(0)} px into the lanes`);
    }
  return { problems: [...problems] };
}

/** In the page: each scene's title against the largest text of its readout, in every bar of a scene that brings parts in. */
function saidTwiceInPage(scenes) {
  const said = text => text.trim().toLocaleLowerCase();
  const problems = new Set();
  let cards = 0;
  for (const scene of scenes) {
    window.baque.render(scene.start + 0.5);
    const bars = document.querySelector('#read [data-entry]') ? scene.bars : 1; // the card names a new part each bar
    for (let bar = 0; bar < bars; bar++) {
      window.baque.render(scene.start + bar + 0.5);
      if (document.querySelector('#read [data-entry]')) cards++;
      const title = said(document.querySelector('#head .title').textContent);
      // the card's small type does not say the title again either, and a title of two parts has a row for each
      const names = [...document.querySelectorAll('#read [data-entry] .strokes > .k')].map(part => said(part.textContent));
      if (names.includes(title)) problems.add(`${scene.id}: the card names its row «${title}», as the title does`);
      if (names.length && title.includes(' e ') && names.length < 2)
        problems.add(`${scene.id}: the title names two parts and the card has ${names.length} row`);
      // a text of the readout: an element with words of its own
      const texts = [...document.querySelectorAll('#read *')].filter(part =>
        [...part.childNodes].some(node => node.nodeType === Node.TEXT_NODE && node.data.trim()),
      );
      const largest = Math.max(...texts.map(part => parseFloat(getComputedStyle(part).fontSize)));
      // a word the show's package does not hold shows as «undefined» (the manguebeat's card did)
      for (const part of texts) if (/undefined|NaN/.test(part.textContent)) problems.add(`${scene.id}: the readout shows «${part.textContent}»`);
      for (const part of texts)
        if (parseFloat(getComputedStyle(part).fontSize) === largest && said(part.textContent) === title)
          problems.add(`${scene.id}: the readout says «${part.textContent}» in its largest type, as the title does`);
    }
  }
  return { problems: [...problems], cards };
}

/**
 * The scenes whose title's ink reaches the eyebrow above it. A capital's accent stands over the line's
 * box, which no rectangle of the page holds: the ink's top is the font's own, from the title's baseline.
 */
async function titleMarksInPage(scenes) {
  const pen = document.createElement('canvas').getContext('2d');
  const baseline = element => {
    const mark = document.createElement('span');
    mark.style.display = 'inline-block';
    element.append(mark);
    const { bottom } = mark.getBoundingClientRect();
    mark.remove();
    return bottom;
  };
  const problems = [];
  for (const scene of scenes) {
    window.baque.render(scene.start + scene.bars / 2);
    await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    const [eyebrow, title] = document.querySelector('#head').children;
    if (!eyebrow.textContent.trim()) continue;
    const { fontWeight, fontSize, fontFamily } = getComputedStyle(title);
    pen.font = `${fontWeight} ${fontSize} ${fontFamily}`;
    const top = baseline(title) - pen.measureText(title.textContent.toUpperCase()).actualBoundingBoxAscent;
    if (top <= baseline(eyebrow)) problems.push(`${scene.id}: «${title.textContent}» reaches ${(baseline(eyebrow) - top).toFixed(1)} px into the line above`);
  }
  return problems;
}

// One pass serves every test under it that measures each show, on one page a show: opening a page is
// what takes the time, and a window that changes size lays the stage out as a fresh load does (the
// test of the desktop breakpoint, below). Each page is still (openPage): a test asks for the positions it measures.
const STAGE_CHECKS = {
  key: keyInPage,
  laneTexts: laneTextsInPage,
  notation: notationInPage,
  saidTwice: saidTwiceInPage,
  readoutFits: readoutFitsInPage,
  spacing: spacingInPage,
  titleMarks: titleMarksInPage,
};
let everyStage;
/** What each check of STAGE_CHECKS found in every show's page at every size of STAGE_SIZES, as `{ where, found }`. */
async function measureEveryStage() {
  const results = [];
  for (const rhythm of RHYTHMS) {
    // `hands`: for each row of the scene that is a hand, its instrument's name as the lanes write it
    const scenes = createShow(rhythm).SCENES.map(({ id, start, bars, lanes }) => ({
      id,
      start,
      bars,
      hands: lanes.filter(voice => rhythm.voices[voice].hand).map(voice => rhythm.copy.instruments[rhythm.voices[voice].instrument].toUpperCase()),
    }));
    const { page, errors } = await openPage(STAGE_SIZES[0], { query: `?ritmo=${rhythm.id}`, still: true });
    await page.evaluate(paintNothing); // before keepLaneTexts, which keeps each text the lanes ask for
    await page.evaluate(keepLaneTexts);
    for (const viewport of STAGE_SIZES) {
      await page.setViewport(viewport);
      // two frames: the stage is laid out and its canvases are measured for the new size
      await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
      const found = { stage: await page.$eval('#stage', stage => Math.round(stage.getBoundingClientRect().width)) };
      for (const [check, inPage] of Object.entries(STAGE_CHECKS)) found[check] = await page.evaluate(inPage, scenes);
      results.push({ where: `${rhythm.id} ${viewport.width}x${viewport.height}`, found });
    }
    assert.deepEqual(errors, []);
    await page.close();
  }
  // the three sizes gave three stages: a phone's width, and a desktop's column at two zooms
  for (let i = 0; i < results.length; i += STAGE_SIZES.length)
    assert.equal(new Set(results.slice(i, i + STAGE_SIZES.length).map(({ found }) => found.stage)).size, STAGE_SIZES.length, results[i].where);
  return results;
}
/** One check's findings in every show and size, and its problems as lines that name the show and the size. */
async function stageCheck(check) {
  everyStage ??= measureEveryStage();
  const results = (await everyStage).map(({ where, found }) => ({ where, ...found[check] }));
  return { results, problems: results.flatMap(({ where, problems }) => problems.map(problem => `${where} ${problem}`)) };
}

// #61: a scene names up to ten voices in the key (the coco), more than one line holds, and the last
// names were cut at the stage's right edge. The key takes the lines its names need, and its box is as
// tall as the show's tallest key in every scene, so the lanes under it keep one height.
test('no name of the colour key is cut in any scene of any show, and the lanes keep their height', async () => {
  const { results, problems } = await stageCheck('key');
  assert.deepEqual(problems, []);
  assert.ok(Math.max(...results.map(({ most }) => most)) >= 10, 'a show names ten voices in its key'); // the coco: the test reads the names
  // two lines hold the longest key; a third would take the lanes' own room
  assert.deepEqual(
    results.filter(({ lines }) => lines > 2).map(({ where, lines }) => `${where}: ${lines} lines`),
    [],
  );
  // a key of two lines takes nothing from the lanes' names: at each size they are as large in every
  // show as in the maracatu, whose key is one line
  const sizes = Object.groupBy(results, ({ where }) => where.split(' ')[1]);
  for (const [size, shows] of Object.entries(sizes)) {
    const maracatu = shows.find(({ where }) => where.startsWith('maracatu '));
    assert.equal(maracatu.lines, 1, `${size}: the maracatu's key is one line`);
    assert.deepEqual(
      shows.filter(({ nameSize }) => nameSize !== maracatu.nameSize).map(({ where, nameSize }) => `${where}: ${nameSize} px, not ${maracatu.nameSize}`),
      [],
    );
  }
});

// #61: the video export has the reel's own layout, with less room between the key's names; the
// coco's ten names take two lines there too.
test('the video export cuts no name of the colour key', async () => {
  const coco = RHYTHMS.find(rhythm => rhythm.id === 'coco');
  const { page, errors } = await openPage(EXPORT_FRAME, { query: '?ritmo=coco', videoExport: true, still: true });
  const scenes = createShow(coco).SCENES.map(({ id, start, bars }) => ({ id, start, bars }));
  const { problems, most, lines } = await page.evaluate(keyInPage, scenes);
  assert.deepEqual(problems, []);
  assert.deepEqual([most, lines], [10, 2]); // its ten names, on two lines
  assert.deepEqual(errors, []);
  await page.close();
});

// #62: while the rows of one scene moved to the next scene's, a name crossed another: «ZABUMBA
// MACETA» over «TRIÂNGULO», 0.03 bars into the forró's Trio.
test('no two lane names overlap at any position of any show, at a scene’s start too', async () => {
  const { results, problems } = await stageCheck('laneTexts');
  assert.deepEqual(problems, []);
  for (const { where, most } of results) assert.ok(most >= 2, `${where}: the lanes drew ${most} texts at most`); // a name and its count
});

// #65: a name was sized by its row, a third of the row's height and at most 7 % of the canvas's:
// 7.6 px on a desktop and 5 px on a small phone, where the stage's label size is 8.6 and 7.4 px.
test('the lanes draw every name and count at the stage’s label size, clear of the plot, in every scene of every show', async () => {
  const { results } = await stageCheck('laneTexts');
  const TOLERANCE = 0.01; // px: the canvas keeps a font size to a hundredth
  assert.deepEqual(
    results
      .filter(({ smallest, label }) => !(smallest >= label - TOLERANCE))
      .map(({ where, smallest, label }) => `${where}: ${smallest} px, under the label's ${label.toFixed(2)}`),
    [],
  );
  assert.deepEqual(
    results.flatMap(({ where, inPlot }) => inPlot.map(problem => `${where} ${problem}`)),
    [],
  );
});

// #65: in the maracatu's Orquestra, whose seven rows hold one line each, the alfaia's hands read
// «PRINCIPAL» and «RESPOSTA», and «ALFAIA» over each in every other scene. A row of one line keeps
// the instrument in the name; and a show whose rows fall to one line with no such name fails here
// (the coco's four rows on a phone, were the lanes any shorter).
test('a hand’s row names its instrument in every scene of every show, on one line as on two', async () => {
  const { results } = await stageCheck('laneTexts');
  assert.deepEqual(
    results.flatMap(({ where, unnamed }) => unnamed.map(problem => `${where} ${problem}`)),
    [],
  );
});

// #65: the key sat flush on the canvas. On a phone it was 7 device pixels over a first row's name of
// two lines, whose own lines are 4 apart, and the two read as one list. With the margin over it
// under it too, the key's own two lines (the coco) were still as near each other as the key and the name.
test('the colour key stands twice as far over the lanes as under the line above it, in every show', async () => {
  const { results } = await stageCheck('key');
  const TOLERANCE = 0.05; // px: a box is placed to a fraction of a device pixel
  assert.deepEqual(
    results
      .filter(({ over, under }) => !(over > 0 && under >= 2 * over - TOLERANCE))
      .map(({ where, over, under }) => `${where}: ${over} px over the key, ${under.toFixed(2)} under it`),
    [],
  );
});

// #65: on a phone two hands, one row over the other (the manguebeat's Célula), were four lines 8, 11
// and 8 device pixels apart: the eye could not tell which two were one name.
test('two rows’ names are at least twice as far apart as a name’s own two lines, in every scene of every show', async () => {
  const { results } = await stageCheck('laneTexts');
  assert.deepEqual(
    results.flatMap(({ where, crowded }) => crowded.map(problem => `${where} ${problem}`)),
    [],
  );
});

// #105: the key's room under it was measured to the lanes' top, and the coco's Atabaques fill the
// lanes with four rows, so its key of two lines stood 16 px over the first name («ALFAIA» over «PELE
// GRAVE») on a tablet, as near as two rows' names: the key read as one more row. The key and the
// lanes are two groups: a group's step between the key's last line and the first name, by ink.
test('the key’s last line stands a group’s step over the lanes’ first name, farther than two rows’ names, in every scene of every show', async () => {
  const { results } = await stageCheck('laneTexts');
  const near = results.flatMap(({ where, keyRoom }) =>
    keyRoom
      .filter(({ gap, apart }) => gap < STEPS.groups || (apart !== null && gap <= apart))
      .map(({ scene, name, gap, apart }) => `${where} ${scene}: the key stands ${gap.toFixed(2)}cqw over «${name}», two names ${apart?.toFixed(2)}cqw apart`),
  );
  assert.deepEqual(near, []);
  // the scene the check was written for was measured at the tablet's size
  assert.ok(
    results.some(({ where, keyRoom }) => where === 'coco 820x1180' && keyRoom.some(({ scene }) => scene === 'atabaques')),
    'the coco’s Atabaques at 820 by 1180',
  );
});

// #66: on a phone the size container was the column with its padding, and cqw reads a container's
// content box, so every size of the stage was a tenth under the desktop's share of the stage's width.
test('a phone draws the stage’s sizes at the desktop’s share of the column’s width', async () => {
  const sharesAt = async viewport => {
    const { page, errors } = await openPage(viewport, { still: true });
    const found = await page.evaluate(() => {
      const size = (element, property) => parseFloat(getComputedStyle(element)[property]),
        column = document.querySelector('.inner').offsetWidth; // the column, its padding and all, before the stage's zoom
      return { column, text: size(document.getElementById('key'), 'fontSize') / column, gap: size(document.querySelector('.hud'), 'columnGap') / column };
    });
    assert.deepEqual(errors, []);
    await page.close();
    return found;
  };
  const CLOSE = 1e-4, // of the column's width: a column of 370.69 px is measured as 371
    desktop = await sharesAt(DESKTOP);
  assert.equal(desktop.column, 393, 'the desktop stage is laid out at a 393 px phone’s width');
  // a phone as tall as the desktop's stage, and one whose window is shorter than 9:16 of its width
  // (a browser with its toolbars), where the column is narrower than the screen
  for (const [viewport, column] of [
    [{ width: 393, height: 852 }, 393],
    [{ width: 393, height: 659 }, 371],
  ]) {
    const phone = await sharesAt(viewport),
      where = `${viewport.width}x${viewport.height}`;
    assert.equal(phone.column, column, `${where}: the column's width`);
    assert.ok(
      Math.abs(phone.text - desktop.text) < CLOSE,
      `${where}: the key's text is ${(phone.text * 100).toFixed(2)} % of the column, ${(desktop.text * 100).toFixed(2)} % on desktop`,
    );
    assert.ok(
      Math.abs(phone.gap - desktop.gap) < CLOSE,
      `${where}: the HUD's gap is ${(phone.gap * 100).toFixed(2)} % of the column, ${(desktop.gap * 100).toFixed(2)} % on desktop`,
    );
  }
});

// #59: the name column was one width in every show, and a longer word («PRINCIPAL» in the
// manguebeat, «CAVAQUINHO» in the forró) ran under the first strokes of its row.
// #73: every show but the maracatu, whose rows are its approved look, draws its rows with the shared
// builder: each row has a name on one line («CÉLULA DE 2 COMPASSOS» took three, beside two rows, and
// the second row had none), and each block ends in a legend of the marks it uses.
test('every row of strokes has a name beside it on one line, stays in the readout, and its block has a legend of its marks', async () => {
  const { results, problems } = await stageCheck('notation');
  assert.deepEqual(problems, []);
  for (const { where, rows, blocks, own } of results) {
    assert.ok(rows > 0, `${where}: no notation row was measured`); // every show draws some
    const maracatu = where.startsWith('maracatu ');
    assert.equal(blocks > 0, !maracatu, `${where}: ${blocks} blocks from the shared builder`);
    assert.equal(own > 0, maracatu, `${where}: ${own} rows drawn with markup of the package's own`);
  }
});

// #73: a readout beside the wheel is as tall as its rows, inside a box of a fixed height, so a tall
// one (the forró's «Baixo e cavaquinho», the bregafunk's card with its rows) grew out of the box on
// both sides and reached the lanes; the readout's own scroll height does not show that.
test('what every readout draws stays inside its box and above the lanes, in every show', async () => {
  const { problems } = await stageCheck('readoutFits');
  assert.deepEqual(problems, []);
});

// #71: the coco and the bregafunk bring an instrument in under a title that is its name, and the
// card under the wheel said the name again, as large («CAIXA» over «CAIXA»). The manguebeat's card
// had no word for «entra» and showed «undefined».
test('no scene of any show says its title again in the largest type of its readout', async () => {
  const { results, problems } = await stageCheck('saidTwice');
  assert.deepEqual(problems, []);
  // the shows with a card of what enters were measured: the maracatu, the coco, the manguebeat and the bregafunk
  const withCards = new Set(results.filter(({ cards }) => cards > 0).map(({ where }) => where.split(' ')[0]));
  assert.deepEqual([...withCards].sort(), ['bregafunk', 'coco', 'manguebeat', 'maracatu']);
});

// #77: the stage had no scale of room and no rule for a group, so a legend stood as near its rows as
// one more row, a card's count touched its row, a graphic's label hung on the group before it, the
// small wheel stood against the readout, a label took two lines beside its value, and a card's name
// of one long word («SAMPLER», «GUITARRA») ran off the stage, which no check saw: an element's box is
// as wide as its container while its text runs past it. Every bar of every scene of every show is
// measured at a phone's, a tablet's and two desktops' windows, each text by its own ink
// (tests/support/spacing.js), and judged by the scale's steps, the maracatu's readout too (Inbox D14).
test('every show keeps the scale’s room between groups, rows, legends and labels, and cuts no text, at a phone’s, a tablet’s and a desktop’s size', async () => {
  everyStage ??= measureEveryStage();
  const results = (await everyStage).map(({ where, found }) => ({ where, show: where.split(' ')[0], ...found.spacing }));
  const problems = results.flatMap(({ where, facts }) => spacingProblems(facts, STEPS).map(problem => `${where} ${problem}`));
  assert.deepEqual(problems, []);
  assert.deepEqual(
    STAGE_SIZES.slice(0, 3).map(({ width }) => width),
    [375, 820, 1440],
  );
  for (const { where, show, facts } of results) {
    const bars = createShow(RHYTHMS.find(rhythm => rhythm.id === show)).SCENES.reduce((sum, scene) => sum + scene.bars, 0);
    assert.equal(facts.length, bars, `${where}: every bar of every scene was measured`);
    assert.ok(
      facts.every(fact => fact.texts.some(text => text.part === 'head')),
      `${where}: every title was measured`,
    );
    assert.ok(
      facts.some(fact => fact.gaps.length),
      `${where}: no two blocks of a readout were measured`,
    );
  }
  // what the check must have seen: each name a card can show, the blocks of rows, the small wheel and the graphics' groups
  const seen = (show, find) => results.filter(result => result.show === show).every(({ facts }) => facts.some(find));
  for (const name of ['sampler', 'guitarra'])
    assert.ok(
      seen('manguebeat', fact => fact.texts.some(text => text.kind === 'big' && text.text === name)),
      name,
    );
  for (const title of ['MANGUEBEAT', 'ORQUESTRA'])
    assert.ok(
      results.some(({ facts }) => facts.some(fact => fact.texts.some(text => text.part === 'head' && text.text === title))),
      title,
    );
  for (const show of ['coco', 'frevo', 'forro', 'manguebeat', 'brega', 'bregafunk'])
    assert.ok(
      seen(show, fact => fact.strokes.some(block => block.legend !== null)),
      `${show}: a legend`,
    );
  for (const show of ['coco', 'bregafunk', 'manguebeat'])
    assert.ok(
      seen(show, fact => fact.card.length),
      `${show}: a card`,
    );
  // the bregafunk's two groups have no label: each of its rows carries its instrument's name
  assert.ok(
    seen('bregafunk', fact => fact.wheel !== null && fact.graphic.length === 2 && fact.graphic[1].fromBefore !== null),
    'bregafunk: the small wheel, and its second group under the first',
  );
  for (const show of ['frevo', 'forro', 'manguebeat', 'brega']) {
    assert.ok(
      seen(show, fact => fact.wheel !== null),
      `${show}: the small wheel`,
    );
    assert.ok(
      seen(show, fact => fact.graphic.some(group => group.fromBefore !== null && group.toLabel !== null)),
      `${show}: a graphic's second group under its label`,
    );
  }
  // two pieces of each graphic, the brega's chart too: its kit is measured lit and grown in tests/brega.test.js
  for (const show of ['frevo', 'forro', 'manguebeat', 'brega', 'bregafunk'])
    assert.ok(
      seen(show, fact => fact.shapes.length),
      `${show}: two pieces of a graphic measured`,
    );
  assert.ok(
    seen('frevo', fact => fact.strokes.some(block => block.legendLineGap !== null)),
    'frevo: a legend of two lines',
  );
});

// The tilde of «Baião» stood in the letters of the line above it.
test('no title’s accent reaches the eyebrow above it, at a phone’s, a tablet’s and a desktop’s size', async () => {
  everyStage ??= measureEveryStage();
  assert.deepEqual(
    (await everyStage).flatMap(({ where, found }) => found.titleMarks.map(problem => `${where} ${problem}`)),
    [],
  );
});

// #89: the fit read a name's width once, at its full size, set its size in proportion and never
// measured the result. Chromium on Linux draws each letter on a whole pixel in a window of one
// device pixel a CSS pixel, so a text's width is not in proportion to its size there: «GUITARRA» was
// drawn 1.5 px past its box on CI, and inside it on the Mac, which places letters on fractions of a
// pixel. A space between letters set in px follows no size on any platform: with it, a size in
// proportion leaves the name wider than its box wherever the test runs.
test('a card’s name is fitted by measure: it stays inside its box when its width is not in proportion to its size', async () => {
  const { page, errors } = await openPage(PHONES[0], { query: '?ritmo=manguebeat', still: true });
  await page.addStyleTag({ content: `.read .big { letter-spacing: ${NAME_SPACING_PX}px; }` });
  const { start, bars } = MANGUE_SCENES.find(scene => scene.id === 'retorno');
  const names = await page.evaluate(
    (start, bars) =>
      Array.from({ length: bars }, (_, bar) => {
        window.baque.render(start + bar + 0.5);
        const name = document.querySelector('#read [data-entry] .big'),
          text = document.createRange();
        text.selectNodeContents(name);
        return {
          name: name.textContent,
          fit: Number(name.style.getPropertyValue('--fit') || 1),
          past: text.getBoundingClientRect().right - document.getElementById('read').getBoundingClientRect().right,
        };
      }),
    start,
    bars,
  );
  assert.deepEqual(
    names.filter(({ past }) => past > 0).map(({ name, past }) => `«${name}» is drawn ${past.toFixed(2)} px past the readout`),
    [],
  );
  // what the test must have seen: the two names that are wider than the readout, each drawn smaller
  for (const name of ['sampler', 'guitarra'])
    assert.ok(
      names.some(fitted => fitted.name === name && fitted.fit < 1),
      `«${name}» was not drawn smaller`,
    );
  assert.deepEqual(errors, []);
  await page.close();
});

// #90: the title's fit read `scrollWidth` against `clientWidth`, which are whole pixels, so a title
// up to one pixel wider than the head read as fitting. The head is set narrower than the title as
// first drawn, by a fraction of a pixel that both widths round to the same whole pixel, and the
// title is built again.
test('a scene’s title is fitted by measure: a title a fraction of a pixel wider than the head is drawn smaller', async () => {
  const { page, errors } = await openPage(PHONES[0], { still: true });
  const [opening, next] = SCENES;
  const result = await page.evaluate(
    (opening, next, roundsUp) => {
      const head = document.getElementById('head'),
        title = () => head.querySelector('.title'),
        drawn = () => {
          const text = document.createRange();
          text.selectNodeContents(title());
          return text.getBoundingClientRect().width;
        };
      window.baque.render(opening + 0.5);
      const before = { size: title().style.fontSize, width: drawn() };
      head.style.width = `${Math.round(before.width) - roundsUp}px`;
      window.baque.render(next + 0.5);
      window.baque.render(opening + 0.5);
      return { before, size: title().style.fontSize, past: drawn() - head.getBoundingClientRect().width };
    },
    opening.start,
    next.start,
    ROUNDS_UP_PX,
  );
  assert.ok(result.past <= 0, `the title is drawn ${result.past.toFixed(2)} px past the head, at ${result.size} (first ${result.before.size})`);
  assert.notEqual(result.size, result.before.size);
  assert.deepEqual(errors, []);
  await page.close();
});

// #61: the key's height follows its text, so the lanes canvas can change height with no stage resize
// (a font that arrives late, on a stage with no room for the key's second line): the canvas is then
// measured again, never drawn stretched.
test('a lanes canvas that changes height is measured again', async () => {
  const { page, errors } = await openPage(PHONES[0], { query: '?ritmo=coco' });
  const sizes = () =>
    page.evaluate(async () => {
      for (let i = 0; i < 3; i++) await new Promise(resolve => requestAnimationFrame(resolve));
      const canvas = document.getElementById('lanes');
      return [canvas.height, Math.round(canvas.getBoundingClientRect().height * Math.min(2, devicePixelRatio))]; // MAX_DPR in src/main.js
    });
  const [before, boxBefore] = await sizes();
  assert.equal(before, boxBefore);
  await page.evaluate(() => {
    document.getElementById('lanes').style.flexBasis = '40px'; // the canvas gives height up, as it does to a second line of the key
  });
  const [after, boxAfter] = await sizes();
  assert.ok(boxAfter < boxBefore, 'the canvas is shorter');
  assert.equal(after, boxAfter);
  assert.deepEqual(errors, []);
  await page.close();
});

// #15: a resize blip (0x0, then the same size) during an export must not re-measure: that clears
// the canvases and drops the background trail. In a show with a graphic of its own too, where the
// main square the canvases are measured for is the graphic, not the wheel: its backdrop draws the
// same picture again, so a mark on the lanes canvas shows whether the canvases were sized again.
for (const [show, query] of [
  ['the maracatu', ''],
  ['a show with its own graphic', '?ritmo=forro'],
])
  test(`a resize blip during an export leaves the background unchanged, in ${show}`, async () => {
    const { page, errors } = await openPage(DESKTOP, { query });
    const { before, after, mark, markAfter } = await page.evaluate(async () => {
      const frame = () => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
      const step = 1 / 30 / window.baque.BAR;
      for (let i = 0; i < 30; i++) window.baque.render(20 + i * step); // a trail builds up
      const bg = document.getElementById('bg'),
        lanes = document.getElementById('lanes').getContext('2d');
      lanes.save();
      lanes.fillStyle = '#010203';
      lanes.fillRect(0, 0, 1, 1);
      lanes.restore();
      const readMark = () => [...lanes.getImageData(0, 0, 1, 1).data].join();
      const drawn = readMark();
      const snapshot = bg.toDataURL();
      const stage = document.getElementById('stage');
      stage.style.display = 'none';
      await frame();
      stage.style.display = '';
      await frame();
      return { before: snapshot, after: bg.toDataURL(), mark: drawn, markAfter: readMark() };
    });
    assert.ok(before === after, 'the background canvas changed after the blip');
    // against its own first reading: Brave changes a read pixel by a step, the same way each time (#110)
    assert.match(mark, /,255$/, 'the mark was drawn');
    assert.equal(markAfter, mark, 'the lanes canvas was sized again after the blip');
    assert.deepEqual(errors, []);
    await page.close();
  });

test('a real stage resize still re-measures the canvases', async () => {
  const { page, errors } = await openPage(DESKTOP);
  const width = () => page.evaluate(() => document.getElementById('bg').width);
  const before = await width();
  await page.setViewport({ width: 1440, height: 700 });
  await page.waitForFunction(previous => document.getElementById('bg').width !== previous, {}, before);
  assert.ok((await width()) < before);
  assert.deepEqual(errors, []);
  await page.close();
});

// 2026-11-16, owner: the page never scrolls sideways, and a phone shows the stage alone, which
// plays and pauses on a tap and shows the time played and the total while paused.
// A window or tablet that crosses the 900px breakpoint shows the stage as a fresh load at that width does.
test('crossing the desktop breakpoint fits the stage as a fresh load does', async () => {
  const narrow = { width: 600, height: 900 };
  const stageBox = page =>
    page.evaluate(async () => {
      await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
      const box = document.getElementById('stage').getBoundingClientRect();
      return [box.width, box.height].map(value => Math.round(value));
    });
  const fresh = {};
  for (const viewport of [narrow, DESKTOP]) {
    const { page } = await openPage(viewport);
    fresh[viewport.width] = await stageBox(page);
    await page.close();
  }
  for (const [from, to] of [
    [narrow, DESKTOP],
    [DESKTOP, narrow],
  ]) {
    const { page, errors } = await openPage(from);
    await page.setViewport(to);
    assert.deepEqual(await stageBox(page), fresh[to.width], `${from.width}px to ${to.width}px`);
    if (to === narrow) assert.equal(await page.$eval('#stage', stage => stage.style.zoom), '', 'no zoom on the phone layout');
    assert.deepEqual(errors, []);
    await page.close();
  }
});

// #74: the right column's contents stand against its right edge, so a name wider than the column left
// it on the left and was cut there: «guitarra distorcida e guitarra com eco» in the manguebeat, two
// options and the headings «cavaquinho» and «triângulo» in the forró, «clarinete» in the frevo. The
// rule: a name that fits the column keeps one line; a longer option takes a second line, and a
// heading's slider goes under it; no text is smaller for it.
test('no window is wider than its page, and every name of the side columns is whole, on one line when it fits, in every show', async () => {
  const windows = [
    ...PHONES,
    { width: 1000, height: 700 },
    { width: 1024, height: 1366 },
    { width: 1146, height: 1330 },
    { width: 1280, height: 1400 },
    DESKTOP,
  ];
  const wrapped = [];
  for (const rhythm of RHYTHMS) {
    // opened on a desktop: a page that loads on a phone builds no sound options
    const { page, errors } = await openPage(DESKTOP, { query: `?ritmo=${rhythm.id}`, still: true });
    for (const viewport of windows) {
      await page.setViewport(viewport);
      const found = await page.evaluate(async () => {
        await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
        const problems = [],
          wrapped = [];
        /** How many lines the text of `part` takes. */
        const lines = part => {
          const range = document.createRange();
          range.selectNodeContents(part);
          return new Set([...range.getClientRects()].filter(line => line.width > 0).map(line => Math.round(line.top))).size;
        };
        if (document.documentElement.scrollWidth > innerWidth) problems.push(`page is ${document.documentElement.scrollWidth}px wide`);
        const sizes = new Set();
        for (const part of document.querySelectorAll('.side .chip, .side .step, .side.right .sound-head, .side.right .sound-head > .lbl')) {
          const box = part.getBoundingClientRect();
          if (box.height === 0) continue; // a phone hides them
          const column = part.closest('.side').getBoundingClientRect(),
            name = part.textContent;
          if (box.right > column.right + 0.5) problems.push(`${name} is cut on the right`);
          if (box.left < column.left - 0.5) problems.push(`${name} is cut by ${(column.left - box.left).toFixed(0)} px on the left`);
          if (!part.matches('.chip')) continue;
          sizes.add(getComputedStyle(part).fontSize);
          if (lines(part) < 2) continue;
          // #81: an option on two lines is as wide as its widest line, with no empty room beside its text
          const range = document.createRange();
          range.selectNodeContents(part);
          const text = Math.max(...[...range.getClientRects()].map(line => line.width)),
            style = getComputedStyle(part),
            sides = ['Left', 'Right'],
            padding = sides.reduce((sum, side) => sum + parseFloat(style[`padding${side}`]), 0),
            border = sides.reduce((sum, side) => sum + parseFloat(style[`border${side}Width`]), 0);
          if (Math.abs(text + padding - (box.width - border)) > 2)
            problems.push(`${name} is ${(box.width - border).toFixed(0)} px wide inside, its widest line and padding ${(text + padding).toFixed(0)} px`);
          // an option on two lines: only in the right column, and only a name one line of the column cannot hold
          const kept = part.style.cssText;
          part.style.cssText = 'white-space: nowrap; max-width: none';
          const oneLine = part.getBoundingClientRect().width;
          part.style.cssText = kept;
          if (!part.closest('.side.right') || oneLine <= column.width) problems.push(`${name} wraps, and fits its column on one line`);
          else wrapped.push(name);
        }
        if (sizes.size > 1) problems.push(`the options have ${sizes.size} text sizes: ${[...sizes].join(', ')}`);
        return { problems, wrapped };
      });
      assert.deepEqual(found.problems, [], `${rhythm.id} ${viewport.width}x${viewport.height}`);
      wrapped.push(...found.wrapped.map(name => `${rhythm.id} ${viewport.width}: ${name}`));
    }
    assert.deepEqual(errors, []);
    await page.close();
  }
  // the test saw the long names: the manguebeat's guitar takes two lines in the narrow windows, and one at 1440
  assert.ok(wrapped.includes('manguebeat 1146: guitarra distorcida e guitarra com eco'), wrapped.join('; '));
  assert.ok(!wrapped.some(name => name.startsWith('manguebeat 1440')), wrapped.join('; '));
});

// #81: an option of two lines kept the pill's radius, so it was a stretched oval, unlike the options
// of one line. Every option of the right column has the corners of an option of one line: a pill on
// one line, a rounded rectangle with the same corners on two, its text inside its box.
test('every sound option has one shape: the corners of one line, on one line or two, in every show', async () => {
  const twoLines = [];
  for (const rhythm of RHYTHMS) {
    const { page, errors } = await openPage(DESKTOP, { query: `?ritmo=${rhythm.id}`, still: true });
    for (const width of SIDE_WIDTHS) {
      await page.setViewport({ width, height: DESKTOP.height });
      const found = await page.evaluate(async () => {
        await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
        const chips = [...document.querySelectorAll('.side.right .chip')].filter(chip => chip.getBoundingClientRect().height > 0);
        const oneLine = Math.min(...chips.map(chip => chip.getBoundingClientRect().height));
        const problems = [],
          twoLines = [];
        for (const chip of chips) {
          const box = chip.getBoundingClientRect(),
            text = document.createRange();
          text.selectNodeContents(chip);
          const ink = text.getBoundingClientRect(),
            radius = parseFloat(getComputedStyle(chip).borderTopLeftRadius);
          if (Math.abs(radius - oneLine / 2) > 0.5) problems.push(`«${chip.textContent}» has a radius of ${radius} px, where one line's is ${oneLine / 2} px`);
          if (ink.left < box.left || ink.right > box.right || ink.top < box.top || ink.bottom > box.bottom)
            problems.push(`«${chip.textContent}» passes its box`);
          if (box.height > oneLine + 1) twoLines.push(chip.textContent);
        }
        return { problems, twoLines };
      });
      assert.deepEqual(found.problems, [], `${rhythm.id} ${width}`);
      twoLines.push(...found.twoLines.map(name => `${rhythm.id} ${width}: ${name}`));
    }
    assert.deepEqual(errors, []);
    await page.close();
  }
  // the test saw an option of two lines: the manguebeat's guitar at the narrowest desktop
  assert.ok(twoLines.includes('manguebeat 900: guitarra distorcida e guitarra com eco'), twoLines.join('; '));
});

test('on phones only the stage shows, and a tap on it plays and pauses', async () => {
  const { page, errors } = await openPage(PHONES[0]);
  const visible = await page.evaluate(() =>
    [...document.querySelectorAll('.side *')]
      .filter(element => element.closest('.brand') === null && element.getClientRects().length > 0)
      .map(element => element.className || element.tagName),
  );
  assert.deepEqual(visible, []);
  assert.equal(await page.$eval('#tapLabel', element => element.textContent), COPY.controls.play);
  // the rhythm links sit under Play on a stopped phone stage, so a viewer taps Play itself
  await page.click('#tapLabel');
  await page.waitForFunction(() => document.getElementById('tap').dataset.state === 'pause');
  await page.click('#stage');
  // paused at the start the stage offers «Tocar», after the first frame «Continuar»: either is paused
  await page.waitForFunction(() => ['play', 'resume'].includes(document.getElementById('tap').dataset.state));
  assert.match(await page.$eval('#tapTime', element => element.textContent), /^\d:\d\d \/ \d:\d\d$/);
  assert.deepEqual(errors, []);
  await page.close();
});

test('the video export lays out the stage alone, 9:16 and the full window height', async () => {
  const { page, errors } = await openPage(EXPORT_FRAME, { videoExport: true });
  await showScene(page, 'opening');
  const layout = await page.evaluate(() => {
    const stage = document.getElementById('stage').getBoundingClientRect();
    const shown = selector => [...document.querySelectorAll(selector)].filter(element => element.getClientRects().length > 0).length;
    const points = [0.05, 0.5, 0.95].flatMap(x => [0.05, 0.5, 0.95].map(y => [stage.left + x * stage.width, stage.top + y * stage.height]));
    const covered = points.filter(([x, y]) => !document.getElementById('stage').contains(document.elementFromPoint(x, y))).length;
    return { width: Math.round(stage.width), height: Math.round(stage.height), side: shown('.side'), tap: shown('.tap'), foot: shown('.foot'), covered };
  });
  assert.deepEqual(layout, { width: EXPORT_FRAME.width, height: EXPORT_FRAME.height, side: 0, tap: 0, foot: 0, covered: 0 });
  assert.deepEqual(errors, []);
  await page.close();
});

test('the rhythm selector stays out of the page with one rhythm', async () => {
  for (const viewport of [PHONES[0], DESKTOP]) {
    const { page, errors } = await openPage(viewport, { registry: 'maracatuOnly', query: '?ritmo=desconhecido' });
    assert.equal(await page.$$eval('.rhythms', list => list.length), 0);
    assert.deepEqual(errors, []);
    await page.close();
  }
});

const FREVO_BARS = 100; // the round-two form (#91)
test('?ritmo=frevo plays the frevo show on an 8-step wheel, every bar drawn without an error', async () => {
  const pages = await Promise.all([PHONES[0], DESKTOP].map(viewport => openPage(viewport, { query: '?ritmo=frevo' })));
  for (const { page, errors } of pages) {
    assert.equal(await page.evaluate(() => window.baque.TOTAL), FREVO_BARS);
    assert.equal(await page.$$eval('#scope text[fill-opacity]', texts => texts.filter(t => /^\d+$/.test(t.textContent)).length), 8);
    assert.equal(await page.$eval('#scope', svg => svg.getAttribute('aria-label')), 'Roda de 8 semicolcheias com um anel por instrumento');
    assert.equal(await page.$eval('#stage', stage => stage.getAttribute('aria-label')), 'Animação: frevo'); // not the maracatu's, which index.html holds
    for (let at = 0; at < FREVO_BARS; at += 0.37) await page.evaluate(position => window.baque.render(position), at);
    assert.deepEqual(errors, [], 'no console error on either viewport');
    await page.close();
  }
});

test('an unknown ?ritmo= shows maracatu, marked in the selector of every rhythm path', async () => {
  for (const viewport of [PHONES[0], DESKTOP]) {
    const { page, errors } = await openPage(viewport, { query: '?ritmo=desconhecido' });
    assert.equal(await page.evaluate(() => window.baque.TOTAL), SCENES.at(-1).start + SCENES.at(-1).bars);
    assert.deepEqual(await page.$$eval('.rhythms-stage a', links => links.map(a => [a.getAttribute('href'), a.getAttribute('aria-current')])), [
      ['/maracatu/', 'true'],
      ['/coco/', null],
      ['/frevo/', null],
      ['/forro/', null],
      ['/manguebeat/', null],
      ['/brega/', null],
      ['/bregafunk/', null],
    ]);
    assert.deepEqual(errors, []);
    await page.close();
  }
});

const FORRO_BARS = 80; // the round-two form (#92)
test('?ritmo=forro shows the forró on an 8-step wheel, over its own background, with no error', async () => {
  for (const viewport of [PHONES[0], DESKTOP]) {
    const { page, errors } = await openPage(viewport, { query: '?ritmo=forro' });
    assert.equal(await page.evaluate(() => window.baque.TOTAL), FORRO_BARS);
    assert.equal(await page.$$eval('#scope text[fill-opacity]', texts => texts.filter(t => /^\d+$/.test(t.textContent)).length), 8);
    assert.deepEqual(await page.$$eval('.rhythms-stage a[aria-current]', links => links.map(a => a.textContent)), ['forró']);
    for (let at = 0; at < FORRO_BARS; at += 0.37) await page.evaluate(position => window.baque.render(position), at);
    // the backdrop paints the whole canvas: its dusk sky leaves no transparent pixel at a corner
    const corner = await page.$eval('#bg', canvas => [...canvas.getContext('2d').getImageData(1, 1, 1, 1).data]);
    assert.equal(corner[3], 255, `corner pixel ${corner}`);
    // the sky stays night under the wheel's step numbers, so they keep 3:1 contrast (docs/rhythms/forro.md)
    await page.evaluate(() => window.baque.render(4.3));
    const underNumbers = await page.evaluate(() => {
      const bg = document.getElementById('bg'),
        wheel = document.getElementById('scope').getBoundingClientRect(),
        box = bg.getBoundingClientRect(),
        scale = bg.width / box.width,
        numberRadius = (wheel.width / 2) * (121 / 135); // src/scope.js NUMBER_RADIUS / VIEWBOX_RADIUS
      const x = (wheel.left + wheel.width / 2 + numberRadius - box.left) * scale,
        y = (wheel.top + wheel.height / 2 - box.top) * scale;
      return [...bg.getContext('2d').getImageData(Math.round(x), Math.round(y), 1, 1).data];
    });
    assert.ok(Math.max(...underNumbers.slice(0, 3)) < 60, `sky under the numbers ${underNumbers}`);
    assert.deepEqual(errors, []);
    await page.close();
  }
});

test('?ritmo=coco moves to /coco/ and shows the coco on an 8-step wheel, its 13 scenes and the selector', async () => {
  const { page, errors } = await openPage(DESKTOP, { query: '?ritmo=coco' });
  assert.equal(await page.evaluate(() => location.pathname + location.search), '/coco/');
  const steps = await page.$$eval('#scope text[fill-opacity]', texts => texts.map(t => t.textContent).filter(t => /^\d+$/.test(t)));
  assert.equal(steps.length, 8);
  assert.equal(await page.evaluate(() => window.baque.TOTAL), 112);
  assert.equal(await page.$$eval('#scenes li', items => items.length), 13);
  assert.deepEqual(await page.$$eval('.rhythms-side a', links => links.map(a => [a.textContent, a.getAttribute('aria-current')])), [
    ['maracatu', null],
    ['coco', 'true'],
    ['frevo', null],
    ['forró', null],
    ['manguebeat', null],
    ['brega', null],
    ['bregafunk', null],
  ]);
  assert.deepEqual(errors, []);
  await page.close();
});

test('?ritmo=brega-funk moves to /bregafunk/ and plays its recorded sounds through the studio, with no error', async () => {
  const { page, errors } = await openPage(DESKTOP, { query: '?ritmo=brega-funk' });
  assert.equal(await page.evaluate(() => location.pathname), '/bregafunk/');
  await page.click('#tap');
  await page.waitForFunction(() => document.getElementById('tap').dataset.state === 'pause');
  assert.ok(await page.evaluate(() => performance.getEntriesByType('resource').some(entry => entry.name.includes('/sounds/sala-viva'))));
  await page.click('#tap');
  const total = await page.evaluate(() => window.baque.TOTAL);
  for (let at = 0; at < total; at += 0.25) await page.evaluate(position => window.baque.render(position), at);
  assert.deepEqual(errors, []);
  await page.close();
});

test('with a second rhythm, ?ritmo= plays it on its own wheel and the selector shows', async () => {
  const visible = (page, selector) => page.$eval(selector, element => element.checkVisibility());
  const { page, errors } = await openPage(PHONES[0], { registry: 'twoFour', query: '?ritmo=dois-por-quatro' });
  // a 2/4 bar: the wheel numbers its 8 steps, and the show is the fixture's 5 bars
  assert.deepEqual(await page.$$eval('#scope text[fill-opacity]', texts => texts.map(t => t.textContent).filter(t => /^\d+$/.test(t))), [
    '1',
    '2',
    '3',
    '4',
    '5',
    '6',
    '7',
    '8',
  ]);
  assert.equal(await page.evaluate(() => window.baque.TOTAL), 5);
  // phones: under Play on the stopped stage, the current rhythm marked; hidden while playing
  assert.ok(await visible(page, '.rhythms-stage'));
  assert.deepEqual(await page.$$eval('.rhythms-stage a', links => links.map(a => [a.getAttribute('href'), a.getAttribute('aria-current')])), [
    ['/maracatu/', null],
    ['/dois-por-quatro/', 'true'],
  ]);
  await page.click('#tapLabel'); // the rhythm links fill the middle of the stopped stage
  await page.waitForFunction(() => document.getElementById('tap').dataset.state === 'pause');
  assert.equal(await visible(page, '.rhythms-stage'), false);
  await page.click('#tap');
  for (let at = 0; at < 5; at += 0.1) await page.evaluate(position => window.baque.render(position), at);
  assert.deepEqual(errors, []);
  await page.close();
  // desktop: under the Roteiro, at the bottom of the left column; the stage copy stays hidden
  const desktop = await openPage(DESKTOP, { registry: 'twoFour', query: '?ritmo=dois-por-quatro' });
  assert.ok(await visible(desktop.page, '.rhythms-side'));
  assert.equal(await visible(desktop.page, '.rhythms-stage'), false);
  // the export control sits between the Roteiro and the selector (#19)
  assert.equal(
    await desktop.page.$eval(
      '.rhythms-side',
      nav =>
        nav.previousElementSibling.matches('.export-video') && nav.previousElementSibling.previousElementSibling.contains(document.getElementById('scenes')),
    ),
    true,
  );
  assert.equal(await desktop.page.$eval('.rhythms-side', nav => nav === nav.parentElement.lastElementChild), true);
  assert.equal(await desktop.page.$$eval('#scenes li', items => items.length), 2);
  assert.deepEqual(desktop.errors, []);
  await desktop.page.close();
});

// ---------- the video export in the page (#19) ----------

test('desktop shows «Exportar vídeo» in the middle of the left column, between the Roteiro and the selector', async () => {
  const { page, errors } = await openPage(DESKTOP);
  const layout = await page.evaluate(() => {
    const box = element => element.getBoundingClientRect();
    const roteiro = document.getElementById('scenes').closest('.block'),
      control = document.querySelector('.export-video'),
      selector = document.querySelector('.rhythms-side');
    const button = control.querySelector('button.export-start');
    return {
      order: [roteiro.nextElementSibling === control, control.nextElementSibling === selector, control.parentElement.matches('.side.left')],
      above: box(control).top - box(roteiro).bottom,
      below: box(selector).top - box(control).bottom,
      button: { tag: button.localName, type: button.type, text: button.textContent, disabled: button.disabled, visible: button.checkVisibility() },
      cancelHidden: [...control.querySelectorAll('button')].filter(b => b !== button).every(b => b.hidden),
    };
  });
  assert.deepEqual(layout.order, [true, true, true]);
  assert.ok(layout.above > 0 && layout.below > 0, `gaps ${layout.above} and ${layout.below}`);
  assert.ok(Math.abs(layout.above - layout.below) <= 1, `centred: ${layout.above} px above, ${layout.below} px below`);
  assert.deepEqual(layout.button, { tag: 'button', type: 'button', text: COPY.exportVideo.start, disabled: false, visible: true });
  assert.ok(layout.cancelHidden);
  // keyboard: Tab from the last Roteiro control reaches the button, then the selector
  await page.evaluate(() => [...document.querySelectorAll('#scenes button, #scenes a')].at(-1).focus());
  await page.keyboard.press('Tab');
  assert.equal(await page.evaluate(() => document.activeElement.classList.contains('export-start')), true);
  await page.keyboard.press('Tab');
  assert.equal(await page.evaluate(() => document.activeElement.closest('.rhythms-side') !== null), true);
  assert.deepEqual(errors, []);
  await page.close();
});

// #72: «Exportar vídeo» showed on the public site. The site the deploy builds has no export, at a
// desktop's size or a phone's, in any rhythm, and loads none of its code.
test('the published site shows no video export and loads none of its code', async () => {
  const parent = mkdtempSync(path.join(os.tmpdir(), 'baque-site-'));
  const out = path.join(parent, 'site');
  buildSite(out, undefined, 'aaaaaaa'); // as the Deploy workflow builds it, with a commit
  const site = await startStaticServer(out, 0);
  try {
    for (const viewport of [DESKTOP, PHONES[0]]) {
      const page = await session.browser.newPage();
      const errors = [],
        requests = [];
      page.on('pageerror', error => errors.push(`page error: ${error.message}`));
      page.on('console', message => {
        if (message.type() === 'error') errors.push(`console error: ${message.text()}`);
      });
      page.on('request', request => requests.push(request.url()));
      await page.setViewport(viewport);
      for (const rhythm of RHYTHMS) {
        const where = `${rhythm.id} ${viewport.width}x${viewport.height}`;
        await page.goto(site.url + rhythm.id, { waitUntil: 'load' });
        await page.waitForFunction(() => window.baque && document.documentElement.classList.contains('ready'));
        assert.equal(await page.$('.export-video, .export-start, .export-status'), null, where);
        assert.equal(await page.evaluate(words => document.body.textContent.includes(words), COPY.exportVideo.start), false, where);
        if (viewport === DESKTOP)
          assert.ok(await page.$eval('.rhythms-side', nav => nav.checkVisibility()), `${where}: the left column still ends with the selector`);
      }
      assert.deepEqual(
        requests.filter(url => /export\.js|stage-capture|vendor\//.test(url)),
        [],
      );
      assert.deepEqual(errors, []);
      await page.close();
    }
  } finally {
    await site.close();
    rmSync(parent, { recursive: true, force: true });
  }
});

test('phones have no video export', async () => {
  for (const phone of PHONES) {
    const { page, errors } = await openPage(phone);
    assert.equal(await page.$('.export-video'), null);
    assert.deepEqual(errors, []);
    await page.close();
  }
});

test('the export makes a short 9:16 video with sound, cancels on request, and leaves the live page as it was', async () => {
  const { page, errors } = await openPage(DESKTOP);
  const before = await page.evaluate(() => ({
    html: document.documentElement.className,
    zoom: document.getElementById('stage').style.zoom,
    time: document.getElementById('hTime').textContent,
  }));
  const result = await page.evaluate(async () => {
    const { exportVideo } = await import('/src/export.js');
    const phases = [];
    const { blob, format } = await exportVideo({ to: 0.2, onProgress: ({ phase, done, total }) => phases.push(`${phase} ${done}/${total}`) });
    const head = [...new Uint8Array(await blob.slice(0, 12).arrayBuffer())];
    return {
      type: blob.type,
      size: blob.size,
      format: format.id,
      phases: [phases[0], phases.at(-1)],
      head,
      frames: document.querySelectorAll('iframe').length,
    };
  });
  assert.ok(['mp4', 'webm'].includes(result.format));
  assert.equal(result.type, `video/${result.format}`);
  assert.ok(result.size > 0);
  // MP4 opens with an ftyp box; WebM with the EBML magic number
  if (result.format === 'mp4') assert.equal(String.fromCharCode(...result.head.slice(4, 8)), 'ftyp');
  else assert.deepEqual(result.head.slice(0, 4), [0x1a, 0x45, 0xdf, 0xa3]);
  assert.deepEqual(result.phases, ['audio 0/6', 'video 6/6']); // 0.2 s at 30 frames per second
  assert.equal(result.frames, 0, 'the hidden reel is removed');
  assert.deepEqual(
    await page.evaluate(() => ({
      html: document.documentElement.className,
      zoom: document.getElementById('stage').style.zoom,
      time: document.getElementById('hTime').textContent,
    })),
    before,
  );
  // the control: disabled while it runs, Cancel stops it and says so
  const control = await page.evaluate(async () => {
    const start = document.querySelector('.export-start'),
      cancel = start.parentElement.querySelectorAll('button')[1],
      status = start.parentElement.querySelector('[role="status"]');
    start.click();
    const during = { disabled: start.disabled, cancelShown: !cancel.hidden };
    cancel.click();
    for (let i = 0; i < 600 && start.disabled; i++) await new Promise(resolve => setTimeout(resolve, 50));
    return {
      during,
      after: { disabled: start.disabled, cancelShown: !cancel.hidden, status: status.textContent },
      frames: document.querySelectorAll('iframe').length,
    };
  });
  assert.deepEqual(control, {
    during: { disabled: true, cancelShown: true },
    after: { disabled: false, cancelShown: false, status: COPY.exportVideo.cancelled },
    frames: 0,
  });
  assert.deepEqual(errors, []);
  await page.close();
});

// ---------- a rhythm's own graphics (#49) ----------
const boxOf = (page, selector) =>
  page.$eval(selector, element => {
    const box = element.getBoundingClientRect();
    return { x: box.x, y: box.y, width: box.width, height: box.height, shown: getComputedStyle(element).display !== 'none' };
  });
const BREGA_SCENES = scenesOf('brega');
const bregaAt = (page, id, offset) => drawAt(page, BREGA_SCENES, id, offset);
/**
 * Every text of the graphic is at least the stage's own label size (the HUD's), font size against
 * font size in the same CSS px: an SVG unit is a hundredth of the square's layout width.
 */
async function assertLabelSizes(page) {
  const sizes = await page.evaluate(() => {
    const unit = document.querySelector('#graphic').clientWidth / 100;
    return {
      label: parseFloat(getComputedStyle(document.querySelector('.hud')).fontSize),
      texts: [...document.querySelectorAll('#graphic text')].map(text => [text.textContent, Number(text.getAttribute('font-size')) * unit]),
    };
  });
  for (const [text, size] of sizes.texts)
    assert.ok(size >= sizes.label * 0.99, `«${text}» at ${size.toFixed(2)}px is under the stage's label of ${sizes.label}px`);
}
/** The boxes of the graphic's `selector` elements that are drawn, each with a `name`, and the main square's. */
const drawnBoxes = (page, selector) =>
  page.evaluate(marks => {
    const box = element => {
      const { left, right, top, bottom } = element.getBoundingClientRect();
      return { left, right, top, bottom };
    };
    return {
      square: box(document.querySelector('#graphic svg')),
      marks: [...document.querySelectorAll(marks)]
        .filter(element => getComputedStyle(element).display !== 'none' && element.getAttribute('stroke-opacity') !== '0')
        .map(element => ({ ...box(element), name: `${element.tagName} ${element.textContent}` })),
    };
  }, selector);
const apart = (a, b) => a.right <= b.left || b.right <= a.left || a.bottom <= b.top || b.bottom <= a.top;
/** Nothing of the graphic is drawn outside the main circle, the square's inscribed one. */
async function assertInsideMainCircle(page, share = 1) {
  const { square, marks } = await drawnBoxes(
    page,
    '#graphic svg text, #graphic svg circle, #graphic svg ellipse, #graphic svg line, #graphic svg rect, #graphic svg path',
  );
  const radius = (square.right - square.left) / 2,
    centre = [square.left + radius, square.top + radius];
  for (const mark of marks) {
    const reach = Math.hypot(Math.max(centre[0] - mark.left, mark.right - centre[0]), Math.max(centre[1] - mark.top, mark.bottom - centre[1]));
    assert.ok(reach <= radius * share + 1, `«${mark.name}» reaches ${reach.toFixed(1)}px from the centre of a main circle of ${radius.toFixed(1)}px`);
  }
}

for (const viewport of [PHONES[0], DESKTOP])
  test(`the brega draws its chords and its drum kit in the main square, with the wheel smaller beside the readout, at ${viewport.width} px`, async () => {
    const { page, errors } = await openPage(viewport, { query: '?ritmo=brega' });
    assert.equal(await page.$eval('#stage', stage => stage.classList.contains('has-graphic')), true);
    const [stage, graphic, wheel, read, lanes] = await Promise.all(
      ['#stage', '#graphic', '#scopeBox', '#read', '.lanes'].map(selector => boxOf(page, selector)),
    );
    assert.ok(graphic.shown && Math.abs(graphic.width - graphic.height) < 1, 'the main square is square');
    assert.ok(graphic.width > 0.6 * stage.width, 'the graphic takes the main space'); // the wheel's own box in the other shows: 250 of 375 px on a short phone
    assert.ok(wheel.width < 0.3 * stage.width && wheel.width > 0.15 * stage.width, `the wheel is the smaller mark: ${wheel.width} of ${stage.width}`);
    // the mark draws no text: its numbers would render under the stage's label size
    assert.equal(await page.$$eval('#scope text', texts => texts.filter(text => getComputedStyle(text).display !== 'none').length), 0);
    // nothing leaves the stage, and the row under the graphic holds the wheel and the readout side by side
    for (const box of [graphic, wheel, read, lanes]) assert.ok(box.x >= stage.x - 0.5 && box.x + box.width <= stage.x + stage.width + 0.5, 'inside the stage');
    assert.ok(
      wheel.y >= graphic.y + graphic.height - 0.02 * stage.width && wheel.y + wheel.height <= lanes.y + 0.5,
      'the wheel sits between the graphic and the lanes',
    );
    assert.ok(read.x >= wheel.x + wheel.width, 'the readout is beside the wheel');
    assert.match(await page.$eval('#scope', svg => svg.getAttribute('aria-label')), /^Roda de 16 semicolcheias/);
    assert.match(await page.$eval('#graphic svg', svg => `${svg.getAttribute('role')}: ${svg.getAttribute('aria-label')}`), /^img: Cifras: .*Bateria/);
    assert.deepEqual(await page.$$eval('#graphic [data-graphic]', groups => groups.map(group => group.dataset.graphic)), ['cifras', 'bateria']);
    // the last chorus, a whole tone up: the seventh bar's cell is the one lit, and it reads what sounds
    await bregaAt(page, 'refrao-final', 6.02);
    assert.deepEqual(await page.$$eval('#graphic [data-bar]', cells => cells.map(cell => cell.textContent)), ['Bm', 'Em', 'A', 'D', 'G', 'Em', 'F#7', 'Bm']);
    assert.deepEqual(await page.$$eval('#graphic [data-now="true"]', cells => cells.map(cell => cell.textContent)), ['F#7']);
    assert.deepEqual(await page.$$eval('#graphic [data-lit="true"]', pieces => pieces.map(piece => piece.dataset.piece).sort()), ['bumbo', 'chimbal']); // the bar's first stroke
    // the bar of silence: a rest in its cell, and only the bumbo's heartbeat lights the kit
    await bregaAt(page, 'breque', 1.02);
    assert.deepEqual(await page.$$eval('#graphic [data-bar]', cells => cells.map(cell => cell.textContent)), ['Am', '–']);
    assert.deepEqual(await page.$$eval('#graphic [data-lit="true"]', pieces => pieces.map(piece => piece.dataset.piece)), ['bumbo']);
    // the Virada has no chord: the chart is empty and the toms light
    await bregaAt(page, 'virada', 0.02);
    assert.equal(await page.$$eval('#graphic [data-bar]', cells => cells.length), 0);
    assert.equal(await page.$eval('#graphic svg > text', label => getComputedStyle(label).display), 'none'); // and no «cifras» over an empty chart
    assert.ok((await page.$$eval('#graphic [data-lit="true"]', pieces => pieces.map(piece => piece.dataset.piece))).includes('tom-agudo'));
    await assertLabelSizes(page);
    // each name fits inside its piece, and no row of the readout is wider than its box (the Base: a notation row with its count)
    const fits = await page.$$eval('#graphic [data-piece]', pieces =>
      pieces.map(piece => [
        piece.dataset.piece,
        piece.querySelector('text').getBBox().width,
        2 * Number(piece.querySelector('circle:last-of-type').getAttribute('r')),
      ]),
    );
    for (const [id, width, diameter] of fits) assert.ok(width < diameter, `${id}: its name of ${width.toFixed(1)} is wider than its piece of ${diameter}`);
    for (const id of ['base', 'breque', 'virada']) {
      await bregaAt(page, id, 0.5);
      const read = await page.$eval('#read', element => [element.scrollWidth, element.clientWidth]);
      assert.ok(read[0] <= read[1] + 1, `${id}: the readout's content of ${read[0]}px is wider than its box of ${read[1]}px`);
    }
    assert.deepEqual(errors, []);
    await page.close();
  });

test('a brega piece that sounds grows with its light, and a muted piece shows disabled and stays dark', async () => {
  const { page, errors } = await openPage(DESKTOP, { query: '?ritmo=brega' });
  await bregaAt(page, 'refrao', 0.02);
  const lit = await page.$$eval('#graphic [data-lit="true"]', pieces =>
    pieces.map(piece => [piece.dataset.piece, piece.firstElementChild.getAttribute('transform') || '']),
  );
  assert.ok(lit.length > 0);
  for (const [id, transform] of lit) assert.ok(Number(transform.match(/^scale\(([\d.]+)\)$/)?.[1]) > 1, `${id} grows: «${transform}»`);
  // the bumbo muted (the volume a desktop viewer stored): its piece is dimmed and its strokes light nothing
  await page.evaluate(() => localStorage.setItem('baque-virado:volume-bumbo', 'mute'));
  await page.reload({ waitUntil: 'load' });
  await page.waitForFunction(() => window.baque && document.readyState === 'complete');
  await bregaAt(page, 'refrao', 0.02);
  const pieces = await page.$$eval('#graphic [data-piece]', all =>
    Object.fromEntries(all.map(piece => [piece.dataset.piece, [piece.dataset.lit, piece.getAttribute('opacity')]])),
  );
  assert.deepEqual(pieces.bumbo, ['false', '0.38']);
  assert.deepEqual(pieces.chimbal, ['true', '1']);
  await page.evaluate(() => localStorage.removeItem('baque-virado:volume-bumbo'));
  await page.close();
  // a show without graphics keeps the wheel in the main square
  const plain = await openPage(DESKTOP);
  assert.equal(await plain.page.$eval('#stage', stage => stage.classList.contains('has-graphic')), false);
  const [stage, graphic, wheel] = await Promise.all(['#stage', '#graphic', '#scopeBox'].map(selector => boxOf(plain.page, selector)));
  assert.equal(graphic.shown, false);
  assert.ok(wheel.width > 0.7 * stage.width, 'the maracatu keeps its wheel at full size');
  assert.deepEqual([...errors, ...plain.errors], []);
  await plain.page.close();
});

// ---------- the manguebeat's own graphics (#56) ----------
const MANGUE_SCENES = scenesOf('manguebeat');
const SIXTEENTH = 1 / 16;
/** Draw the manguebeat's scene `id` at `offset` bars into it. */
const mangueAt = (page, id, offset) => drawAt(page, MANGUE_SCENES, id, offset);
const tabNow = page => page.$eval('#graphic [data-graphic="tablatura"]', tab => [tab.dataset.string, tab.dataset.fret]);
const litCopies = page => page.$$eval('#graphic [data-copy][data-lit="true"]', copies => copies.map(copy => Number(copy.dataset.copy)));

for (const viewport of [PHONES[0], DESKTOP])
  test(`the manguebeat draws the bass tablature on the neck and the echo's copies in the main square, at ${viewport.width} px`, async () => {
    const { page, errors } = await openPage(viewport, { query: '?ritmo=manguebeat' });
    assert.equal(await page.$eval('#stage', stage => stage.classList.contains('has-graphic')), true);
    assert.match(
      await page.$eval('#graphic svg', svg => `${svg.getAttribute('role')}: ${svg.getAttribute('aria-label')}`),
      /^img: Tablatura do baixo: .*Eco: /,
    );
    assert.deepEqual(await page.$$eval('#graphic [data-graphic]', groups => groups.map(group => group.dataset.graphic)), ['tablatura', 'eco']);
    // the drums alone: the bass rests, and the tablature is empty
    await mangueAt(page, 'abertura', 1.6 * SIXTEENTH);
    assert.equal(await page.$$eval('#graphic [data-step]', notes => notes.length), 0);
    assert.deepEqual(await tabNow(page), ['', '']);
    // the Dub: the alfaia's one stroke is in the echo, a copy more every three sixteenths
    await mangueAt(page, 'dub', 1.6 * SIXTEENTH);
    assert.equal(await page.$$eval('#graphic [data-copy]', copies => copies.length), 5); // the stroke and four repeats
    assert.deepEqual(await litCopies(page), [0]);
    await mangueAt(page, 'dub', 4 * SIXTEENTH);
    assert.deepEqual(await litCopies(page), [0, 1]);
    assert.equal(await page.$eval('#graphic [data-graphic="eco"]', trail => trail.dataset.voice), 'main');
    assert.equal(
      await page.$eval('#graphic svg > text:last-of-type', name => `${name.textContent}|${getComputedStyle(name).display !== 'none'}`),
      'ALFAIA|true', // the instrument, as the sound controls name it, not one of its hands
    );
    // a scene with no echo: the copies are at rest and no name stands under them
    await mangueAt(page, 'celula', 1.5);
    assert.deepEqual(await litCopies(page), []);
    assert.equal(await page.$eval('#graphic svg > text:last-of-type', name => getComputedStyle(name).display), 'none');
    // the bass scene: the bar's notes as fret numbers, the one that sounds lit on the staff and on the neck
    await mangueAt(page, 'baixo', 0.3 * SIXTEENTH);
    assert.deepEqual(await page.$$eval('#graphic [data-step]', notes => notes.map(note => `${note.dataset.string}${note.textContent}`)), [
      'E0',
      'E0',
      'D2',
      'A0',
      'E3',
      'E0',
      'D2',
      'D0',
    ]);
    assert.deepEqual(await page.$$eval('#graphic [data-now="true"]', notes => notes.map(note => note.dataset.step)), ['0']);
    assert.deepEqual(await tabNow(page), ['E', '0']);
    await mangueAt(page, 'baixo', 1.5 * SIXTEENTH); // the first note is held two sixteenths
    assert.deepEqual(await tabNow(page), ['E', '0']);
    await mangueAt(page, 'baixo', 2.5 * SIXTEENTH); // a rest
    assert.deepEqual(await tabNow(page), ['', '']);
    await mangueAt(page, 'baixo', 5.5 * SIXTEENTH);
    assert.deepEqual(await tabNow(page), ['D', '2']);
    await assertLabelSizes(page);
    // no two numbers of a bar overlap (the bass alone plays five sixteenths in a row in its second bar), and
    // nothing of the graphic leaves the main circle
    await mangueAt(page, 'baixo', 1 + 13.5 * SIXTEENTH);
    const { marks: numbers } = await drawnBoxes(page, '#graphic [data-step] text');
    assert.ok(numbers.length >= 7, 'the bar of five sixteenths in a row');
    await assertClear(page, numbers, 'fret numbers');
    assert.deepEqual(errors, []);
    await page.close();
  });

test('a muted bass or alfaia shows the manguebeat’s graphics disabled', async () => {
  const { page, errors } = await openPage(DESKTOP, { query: '?ritmo=manguebeat' });
  // the bass muted (the volume a desktop viewer stored): its tablature is dimmed and no note lights
  await page.evaluate(() => localStorage.setItem('baque-virado:volume-baixo', 'mute'));
  await page.reload({ waitUntil: 'load' });
  await page.waitForFunction(() => window.baque && document.readyState === 'complete');
  await mangueAt(page, 'baixo', 0.3 * SIXTEENTH);
  assert.equal(await page.$eval('#graphic [data-graphic="tablatura"]', tab => tab.getAttribute('opacity')), '0.38');
  assert.equal(await page.$$eval('#graphic [data-now="true"]', notes => notes.length), 0);
  assert.deepEqual(await tabNow(page), ['', '']);
  await page.evaluate(() => localStorage.removeItem('baque-virado:volume-baixo'));
  // the alfaia muted: its stroke is still named under the echo, disabled, and no copy lights
  await page.evaluate(() => localStorage.setItem('baque-virado:volume-alfaia', 'mute'));
  await page.reload({ waitUntil: 'load' });
  await page.waitForFunction(() => window.baque && document.readyState === 'complete');
  await mangueAt(page, 'dub', 4 * SIXTEENTH);
  assert.deepEqual(await litCopies(page), []);
  assert.deepEqual(await page.$eval('#graphic [data-graphic="eco"]', trail => [trail.dataset.voice, trail.getAttribute('opacity')]), ['main', '0.38']);
  assert.equal(await page.$eval('#graphic svg > text:last-of-type', name => `${name.textContent}|${getComputedStyle(name).display !== 'none'}`), 'ALFAIA|true');
  await page.evaluate(() => localStorage.removeItem('baque-virado:volume-alfaia'));
  assert.deepEqual(errors, []);
  await page.close();
});

/** No two of `boxes` overlap, and nothing of the graphic is outside the main circle. */
async function assertClear(page, boxes, what) {
  for (const [i, a] of boxes.entries()) for (const b of boxes.slice(i + 1)) assert.ok(apart(a, b), `two ${what} overlap: «${a.name}» and «${b.name}»`);
  await assertInsideMainCircle(page);
}
/** Reload the page with only `instrument` muted, as the volume a desktop viewer stored; with none, every volume as it was. */
async function reloadMuted(page, instrument) {
  await page.evaluate(muted => {
    for (const key of Object.keys(localStorage)) if (key.startsWith('baque-virado:volume-')) localStorage.removeItem(key);
    if (muted) localStorage.setItem(`baque-virado:volume-${muted}`, 'mute');
  }, instrument);
  await page.reload({ waitUntil: 'load' });
  await page.waitForFunction(() => window.baque && document.readyState === 'complete');
}
// ---------- the forró's own graphics (#54) ----------
const FORRO_SCENES = scenesOf('forro');
const STEP = 1 / 8; // a sixteenth of its 2/4 bar
const forroAt = (page, id, offset) => drawAt(page, FORRO_SCENES, id, offset);
const litKeys = page => page.$$eval('#graphic [data-key][data-lit="true"]', keys => keys.map(key => Number(key.dataset.key)).sort());
const litButtons = page => page.$$eval('#graphic [data-button][data-lit="true"]', buttons => buttons.map(button => button.dataset.button).sort());
const litHeads = page => page.$$eval('#graphic [data-head][data-lit="true"]', heads => heads.map(head => `${head.dataset.head}:${head.dataset.stroke}`));
const fillOf = (page, selector) => page.$eval(selector, element => element.getAttribute('fill-opacity'));
const [A4, C5, A5] = [69, 72, 81]; // MIDI numbers

for (const viewport of [PHONES[0], DESKTOP])
  test(`the forró draws the sanfona's keys and buttons and the zabumba's two heads in the main square, at ${viewport.width} px`, async () => {
    const { page, errors } = await openPage(viewport, { query: '?ritmo=forro' });
    assert.equal(await page.$eval('#stage', stage => stage.classList.contains('has-graphic')), true);
    assert.match(await page.$eval('#graphic svg', svg => `${svg.getAttribute('role')}: ${svg.getAttribute('aria-label')}`), /^img: Sanfona: .*Zabumba: /);
    assert.deepEqual(await page.$$eval('#graphic [data-graphic]', groups => groups.map(group => group.dataset.graphic)), ['sanfona', 'zabumba']);
    assert.deepEqual(await page.$$eval('#graphic [data-key], #graphic [data-button]', parts => parts.length), 18 + 24); // E4 to A5, four rows of six
    // the breque's bar of silence, after its chord has ended: both instruments are at rest
    await forroAt(page, 'breque', 1 + 6.5 * STEP);
    assert.deepEqual([await litKeys(page), await litButtons(page), await litHeads(page)], [[], [], []]);
    // the band under the riff: the bass button and the maceta's open stroke on the bar's first sixteenth
    await forroAt(page, 'abertura', 0.2 * STEP);
    assert.deepEqual([await litButtons(page), await litHeads(page)], [['baixo-A'], ['grave:aberto']]);
    // the bacalhau on the off-beat, under the chord button's second stroke
    await forroAt(page, 'abertura', 2.3 * STEP);
    assert.deepEqual(await litHeads(page), ['bacalhau:aberto']);
    assert.ok((await litButtons(page)).includes('menor-A'));
    // the second beat: the fifth's bass button, and the maceta pressed into the skin lights the middle alone
    await forroAt(page, 'abertura', 4.3 * STEP);
    assert.ok((await litButtons(page)).includes('baixo-E'));
    assert.deepEqual(await litHeads(page), ['grave:abafada']);
    assert.equal(await fillOf(page, '#graphic [data-head="grave"] ellipse'), '0.100');
    assert.ok(Number(await fillOf(page, '#graphic [data-head="grave"] ellipse:last-of-type')) > 0.4);
    // the tune: a key is lit while its note is held, over the bar line too (the top note arrives a sixteenth early)
    await forroAt(page, 'primeira', 4.5 * STEP);
    assert.deepEqual(await litKeys(page), [A5]);
    await forroAt(page, 'primeira', 1 + 0.5 * STEP);
    assert.deepEqual(await litKeys(page), [A5]);
    await forroAt(page, 'primeira', 1 + 2.5 * STEP);
    assert.deepEqual(await litKeys(page), [79]); // G5: the held note has ended
    // thirds: two keys together
    await forroAt(page, 'primeira', 4 + 0.5 * STEP);
    assert.deepEqual(await litKeys(page), [A4, C5]);
    // a lit key also carries a dot where the finger is, so it differs from a key at rest by more than its red
    assert.equal(
      await page.$$eval(
        '#graphic [data-graphic="sanfona"] circle:not([data-button])',
        dots => dots.filter(dot => dot.getAttribute('display') !== 'none').length,
      ),
      2,
    );
    // every button stands nearer its own column's name than any other, in the last row too
    const columns = await page.evaluate(() => {
      const middle = element => {
        const box = element.getBoundingClientRect();
        return box.left + box.width / 2;
      };
      const names = [...document.querySelectorAll('#graphic [data-graphic="sanfona"] text')].slice(0, 6).map(text => [text.textContent, middle(text)]);
      return [...document.querySelectorAll('#graphic [data-button]')].map(button => {
        const x = middle(button);
        return [button.dataset.button.split('-')[1], names.reduce((near, name) => (Math.abs(name[1] - x) < Math.abs(near[1] - x) ? name : near))[0]];
      });
    });
    const NAME_OF = { C: 'DÓ', G: 'SOL', D: 'RÉ', A: 'LÁ', E: 'MI', B: 'SI' };
    for (const [note, nearest] of columns) assert.equal(nearest, NAME_OF[note], `a ${note} button stands under «${nearest}»`);
    // the jogo de fole: the chord button on every sixteenth, bright on the accents of 3 + 3 + 2 and faint between them
    await forroAt(page, 'fole', 0.5 * STEP);
    assert.equal(await fillOf(page, '#graphic [data-button="menor-A"]'), '0.900');
    await forroAt(page, 'fole', 2.5 * STEP);
    assert.equal(await fillOf(page, '#graphic [data-button="menor-A"]'), '0.460');
    await forroAt(page, 'fole', 3.5 * STEP);
    assert.equal(await fillOf(page, '#graphic [data-button="menor-A"]'), '0.900');
    await assertLabelSizes(page);
    const { marks: names } = await drawnBoxes(page, '#graphic text');
    await assertClear(page, names, 'names');
    assert.deepEqual(errors, []);
    await page.close();
  });

test('a muted sanfona or zabumba shows the forró’s graphics disabled', async () => {
  const { page, errors } = await openPage(DESKTOP, { query: '?ritmo=forro' });
  // the sanfona muted (the volume a desktop viewer stored): its keys and buttons are dimmed and none lights
  await reloadMuted(page, 'sanfona');
  await forroAt(page, 'primeira', 4 + 0.5 * STEP);
  assert.equal(await page.$eval('#graphic [data-graphic="sanfona"]', group => group.getAttribute('opacity')), '0.38');
  assert.deepEqual([await litKeys(page), await litButtons(page)], [[], []]);
  assert.deepEqual(await litHeads(page), ['grave:aberto']); // the zabumba still plays
  // the zabumba muted: its heads are dimmed and none lights
  await reloadMuted(page, 'zabumba');
  await forroAt(page, 'abertura', 0.2 * STEP);
  assert.equal(await page.$eval('#graphic [data-graphic="zabumba"]', group => group.getAttribute('opacity')), '0.38');
  assert.deepEqual(await litHeads(page), []);
  assert.deepEqual(await litButtons(page), ['baixo-A']);
  assert.deepEqual(errors, []);
  await page.close();
});

// ---------- the frevo's own graphics (#55) ----------
const FREVO_SCENES = scenesOf('frevo');
const frevoAt = (page, id, offset) => drawAt(page, FREVO_SCENES, id, offset);
const frevoStart = id => FREVO_SCENES.find(scene => scene.id === id).start;
const nowNotes = page =>
  page.$$eval('#graphic [data-now="true"]', notes => notes.map(note => `${note.dataset.bar}:${note.dataset.step}:${note.dataset.degree}`));
const pressedValves = page => page.$$eval('#graphic [data-valve][data-pressed="true"]', valves => valves.map(valve => Number(valve.dataset.valve)));
const valveNote = page => page.$eval('#graphic [data-note]', name => name.textContent);
const cursorOf = page => page.$eval('#graphic [data-cursor]', cursor => [cursor.dataset.staff, Number(cursor.getAttribute('x1'))]);
const [F_SHARP_4, G4_DEGREE, B4_DEGREE, D5_DEGREE] = [31, 32, 34, 36]; // a note's place among the seven of each octave
const HEADS_ON_BUSIEST_PAGE = 14; // a quarter tied to a sixteenth and two sixteenths; three; six; and a half note
// The least ink, in SVG units (a hundredth of the main square, on a phone under 3 CSS px), between a
// sign (a rest, an accidental or a dot) and a mark of another note, an accidental and its own head, and
// two noteheads (#103).
const INK_CLEARANCE = { sign: 1, own: 0.4, head: 0.2 };
/**
 * On the frevo's score page shown, every rest, accidental or dot whose ink comes nearer than
 * `clearance.sign` to a mark of another note, every accidental nearer than `clearance.own` to its own
 * head, and every notehead nearer than `clearance.head` to another (#103), with how many signs it
 * measured. Each mark's ink is sampled along its outline and strokes, a tenth of a unit apart, so a
 * flag's, a tie's or a tilted head's box, which crosses where its ink does not, counts for nothing.
 */
const crowdedInk = (page, clearance) =>
  page.evaluate(clearance => {
    const svg = document.querySelector('#graphic svg'),
      unit = svg.getBoundingClientRect().width / 100,
      SAMPLE = 0.1,
      SIGNS = ['rest', 'accidental', 'dot'];
    const inkOf = mark =>
      (mark instanceof SVGGeometryElement ? [mark] : [...mark.querySelectorAll('path, line, circle, ellipse, rect')]).flatMap(part => {
        const matrix = part.getScreenCTM(),
          scale = Math.sqrt(Math.abs(matrix.a * matrix.d - matrix.b * matrix.c)) / unit,
          style = getComputedStyle(part),
          reach = style.stroke === 'none' ? 0 : (parseFloat(style.strokeWidth) * scale) / 2,
          length = part.getTotalLength(),
          count = Math.ceil((length * scale) / SAMPLE);
        return Array.from({ length: count + 1 }, (_, i) => {
          const point = part.getPointAtLength((length * i) / count).matrixTransform(matrix);
          return [point.x / unit, point.y / unit, reach];
        });
      });
    const marks = [...svg.querySelectorAll('[data-mark]:not([data-mark=""])')].map(mark => {
      const piece = mark.closest('[data-step]');
      return { kind: mark.dataset.mark, piece: `${piece.dataset.bar}:${piece.dataset.step}`, box: mark.getBoundingClientRect(), mark };
    });
    /** The least ink two marks may keep, or null for a pair not measured; each pair once. */
    const least = (a, b, later) => {
      const own = a.piece === b.piece;
      if (own) return a.kind === 'accidental' && b.kind === 'head' ? clearance.own : null;
      if (SIGNS.includes(a.kind)) return SIGNS.includes(b.kind) && !later ? null : clearance.sign;
      return a.kind === 'head' && b.kind === 'head' && later ? clearance.head : null;
    };
    const near = (a, b, pad) => a.left - pad < b.right && b.left - pad < a.right && a.top - pad < b.bottom && b.top - pad < a.bottom,
      gap = (a, b) => {
        let nearest = Infinity;
        for (const [x, y, r] of a) for (const [u, v, s] of b) nearest = Math.min(nearest, Math.hypot(x - u, y - v) - r - s);
        return nearest;
      };
    const crowded = [];
    for (const [i, mark] of marks.entries())
      for (const [j, other] of marks.entries()) {
        const want = i === j ? null : least(mark, other, j > i);
        if (want === null || !near(mark.box, other.box, want * unit)) continue;
        const ink = gap(inkOf(mark.mark), inkOf(other.mark));
        if (ink < want)
          crowded.push(
            `the ${mark.kind} of ${mark.piece} is ${ink.toFixed(2)} from the ${other.kind} of ${mark.piece === other.piece ? 'its own note' : other.piece}`,
          );
      }
    return { signs: marks.filter(mark => SIGNS.includes(mark.kind)).length, crowded };
  }, clearance);

for (const viewport of [PHONES[0], DESKTOP])
  test(`the frevo draws the tune's score and the trompete's valves in the main square, at ${viewport.width} px`, async () => {
    const { page, errors } = await openPage(viewport, { query: '?ritmo=frevo' });
    assert.equal(await page.$eval('#stage', stage => stage.classList.contains('has-graphic')), true);
    assert.match(await page.$eval('#graphic svg', svg => `${svg.getAttribute('role')}: ${svg.getAttribute('aria-label')}`), /^img: Partitura: .*Pistos: /);
    assert.deepEqual(await page.$$eval('#graphic [data-graphic]', groups => groups.map(group => group.dataset.graphic)), ['partitura', 'pistos']);
    // a page with no tune (the Base's second): its four bars are four whole rests, no note is lit and no valve is pressed
    await frevoAt(page, 'base', 4.3);
    assert.deepEqual(await page.$$eval('#graphic [data-rest]', rests => rests.map(rest => rest.dataset.rest)), ['8', '8', '8', '8']);
    assert.deepEqual([await nowNotes(page), await pressedValves(page), await valveNote(page)], [[], [], '']);
    // the tune, a bar after the scene's pick-up bar: the note that sounds is lit, and the cursor is on its staff, the page's second
    const tune = frevoStart('entrada') + 1,
      final = frevoStart('final');
    await frevoAt(page, 'entrada', 2 + 1.5 / 8);
    assert.deepEqual(await nowNotes(page), [`${tune + 1}:0:${D5_DEGREE}`]);
    assert.equal((await cursorOf(page))[0], '1');
    // the next page's first staff: a sharp the key lacks is written before its note
    await frevoAt(page, 'entrada', 4 + 6.5 / 8);
    assert.deepEqual(await nowNotes(page), [`${tune + 3}:6:${F_SHARP_4}`]);
    assert.equal(await page.$eval(`#graphic [data-bar="${tune + 3}"][data-step="6"]`, note => note.dataset.accidental), '1');
    assert.equal((await cursorOf(page))[0], '0');
    // a note tied over a page turn stays lit on the new page, which shows its own four bars
    await frevoAt(page, 'entrada', 8 + 1.5 / 8);
    assert.deepEqual(await nowNotes(page), [`${tune + 7}:0:${G4_DEGREE}`]);
    assert.deepEqual(
      await page.$$eval('#graphic [data-bar]', pieces => [...new Set(pieces.map(piece => Number(piece.dataset.bar)))]),
      [7, 8, 9, 10].map(bar => tune + bar),
    );
    // #77: the tie from the page before starts after the time signature, and stood on its 4
    const { marks: meter } = await drawnBoxes(page, '#graphic [data-graphic="partitura"] > text'),
      { marks: ties } = await drawnBoxes(page, '#graphic [data-step] > path');
    assert.deepEqual(
      meter.map(number => number.name),
      ['text 2', 'text 4'],
    );
    assert.ok(ties.length >= 1, 'a tie from the page before');
    for (const tie of ties) for (const number of meter) assert.ok(apart(tie, number), `a tie stands on the time signature's ${number.name}`);
    // the last chord, held over the bar line: it lights on both sides of it
    await frevoAt(page, 'final', 19 + 1.5 / 8);
    assert.deepEqual(await nowNotes(page), [`${final + 18}:0:${B4_DEGREE}`, `${final + 19}:0:${B4_DEGREE}`]);
    // the valves, in the metais' answers of Lá e cá: an open note names itself with no valve down; then two valves, then one
    await frevoAt(page, 'la-e-ca', 2 + 2.5 / 8);
    assert.deepEqual([await pressedValves(page), await valveNote(page)], [[], 'SI♭']);
    await frevoAt(page, 'la-e-ca', 2 + 5.5 / 8);
    assert.deepEqual([await pressedValves(page), await valveNote(page)], [[1, 2], 'SOL']);
    await frevoAt(page, 'la-e-ca', 4 + 2.5 / 8);
    assert.deepEqual([await pressedValves(page), await valveNote(page)], [[2], 'LÁ']);
    await frevoAt(page, 'la-e-ca', 4 + 5.5 / 8);
    assert.deepEqual([await pressedValves(page), await valveNote(page)], [[2, 3], 'FÁ♯']);
    await assertLabelSizes(page);
    // the page of the busiest bar of the tune (six notes, two accidentals): every head drawn, and nothing outside the main circle
    await frevoAt(page, 'entrada', 14 + 0.5 / 8);
    const { marks: heads } = await drawnBoxes(page, '#graphic [data-degree] > ellipse');
    assert.equal(heads.length, HEADS_ON_BUSIEST_PAGE);
    await assertInsideMainCircle(page);
    // #103: on every page of the show, no rest, accidental or dot stands on a mark of another note, no accidental on its
    // own head and no notehead on another
    const crowded = [],
      signs = new Set();
    for (const scene of FREVO_SCENES)
      for (let first = 0; first < scene.bars; first += BARS_PER_PAGE) {
        await frevoAt(page, scene.id, first + 0.5 / 8);
        const found = await crowdedInk(page, INK_CLEARANCE);
        if (found.signs > 0) signs.add(scene.id);
        for (const problem of found.crowded) crowded.push(`${scene.id}, bar ${first + 1}'s page: ${problem}`);
      }
    assert.deepEqual(crowded, []);
    assert.deepEqual(
      [...signs],
      FREVO_SCENES.map(scene => scene.id),
      'every scene has a sign to measure',
    );
    assert.deepEqual(errors, []);
    await page.close();
  });

test('the frevo cursor follows the show inside a note, and a muted saxofone or trompete shows disabled', async () => {
  const { page, errors } = await openPage(DESKTOP, { query: '?ritmo=frevo' });
  // inside a dotted quarter the cursor moves on with the show (#78: the same for every viewer)
  await frevoAt(page, 'entrada', 2 + 0.5 / 8);
  const [, early] = await cursorOf(page);
  await frevoAt(page, 'entrada', 2 + 4.5 / 8);
  assert.ok((await cursorOf(page))[1] > early);
  // the saxofone muted (the volume a desktop viewer stored): the score is dimmed and no note lights
  await reloadMuted(page, 'sax');
  await frevoAt(page, 'entrada', 2 + 1.5 / 8);
  assert.equal(await page.$eval('#graphic [data-graphic="partitura"]', group => group.getAttribute('opacity')), '0.38');
  assert.deepEqual(await nowNotes(page), []);
  // the trompete muted: its valves are dimmed, none goes down and no name shows
  await reloadMuted(page, 'trompete');
  await frevoAt(page, 'la-e-ca', 2 + 5.5 / 8);
  assert.equal(await page.$eval('#graphic [data-graphic="pistos"]', group => group.getAttribute('opacity')), '0.38');
  assert.deepEqual([await pressedValves(page), await valveNote(page)], [[], '']);
  assert.deepEqual(errors, []);
  await page.close();
});

// ---------- the bregafunk's own graphics (#57) ----------
const FUNK_SCENES = scenesOf('bregafunk');
const FUNK_REACH = 0.92; // of the main circle's radius: the background's shapes are born about 47 units of the square's 50 out
const REST_OUTLINE = 0.45; // of the foreground on the bregafunk's ground: 3:1
/** Draw the bregafunk's scene `id` at `offset` bars into it. */
const funkAt = (page, id, offset) => drawAt(page, FUNK_SCENES, id, offset);
const funkNotes = page => page.$$eval('#graphic [data-note]', notes => notes.map(note => `${note.dataset.note}:${note.dataset.midi}:${note.dataset.now}`));
const funkCells = (page, lit = '') => page.$$eval(`#graphic [data-cell]${lit}`, cells => cells.map(cell => cell.dataset.cell));
const graveNow = page =>
  page.$eval('#graphic [data-graphic="curva"]', curve => [
    curve.dataset.pitch,
    ...[...curve.querySelectorAll('[data-grave][data-now="true"]')].map(note => note.dataset.grave),
  ]);

for (const viewport of [PHONES[0], DESKTOP])
  test(`the bregafunk draws its step grid with the piano roll and the grave's pitch curve in the main square, at ${viewport.width} px`, async () => {
    const { page, errors } = await openPage(viewport, { query: '?ritmo=bregafunk' });
    assert.equal(await page.$eval('#stage', stage => stage.classList.contains('has-graphic')), true);
    assert.match(
      await page.$eval('#graphic svg', svg => `${svg.getAttribute('role')}: ${svg.getAttribute('aria-label')}`),
      /^img: Piano roll da flauta: .*Grade de passos da bateria: .*Curva do grave: /,
    );
    assert.deepEqual(await page.$$eval('#graphic [data-graphic]', groups => groups.map(group => group.dataset.graphic)), ['grade', 'curva']);
    assert.deepEqual(await page.$$eval('#graphic [data-row]', rows => rows.map(row => row.dataset.row)), [
      'flauta',
      'bumbo',
      'lata',
      'palma',
      'chimbal',
      'grave',
    ]);
    const [stage, graphic, wheel] = await Promise.all(['#stage', '#graphic', '#scopeBox'].map(selector => boxOf(page, selector)));
    assert.ok(graphic.width > 0.6 * stage.width, 'the graphic takes the main space');
    assert.ok(wheel.width < 0.3 * stage.width && wheel.y >= graphic.y + graphic.height - 0.02 * stage.width, 'the wheel sits smaller under it');
    // the Tema: the flute alone. The riff's six notes are blocks on the roll, the one that sounds lit, and no cell is struck
    await funkAt(page, 'tema', 0.3 * SIXTEENTH);
    assert.deepEqual(await funkNotes(page), ['0:69:true', '3:69:false', '4:76:false', '6:76:false', '10:70:false', '12:69:false']);
    assert.deepEqual(await funkCells(page), []);
    assert.deepEqual(await graveNow(page), ['']);
    await funkAt(page, 'tema', 2.5 * SIXTEENTH); // a rest between two notes
    assert.ok((await funkNotes(page)).every(note => note.endsWith(':false')));
    await funkAt(page, 'tema', 7.5 * SIXTEENTH); // the long note the flute slides into: a ramp leads up to its block
    assert.deepEqual(
      (await funkNotes(page)).filter(note => note.endsWith(':true')),
      ['6:76:true'],
    );
    const rampOf = () => page.$$eval('#graphic [data-note="6"] path', ramps => ramps.map(ramp => ramp.getAttribute('stroke-opacity')));
    assert.deepEqual(await rampOf(), ['1']);
    await funkAt(page, 'tema', 2.5 * SIXTEENTH); // while its note waits, the ramp is as faint as a line at rest
    assert.deepEqual(await rampOf(), ['0.7']);
    // the Batida: no flute; each drum's strokes fill their cells, and the ones just struck are lit
    await funkAt(page, 'batida', 0.3 * SIXTEENTH);
    assert.deepEqual(await funkNotes(page), []);
    assert.deepEqual(await funkCells(page), [
      ...['bumbo:0', 'bumbo:8', 'lata:6', 'lata:12'],
      ...['palma:0', 'palma:2', 'palma:4', 'palma:8', 'palma:10', 'palma:12', 'palma:14'],
      ...['chimbal:2', 'chimbal:6', 'chimbal:10', 'chimbal:14'],
    ]);
    assert.deepEqual(await funkCells(page, '[data-lit="true"]'), ['bumbo:0', 'palma:0']);
    await funkAt(page, 'batida', 6.5 * SIXTEENTH);
    assert.deepEqual(await funkCells(page, '[data-lit="true"]'), ['lata:6', 'chimbal:6']);
    // a phrase's last bar: the doubled chimbal is two half cells a stroke; the bar before it ends on an open one, two cells wide
    await funkAt(page, 'batida', 3 + 0.3 * SIXTEENTH);
    assert.deepEqual((await funkCells(page)).slice(-4), ['chimbal:14', 'chimbal:14.5', 'chimbal:15', 'chimbal:15.5']);
    await funkAt(page, 'batida', 1 + 0.3 * SIXTEENTH);
    const widths = await page.$$eval('#graphic [data-cell^="chimbal"]', cells => cells.map(cell => cell.getBoundingClientRect().width));
    assert.ok(widths.at(-1) > 1.9 * widths[0], `the open chimbal is ${widths.at(-1)} px wide, a closed one ${widths[0]}`);
    // the Grave: its line holds lá, and the riff's second bar ends on a slide from mi down to lá, the dot on the line
    await funkAt(page, 'grave', 0.5 * SIXTEENTH);
    assert.deepEqual(await graveNow(page), ['33.00', '0']);
    await funkAt(page, 'grave', 2.5 * SIXTEENTH); // a rest
    assert.deepEqual(await graveNow(page), ['']);
    await funkAt(page, 'grave', 1 + 12.2 * SIXTEENTH);
    assert.deepEqual(await graveNow(page), ['40.00', '12']);
    await funkAt(page, 'grave', 1 + 13.1 * SIXTEENTH);
    assert.deepEqual(await graveNow(page), ['36.50', '12']);
    const dot = await page.$eval('#graphic [data-graphic="curva"] circle', circle => [circle.getAttribute('fill-opacity'), Number(circle.getAttribute('cy'))]);
    await funkAt(page, 'grave', 1 + 13.9 * SIXTEENTH);
    assert.deepEqual(await graveNow(page), ['33.00', '12']);
    const lower = await page.$eval('#graphic [data-graphic="curva"] circle', circle => Number(circle.getAttribute('cy')));
    assert.ok(dot[0] === '1' && lower > dot[1], 'the dot goes down with the slide');
    // the Parada's last bar: ten notes in a row, the last four rolled in two strokes each, and none touches the next
    await funkAt(page, 'parada', 3 + 8.2 * SIXTEENTH);
    assert.equal(await page.$$eval('#graphic [data-note]', notes => notes.length), 10);
    const { marks: blocks } = await drawnBoxes(page, '#graphic [data-note] rect');
    assert.equal(blocks.length, 6 + 4 * 2);
    await assertClear(page, blocks, 'flute notes');
    await assertLabelSizes(page);
    // the rows' names stand apart, in the Pancadão too, where every part plays
    await funkAt(page, 'drop', 1 + 6.5 * SIXTEENTH);
    const { marks: names } = await drawnBoxes(page, '#graphic text');
    assert.deepEqual(
      names.map(mark => mark.name),
      ['FLAUTA', 'BUMBO', 'LATA', 'PALMA', 'CHIMBAL', 'GRAVE'].map(name => `text ${name}`),
    );
    // every part stays clear of the background's shapes, born inside the main circle; that two names' inks stand apart is
    // measured over every bar, with the room between groups (#77)
    await assertInsideMainCircle(page, FUNK_REACH);
    // a part at rest that carries meaning has a line of 3:1 or more: an empty cell's outline, a beat's line, a black key's outline
    const lines = await page.evaluate(() => {
      const opacityOf = selector => Number(document.querySelector(selector).getAttribute('stroke-opacity'));
      return [
        opacityOf('#graphic [data-row="bumbo"] rect'),
        opacityOf('#graphic [data-row="flauta"] line'),
        opacityOf('#graphic [data-row="flauta"] rect[fill-opacity="0"]'),
      ];
    });
    for (const opacity of lines) assert.ok(opacity >= REST_OUTLINE, `a resting line at ${opacity}`);
    assert.deepEqual(errors, []);
    await page.close();
  });

test('a muted flauta, drum or grave shows its part of the bregafunk’s graphics disabled, and lights nothing', async () => {
  const { page, errors } = await openPage(DESKTOP, { query: '?ritmo=bregafunk' });
  const opacityOf = selector => page.$eval(selector, part => part.getAttribute('opacity'));
  await reloadMuted(page, 'flauta');
  await funkAt(page, 'drop', 0.3 * SIXTEENTH);
  assert.equal(await opacityOf('#graphic [data-row="flauta"]'), '0.38');
  assert.ok((await funkNotes(page)).length > 0 && (await funkNotes(page)).every(note => note.endsWith(':false')));
  assert.ok((await funkCells(page, '[data-lit="true"]')).includes('bumbo:0'));
  await reloadMuted(page, 'bumbo');
  await funkAt(page, 'drop', 0.3 * SIXTEENTH);
  assert.deepEqual([await opacityOf('#graphic [data-row="bumbo"]'), await opacityOf('#graphic [data-row="palma"]')], ['0.38', '1']);
  assert.ok(!(await funkCells(page, '[data-lit="true"]')).some(cell => cell.startsWith('bumbo')));
  assert.deepEqual(await graveNow(page), ['33.00', '0']);
  await reloadMuted(page, 'grave');
  await funkAt(page, 'drop', 0.3 * SIXTEENTH);
  assert.equal(await opacityOf('#graphic [data-graphic="curva"]'), '0.38');
  assert.deepEqual(await graveNow(page), ['']);
  assert.equal(await page.$eval('#graphic [data-graphic="curva"] circle', circle => circle.getAttribute('fill-opacity')), '0');
  await reloadMuted(page, null);
  assert.deepEqual(errors, []);
  await page.close();
});
