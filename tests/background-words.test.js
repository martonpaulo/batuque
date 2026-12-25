// #87: a background's shapes covered words of the stage: the frevo's sombrinhas and serpentinas the
// end of the title and the readout's labels, the bregafunk's rays the title's first letter, the
// manguebeat's cables the readout's rows. Every show's background is drawn for its whole show on a
// recording canvas, and no bright shape may land in the title's band or the readout's box unless a
// clip keeps it off them.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { meterOf } from '../src/music.js';
import { BREGAFUNK } from '../src/rhythms/bregafunk.js';
import { FREVO } from '../src/rhythms/frevo.js';
import { MANGUEBEAT } from '../src/rhythms/manguebeat.js';
import { MANGUE_PALETTE } from '../src/rhythms/manguebeat-background.js';
import { createShow } from '../src/show.js';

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

/** A canvas that records, for each bright stroke or fill, whether it lands on a word with no clip to keep it off. */
function recordingCanvas(geometry, words, allowed = () => false) {
  const covered = [];
  let state = { alpha: 1, fill: '#000', stroke: '#000', dx: 0, dy: 0, clear: false },
    pending = [],
    points = [];
  const stack = [];
  const add = (x, y) => points.push([x + state.dx, y + state.dy]);
  const check = (style, what) => {
    if (state.clear || state.alpha * alphaOf(style) < BRIGHT || allowed(style)) return;
    const hit = words.find(box => points.some(point => inside(box, point)));
    if (hit) covered.push(`${what} in ${style} at ${points.find(point => inside(hit, point)).map(Math.round)}`);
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
      pending = [];
    },
    rect: (x, y, width, height) => pending.push({ x, y, width, height }),
    // a clip that cuts every word's box out of the canvas keeps what follows off the words
    clip: rule => {
      if (
        rule === 'evenodd' &&
        words.every(box =>
          pending.some(
            r => r.x <= box.x && r.y <= box.y && r.x + r.width >= box.x + box.width && r.y + r.height >= box.y + box.height && r.width < geometry.width,
          ),
        )
      )
        state.clear = true;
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
  return { ctx, covered };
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

for (const rhythm of [FREVO, BREGAFUNK, MANGUEBEAT])
  for (const [size, stage] of Object.entries(STAGES))
    test(`the ${rhythm.id}'s background keeps its shapes off the title and the readout, at a ${size}'s size`, () => {
      const words = [boxOf(stage.head), boxOf(READOUTS[rhythm.id][size])],
        geometry = { ...stage, words };
      const { ctx, covered } = recordingCanvas(geometry, words, ALLOWED[rhythm.id]);
      drawShow(rhythm, ctx, geometry);
      assert.deepEqual(covered.slice(0, 5), [], `${covered.length} bright shapes drawn over a word`);
    });
