// Measure how much a show's background moves in each scene, whether that follows the music's energy,
// and whether anything flashes, through the real page (#63).
// usage: node lab/motion.mjs <id>... [--seconds N] [--scenes ID,ID] [--shots DIR] [--window WIDTHxHEIGHT] [--density N] [--live FPS] [--wheel]
//   --seconds: how long to measure in the middle of each scene (default 3); a number as long as a
//              scene or longer measures it from its first frame to one second into the next scene,
//              so every second of the show, a second that crosses a scene change too, is in a
//              measurement (#76)
//   --scenes: only these scenes, by id (default: every scene)
//   --window: the window's size in CSS px (default 393x852, a phone)
//   --density: device px per CSS px (default 1; 2 with --shots): a phone's screen has 2 or 3
//   --live: draw as a screen of FPS frames a second draws the show for a viewer (#118): the page's own
//           loop, playing, with the lab moving its clocks by one frame at a time. Without it, the 30
//           frames a second of the video export. The echo of the frame before makes them two pictures
//   --wheel: also measure the wheel and the show's own graphics, drawn over the background as the
//            viewer sees them (#82); it takes about twice the time
//   --shots: a folder for one picture of the stage per scene, as the viewer sees it while it plays
// It draws each frame with `window.baque.frame`, the call the video export makes, or with --live
// through the page's own loop, with motion on, and reads the two background canvases scaled down to
// a grid of cells. Per scene it prints:
//   energy   the mean of the engine's own energy over the frames measured (src/show.js)
//   moving   the share of cells whose lightness (CIE L*) changes by one step or more in half a second
//   change   the mean change of lightness between two frames, in hundredths of a step
//   flashes  the most opposing changes of 10 % relative luminance one cell makes in a second, as
//            pairs, and the share of cells that make more than three (WCAG 2.3.1)
//   field    the largest share of a 10° field of view (341 by 256 CSS px, upright or on its side)
//            whose cells make more than three flashes in the same second, and when: the area
//            WCAG 2.3.1 limits to a quarter (#67)
// With --wheel, a second line per scene:
//   wheel    `moving` and `change` of the wheel alone, on the ground's colour, in a square of
//            SQUARE_GRID cells a side whatever its size on the stage
//   graphic  the same of the show's own graphics (#49), where it has them
//   stage    `flashes` and `field` again, with the graphics and the wheel over the background
// and per show, how the change follows the energy over its scenes (Pearson's r).

import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { openBrowser } from '../tests/support/browser.js';

const FPS = 30; // the video export's, and the rate of a run without --live
const WARM_UP = 2; // seconds drawn before the first measured frame, so the trail is the show's
const GRID_WIDTH = 36; // cells across the stage; the rows follow the stage's shape, 78 on the phone
const VIEWPORT = { width: 393, height: 852, deviceScaleFactor: 1 }; // a phone, the layout every screen shows
const SQUARE_GRID = 36; // cells a side of the wheel's square, and of the graphics', with --wheel
const SHOT_SCALE = 2; // pictures a person reads are twice as sharp
const READY_MS = 60000;
const POLL_MS = 100; // how often the page is asked whether it is ready: never on its animation frames, which --live holds
const DEFAULT_SECONDS = 3;
const OVERLAP = 1; // seconds of the next scene a whole scene's measurement takes in: the window a flash is counted in
const LIGHTNESS_STEP = 1; // one L* is about the least difference an eye sees
const FLASH_CHANGE = 0.1; // relative luminance (WCAG 2.3.1, general flash)
const FLASH_DARK_LIMIT = 0.8; // the darker state of a flash is below this
const FLASHES_ALLOWED = 3;
const FIELD = { width: 341, height: 256 }; // CSS px: the 10° field of view of WCAG 2.3.1's general flash threshold
export const FIELD_LIMIT = 0.25; // the share of a field that may flash more than FLASHES_ALLOWED times a second
const PERCENT = 100;
const CIE = { kappa: 903.3, epsilon: 0.008856, scale: 116, offset: 16 }; // the constants of L*

/** The command line as { ids, seconds, scenes, shots, viewport, density, live, wheel }, or null when it cannot be read. */
export function parseArguments(words) {
  const ids = [],
    options = {
      seconds: DEFAULT_SECONDS,
      scenes: null,
      shots: null,
      density: null,
      live: null,
      wheel: false,
      viewport: { width: VIEWPORT.width, height: VIEWPORT.height },
    };
  for (let i = 0; i < words.length; i++) {
    const size = words[i] === '--window' && /^([1-9]\d*)x([1-9]\d*)$/.exec(words[i + 1] ?? '');
    if (!words[i].startsWith('--')) ids.push(words[i]);
    else if (words[i] === '--wheel') options.wheel = true;
    else if (['--seconds', '--density', '--live'].includes(words[i]) && Number(words[i + 1]) > 0) options[words[i].slice(2)] = Number(words[++i]);
    else if (size) {
      options.viewport = { width: Number(size[1]), height: Number(size[2]) };
      i++;
    } else if (words[i] === '--scenes' && words[i + 1] && !words[i + 1].startsWith('--')) options.scenes = words[++i].split(',');
    else if (words[i] === '--shots' && words[i + 1] && !words[i + 1].startsWith('--')) options.shots = words[++i];
    else return null;
  }
  return ids.length ? { ids, ...options } : null;
}

const lightness = y => (y > CIE.epsilon ? CIE.scale * Math.cbrt(y) - CIE.offset : CIE.kappa * y);

/** The frames at which a cell's luminance has moved FLASH_CHANGE away from its last peak or trough: two make a flash. */
function turnsOf(series) {
  const turns = [];
  let peak = series[0],
    trough = series[0],
    direction = 0; // of the last change: 1 up, -1 down, 0 none yet
  for (let k = 1; k < series.length; k++) {
    const value = series[k];
    if (direction >= 0) peak = Math.max(peak, value);
    if (direction <= 0) trough = Math.min(trough, value);
    if (direction >= 0 && peak - value >= FLASH_CHANGE && value < FLASH_DARK_LIMIT) {
      turns.push(k);
      direction = -1;
      trough = value;
    } else if (direction <= 0 && value - trough >= FLASH_CHANGE && trough < FLASH_DARK_LIMIT) {
      turns.push(k);
      direction = 1;
      peak = value;
    }
  }
  return turns;
}

/** The most flashes a cell makes in any second: pairs of opposing changes of FLASH_CHANGE or more. */
function flashesOf(series, fps) {
  const turns = turnsOf(series);
  let most = 0;
  for (let a = 0; a < turns.length; a++) {
    let b = a;
    while (b < turns.length && turns[b] - turns[a] < fps) b++;
    most = Math.max(most, b - a);
  }
  return Math.floor(most / 2);
}

/** The most marked cells any `columns` by `rows` rectangle of the grid holds, and where: { count, column, row }. */
function fullestRectangle(marked, grid, columns, rows) {
  const stride = grid.width + 1,
    sums = new Int32Array(stride * (grid.height + 1)); // sums[(y, x)]: the marked cells above and left of it
  for (let y = 0; y < grid.height; y++)
    for (let x = 0; x < grid.width; x++)
      sums[(y + 1) * stride + x + 1] = marked[y * grid.width + x] + sums[y * stride + x + 1] + sums[(y + 1) * stride + x] - sums[y * stride + x];
  const best = { count: 0, column: 0, row: 0 };
  for (let y = 0; y + rows <= grid.height; y++)
    for (let x = 0; x + columns <= grid.width; x++) {
      const count = sums[(y + rows) * stride + x + columns] - sums[y * stride + x + columns] - sums[(y + rows) * stride + x] + sums[y * stride + x];
      if (count > best.count) Object.assign(best, { count, column: x, row: y });
    }
  return best;
}

/**
 * The largest share of a field of view that flashes more than FLASHES_ALLOWED times in one second (#67).
 * `frames`: each the relative luminance of every cell of `grid` ({ width, height } in cells), row by
 * row; `field`: the field's size in cells, tried upright and on its side and cut to the grid.
 * Returns { share, at, column, row, columns, rows }: the share of the field's cells, the second the
 * window starts at and the rectangle; with no cell over the limit, { share: 0 } alone.
 */
export function flashingField(frames, fps, grid, field) {
  const cells = grid.width * grid.height,
    enough = 2 * (FLASHES_ALLOWED + 1), // turns in one second that make more flashes than allowed
    turns = [];
  for (let i = 0; i < cells; i++) turns.push(turnsOf(frames.map(frame => frame[i])));
  if (!turns.some(list => list.length >= enough)) return { share: 0 };
  const shapes = [
    [field.width, field.height],
    [field.height, field.width],
  ].map(([columns, rows]) => ({ columns: Math.min(grid.width, columns), rows: Math.min(grid.height, rows) }));
  const first = new Int32Array(cells), // per cell, its first turn at or after the window's start
    marked = new Uint8Array(cells);
  let worst = { share: 0 };
  for (let start = 0; start === 0 || start + fps <= frames.length; start++) {
    let any = false;
    for (let i = 0; i < cells; i++) {
      const list = turns[i];
      while (first[i] < list.length && list[first[i]] < start) first[i]++;
      const last = first[i] + enough - 1; // the turn that completes one flash too many
      marked[i] = last < list.length && list[last] < start + fps ? 1 : 0;
      any ||= marked[i] === 1;
    }
    if (!any) continue;
    for (const { columns, rows } of shapes) {
      const { count, column, row } = fullestRectangle(marked, grid, columns, rows),
        share = count / (columns * rows);
      if (share > worst.share) worst = { share, at: start / fps, column, row, columns, rows };
    }
  }
  return worst;
}

/**
 * What a run of frames shows. `frames`: each the relative luminance (0 to 1) of every cell, at `fps`.
 * Returns { moving, change, flashes, flashing }: see the top of this file; given the grid's shape
 * and the field's size in cells as `area`, also `field`, what `flashingField` returns.
 */
export function summarise(frames, fps = FPS, area = null) {
  const cells = frames[0].length,
    lag = Math.round(fps / 2),
    light = frames.map(frame => frame.map(lightness));
  let change = 0;
  for (let k = 1; k < light.length; k++) for (let i = 0; i < cells; i++) change += Math.abs(light[k][i] - light[k - 1][i]);
  let moving = 0,
    pairs = 0;
  for (let k = lag; k < light.length; k++, pairs++) for (let i = 0; i < cells; i++) if (Math.abs(light[k][i] - light[k - lag][i]) >= LIGHTNESS_STEP) moving++;
  let flashes = 0,
    flashing = 0;
  for (let i = 0; i < cells; i++) {
    const count = flashesOf(
      frames.map(frame => frame[i]),
      fps,
    );
    flashes = Math.max(flashes, count);
    if (count > FLASHES_ALLOWED) flashing++;
  }
  return {
    moving: pairs ? moving / (pairs * cells) : 0,
    change: frames.length > 1 ? change / ((frames.length - 1) * cells) : 0,
    flashes,
    flashing: flashing / cells,
    ...(area ? { field: flashingField(frames, fps, area.grid, area.field) } : {}),
  };
}

/**
 * The seconds of the show a scene's measurement draws: { from, span }. A scene ({ start, length },
 * seconds) asked for `seconds` shorter than itself is measured in its middle; else from its first
 * frame to OVERLAP into the next scene, never past the show's `end` (#76).
 */
export function spanOf(scene, seconds, end) {
  if (seconds < scene.length) return { from: scene.start + (scene.length - seconds) / 2, span: seconds };
  return { from: scene.start, span: Math.min(scene.length + OVERLAP, end - scene.start) };
}

/**
 * The seconds of the show a measurement draws, one frame apart: { before, measured }. Frame numbers,
 * never a running sum: a sum of 1 / fps drifts, and a frame drawn a hair before `from` is echoed on
 * top of itself, which the first second measured shows as a flash that no viewer sees (#116).
 */
export function framesOf(from, span, fps, warmUp) {
  const run = Math.round(warmUp * fps),
    secondsAt = frame => from + frame / fps;
  return {
    before: Array.from({ length: run }, (_, k) => Math.max(0, secondsAt(k - run))),
    measured: Array.from({ length: Math.floor(span * fps) + 1 }, (_, k) => secondsAt(k)),
  };
}

/** Pearson's r of two lists of the same length; 0 when either does not vary. */
export function correlation(xs, ys) {
  const mean = list => list.reduce((sum, value) => sum + value, 0) / list.length,
    mx = mean(xs),
    my = mean(ys);
  const cov = xs.reduce((sum, x, i) => sum + (x - mx) * (ys[i] - my), 0),
    vx = xs.reduce((sum, x) => sum + (x - mx) ** 2, 0),
    vy = ys.reduce((sum, y) => sum + (y - my) ** 2, 0);
  return vx > 0 && vy > 0 ? cov / Math.sqrt(vx * vy) : 0;
}

/**
 * In the page, before any of its scripts: hold the clocks its live loop reads, so the lab moves them
 * (#118). `window.heldClocks.frame(step, sound)` is one frame of a screen: `step` seconds later, with
 * the audio clock at `sound` seconds.
 */
function holdClocks() {
  const MS = 1000;
  let now = performance.now(),
    sounding = 0,
    waiting = [];
  performance.now = () => now;
  window.requestAnimationFrame = callback => waiting.push(callback);
  Object.defineProperty(BaseAudioContext.prototype, 'currentTime', { get: () => sounding });
  Object.defineProperty(AudioContext.prototype, 'outputLatency', { get: () => 0 });
  window.heldClocks = {
    frame(step, sound) {
      now += step * MS;
      sounding = sound;
      const due = waiting;
      waiting = [];
      for (const callback of due) callback(now);
    },
    /** The second of the show the stage says it is at. */
    shown() {
      const [minutes, seconds] = document.getElementById('hTime').textContent.split(':').map(Number);
      return minutes * 60 + seconds;
    },
  };
}

/**
 * In the page: start the show as a tap does, and return how many seconds of the audio clock pass
 * before its first beat, read from the stage's own time (`heldClocks.shown`).
 */
async function startPlaying(step, pollMs) {
  const tap = document.getElementById('tap'),
    sound = 1; // seconds: past the player's delay
  tap.click();
  while (tap.dataset.state === 'loading') await new Promise(resolve => setTimeout(resolve, pollMs));
  if (tap.dataset.state !== 'pause') throw new Error(`the show does not play: ${tap.textContent.trim()}`);
  window.heldClocks.frame(step, sound);
  return sound - window.heldClocks.shown();
}

/**
 * In the page: draw the frames `before`, then each of `measured`, and return those frames' cells and mean energy.
 * With `side`, also `wheel` and `graphic`, each frame's cells of a `side` by `side` square that holds
 * that drawing alone on the ground's colour, and `stage`, the cells of the whole stage with both over
 * the background. With `live` ({ step, delay } in seconds) the page's own loop draws them, one screen frame each.
 */
async function drawFrames({ before, measured }, grid, side, live) {
  const draw = seconds => (live ? window.heldClocks.frame(live.step, seconds + live.delay) : window.baque.frame(seconds));
  const { energyOf, recentHits, RECENT_WINDOW } = await import('/src/show.js');
  const small = document.createElement('canvas');
  small.width = grid.width;
  small.height = grid.height;
  const ctx = small.getContext('2d', { willReadFrequently: true });
  const shader = document.getElementById('fx'),
    feedback = document.getElementById('bg'),
    ground = getComputedStyle(document.getElementById('stage')).backgroundColor;
  const linear = value => (value / 255 <= 0.04045 ? value / 255 / 12.92 : ((value / 255 + 0.055) / 1.055) ** 2.4); // sRGB to linear light
  const luminances = (context, { width, height }) => {
    const data = context.getImageData(0, 0, width, height).data,
      out = [];
    for (let i = 0; i < data.length; i += 4)
      out.push(Number((0.2126 * linear(data[i]) + 0.7152 * linear(data[i + 1]) + 0.0722 * linear(data[i + 2])).toFixed(5)));
    return out;
  };
  const cells = () => {
    ctx.fillStyle = ground;
    ctx.fillRect(0, 0, grid.width, grid.height);
    if (shader.width && getComputedStyle(shader).display !== 'none') ctx.drawImage(shader, 0, 0, grid.width, grid.height);
    ctx.drawImage(feedback, 0, 0, grid.width, grid.height);
    return luminances(ctx, grid);
  };
  // The drawings over the background, in the order the page stacks them: the show's own graphics, then the wheel.
  const square = document.createElement('canvas');
  square.width = square.height = side || 1;
  const alone = square.getContext('2d', { willReadFrequently: true });
  const drawings = side ? [...document.querySelectorAll('#graphic svg, #scope')].map(svg => ({ svg, name: svg.id === 'scope' ? 'wheel' : 'graphic' })) : [];
  /** An SVG image of the page as a picture of its own: what styles.css hides of it left out, and its CSS transform taken off, for `place` to apply. */
  const pictureOf = async svg => {
    const copy = svg.cloneNode(true),
      image = new Image();
    copy.removeAttribute('class');
    copy.style.transform = 'none';
    copy.setAttribute('width', svg.clientWidth);
    copy.setAttribute('height', svg.clientHeight);
    copy.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
    if (svg.querySelector('text') && getComputedStyle(svg.querySelector('text')).display === 'none')
      for (const text of copy.querySelectorAll('text')) text.remove();
    image.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(new XMLSerializer().serializeToString(copy))}`;
    await image.decode();
    return image;
  };
  /** Draw `picture` in the box at `x`, `y` of `width` by `height` canvas pixels, moved as its CSS transform moves it on the page. */
  const place = (context, picture, svg, x, y, width, height) => {
    const { a, b, c, d, e, f } = new DOMMatrix(getComputedStyle(svg).transform),
      across = width / svg.clientWidth, // canvas pixels a CSS px of the drawing, on each axis
      down = height / svg.clientHeight;
    context.save();
    context.translate(x + width / 2, y + height / 2); // the transform's origin: the drawing's middle
    context.scale(across, down);
    context.transform(a, b, c, d, e, f);
    context.drawImage(picture, -svg.clientWidth / 2, -svg.clientHeight / 2, svg.clientWidth, svg.clientHeight);
    context.restore();
  };
  const over = { wheel: [], graphic: [], stage: [] };
  /** Record this frame's drawings: each alone in its square, and the stage with both, over the background `cells` has just drawn. */
  const recordDrawings = async () => {
    const stage = document.getElementById('stage').getBoundingClientRect(),
      across = grid.width / stage.width,
      down = grid.height / stage.height;
    for (const { svg, name } of drawings) {
      const picture = await pictureOf(svg),
        box = svg.parentElement.getBoundingClientRect(); // the drawing's place before its own transform
      alone.fillStyle = ground;
      alone.fillRect(0, 0, side, side);
      place(alone, picture, svg, 0, 0, side, side);
      over[name].push(luminances(alone, square));
      place(ctx, picture, svg, (box.left - stage.left) * across, (box.top - stage.top) * down, box.width * across, box.height * down);
    }
    over.stage.push(luminances(ctx, grid));
  };
  for (const seconds of before) draw(seconds);
  const frames = [];
  let energy = 0;
  for (const seconds of measured) {
    draw(seconds);
    frames.push(cells());
    if (side) await recordDrawings();
    energy += energyOf(recentHits(seconds / window.baque.BAR, RECENT_WINDOW));
  }
  if (live && Math.abs(window.heldClocks.shown() - measured.at(-1)) > live.step)
    throw new Error(`the stage is at ${window.heldClocks.shown()} s, not at ${measured.at(-1)} s: its loop does not follow the lab's clocks`);
  return { frames, energy: energy / frames.length, ...(side ? over : {}) };
}

/**
 * Measure one show through the page and return a row per scene measured: its id and what
 * `summarise` gives; with `wheel`, also what it gives of the wheel (`wheel`), of the show's own
 * graphics (`graphic`, null without them) and of the stage with both drawn (`stage`). `live` is the
 * rate of the screen whose drawing is measured, null for the video export's (#118). `say` takes each
 * printed line (the flash test passes none, #76).
 */
export async function measureShow(
  browser,
  url,
  id,
  { seconds = DEFAULT_SECONDS, scenes: only = null, shots = null, viewport = {}, density: asked = null, live = null, wheel = false },
  say = console.log,
) {
  const page = await browser.newPage(),
    fps = live ?? FPS;
  try {
    await page.setViewport({ ...VIEWPORT, ...viewport, deviceScaleFactor: asked ?? (shots ? SHOT_SCALE : VIEWPORT.deviceScaleFactor) });
    await page.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'no-preference' }]);
    page.on('pageerror', error => console.error('pageerror', error.message));
    if (live) await page.evaluateOnNewDocument(holdClocks);
    await page.goto(`${url}${id}`);
    await page.waitForFunction(() => window.baque && typeof window.baque.frame === 'function', { timeout: READY_MS, polling: POLL_MS });
    const clock = live ? { step: 1 / fps, delay: await page.evaluate(startPlaying, 1 / fps, POLL_MS) } : null;
    // the stage as it looks while the show plays: no Play button over it
    const { scenes, stage, density, canvas } = await page.evaluate(async drawn => {
      document.getElementById('tap').dataset.state = 'pause';
      if (!drawn) window.baque.frame(0); // the export sizes its canvases with its first frame
      const { SCENES } = await import('/src/show.js');
      const { width, height } = document.getElementById('stage').getBoundingClientRect();
      return {
        scenes: SCENES.map(scene => ({ id: scene.id, start: scene.start * window.baque.BAR, length: scene.bars * window.baque.BAR })),
        stage: { width, height },
        density: window.devicePixelRatio,
        canvas: document.getElementById('bg').width,
      };
    }, live !== null);
    // the grid keeps the stage's shape, and the 10° field is counted in its cells
    const grid = { width: GRID_WIDTH, height: Math.round((GRID_WIDTH * stage.height) / stage.width) },
      cell = { width: stage.width / grid.width, height: stage.height / grid.height },
      area = { grid, field: { width: Math.round(FIELD.width / cell.width), height: Math.round(FIELD.height / cell.height) } };
    // the browser and the density move a reading by some points, so two are compared only on the same (#116)
    say(
      `\n${id} (stage ${Math.round(stage.width)} by ${Math.round(stage.height)} px at ${density} device px per CSS px, ${grid.width} by ${grid.height} cells, ${fps} frames a second as ${live ? 'a screen draws the show live' : 'the video export draws them'}, background canvas ${canvas} px wide, ${await browser.version()})`,
    );
    const rows = [];
    const unknown = (only ?? []).filter(name => !scenes.some(scene => scene.id === name));
    if (unknown.length) throw new Error(`${id} has no scene ${unknown.join(', ')}: its scenes are ${scenes.map(scene => scene.id).join(', ')}`);
    const end = Math.max(...scenes.map(scene => scene.start + scene.length));
    for (const scene of only ? scenes.filter(each => only.includes(each.id)) : scenes) {
      const { from, span } = spanOf(scene, seconds, end);
      const drawn = await page.evaluate(drawFrames, framesOf(from, span, fps, WARM_UP), grid, wheel ? SQUARE_GRID : 0, clock),
        { frames, energy } = drawn;
      const row = { id: scene.id, ...summarise(frames, fps, area), energy };
      if (wheel)
        Object.assign(row, {
          wheel: summarise(drawn.wheel, fps),
          graphic: drawn.graphic.length ? summarise(drawn.graphic, fps) : null,
          stage: summarise(drawn.stage, fps, area),
        });
      rows.push(row);
      const percent = share => `${(share * PERCENT).toFixed(share > 0 && share < 1 / PERCENT ? 1 : 0).padStart(3)} %`;
      say(
        `  ${scene.id.padEnd(14)} energy ${energy.toFixed(2)} | moving ${percent(row.moving)} | change ${(row.change * PERCENT).toFixed(1).padStart(6)} | flashes ${row.flashes}, over ${FLASHES_ALLOWED} in ${percent(row.flashing)} of cells | worst 10° field ${percent(row.field.share)}${row.field.share ? ` at ${(from + row.field.at).toFixed(1)} s` : ''}`,
      );
      if (wheel) {
        const moves = (name, { moving, change }) => `${name} moving ${percent(moving)}, change ${(change * PERCENT).toFixed(1)}`,
          { flashes, field } = row.stage;
        say(
          `  ${''.padEnd(14)} ${[moves('wheel', row.wheel), ...(row.graphic ? [moves('graphic', row.graphic)] : []), `stage flashes ${flashes}, worst 10° field ${percent(field.share)}`].join(' | ')}`,
        );
      }
      if (shots) {
        mkdirSync(shots, { recursive: true });
        writeFileSync(path.join(shots, `${id}-${scene.id}.png`), await (await page.$('#stage')).screenshot());
      }
    }
    const moving = rows.map(row => row.moving),
      field = Math.max(...rows.map(row => row.field.share));
    say(
      `  change follows energy: r = ${correlation(
        rows.map(row => row.energy),
        rows.map(row => row.change),
      ).toFixed(
        2,
      )}; moving from ${(Math.min(...moving) * PERCENT).toFixed(0)} % to ${(Math.max(...moving) * PERCENT).toFixed(0)} %; most flashes ${Math.max(...rows.map(row => row.flashes))}; largest 10° field ${(field * PERCENT).toFixed(0)} %, ${field > FIELD_LIMIT ? 'over' : 'within'} the limit of ${FIELD_LIMIT * PERCENT} %`,
    );
    return rows;
  } finally {
    await page.close();
  }
}

async function main() {
  const parsed = parseArguments(process.argv.slice(2));
  if (!parsed) {
    console.error(
      'usage: node lab/motion.mjs <id>... [--seconds N] [--scenes ID,ID] [--shots DIR] [--window WIDTHxHEIGHT] [--density N] [--live FPS] [--wheel]',
    );
    process.exit(2);
  }
  const { server, browser, close } = await openBrowser({ protocolTimeout: 0 });
  try {
    for (const id of parsed.ids) await measureShow(browser, server.url, id, parsed);
  } finally {
    await close();
  }
}

// the platform's own flag, never a comparison of paths: called through a linked folder, the path Node
// was given is not the file's real path (tests/linked-tools.test.js)
if (import.meta.main) await main();
