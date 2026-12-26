// The maracatu's background stays inside the flash limit the owner set (#76): at most a quarter of
// a 10° field of view flashes more than three times in one second (WCAG 2.3.1; docs/product.md,
// Limits the owner set). Measured through the page with the motion lab. A scene measured whole hides no
// short stretch: the lab reads the worst of every second that starts at a frame, the window WCAG names
// (`flashingField`, tests/lab-motion.test.js, #116).
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { FIELD_LIMIT, measureShow } from '../lab/motion.mjs';
import { backgroundAt, SCENE_LOOKS } from '../src/background.js';
import { SCENES } from '../src/show.js';
import { openBrowser } from './support/browser.js';

const WHOLE = Number.MAX_SAFE_INTEGER; // seconds: longer than any scene, so each is measured whole
const FAST_ZOOM = 1; // a look whose echo grows by this much a second or more throws its shapes across the field
// shortcut: only the scenes with the fastest echo are measured here, the ones nearest the limit (the
// others measured 15 % or less on 2026-11-29); the whole show takes four minutes, so measure it with
// `node lab/motion.mjs maracatu --seconds 600` when a change touches another scene's look.
const FAST = SCENES.filter(scene => SCENE_LOOKS[scene.id].zoom >= FAST_ZOOM).map(scene => scene.id);

// The two that flashed most as a screen of 60 frames a second drew them, 39 % and 35 % of a field at a
// phone's density (#118), when every screen frame laid its own echo.
const LIVE = { scenes: ['martelo', 'finale'], live: 60, density: 3 };

/** Assert that no 10° field of `options.scenes`, each whole and across its change of scene, flashes over the limit; returns the lab's lines. */
async function assertInsideFlashLimit(options) {
  const { server, browser, close } = await openBrowser({ protocolTimeout: 0 }),
    lines = [];
  try {
    const rows = await measureShow(browser, server.url, 'maracatu', { seconds: WHOLE, ...options }, line => lines.push(line));
    assert.deepEqual(
      rows.map(row => row.id),
      options.scenes,
    );
    for (const row of rows)
      assert.ok(row.field.share <= FIELD_LIMIT, `${row.id}: ${(row.field.share * 100).toFixed(0)} % of a 10° field flashes more than three times in a second`);
    return lines;
  } finally {
    await close();
  }
}

test('the scenes with the fastest echo stay inside the flash limit, each whole and across its change of scene', async () => {
  assert.deepEqual(FAST, ['marcacao', 'martelo', 'trovao', 'finale']);
  await assertInsideFlashLimit({ scenes: FAST });
});

test('the scenes that flash most stay inside the limit as a phone’s screen of 60 frames a second draws them', async () => {
  const [measured] = await assertInsideFlashLimit(LIVE);
  assert.match(measured, /at 3 device px per CSS px.* 60 frames a second .*background canvas 393 px wide/); // one canvas px a CSS px, not one and a half
});

test('the echoed shapes take a hand’s hit in full, but in the two scenes that passed the limit, and a crossfade mixes the two', () => {
  const calmed = Object.keys(SCENE_LOOKS).filter(id => SCENE_LOOKS[id].pulse !== undefined);
  assert.deepEqual(calmed, ['martelo', 'finale']);
  const [martelo, trovao] = ['martelo', 'trovao'].map(id => SCENES.find(scene => scene.id === id));
  const inside = backgroundAt(martelo.start + martelo.bars / 2).pulse,
    change = backgroundAt(trovao.start).pulse;
  assert.equal(inside, SCENE_LOOKS.martelo.pulse);
  assert.ok(inside < change && change < 1, `the change of scene mixes ${inside} and 1: ${change}`);
  assert.equal(backgroundAt(trovao.start + trovao.bars / 2).pulse, 1);
});
