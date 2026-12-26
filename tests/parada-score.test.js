// The maracatu's baque score in the real page (#104): its signs read as text, so each is at least the
// stage's label size (the HUD's), and no two of them touch, at a phone's, a tablet's and a desktop's
// window. The Parada's two bars drew them at half that size, and two accents side by side touched.
import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { SCENES } from '../src/show.js';
import { openBrowser } from './support/browser.js';

const VIEWPORTS = [
  { width: 375, height: 667 },
  { width: 820, height: 1180 },
  { width: 1440, height: 900 },
];
const BAQUES = SCENES.filter(scene => scene.named && scene.id !== 'summary');
const IN_BAR = 0.5; // bars into a scene: the score shows, the waves of its last bars do not
const PAGE_OPEN_MS = 120000; // a loaded machine takes over half a minute to open a page
const ROUNDING = 0.99; // of the label's size: what layout rounding may take off

let session;
before(async () => {
  session = await openBrowser({ protocolTimeout: 10 * PAGE_OPEN_MS });
});
after(async () => {
  await session?.close();
});

/** The score's signs in CSS px, and the label's own glyphs at its size, for the scene drawn at `at`. */
const signsAt = (page, at) =>
  page.evaluate(async position => {
    window.baque.render(position);
    await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    const hud = getComputedStyle(document.querySelector('.hud')),
      context = document.createElement('canvas').getContext('2d');
    context.font = `${hud.fontWeight} ${hud.fontSize} ${hud.fontFamily}`;
    const glyph = text => {
      const metrics = context.measureText(text);
      return metrics.actualBoundingBoxAscent + metrics.actualBoundingBoxDescent;
    };
    const svg = document.querySelector('.read .score svg'),
      unit = (svg.getBoundingClientRect().width / svg.viewBox.baseVal.width) * svg.querySelector('g').transform.baseVal[0].matrix.a;
    const box = element => {
      const { left, right, top, bottom } = element.getBoundingClientRect();
      return { left, right, top, bottom, height: bottom - top };
    };
    const read = document.querySelector('.read');
    return {
      label: { size: parseFloat(hud.fontSize), four: glyph('4'), accent: glyph('>') },
      signs: [...svg.querySelectorAll('[data-sign]')].map(element => ({
        kind: element.dataset.sign,
        box: box(element),
        size: element.dataset.sign === 'repeat' ? Number(element.getAttribute('font-size')) * unit : 0,
        digits: element.dataset.sign === 'time' ? [...element.children].map(digit => box(digit).height) : [],
      })),
      overflow: read.scrollHeight - read.clientHeight,
    };
  }, at);

const apart = (a, b) => a.right <= b.left || b.right <= a.left || a.bottom <= b.top || b.bottom <= a.top;

/** Every sign under the label size or touching another, as one line each. */
function problemsOf({ label, signs, overflow }) {
  const problems = [];
  for (const { kind, box, size, digits } of signs) {
    if (kind === 'repeat' && size < label.size * ROUNDING) problems.push(`the repeat count at ${size.toFixed(2)}px, under the label's ${label.size}px`);
    if (kind === 'accent' && box.height < label.accent * ROUNDING)
      problems.push(`an accent ${box.height.toFixed(2)}px tall, under the label's «>» of ${label.accent}px`);
    for (const height of digits)
      if (height < label.four * ROUNDING) problems.push(`a time signature digit ${height.toFixed(2)}px tall, under the label's «4» of ${label.four}px`);
  }
  signs.forEach((one, i) => {
    for (const other of signs.slice(i + 1)) if (!apart(one.box, other.box)) problems.push(`the ${one.kind} touches the ${other.kind}`);
  });
  if (overflow > 0) problems.push(`the readout overflows by ${overflow}px`);
  return problems;
}

test('every baque score draws its repeat count, accents and time signature at the stage’s label size, apart', async () => {
  const problems = [];
  for (const viewport of VIEWPORTS) {
    const page = await session.browser.newPage();
    page.setDefaultTimeout(PAGE_OPEN_MS);
    page.setDefaultNavigationTimeout(PAGE_OPEN_MS);
    await page.setViewport(viewport);
    await page.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'no-preference' }]);
    await page.goto(session.server.url, { waitUntil: 'load' });
    await page.waitForFunction(() => window.baque && document.readyState === 'complete');
    await page.evaluate(() => document.fonts.ready);
    for (const scene of BAQUES) {
      const facts = await signsAt(page, scene.start + IN_BAR);
      assert.ok(facts.signs.some(sign => sign.kind === 'accent') && facts.signs.some(sign => sign.kind === 'repeat'), `${scene.id} draws its signs`);
      problems.push(...problemsOf(facts).map(problem => `${viewport.width}x${viewport.height} ${scene.id}: ${problem}`));
    }
    await page.close();
  }
  assert.deepEqual(problems, []);
});
