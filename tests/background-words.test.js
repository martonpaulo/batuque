// #87: a background's shapes covered words of the stage: the frevo's sombrinhas and serpentinas the
// end of the title and the readout's labels, the bregafunk's rays the title's first letter, the
// manguebeat's cables the readout's rows, the forró's plaster and couples both (#119). Every show's
// background is drawn for its whole show on a recording canvas, and no bright shape may stay in the
// title's band or the readout's box: the picture from before the shape is laid back over it. #115: a
// shape fades out before a box, never at a straight edge; that is read from the pixels of a real canvas.
import assert from 'node:assert/strict';
import { afterEach, test } from 'node:test';
import { meterOf } from '../src/music.js';
import { BREGAFUNK } from '../src/rhythms/bregafunk.js';
import { FORRO_PE_DE_SERRA as FORRO } from '../src/rhythms/forro.js';
import { FREVO } from '../src/rhythms/frevo.js';
import { MANGUEBEAT } from '../src/rhythms/manguebeat.js';
import { MANGUE_PALETTE } from '../src/rhythms/manguebeat-background.js';
import { createShow } from '../src/show.js';
import { FORRO as FORRO_COLOURS } from '../src/theme.js';
import { strengthAt } from '../src/word-fade.js';
import { openBrowser } from './support/browser.js';
import { contrast } from './support/contrast.js';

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
  forro: { phone: [109, 414, 248, 121], desktop: [120, 567, 274, 134] },
};
// The forró's lines and small shapes that cross the words, as in its approved look (docs/rhythms/forro.md),
// each by the colours it is drawn in. Its plaster and its couples are sprites, which no colour allows.
const FORRO_CROSSES = {
  bellows: [FORRO_COLOURS.red, FORRO_COLOURS.pearl],
  sparks: [FORRO_COLOURS.flame, FORRO_COLOURS.ember, FORRO_COLOURS.paper],
  flags: [FORRO_COLOURS.red, FORRO_COLOURS.flame, FORRO_COLOURS.teal, FORRO_COLOURS.paper],
};
const ALLOWED = {
  manguebeat: style => style === MANGUE_PALETTE.signal, // its antenna stands over the title by design (docs/answered-suspicions.md, 2026-11-28)
  forro: style => Object.values(FORRO_CROSSES).flat().includes(style),
};

const BREGAFUNK_BAR = meterOf(BREGAFUNK).barSeconds;
const DROP = createShow(BREGAFUNK).SCENES.find(scene => scene.id === 'drop');

const boxOf = ([x, y, width, height]) => ({ x, y, width, height });
const inside = (box, [x, y]) => x > box.x && x < box.x + box.width && y > box.y && y < box.y + box.height;
const alphaOf = style => {
  if (typeof style !== 'string') return 0; // a gradient: a glow or the ground, never a shape
  const rgba = style.match(/rgba?\(([^)]+)\)/);
  return rgba ? (rgba[1].split(',')[3] === undefined ? 1 : Number(rgba[1].split(',')[3])) : 1;
};

/** A picture a background draws once and stamps on each frame; it stands in for OffscreenCanvas, which Node lacks. */
class Sprite {
  constructor(width, height) {
    Object.assign(this, { width, height });
  }
  getContext() {
    return new Proxy({}, { get: (_target, key) => (key.startsWith('create') ? () => ({ addColorStop() {} }) : () => {}), set: () => true });
  }
}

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
    drawImage: (image, x, y, width = image.width, height = image.height) => {
      if (image === methods.canvas) return; // the manguebeat's echo of its own picture
      if (image instanceof Sprite) {
        // the forró's plaster and its dancers (#119)
        const [left, top] = [x + state.dx, y + state.dy];
        if (state.alpha < BRIGHT) return;
        for (const box of words)
          if (left < box.x + box.width && left + width > box.x && top < box.y + box.height && top + height > box.y)
            covered.push({ box, says: `a sprite ${Math.round(width)} px wide at ${[left, top].map(Math.round)}` });
        return;
      }
      if (state.alpha < 1) return; // laid back in part: what was drawn still shows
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
  delete globalThis.OffscreenCanvas;
});

for (const rhythm of [FREVO, BREGAFUNK, MANGUEBEAT, FORRO])
  for (const [size, stage] of Object.entries(STAGES))
    test(`the ${rhythm.id}'s background keeps its shapes off the title and the readout, at a ${size}'s size`, () => {
      const words = [boxOf(stage.head), boxOf(READOUTS[rhythm.id][size])],
        geometry = { ...stage, words };
      const { ctx, covered, makeCanvas } = recordingCanvas(geometry, words, ALLOWED[rhythm.id]);
      globalThis.document = { createElement: makeCanvas };
      globalThis.OffscreenCanvas = Sprite;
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
    const { ground, across, down, inTheBox, share } = await page.evaluate(async () => {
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
      // a wash that leaves a share of itself on the words, with a longer fade away from the wheel (it stands below)
      const wash = document.createElement('canvas').getContext('2d');
      wash.canvas.width = wash.canvas.height = 300;
      wash.fillRect(0, 0, 300, 300);
      createWordFade({ away: 0.6 })(
        wash,
        { words: [box], centreY: 250, scopeRadius: 100 },
        () => {
          wash.fillStyle = 'rgb(200, 200, 200)';
          wash.fillRect(0, 0, 300, 300);
        },
        0.1,
      );
      const washAt = y => wash.getImageData(140, y, 1, 1).data[0];
      const share = { onTheWord: washAt(140), above: washAt(90), below: washAt(190) };
      const red = (x, y, width, height) => [...ctx.getImageData(x, y, width, height).data].filter((_, i) => i % 4 === 0);
      return { ground: 20, across: red(0, 140, 101, 1), down: red(140, 0, 1, 121), inTheBox: red(101, 121, 79, 39), share };
    });
    assert.deepEqual([...new Set(inTheBox)], [ground], 'the ground alone on the word');
    assert.ok(Math.abs(share.onTheWord - 20) <= 1, `a tenth of the wash stays on the word: ${share.onTheWord} of 200`);
    assert.equal(share.below, 200, 'toward the wheel the fade is short');
    assert.ok(share.above < 150, `away from the wheel it is longer: ${share.above} of 200, 30 px over the box`);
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

// #115: the bregafunk's moving lights show faintly behind its readout; the drop is its brightest scene
test('the readout\u2019s labels keep 4.5:1 over the bregafunk\u2019s lights, and its box is where the rows come to rest', async () => {
  const { server, browser, close } = await openBrowser({ protocolTimeout: 0 });
  try {
    const page = await browser.newPage();
    await page.setViewport({ width: STAGES.phone.width, height: STAGES.phone.height });
    await page.goto(`${server.url}bregafunk`);
    await page.waitForFunction(() => window.baque);
    const { brightest, dim, moved } = await page.evaluate(
      async (start, seconds, fps) => {
        const { atRest } = await import('/src/dom.js');
        const bg = document.getElementById('bg'),
          read = document.getElementById('read'),
          copy = document.createElement('canvas').getContext('2d', { willReadFrequently: true });
        const rightOf = () => Math.max(...[...read.querySelectorAll('.row')].map(row => row.getBoundingClientRect().right));
        let brightest = [0, 0, 0],
          moved = null;
        const sum = colour => 0.2126 * colour[0] + 0.7152 * colour[1] + 0.0722 * colour[2];
        for (let frame = 0; frame < seconds * fps; frame++) {
          window.baque.frame(start + frame / fps);
          if (moved === null) {
            const sliding = rightOf(),
              resting = atRest(read, rightOf),
              after = rightOf();
            for (const animation of read.getAnimations({ subtree: true })) animation.finish();
            moved = { sliding, resting, after, final: rightOf() };
          }
          if (frame % 12) continue;
          const stage = bg.getBoundingClientRect(),
            scale = bg.width / stage.width;
          copy.canvas.width = bg.width;
          copy.canvas.height = bg.height;
          copy.drawImage(bg, 0, 0);
          for (const label of read.querySelectorAll('.k')) {
            const box = label.getBoundingClientRect();
            if (!box.width || !box.height) continue;
            const { data } = copy.getImageData((box.left - stage.left) * scale, (box.top - stage.top) * scale, box.width * scale, box.height * scale);
            for (let i = 0; i < data.length; i += 4) if (sum(data.subarray(i, i + 3)) > sum(brightest)) brightest = [...data.subarray(i, i + 3)];
          }
        }
        const [r, g, b, a] = getComputedStyle(document.documentElement)
          .getPropertyValue('--dim')
          .match(/[\d.]+/g)
          .map(Number);
        return { brightest, dim: [r, g, b].map((channel, i) => Math.round(channel * a + brightest[i] * (1 - a))), moved };
      },
      (DROP.start + 0.01) * BREGAFUNK_BAR, // just inside the scene, whatever the rounding
      1.5 * BREGAFUNK_BAR,
      60, // a screen's: a trail gathers more light at more frames a second
    );
    const hex = colour => `#${colour.map(channel => channel.toString(16).padStart(2, '0')).join('')}`;
    assert.ok(contrast(hex(dim), hex(brightest)) >= 4.5, `a label at ${contrast(hex(dim), hex(brightest)).toFixed(2)}:1 over ${hex(brightest)}`);
    assert.ok(moved.sliding < moved.final - 1, 'a new scene\u2019s readout slides in');
    assert.ok(Math.abs(moved.resting - moved.final) < 0.1, `measured at ${moved.resting}, at rest at ${moved.final}`);
    assert.equal(moved.after, moved.sliding, 'measuring leaves the entrance where it was');
  } finally {
    await close();
  }
});
