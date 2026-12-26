// The wheel's motion (src/scope.js) through the page: the maracatu's wheel draws exactly as the owner
// approved it, and the shows whose wheel moves (#82) move it by the show position alone.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { after, before, test } from 'node:test';
import { openBrowser } from './support/browser.js';

const READY_MS = 120000; // a loaded machine takes up to a minute to open a page
let session;
before(async () => {
  session = await openBrowser({ protocolTimeout: 0 });
});
after(() => session.close());

/** The show `id` on a page of its own, ready to draw; the caller closes it. */
async function open(id) {
  const page = await session.browser.newPage();
  await page.setViewport({ width: 393, height: 852 });
  await page.goto(`${session.server.url}${id}`);
  await page.waitForFunction(() => window.baque, { timeout: READY_MS });
  return page;
}

/** In the page: the wheel as it is drawn at each of `positions` (bars), in that order: its markup and its own style. */
function drawnWheels(positions) {
  const wheel = document.getElementById('scope');
  return positions.map(position => {
    window.baque.render(position);
    return `${wheel.getAttribute('style') ?? ''}|${wheel.innerHTML}`;
  });
}

// #82: other shows' wheels move with their music; the maracatu's stands still, as the owner approved
// it. The hash is of its markup, dots, shapes, hand and words, over the whole show at seven positions
// a bar, computed at 5c8bece, before the other wheels moved. A change of the maracatu's patterns
// or words changes it too: then look at the wheel, and write the new hash with the change.
const MARACATU_WHEEL = '7dc0abe454592327f4dc1b2e83225f2886e19275f1c1af6245f531f253631809';
test('the maracatu’s wheel draws as it was approved, frame by frame, and never moves as a whole', async () => {
  const page = await open('maracatu');
  try {
    const wheels = await page.evaluate(`(${drawnWheels})(Array.from({ length: window.baque.TOTAL * 7 }, (_, i) => i / 7))`);
    assert.ok(wheels.length > 300, `${wheels.length} positions`);
    assert.ok(
      wheels.every(wheel => wheel.startsWith('|')),
      'the wheel has a style of its own',
    );
    assert.equal(createHash('sha256').update(wheels.join('\n')).digest('hex'), MARACATU_WHEEL);
  } finally {
    await page.close();
  }
});

/** The motion of a wheel `drawnWheels` returned, read from its transform: { shift (share of its width), rotate (degrees), scale }. */
const motionOf = wheel => {
  const [, shift, rotate, scale] = /transform: translate\((-?[\d.]+)%\) rotate\((-?[\d.]+)deg\) scale\((-?[\d.]+)\)/.exec(wheel).map(Number);
  return { shift: shift / 100, rotate, scale };
};
const HALF = 135, // src/scope.js VIEWBOX_RADIUS: half the wheel's box, in its own units
  HAND_TIP = 115.4, // the furthest mark of a wheel with no numbers
  NUMBER_EDGE = 126; // and with them: their middle at 121, half a two-figure number wide

// #82, #83, #85: the wheel moves as a whole with the show, by the position alone, so the export matches
// playback, and it never leaves the box it stands in: the title over it and the readout beside it stay clear.
for (const { id, bars, edge, sway } of [
  { id: 'coco', bars: [8, 60, 104], edge: NUMBER_EDGE, sway: { shift: 0.02, rotate: 0 } },
  { id: 'forro', bars: [8, 40, 70], edge: HAND_TIP, sway: { shift: 0.025, rotate: 4 } },
  { id: 'brega', bars: [4, 20, 40], edge: HAND_TIP, sway: { shift: 0.03, rotate: 5 } },
])
  test(`the wheel of the ${id} moves with its bar, inside its own box, the same in any order`, async () => {
    const page = await open(id);
    try {
      const positions = bars.flatMap(bar => Array.from({ length: 33 }, (_, i) => bar + i / 32)),
        draw = list => page.evaluate(`(${drawnWheels})(${JSON.stringify(list)})`),
        wheels = await draw(positions);
      assert.deepEqual((await draw([...positions].reverse())).reverse(), wheels, 'a position draws the same wheel after a jump');
      const motions = wheels.map(motionOf);
      for (const [i, { shift, rotate, scale }] of motions.entries()) {
        const reach = edge * scale + Math.abs(shift) * 2 * HALF;
        assert.ok(reach <= HALF, `bar ${positions[i]}: the wheel reaches ${reach.toFixed(1)} of ${HALF}`);
        if (Number.isInteger(positions[i]))
          assert.ok(Math.abs(shift) < 1e-3 && Math.abs(rotate) < 0.01, `bar ${positions[i]}: the wheel is not upright on the bar line`);
      }
      const widest = of => Math.max(...motions.map(of));
      assert.ok(Math.abs(widest(motion => motion.shift) - sway.shift) < 1e-3, 'it steps to its side in full');
      assert.ok(Math.abs(widest(motion => motion.rotate) - sway.rotate) < 0.02, 'it leans in full');
      assert.ok(widest(motion => Math.abs(motion.scale - 1)) > 0.03, 'its low drum moves it');
    } finally {
      await page.close();
    }
  });
