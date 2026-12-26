// The forró background, drawn in place of the maracatu kaleidoscope (src/background.js calls it).
// Circular, coming out of the wheel: a dusk sky whose warm light shrinks toward the wheel as the show
// goes on (saudade is light leaving), a sanfona bellows that opens and closes once per bar around the
// wheel, and bandeirinhas thrown outward by the zabumba's low head. Around them, the sertão and a
// dance hall (#83): the heat of the sertão rises off the wheel in slow warm bands that travel out to
// the stage's edges; the rough plaster of a sala de reboco, a grain lit by the warm light, sways to
// and fro with the couples' steps; and couples dance round the hall, each pair turning about itself,
// stepping two to one side and two to the other in every bar, the whole roda going round on the
// energy clock. The night is never still (#63): the bellows open wider the busier the music is and
// their pleats travel round on the energy clock, the warm light leans out and back with them, sparks
// of the fogueira rise from the wheel all the time, and the heat, the plaster and the couples show
// more and move faster as the trio fills.
// The plaster and the couples thin out before the title and the readout and leave nothing on them
// (#119); the sky, the heat, the bellows, the sparks and the flags go on behind the words.
// It depends only on the show position, the energy, its clock and the hits, never on earlier frames.
// Flash safety (WCAG 2.3.1): nothing changes brightness in a beat; the pulse is motion (the bellows,
// the flags, the sparks and the couples), the heat's bands pass a place at most about once a second
// and change it little, and each flag, spark or dancer covers far less than a quarter of a 10° field.
// Every viewer sees the same motion (#78).

import { alphaOf, FORRO } from '../theme.js';
import { hash, lerp } from '../util.js';
import { createWordFade } from '../word-fade.js';

const TAU = Math.PI * 2;
// The wheel's outer edge in wheel radii: its step numbers end there (src/scope.js: VIEWBOX_RADIUS /
// OUTER, 135 / 112). Inside it the sky stays night, so the numbers and the dots keep 3:1 contrast;
// the light starts just outside.
const WHEEL_EDGE = 1.21;
// The sky: [stop, colour] from the wheel's edge outward. `dusk` (0 → 1 over the show) pulls the warm
// stops in toward the wheel, so the night widens.
const SKY = {
  start: [
    [0.04, FORRO.flame],
    [0.12, FORRO.ember],
    [0.42, FORRO.dusk],
    [0.7, FORRO.night],
  ],
  shrink: 0.3, // at the end, the warm stops sit at this fraction of where they began
  reach: 3.2, // the gradient's outer edge, in wheel radii from the rim
  dim: 0.82, // the sky's opacity over the night colour: it never reaches full brightness
  lean: 0.12, // with the bellows, the warm stops lean this much further out and back at full energy
};
// `depth`: how far the bellows open in a bar, from `calm` of it in silence to `full` of it at full
// energy. `travel`: turns the pleats go round in a second of the energy clock.
const BELLOWS = { radius: 1.45, depth: 0.07, calm: 0.5, full: 1.8, travel: 0.012, folds: 28, pleat: 0.08, width: 2, alpha: 0.75, innerAlpha: 0.35 };
// Sparks of the fogueira: each leaves the wheel's edge, drifts `reach` wheel radii outward and `rise`
// upward in 1 / `rate` seconds of the energy clock, swaying a little; `few` of them fly in silence
// and all at full energy. Sizes in CSS px.
const SPARKS = {
  count: 34,
  few: 0.35,
  from: 1.24,
  reach: 1.1,
  rise: 0.7,
  rate: 0.3,
  rates: 0.9,
  sway: 0.05,
  sways: 3,
  size: 1.5,
  sizes: 2,
  alpha: 0.7,
  fadeIn: 0.1,
  draws: 4,
  seed: 613,
};
const SPARK_COLOURS = [FORRO.flame, FORRO.ember, FORRO.paper];
const FLAGS = {
  voices: ['grave'], // the low end throws them
  from: 1.6, // wheel radii, outside the bellows
  speed: 1.6, // wheel radii per second
  size: 7, // CSS px, half the base of the triangle
  colours: [FORRO.red, FORRO.flame, FORRO.teal, FORRO.paper],
  alpha: 0.85,
  life: 1.2, // seconds: the window of hits the background receives
  perHit: 3,
  seedScale: 1000,
};
// The heat of the sertão (#83): warm bands `spacing` wheel radii apart leave the rim and travel out to
// the farthest corner, `speed` bands per second of the energy clock and `drift` more a bar, so the air
// shimmers in the breque's silence too, as bright as `calm` of `alpha` in silence and all of it at
// full energy; as the night comes over the show the heat leaves, to `dusk` of it at the end.
// `stops`: gradient stops per band, so a band is round. A band passes a place in about a second.
const HEAT = { spacing: 0.75, speed: 0.5, drift: 0.45, alpha: 0.5, calm: 0.45, dusk: 0.6, stops: 8, colour: FORRO.ember };
// The plaster of the sala de reboco: `count` grains of `size` CSS px (to `sizes` more), scattered
// from the rim (`from`) to the farthest corner, brightest near the warm light and fading by `fade`
// at the corner. The wall sways `sway` radians each way with the couples' steps, wider with the
// energy, and drifts `drift` radians a second of the energy clock. Drawn once into a sprite.
const PLASTER = {
  count: 6000,
  size: 0.8,
  sizes: 1.6,
  from: 1.3,
  alpha: 0.34,
  calm: 0.8,
  dusk: 0.3, // as the warm light leaves over the show, the wall dims to this much of it
  fade: 0.3,
  dim: 0.4, // the faintest grain, of the brightest
  draws: 3, // hash draws per grain
  sway: 0.05,
  drift: 0.02,
  colours: [FORRO.paper, FORRO.leather, FORRO.flame],
  seed: 4410,
};
// The couples of the salão: `count` pairs come onto the floor at the wheel's edge (`from` wheel
// radii) and dance out across the hall to a new place at the stage's edge on each pass, `rate` passes
// a second of the energy clock (to `rates` more), `few` of them in silence and all at full energy. A
// pair's partners stand `apart` wheel radii from their middle and are soft discs of `size` wheel
// radii; a pair turns half round in a bar and steps `step` wheel radii to one side in the bar's first
// half and back in its second. It fades in over `fadeIn` of a pass and out over the last `fadeOut`.
const COUPLES = {
  count: 18,
  few: 0.7,
  from: 1.42, // a partner stays outside the night under the wheel: WHEEL_EDGE + apart + size
  rate: 0.09,
  rates: 0.6,
  apart: 0.1,
  size: 0.09,
  step: 0.1,
  turn: 0.5,
  alpha: 0.85,
  calm: 0.6,
  fadeIn: 0.12,
  fadeOut: 0.25,
  ladies: [FORRO.red, FORRO.flame, FORRO.teal], // the chita dresses
  gent: FORRO.leather, // the leather hat and the shirt in lamplight
  seed: 8317,
  draws: 5,
};
const SPRITE = 64; // px: a dancer's disc, drawn once per colour
// A dancer's disc: solid to `core` of its radius at `coreAlpha`, then soft to its edge.
const DISC = { core: 0.7, coreAlpha: 0.9 };
const ALPHA_DECIMALS = 3; // an rgba() alpha's digits
// Top to bottom, how much of the night covers the stage, so the title and the lanes stay readable:
// lighter at the bottom than the stage's own (src/background.js), so the heat, the plaster and the
// couples show faintly behind the readout and the lanes (#83).
const VIGNETTE_STOPS = [
  [0, 0.85],
  [0.12, 0.45],
  [0.26, 0],
  [0.52, 0],
  [0.66, 0.7],
  [1, 0.88],
];

function sky(ctx, { width, height, centreX, centreY, scopeRadius }, dusk, lean) {
  ctx.fillStyle = FORRO.night;
  ctx.fillRect(0, 0, width, height);
  const outer = scopeRadius * (1 + SKY.reach),
    gradient = ctx.createRadialGradient(centreX, centreY, scopeRadius * WHEEL_EDGE, centreX, centreY, outer);
  const shrink = (1 - (1 - SKY.shrink) * dusk) * (1 + lean);
  gradient.addColorStop(0, FORRO.night);
  for (const [stop, colour] of SKY.start) gradient.addColorStop(stop * shrink, colour);
  gradient.addColorStop(1, FORRO.night);
  ctx.globalAlpha = SKY.dim;
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, width, height);
  ctx.globalAlpha = 1;
}

/** A pleated ring: the bellows, open on the bar's first half and closing on its second. */
function bellows(ctx, { centreX, centreY, scopeRadius, dpr }, swing, turn) {
  const open = 1 + swing,
    ring = (scale, alpha, colour) => {
      ctx.globalAlpha = alpha;
      ctx.strokeStyle = colour;
      ctx.beginPath();
      for (let k = 0; k <= BELLOWS.folds * 2; k++) {
        const a = (k / (BELLOWS.folds * 2) + turn) * TAU,
          r = scopeRadius * scale * open * (k % 2 ? 1 : 1 - BELLOWS.pleat);
        (k ? ctx.lineTo : ctx.moveTo).call(ctx, centreX + Math.cos(a) * r, centreY + Math.sin(a) * r);
      }
      ctx.stroke();
    };
  ctx.lineWidth = BELLOWS.width * dpr;
  ctx.lineJoin = 'round';
  ring(BELLOWS.radius, BELLOWS.alpha, FORRO.red);
  ring(BELLOWS.radius * (1 - BELLOWS.pleat), BELLOWS.innerAlpha, FORRO.pearl);
  ctx.globalAlpha = 1;
}

function flags(ctx, { centreX, centreY, scopeRadius, dpr }, recent) {
  const size = FLAGS.size * dpr;
  for (const h of recent) {
    if (!FLAGS.voices.includes(h.voice) || h.age > FLAGS.life) continue;
    const seed = Math.round(h.at * FLAGS.seedScale);
    for (let k = 0; k < FLAGS.perHit; k++) {
      const a = hash(seed + k) * TAU,
        r = scopeRadius * (FLAGS.from + FLAGS.speed * h.age),
        x = centreX + Math.cos(a) * r,
        y = centreY + Math.sin(a) * r;
      ctx.globalAlpha = FLAGS.alpha * (1 - h.age / FLAGS.life) * h.hit.velocity;
      ctx.fillStyle = FLAGS.colours[Math.floor(hash(seed - k - 1) * FLAGS.colours.length)];
      // a bandeirinha: a small triangle hanging point down, turned to face away from the wheel
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(a + Math.PI / 2);
      ctx.beginPath();
      ctx.moveTo(-size, -size / 2);
      ctx.lineTo(size, -size / 2);
      ctx.lineTo(0, size);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
  }
  ctx.globalAlpha = 1;
}

/** The sparks in the air at `flow`: `amount` of them (0 to 1 of the whole set). */
function sparks(ctx, { centreX, centreY, scopeRadius, dpr }, flow, amount) {
  const flying = SPARKS.count * (SPARKS.few + (1 - SPARKS.few) * amount);
  for (let i = 0; i < Math.ceil(flying); i++) {
    const seed = SPARKS.seed + i * SPARKS.draws,
      turns = hash(seed) + flow * SPARKS.rate * (1 + SPARKS.rates * hash(seed + 1)),
      way = turns % 1,
      // each spark leaves from a new place on the wheel's edge
      a = hash(seed + 2 + Math.floor(turns) * SPARKS.seed) * TAU,
      reach = scopeRadius * (SPARKS.from + SPARKS.reach * way),
      x = centreX + Math.cos(a) * reach + Math.sin((way * SPARKS.sways + hash(seed)) * TAU) * SPARKS.sway * scopeRadius,
      y = centreY + Math.sin(a) * reach - SPARKS.rise * way * way * scopeRadius;
    ctx.globalAlpha = SPARKS.alpha * Math.min(1, way / SPARKS.fadeIn, flying - i) * (1 - way) ** 2; // a spark dies as it rises
    ctx.fillStyle = SPARK_COLOURS[i % SPARK_COLOURS.length];
    ctx.beginPath();
    ctx.arc(x, y, (SPARKS.size + SPARKS.sizes * hash(seed + SPARKS.draws - 1)) * dpr, 0, TAU);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

/** The distance from the wheel's centre to the stage's farthest corner. */
const farthestOf = ({ width, height, centreX, centreY }) => Math.hypot(Math.max(centreX, width - centreX), Math.max(centreY, height - centreY));

/** The heat of the sertão: warm bands leaving the rim at `position` (bars) and `flow`, as bright as `glow` (0 to 1). */
function heat(ctx, frame, position, flow, glow) {
  const { width, height, centreX, centreY, scopeRadius } = frame,
    inner = scopeRadius * WHEEL_EDGE,
    outer = farthestOf(frame),
    bands = (outer - inner) / (scopeRadius * HEAT.spacing),
    phase = flow * HEAT.speed + position * HEAT.drift,
    gradient = ctx.createRadialGradient(centreX, centreY, inner, centreX, centreY, outer),
    stops = Math.ceil(bands * HEAT.stops);
  for (let k = 0; k <= stops; k++) {
    const offset = k / stops,
      wave = (1 - Math.cos((offset * bands - phase) * TAU)) / 2,
      // no band at the rim itself: it rises out of the night under the wheel's numbers
      rise = Math.min(1, offset * HEAT.stops);
    gradient.addColorStop(offset, alphaOf(HEAT.colour, (HEAT.alpha * glow * wave * rise).toFixed(ALPHA_DECIMALS)));
  }
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, width, height);
}

// The sprites the plaster and the dancers are drawn from, made on first use: the plaster for each
// canvas size, a dancer's disc for each colour. shortcut: with no OffscreenCanvas (Node's tests) the
// plaster is not drawn and a dancer is filled with its own gradient; drop it once the tests have a canvas.
let plasterSprite = null;
const discs = new Map();
const canDrawSprites = () => typeof OffscreenCanvas === 'function';

/** The plaster's grains round the wheel, in a square sprite as wide as twice the farthest corner. */
function plasterOf(frame) {
  const { scopeRadius, dpr } = frame,
    half = Math.ceil(farthestOf(frame)),
    key = `${half} ${scopeRadius} ${dpr}`;
  if (plasterSprite?.key === key) return plasterSprite.canvas;
  const canvas = new OffscreenCanvas(half * 2, half * 2),
    sprite = canvas.getContext('2d');
  for (let i = 0; i < PLASTER.count; i++) {
    const seed = PLASTER.seed + i * PLASTER.draws,
      a = hash(seed) * TAU,
      // even over the area: the square root of a uniform draw
      out = Math.sqrt(lerp((PLASTER.from * scopeRadius) ** 2, half ** 2, hash(seed + 1))),
      far = (out - PLASTER.from * scopeRadius) / (half - PLASTER.from * scopeRadius);
    sprite.globalAlpha = PLASTER.alpha * (1 - PLASTER.fade * far) * lerp(PLASTER.dim, 1, hash(seed + 2));
    sprite.fillStyle = PLASTER.colours[i % PLASTER.colours.length];
    sprite.beginPath();
    sprite.arc(half + Math.cos(a) * out, half + Math.sin(a) * out, (PLASTER.size + PLASTER.sizes * hash(seed + 2)) * dpr, 0, TAU);
    sprite.fill();
  }
  plasterSprite = { key, canvas };
  return canvas;
}

/** The plaster, turned `angle` radians round the wheel, as visible as `glow` (0 to 1). */
function plaster(ctx, frame, angle, glow) {
  if (!canDrawSprites()) return;
  const sprite = plasterOf(frame),
    half = sprite.width / 2;
  ctx.save();
  ctx.globalAlpha = glow;
  ctx.translate(frame.centreX, frame.centreY);
  ctx.rotate(angle);
  ctx.drawImage(sprite, -half, -half);
  ctx.restore();
}

const discGradient = (ctx, colour, x, y, radius) => {
  const gradient = ctx.createRadialGradient(x, y, 0, x, y, radius);
  gradient.addColorStop(0, alphaOf(colour, 1));
  gradient.addColorStop(DISC.core, alphaOf(colour, DISC.coreAlpha));
  gradient.addColorStop(1, alphaOf(colour, 0));
  return gradient;
};

/** A dancer: a soft disc of `colour`, `radius` wide, at (x, y). */
function dancer(ctx, colour, x, y, radius) {
  if (!canDrawSprites()) {
    ctx.fillStyle = discGradient(ctx, colour, x, y, radius);
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, TAU);
    ctx.fill();
    return;
  }
  if (!discs.has(colour)) {
    const canvas = new OffscreenCanvas(SPRITE, SPRITE),
      sprite = canvas.getContext('2d');
    sprite.fillStyle = discGradient(sprite, colour, SPRITE / 2, SPRITE / 2, SPRITE / 2);
    sprite.fillRect(0, 0, SPRITE, SPRITE);
    discs.set(colour, canvas);
  }
  ctx.drawImage(discs.get(colour), x - radius, y - radius, 2 * radius, 2 * radius);
}

/** How far from the wheel's centre the stage's edge is at `angle`. */
function edgeOf({ width, height, centreX, centreY }, angle) {
  const dx = Math.cos(angle),
    dy = Math.sin(angle),
    across = dx > 0 ? (width - centreX) / dx : dx < 0 ? -centreX / dx : Infinity,
    down = dy > 0 ? (height - centreY) / dy : dy < 0 ? -centreY / dy : Infinity;
  return Math.min(across, down);
}

/** The couples at `position` (bars) and `flow`: `amount` of them (0 to 1), stepping `step` of their full step. */
function couples(ctx, frame, position, flow, amount, step) {
  const { centreX, centreY, scopeRadius } = frame,
    dancing = COUPLES.count * lerp(COUPLES.few, 1, amount),
    // two steps to one side in the bar's first half, two to the other in its second
    side = Math.sin((position % 1) * TAU) * COUPLES.step * step * scopeRadius,
    radius = COUPLES.size * scopeRadius;
  for (let i = 0; i < Math.ceil(dancing); i++) {
    const seed = COUPLES.seed + i * COUPLES.draws,
      turns = hash(seed) + flow * COUPLES.rate * (1 + COUPLES.rates * hash(seed + 1)),
      way = turns % 1,
      // each pass heads for a new place at the stage's edge, so the couples fill its long reaches too
      place = seed + 2 + Math.floor(turns) * COUPLES.seed,
      a = Math.atan2(hash(place + 1) * frame.height - centreY, hash(place) * frame.width - centreX),
      out = lerp(scopeRadius * COUPLES.from, edgeOf(frame, a), way),
      // the middle of the pair, stepped across its way
      x = centreX + Math.cos(a) * out - Math.sin(a) * side,
      y = centreY + Math.sin(a) * out + Math.cos(a) * side,
      turn = (position * COUPLES.turn + hash(seed + COUPLES.draws - 2)) * TAU,
      dx = Math.cos(turn) * COUPLES.apart * scopeRadius,
      dy = Math.sin(turn) * COUPLES.apart * scopeRadius;
    ctx.globalAlpha = COUPLES.alpha * lerp(COUPLES.calm, 1, amount) * Math.min(1, dancing - i, way / COUPLES.fadeIn, (1 - way) / COUPLES.fadeOut);
    dancer(ctx, COUPLES.ladies[Math.floor(hash(seed + COUPLES.draws - 1) * COUPLES.ladies.length)], x + dx, y + dy, radius);
    dancer(ctx, COUPLES.gent, x - dx, y - dy, radius);
  }
  ctx.globalAlpha = 1;
}

/** One frame of the forró background, its hall (the plaster and the couples) drawn through `offWords`: `frame` is the canvas geometry plus `position` (bars), `totalBars`, the recent hits, and the music's `energy` and energy clock `flow`. */
function draw(ctx, frame, offWords) {
  const { position, totalBars, recent } = frame,
    energy = frame.energy ?? 0,
    flow = frame.flow ?? 0;
  // the bellows open on the bar's first half and close on its second, wider the busier the music is
  const depth = BELLOWS.depth * (BELLOWS.calm + (BELLOWS.full - BELLOWS.calm) * energy),
    breath = Math.sin((position % 1) * TAU);
  const dusk = Math.min(1, position / totalBars);
  sky(ctx, frame, dusk, SKY.lean * energy * breath);
  heat(ctx, frame, position, flow, lerp(HEAT.calm, 1, energy) * lerp(1, HEAT.dusk, dusk));
  offWords(ctx, frame, () => {
    plaster(
      ctx,
      frame,
      PLASTER.sway * lerp(PLASTER.calm, 1, energy) * breath + flow * PLASTER.drift,
      lerp(PLASTER.calm, 1, energy) * lerp(1, PLASTER.dusk, dusk),
    );
    couples(ctx, frame, position, flow, energy, energy);
  });
  // they open wider with the energy, and close no further than `depth`: the pleats stay outside the wheel's numbers
  bellows(ctx, frame, Math.max(-BELLOWS.depth, depth * breath), flow * BELLOWS.travel);
  sparks(ctx, frame, flow, energy);
  flags(ctx, frame, recent);
}

/** Darken top and bottom, where the title and the lanes sit, in the forró's night. */
function vignette(ctx, { width, height }) {
  const gradient = ctx.createLinearGradient(0, 0, 0, height);
  for (const [stop, alpha] of VIGNETTE_STOPS) gradient.addColorStop(stop, alphaOf(FORRO.night, alpha));
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, width, height);
}

export function createForroBackdrop() {
  const offWords = createWordFade();
  return { draw: (ctx, frame) => draw(ctx, frame, offWords), vignette };
}
