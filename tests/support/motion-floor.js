// The motion floor of one show, measured through the page with the motion lab (lab/motion.mjs), as a
// viewer sees it: every scene moves in at least `floor` of the picture and no 10° field flashes over
// the limit (#82, #85).
import assert from 'node:assert/strict';
import { FIELD_LIMIT, measureShow } from '../../lab/motion.mjs';
import { openBrowser } from './browser.js';

const PERCENT = 100;

/** Measure `id` for `seconds` in the middle of each of `sceneIds`, and assert the floor on each scene. */
export async function assertMotionFloor(id, sceneIds, { floor, seconds }) {
  const { server, browser, close } = await openBrowser({ protocolTimeout: 0 });
  try {
    const rows = await measureShow(browser, server.url, id, { seconds }, () => {});
    assert.deepEqual(
      rows.map(row => row.id),
      sceneIds,
    );
    for (const row of rows) {
      assert.ok(row.moving >= floor, `${row.id}: ${(row.moving * PERCENT).toFixed(0)} % of the picture moves`);
      assert.ok(row.field.share <= FIELD_LIMIT, `${row.id}: ${(row.field.share * PERCENT).toFixed(0)} % of a 10° field flashes`);
    }
  } finally {
    await close();
  }
}
