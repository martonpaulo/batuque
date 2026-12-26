// #87: a background's shapes covered words of the stage: the frevo's sombrinhas and serpentinas the
// end of the title and the readout's labels, the bregafunk's rays the title's first letter, the
// manguebeat's cables the readout's rows. Every show's background is drawn for its whole show on a
// recording canvas, and no bright shape may stay in the title's band or the readout's box: the picture
// from before the shape is laid back over it. #115: a shape fades out before a box, never at a straight
// edge; that is read from the pixels of a real canvas.
import assert from 'node:assert/strict';
import { afterEach, test } from 'node:test';
import { meterOf } from '../src/music.js';
import { BREGAFUNK } from '../src/rhythms/bregafunk.js';
import { FREVO } from '../src/rhythms/frevo.js';
import { MANGUEBEAT } from '../src/rhythms/manguebeat.js';
import { MANGUE_PALETTE } from '../src/rhythms/manguebeat-background.js';
import { createShow } from '../src/show.js';
import { strengthAt } from '../src/word-fade.js';
import { openBrowser } from './support/browser.js';

const FPS = 15;
const BRIGHT = 0.15; // a shape at this alpha or more shows over a letter
const ARC_SAMPLES = 24; // points read along an arc or an ellipse
// The stage of the page at a phone's window (375 × 667) and at a desktop's (1440 × 900), measured in
// the browser, in CSS px: the wheel's centre and radius, the title's band and each show's readout box.
const STAGES = {
  phone: { width: 375, height: 667, centreX: 187, centreY: 261, scopeRadius: 115, head: [19, 57, 338, 64] },
  desktop: { width: 415, height: 900, centreX: 208, centreY: 361, scopeRadius: 144, head: [21, 75, 374, 71] },
};
const READOUTS = {
  frevo: { phone: [109, 428, 248, 93], desktop: [120, 582, 274, 103] },
  bregafunk: { phone: [19, 407, 338, 135], desktop: [21, 542, 374, 183] },
  manguebeat: { phone: [109, 418, 248, 113], desktop: [120, 571, 274, 125] },
};
// The manguebeat's antenna stands over the title by design (docs/answered-suspicions.md, 2026-11-28).
const ALLOWED = { manguebeat: style => style === MANGUE_PALETTE.signal };

const boxOf = ([x, y, width, height]) => ({ x, y, width, height });
const inside = (box, [x, y]) => x > box.x && x < box.x + box.width && y > box.y && y < box.y + box.height;
const alphaOf = style => {
  if (typeof style !== 'string') return 0; // a gradient: a glow or the ground, never a shape
  const rgba = style.match(/rgba?\(([^)]+)\)/);
  return rgba ? (rgba[1].split(',')[3] === undefined ? 1 : Number(rgba[1].split(',')[3])) : 1;
};

/** A canvas that records each bright stroke or fill on a word, until a copy of the picture from before it is laid back over the word. */
function recordingCanvas(geometry, words, allowed = () => false) {
  const covered = [];
  let state = { alpha: 1, fill: '#000', stroke: '#000', dx: 0, dy: 0 },
    points = [];
  const stack = [];
  const add = (x, y) => points.push([x + state.dx, y + state.dy]);
  const check = (style, what) => {
    if (state.alpha * alphaOf(style) < BRIGHT || allowed(style)) return;
    for (const box of words) {
      const point = points.find(each => inside(box, each));
      if (point) covered.push({ box, says: `${what} in ${style} at ${point.map(Math.round)}` });
    }
  };
  const sample = (x, y, rx, ry, rotation, from, to) => {
    for (let k = 0; k <= ARC_SAMPLES; k++) {
      const a = from + ((to - from) * k) / ARC_SAMPLES,
        [px, py] = [Math.cos(a) * rx, Math.sin(a) * ry];
      add(x + px * Math.cos(rotation) - py * Math.sin(rotation), y + px * Math.sin(rotation) + py * Math.cos(rotation));
    }
  };
  const gradient = () => ({ addColorStop() {} });
  const methods = {
    canvas: { width: geometry.width, height: geometry.height },
    save: () => stack.push({ ...state }),
    restore: () => {
      state = stack.pop() ?? state;
    },
    translate: (x, y) => {
      state.dx += x;
      state.dy += y;
    },
    beginPath: () => {
      points = [];
    },
    drawImage: (image, x, y) => {
      if (image === methods.canvas) return; // the manguebeat's echo of its own picture
      const whole = ({ box }) => x <= box.x && y <= box.y && x + image.width >= box.x + box.width && y + image.height >= box.y + box.height;
      for (let k = covered.length - 1; k >= image.copiedAt; k--) if (whole(covered[k])) covered.splice(k, 1);
    },
    moveTo: add,
    lineTo: add,
    quadraticCurveTo: (cx, cy, x, y) => {
      add(cx, cy);
      add(x, y);
    },
    arc: (x, y, radius, from, to) => sample(x, y, radius, radius, 0, from, Math.min(to, from + Math.PI * 2)),
    ellipse: (x, y, rx, ry, rotation, from, to) => sample(x, y, rx, ry, rotation, from, to),
    stroke: () => check(state.stroke, 'a line'),
    fill: () => check(state.fill, 'a shape'),
    fillRect: (x, y, width, height) => {
      if (x <= 0 && y <= 0 && width >= geometry.width && height >= geometry.height) return; // the ground
      points = [];
      add(x, y);
      add(x + width, y + height);
      add(x + width / 2, y + height / 2);
      check(state.fill, 'a square');
    },
    createRadialGradient: gradient,
    createLinearGradient: gradient,
  };
  const setters = { globalAlpha: 'alpha', fillStyle: 'fill', strokeStyle: 'stroke' };
  const ctx = new Proxy(
    {},
    {
      get: (_target, key) => methods[key] ?? (() => {}),
      set: (_target, key, value) => {
        if (setters[key]) state[setters[key]] = value;
        return true;
      },
    },
  );
  /** A canvas a background makes for itself: it remembers how much was covered when the picture was copied to it. */
  const makeCanvas = () => {
    const canvas = { width: 0, height: 0, copiedAt: Infinity, getContext: () => pen };
    const pen = {
      canvas,
      createLinearGradient: gradient,
      fillRect() {},
      drawImage: () => {
        canvas.copiedAt = covered.length;
      },
    };
    return canvas;
  };
  return { ctx, covered, makeCanvas };
}

/** Every frame of a show, at FPS, as the stage draws it. */
function drawShow(rhythm, ctx, geometry) {
  const show = createShow(rhythm),
    { barSeconds, stepsPerBar } = meterOf(rhythm),
    layer = rhythm.background.create({ stepsPerBar, angleOf: step => (step / stepsPerBar) * Math.PI * 2 - Math.PI / 2 });
  for (let frame = 0; frame < show.TOTAL_SECONDS * FPS; frame++) {
    const time = frame / FPS,
      position = time / barSeconds,
      bar = Math.floor(position),
      blend = show.blendAt(position, 1.5),
      recent = show.recentHits(position, 1.2);
    layer.draw(ctx, {
      ...geometry,
      dpr: 1,
      position,
      totalBars: show.TOTAL_BARS,
      params: { from: rhythm.looks[blend.from.id], to: rhythm.looks[blend.to.id], mix: blend.amount, sceneId: blend.scene.id },
      recent,
      time,
      step: 1 / FPS,
      fresh: frame === 0,
      mode: blend.scene.mode(bar - blend.scene.start),
      barStart: bar,
      energy: show.energyOf(recent),
      flow: show.flowAt(position),
    });
  }
}

afterEach(() => {
  delete globalThis.document;
});

for (const rhythm of [FREVO, BREGAFUNK, MANGUEBEAT])
  for (const [size, stage] of Object.entries(STAGES))
    test(`the ${rhythm.id}'s background keeps its shapes off the title and the readout, at a ${size}'s size`, () => {
      const words = [boxOf(stage.head), boxOf(READOUTS[rhythm.id][size])],
        geometry = { ...stage, words };
      const { ctx, covered, makeCanvas } = recordingCanvas(geometry, words, ALLOWED[rhythm.id]);
      globalThis.document = { createElement: makeCanvas };
      drawShow(rhythm, ctx, geometry);
      assert.deepEqual(
        covered.slice(0, 5).map(({ says }) => says),
        [],
        `${covered.length} bright shapes drawn over a word`,
      );
    });

test('a shape fades to nothing at a word box, with no step on the way', () => {
  assert.equal(strengthAt(0, 40), 0);
  assert.equal(strengthAt(-5, 40), 0, 'inside the box');
  assert.equal(strengthAt(40, 40), 1);
  assert.equal(strengthAt(90, 40), 1, 'in the open');
  for (let distance = 1; distance <= 40; distance++) assert.ok(strengthAt(distance, 40) > strengthAt(distance - 1, 40), `${distance} px from the box`);
});

// #115: white light added over a dark ground, the bregafunk's hardest case, read back from the canvas
test('on a real canvas the light around a word falls to zero at the box, a little at each pixel', async () => {
  const { server, browser, close } = await openBrowser();
  try {
    const page = await browser.newPage();
    await page.goto(server.url);
    const { ground, across, down, inTheBox } = await page.evaluate(async () => {
      const { createWordFade } = await import('/src/word-fade.js');
      const ctx = document.createElement('canvas').getContext('2d'),
        offWords = createWordFade(),
        box = { x: 100.5, y: 120.25, width: 80, height: 40 }; // a measured box falls between pixels
      ctx.canvas.width = 300;
      ctx.canvas.height = 300;
      ctx.fillStyle = 'rgb(20, 20, 20)';
      ctx.fillRect(0, 0, 300, 300);
      offWords(ctx, { words: [box], scopeRadius: 100 }, () => {
        ctx.globalCompositeOperation = 'lighter';
        ctx.fillStyle = 'rgb(200, 200, 200)';
        ctx.fillRect(0, 0, 300, 300);
      });
      const red = (x, y, width, height) => [...ctx.getImageData(x, y, width, height).data].filter((_, i) => i % 4 === 0);
      return { ground: 20, across: red(0, 140, 101, 1), down: red(140, 0, 1, 121), inTheBox: red(101, 121, 79, 39) };
    });
    assert.deepEqual([...new Set(inTheBox)], [ground], 'the ground alone on the word');
    for (const [name, line] of Object.entries({ across, down })) {
      assert.equal(line[0], 220, `${name}: the light at full strength in the open`);
      assert.ok(line.at(-1) <= ground + 1, `${name}: ${line.at(-1)} beside the box`);
      const steps = line.slice(1).map((value, i) => line[i] - value);
      assert.ok(Math.min(...steps) >= 0, `${name}: it only falls`);
      assert.ok(Math.max(...steps) <= 200 / 10, `${name}: a step of ${Math.max(...steps)} from one pixel to the next is an edge`);
    }
  } finally {
    await close();
  }
});
