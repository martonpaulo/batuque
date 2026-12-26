// The motion lab's arithmetic: what it reports for frames whose motion and flashes are known.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { correlation, flashingField, framesOf, measureShow, parseArguments, spanOf, summarise } from '../lab/motion.mjs';
import { RHYTHMS } from '../src/rhythms/index.js';
import { createShow } from '../src/show.js';
import { openBrowser } from './support/browser.js';

const FPS = 30;
const CELLS = 4;
/** One second and a half of frames; `cellAt(frame)` gives the first cell's luminance, the others stay dark. */
const cellFrames = cellAt => [...Array(FPS * 1.5).keys()].map(frame => [cellAt(frame), ...Array(CELLS - 1).fill(0.02)]);

test('the motion lab reads its rhythms and options, and refuses anything else', () => {
  const viewport = { width: 393, height: 852 }; // a phone
  assert.deepEqual(parseArguments(['coco', 'frevo']), {
    ids: ['coco', 'frevo'],
    seconds: 3,
    scenes: null,
    shots: null,
    density: null,
    live: null,
    wheel: false,
    viewport,
  });
  assert.deepEqual(parseArguments(['coco', '--seconds', '1.5', '--shots', 'out']), {
    ids: ['coco'],
    seconds: 1.5,
    scenes: null,
    shots: 'out',
    density: null,
    live: null,
    wheel: false,
    viewport,
  });
  assert.equal(parseArguments(['coco', '--wheel']).wheel, true);
  assert.deepEqual(parseArguments(['coco', '--scenes', 'intro,fim']).scenes, ['intro', 'fim']);
  const screen = parseArguments(['coco', '--live', '60', '--density', '3']);
  assert.deepEqual([screen.live, screen.density], [60, 3]);
  assert.equal(parseArguments(['coco', '--live']), null); // a screen with no rate
  assert.equal(parseArguments(['coco', '--density', '0']), null);
  assert.equal(parseArguments(['coco', '--scenes']), null);
  assert.deepEqual(parseArguments(['coco', '--window', '1440x900']).viewport, { width: 1440, height: 900 });
  assert.equal(parseArguments(['coco', '--window', '1440']), null); // a width alone
  assert.equal(parseArguments(['coco', '--window', '0x900']), null);
  assert.equal(parseArguments(['coco', '--window']), null);
  assert.equal(parseArguments([]), null);
  assert.equal(parseArguments(['--seconds', '2']), null); // no rhythm
  assert.equal(parseArguments(['coco', '--seconds']), null); // an option with no value
  assert.equal(parseArguments(['coco', '--frames', '9']), null); // an unknown option
});

// #76: a whole scene is measured from its first frame to a second into the next one, so no second of the show is left out
test('a scene asked for whole is measured to one second into the next scene, and the last one to the show’s end', () => {
  const scene = { start: 10, length: 8 };
  assert.deepEqual(spanOf(scene, 3, 40), { from: 12.5, span: 3 }, 'a shorter window sits in the scene’s middle');
  assert.deepEqual(spanOf(scene, 8, 40), { from: 10, span: 9 });
  assert.deepEqual(spanOf(scene, 600, 40), { from: 10, span: 9 });
  assert.deepEqual(spanOf(scene, 600, 18), { from: 10, span: 8 }, 'the show ends with the scene');
});

// #116: a run-up counted by adding 1/30 s ended a hair before the window, so the first frame measured
// was echoed on top of itself and its bright band read as flashes over the limit
test('the frames of a measurement stand one step apart, in every scene of every show, in a short window and whole', () => {
  const step = 1 / FPS,
    runUp = 2;
  for (const rhythm of RHYTHMS) {
    const { SCENES, TOTAL_BARS, TOTAL_SECONDS } = createShow(rhythm),
      bar = TOTAL_SECONDS / TOTAL_BARS;
    for (const scene of SCENES)
      for (const seconds of [3, 600]) {
        const { from, span } = spanOf({ start: scene.start * bar, length: scene.bars * bar }, seconds, TOTAL_SECONDS),
          { before, measured } = framesOf(from, span, FPS, runUp),
          drawn = [...before.filter(second => second > 0), ...measured];
        assert.equal(before.length, runUp * FPS);
        assert.equal(measured[0], from);
        assert.ok(measured.at(-1) <= from + span + 1e-9 && measured.at(-1) > from + span - step - 1e-9);
        for (let k = 1; k < drawn.length; k++)
          if (drawn[k - 1] >= step)
            assert.ok(Math.abs(drawn[k] - drawn[k - 1] - step) < 1e-9, `${rhythm.id}, ${scene.id}: ${drawn[k - 1]} s then ${drawn[k]} s`);
      }
  }
  // the show's start: the frames before it rest on second 0
  assert.deepEqual(framesOf(0, 1, FPS, runUp).before, Array(runUp * FPS).fill(0));
});

test('a still picture has no motion and no flash', () => {
  assert.deepEqual(
    summarise(
      cellFrames(() => 0.02),
      FPS,
    ),
    { moving: 0, change: 0, flashes: 0, flashing: 0 },
  );
});

test('a cell that drifts slowly counts as moving and never as a flash', () => {
  const result = summarise(
    cellFrames(frame => 0.02 + frame * 0.002),
    FPS,
  );
  assert.equal(result.moving, 1 / CELLS, 'one cell of four changes by a step of lightness in half a second');
  assert.ok(result.change > 0);
  assert.equal(result.flashes, 0);
});

test('a cell that goes bright and dark five times a second is over the limit of three flashes', () => {
  const result = summarise(
    cellFrames(frame => (Math.floor(frame / 3) % 2 ? 0.5 : 0.02)),
    FPS,
  );
  assert.equal(result.flashes, 5);
  assert.equal(result.flashing, 1 / CELLS);
  // twice a second, the same change is within the limit
  const slow = summarise(
    cellFrames(frame => (Math.floor(frame / 8) % 2 ? 0.5 : 0.02)),
    FPS,
  );
  assert.ok(slow.flashes <= 3 && slow.flashes >= 1, `${slow.flashes} flashes`);
  assert.equal(slow.flashing, 0);
  // a change under 10 % of relative luminance is no flash, however fast
  assert.equal(
    summarise(
      cellFrames(frame => (frame % 2 ? 0.1 : 0.02)),
      FPS,
    ).flashes,
    0,
  );
});

test('the correlation is 1 for lists that rise together, -1 for opposite ones, 0 when one does not vary', () => {
  assert.ok(Math.abs(correlation([1, 2, 3], [10, 20, 30]) - 1) < 1e-12);
  assert.ok(Math.abs(correlation([1, 2, 3], [3, 2, 1]) + 1) < 1e-12);
  assert.equal(correlation([1, 2, 3], [5, 5, 5]), 0);
});

// A grid of 8 by 8 cells and a field of 4 by 2: `flashing(x, y, frame)` says whether a cell flashes
// then; a flashing cell goes bright and dark five times a second, the others stay dark.
const GRID = { width: 8, height: 8 };
const FIELD = { width: 4, height: 2 };
const DARK = 0.02,
  BRIGHT = 0.5;
const gridFrames = (flashing, seconds = 2) =>
  [...Array(FPS * seconds).keys()].map(frame =>
    [...Array(GRID.width * GRID.height).keys()].map(i =>
      flashing(i % GRID.width, Math.floor(i / GRID.width), frame) && Math.floor(frame / 3) % 2 ? BRIGHT : DARK,
    ),
  );

/** The field of a picture whose cells flash where `flashing` says, over `seconds`. */
const fieldOf = (flashing, seconds, field = FIELD) => flashingField(gridFrames(flashing, seconds), FPS, GRID, field);

test('cells that flash together are measured as a share of the 10° field they fill most', () => {
  // two cells side by side: a quarter of the 4 by 2 field
  const pair = fieldOf((x, y) => y === 5 && (x === 2 || x === 3));
  assert.equal(pair.share, 2 / 8);
  assert.equal(pair.at, 0);
  assert.ok(pair.row <= 5 && pair.row + pair.rows > 5 && pair.column <= 2 && pair.column + pair.columns > 3, 'the rectangle holds both cells');
  // four cells one over another: only the field on its side holds them all
  const column = fieldOf((x, y) => x === 6 && y >= 1 && y <= 4);
  assert.equal(column.share, 4 / 8);
  assert.deepEqual([column.columns, column.rows], [2, 4]);
  // every cell: the whole field, never more
  assert.equal(fieldOf(() => true).share, 1);
});

test('cells that flash in different seconds are not added together, and no flashing cell gives no place', () => {
  // the left cell flashes in the first second only, the right one in the third only
  const apart = fieldOf((x, y, frame) => y === 0 && ((x === 0 && frame < FPS) || (x === 1 && frame >= 2 * FPS)), 3);
  assert.equal(apart.share, 1 / 8);
  assert.deepEqual(
    fieldOf(() => false),
    { share: 0 },
  );
  // three flashes a second, the limit itself, mark no cell
  const slow = [...Array(FPS * 2).keys()].map(frame => Array(GRID.width * GRID.height).fill(Math.floor(frame / 5) % 2 ? BRIGHT : DARK));
  assert.deepEqual(flashingField(slow, FPS, GRID, FIELD), { share: 0 });
});

// #116: the window a flash is counted in is WCAG 2.3.1's one second, however long the run is
test('a stretch of one second over the limit is caught whole inside a long scene, wherever it stands', () => {
  const block = (x, y) => x >= 1 && x <= 3 && y === 4, // three of the field's eight cells: over a quarter
    alone = fieldOf(block, 1).share;
  assert.equal(alone, 3 / 8);
  for (const at of [0, 4, 9]) {
    const long = fieldOf((x, y, frame) => block(x, y) && frame >= at * FPS && frame < (at + 1) * FPS, 10);
    assert.equal(long.share, alone, `a second of flashes from ${at} s`);
    assert.ok(Math.abs(long.at - at) <= 0.5, `found at ${long.at} s`);
  }
});

test('a field larger than the grid is cut to it, and a run shorter than a second is one window', () => {
  const all = gridFrames(() => true),
    huge = flashingField(all, FPS, GRID, { width: 31, height: 23 });
  assert.equal(huge.share, 1);
  assert.deepEqual([huge.columns, huge.rows], [GRID.width, GRID.height]);
  const half = fieldOf((_x, y) => y < 4, undefined, { width: 31, height: 23 });
  assert.equal(half.share, 1 / 2);
  // 27 frames, under a second: ten changes of a cell are over the limit all the same
  const short = flashingField(all.slice(0, 27), FPS, GRID, FIELD);
  assert.equal(short.share, 1);
  assert.equal(short.at, 0);
  assert.deepEqual(flashingField(all.slice(0, 1), FPS, GRID, FIELD), { share: 0 });
});

test('the summary holds the field when it is given the grid', () => {
  const area = { grid: GRID, field: FIELD };
  assert.equal(
    summarise(
      gridFrames((x, y) => y === 5 && x < 2),
      FPS,
      area,
    ).field.share,
    2 / 8,
  );
  assert.equal(
    'field' in
      summarise(
        gridFrames(() => true),
        FPS,
      ),
    false,
  );
});

// #118: the lab drew 30 frames a second through the export's call and never what a screen draws
test('the live drawing is the page’s own loop, at the rate and the density asked for, and the lab says so', async () => {
  const { server, browser, close } = await openBrowser({ protocolTimeout: 0 });
  try {
    const lines = [],
      say = line => lines.push(line),
      options = { seconds: 1, scenes: ['opening', 'finale'] };
    // the lab refuses a measurement whose stage is not at the second it asked for
    const rows = await measureShow(browser, server.url, 'maracatu', { ...options, density: 2, live: 60 }, say);
    assert.deepEqual(
      rows.map(row => row.id),
      options.scenes,
    );
    for (const row of rows) assert.ok(row.moving > 0, `${row.id}: the background moves`);
    assert.match(lines[0], /at 2 device px per CSS px.* 60 frames a second as a screen draws the show live, background canvas 393 px wide/); // half the device's resolution
    await measureShow(browser, server.url, 'maracatu', { ...options, scenes: ['opening'], density: 2 }, line => lines.push(line));
    assert.match(lines.at(-3), /30 frames a second as the video export draws them, background canvas 786 px wide/);
  } finally {
    await close();
  }
});
