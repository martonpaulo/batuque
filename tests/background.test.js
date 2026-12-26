import assert from 'node:assert/strict';
import { test } from 'node:test';
import { backgroundAt, createBackground, SCENE_LOOKS } from '../src/background.js';
import { SCENES } from '../src/show.js';

// #8: paused at a scene start the crossfade sits at 0.5, where the shader computes two looks per
// pixel; settled, it shows the scene's own look alone.
test('a settled background at a scene start shows that scene alone', () => {
  for (const scene of SCENES.slice(1)) {
    assert.ok(backgroundAt(scene.start).mix > 0, `${scene.id}: playing, the crossfade runs`);
    const settled = backgroundAt(scene.start, true);
    assert.equal(settled.mix, 0, scene.id);
    assert.equal(settled.from, SCENE_LOOKS[scene.id]);
    assert.equal(settled.to, SCENE_LOOKS[scene.id]);
  }
});

// #118: the tunnel echoed once a screen frame, so a screen of 60 frames a second drew twice the layers
// the look was approved with, and flashed over the limit.
/** A background on canvases that draw nothing and count the times the 2D one is painted afresh. */
function countingBackground() {
  let painted = 0;
  const context = new Proxy(
    {},
    {
      get: (_, name) => (name === 'clearRect' ? () => painted++ : name === 'createLinearGradient' ? () => ({ addColorStop() {} }) : () => {}),
      set: () => true,
    },
  );
  const canvas = () => ({ getContext: kind => (kind === '2d' ? context : null) });
  globalThis.document = { createElement: canvas };
  const background = createBackground(canvas(), canvas());
  delete globalThis.document;
  const resize = () => background.resize({ width: 40, height: 80, dpr: 1, centreX: 20, centreY: 40, scopeRadius: 10 });
  resize();
  return {
    background,
    resize,
    /** Draw a frame after each of `steps` seconds; returns how many of them painted the tunnel. */
    draw(steps) {
      const before = painted;
      for (const step of steps) background.draw(0, backgroundAt(0), [], { time: 0, step }, []);
      return painted - before;
    },
  };
}
const second = fps => Array(fps).fill(1 / fps);

test('live, the tunnel echoes at most 30 times a second, whatever the screen’s rate and however late a frame comes', () => {
  for (const [fps, echoes] of [
    [60, 30],
    [120, 30],
    [240, 30],
    [30, 30],
    [20, 20],
  ])
    assert.ok(Math.abs(countingBackground().draw(second(fps)) - echoes) <= 1, `${fps} frames a second`);
  const late = second(60).map((step, frame) => step + (frame % 2 ? -0.004 : 0.004)); // each second callback 4 ms late
  assert.ok(Math.abs(countingBackground().draw(late) - 30) <= 1, 'callbacks out of step');
});

test('the tunnel is drawn at once after a resize, which clears it, and the export draws it on every frame', () => {
  const live = countingBackground(),
    step = 1 / 60;
  assert.equal(live.draw([step]), 1);
  assert.equal(live.draw([step]), 0);
  live.resize();
  assert.equal(live.draw([step]), 1);
  live.background.echoEveryFrame();
  assert.equal(live.draw([step, 0, step / 2]), 3);
});
