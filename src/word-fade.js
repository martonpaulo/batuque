// The soft edge of a background around the stage's words (#115): what a background draws `offWords`
// is at full strength in the open, fades out before a word's box and leaves nothing inside it, or the
// small share the background asks for. A clip at the box (#87) kept the words clear too, but cut each
// shape at a straight dark edge.

import { voidAlpha } from './theme.js';
import { smooth } from './util.js';

// Wheel radii: the room between the title and the wheel on a phone. A longer fade is softer still, but
// it takes the picture that moves under the bregafunk's and the manguebeat's targets (docs/rhythms/).
const REACH = 0.22;
const STEPS = 8; // colour stops along the fade: a gradient between them is straight, the fade is not

/** How strong a shape is `distance` away from a word's box, for a fade `reach` long: 0 at the box, 1 from `reach` on. */
export const strengthAt = (distance, reach) => smooth(distance / reach);

/** Paint `ctx` whole with a fade along one axis: opaque from `from` to `to`, out to nothing over `before` ahead of it and over `after` past it. */
function paintFade(ctx, vertical, from, to, before, after) {
  const start = from - before,
    end = to + after,
    gradient = vertical ? ctx.createLinearGradient(0, start, 0, end) : ctx.createLinearGradient(start, 0, end, 0);
  for (let k = 0; k <= STEPS; k++) {
    const further = k / STEPS,
      stop = voidAlpha(1 - strengthAt(1 - further, 1)); // only its opacity is read
    gradient.addColorStop((further * before) / (end - start), stop);
    gradient.addColorStop(1 - (further * after) / (end - start), stop);
  }
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, ctx.canvas.width, ctx.canvas.height);
}

/** A canvas of `width` × `height` to draw on. */
function pen(width, height) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  return canvas.getContext('2d');
}

/**
 * What is kept around `box` on a canvas of `width` × `height`: its place, a canvas for the picture and
 * the mask that fades it, as far as `top`, `bottom` and `sides` say; null outside the canvas.
 */
function patchFor(box, { width, height }, { top, bottom, sides }) {
  // whole pixels, so laying the picture back never blurs it
  const x = Math.max(0, Math.floor(box.x - sides)),
    y = Math.max(0, Math.floor(box.y - top)),
    size = [Math.min(width, Math.ceil(box.x + box.width + sides)) - x, Math.min(height, Math.ceil(box.y + box.height + bottom)) - y];
  if (!(Math.min(...size) > 0)) return null;
  const mask = pen(...size);
  paintFade(mask, false, box.x - x, box.x - x + box.width, sides, sides);
  mask.globalCompositeOperation = 'destination-in';
  paintFade(mask, true, box.y - y, box.y - y + box.height, top, bottom);
  return { x, y, picture: pen(...size), mask: mask.canvas };
}

/**
 * Make a background's `offWords(ctx, frame, draw, left)`: run `draw`, which draws on `ctx`, and keep it off
 * the boxes of `frame.words` ({ x, y, width, height } each, in the canvas's pixels). The picture
 * around each box is kept before `draw` and laid back over it after, whole on the box and fading out
 * around it, so it holds for whatever `draw` does, light added to light too, and costs only the
 * pixels around the words. With no boxes it only draws. The caller's context is opaque and
 * untransformed, and `draw` leaves it as it found it.
 * `left`: the share of what `draw` draws that stays on the words, 0 for none: a wash too soft and dark to
 * hide a letter may show through, so the words do not stand on a hole in it.
 * `away`: how far the fade reaches on a box's sides away from the wheel, in wheel radii; a background
 * that lights the whole stage needs it longer, or the words stand on a dark panel.
 */
export function createWordFade({ away = REACH } = {}) {
  let patches = [],
    madeFor = ''; // the boxes and the canvas the patches were made for: they change with the stage's size and the readout's rows

  return (ctx, { words = [], centreY, scopeRadius }, draw, left = 0) => {
    const { width, height } = ctx.canvas,
      key = words.length ? [width, height, centreY, scopeRadius, ...words.flatMap(box => [box.x, box.y, box.width, box.height])].join() : '';
    if (key !== madeFor) {
      const near = scopeRadius * REACH,
        far = scopeRadius * away;
      patches = words
        .map(box => patchFor(box, ctx.canvas, { sides: far, ...(box.y < centreY ? { top: far, bottom: near } : { top: near, bottom: far }) }))
        .filter(Boolean);
      madeFor = key;
    }
    for (const { x, y, picture, mask } of patches) {
      picture.globalCompositeOperation = 'copy';
      picture.drawImage(ctx.canvas, -x, -y);
      picture.globalCompositeOperation = 'destination-in';
      picture.drawImage(mask, 0, 0);
    }
    ctx.save();
    draw();
    ctx.restore();
    ctx.globalAlpha = 1 - left;
    for (const { x, y, picture } of patches) ctx.drawImage(picture.canvas, x, y);
    ctx.globalAlpha = 1;
  };
}
