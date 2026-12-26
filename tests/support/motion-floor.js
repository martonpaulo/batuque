// The motion floor of one show, measured through the page with the motion lab (lab/motion.mjs), as a
// viewer sees it: every scene moves in at least `floor` of the picture and no 10° field flashes over
// the limit (#82, #85); a show whose wheel or graphics move as a whole keeps a floor of those too.
import assert from 'node:assert/strict';
import { FIELD_LIMIT, measureShow } from '../../lab/motion.mjs';
import { openBrowser } from './browser.js';

const PERCENT = 100;

/** No 10° field of `picture`, the background or the whole stage, flashes over the limit in scene `id`. */
function assertInsideFlashLimit(id, name, { field }) {
  assert.ok(field.share <= FIELD_LIMIT, `${id}: ${(field.share * PERCENT).toFixed(0)} % of a 10° field of the ${name} flashes`);
}

/**
 * Measure `id` for `seconds` in the middle of each of `sceneIds`, and assert the floor on each scene.
 * `wheel`: the least mean change of the wheel alone between two frames, in steps of lightness, and
 * `graphic`: the least share of the show's own graphics that moves; with `wheel` the flash limit is
 * read with both drawn over the background too.
 */
export async function assertMotionFloor(id, sceneIds, { floor, seconds, wheel = 0, graphic = 0 }) {
  const { server, browser, close } = await openBrowser({ protocolTimeout: 0 });
  try {
    const rows = await measureShow(browser, server.url, id, { seconds, wheel: wheel > 0 }, () => {});
    assert.deepEqual(
      rows.map(row => row.id),
      sceneIds,
    );
    for (const row of rows) {
      assert.ok(row.moving >= floor, `${row.id}: ${(row.moving * PERCENT).toFixed(0)} % of the picture moves`);
      assertInsideFlashLimit(row.id, 'background', row);
      if (!wheel) continue;
      assert.ok(row.wheel.change >= wheel, `${row.id}: the wheel changes by ${row.wheel.change.toFixed(3)} a frame`);
      if (graphic) assert.ok(row.graphic.moving >= graphic, `${row.id}: ${(row.graphic.moving * PERCENT).toFixed(0)} % of the graphics moves`);
      assertInsideFlashLimit(row.id, 'stage', row.stage);
    }
  } finally {
    await close();
  }
}
