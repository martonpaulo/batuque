// The manguebeat background: the mangrove mud around the wheel and the concrete city on top of it.
// Everything comes out of the wheel and stays circular: iron rings thrown from it on each stroke of
// the main hand (rust on the bar's first beat), cables that hang from it and shake on the guitar,
// a grain of mud and concrete that changes on each beat, an antenna on top that pulses with the
// sampler, and, in the dub, the echoes as rings that step outward. The mud is never still (#63): the
// tide creeps out from the wheel as slow rings on the energy clock, the cables swing all the time,
// wider the busier the band is, and the mud field heaves outward in one heavy step a beat, further
// with the music's energy. It is psychedelic (#84): the tide is a tunnel of bent rings in shifting
// colours, and each frame lays the one before over itself a little larger, so the picture repeats
// outward, most while the echo repeats. The palette is the manguebeat
// row of docs/research/colour-and-visuals.md: dark field, mud, rust, mangrove green, pale signal.
// Safety (WCAG 2.3.1): the one bright emission, a pale bloom on the guitar's first chord of a bar,
// comes at most once a bar (2.4 s); it starts outside the wheel, so the wheel keeps its contrast.
// Every viewer sees the same motion (#78).
import { alphaOf } from '../theme.js';
import { hash, lerp } from '../util.js';
import { createWordFade } from '../word-fade.js';

export const MANGUE_PALETTE = {
  ground: '#0b0a07', // the dark of the mud at night
  mud: '#3b2f22',
  rust: '#b3261e', // R/(R+G+B) 0.72
  mangrove: '#4f6b3a',
  signal: '#d9d2b8', // the antenna's pale signal
  iron: '#8a8780', // concrete and iron
  cable: '#5c5a52',
  crab: '#e0703a', // the crab's orange, only on accents
  tide: '#2f5a63', // the tide water at night, deep under the echo's own colour on the wheel
  wetRust: '#6b3a2a', // rust under water
};

const TAU = Math.PI * 2;
const TOP = -Math.PI / 2;
const ALPHA_DIGITS = 3;
const TRAIL_ALPHA = 0.35; // how much of the last frame each frame paints over
const SEED_STEP = 97; // spreads the seeds of neighbouring hits
const ACCENT = 0.95; // a stroke at or above this velocity is an accent
// The mud field: dark under the wheel, mud and mangrove from just outside it (wheel radii).
const FIELD = { clear: 1.06, mud: 1.7, mangrove: 2.7, reach: 3.6, mudAlpha: 0.55, mangroveAlpha: 0.4 };
// The heave: on each beat the field reaches this much further at full energy, then sinks back (`settle`: the easing's power).
const HEAVE = { reach: 0.16, settle: 2 };
// The tide (#84): a tunnel of `count` bent rings that come from the wheel's edge and travel `reach`
// wheel radii in 1 / `rate` seconds of the energy clock, spaced up to `uneven` of a gap apart. They
// show `calm` of their strength in silence and all of it at full energy, and `bare` of it where the
// scene shows no mud. A wave comes to full strength in its first `rise` of the way and fades over its
// last `fall`; it widens by `widen` and shows `outer` more on its way out, where the vignette darkens
// it, never more than `most`. Each wave has its own colour of TIDE_COLOURS, width and edge (`jag`).
// It bends in `lobes` lobes, `bend` of its radius at full energy and `echoBend` more while the echo
// repeats, the lobes turning `spin` turns a second of the energy clock. While the echo repeats, each
// wave shows again `ghost` wheel radii further out, `ghostAlpha` as strong at the echo's freshest.
const TIDE = {
  count: 30,
  from: 1.1,
  reach: 4.2,
  rate: 0.28,
  uneven: 0.8,
  rise: 0.05,
  fall: 0.3,
  width: 4,
  widen: 3,
  alpha: 0.45,
  outer: 3,
  most: 0.9,
  calm: 0.7,
  bare: 0.5,
  points: 64,
  jag: 0.03,
  seed: 739,
  lobes: 5,
  bend: 0.07,
  echoBend: 0.1,
  spin: 0.05,
  ghost: 0.25,
  ghostAlpha: 0.8,
};
const TIDE_COLOURS = [MANGUE_PALETTE.mangrove, MANGUE_PALETTE.tide, MANGUE_PALETTE.mud, MANGUE_PALETTE.wetRust];
// The picture's own echo (#84): each frame lays the frame before over itself, a little larger and
// turned, `keep` of it, so every shape repeats outward from the wheel as a tunnel. It grows `zoom` a
// second at full energy (`calm` of it in silence) and `echoZoom` more while the dub's echo repeats, when
// `echoKeep` of it stays, so the repeats of the sound are repeats of the picture; it turns back and forth,
// `turn` radians a second at most, one sway in 1 / `sway` seconds of the energy clock. `decay`: how fast
// a repeat of the echo fades from the picture, in seconds; `frame`: the step assumed when the frame gives none.
const FEEDBACK = { zoom: 0.35, calm: 0.35, echoZoom: 0.6, keep: 0.6, echoKeep: 0.9, turn: 0.25, sway: 0.11, decay: 0.4, frame: 1 / 30 };
// The grain: small squares of mud, mangrove, concrete and rust, reseeded on each beat.
const GRAIN = { count: 220, from: 1.12, reach: 3.4, size: [2, 5], alpha: 0.5, rust: 0.06 };
const GRAIN_COLOURS = [MANGUE_PALETTE.mud, MANGUE_PALETTE.mangrove, MANGUE_PALETTE.iron, MANGUE_PALETTE.cable];
// Iron rings: born at the wheel's edge, they step outward on each beat, jagged by the fury.
const RING = { life: 1.6, from: 1.1, travel: 1.7, width: 2.4, rustWidth: 4.5, alpha: 0.7, points: 48, jag: 0.05, stepsPerTravel: 4 };
// Cables hang from the wheel to the edge of the screen and shake on each guitar chord.
// They also swing all the time: `swing` wheel radii at full energy (`calm` of it in
// silence), one swing in 1 / `swings` seconds of the energy clock, each cable in its own phase.
const CABLE = { from: 1.1, reach: 4, sag: 0.35, width: 1.6, alpha: 0.7, shake: 0.18, decay: 0.35, swing: 0.2, calm: 0.4, swings: 0.45 };
// The antenna on top of the wheel; it grows with each sampler hit.
const ANTENNA = { from: 1.12, length: 0.32, grow: 0.12, dish: 0.07, width: 2, decay: 0.6 };
// The dub's echoes: thin rings, one step further out per repeat.
const ECHO = { life: 0.5, from: 1.2, step: 0.22, width: 1.4, alpha: 0.6 };
// The pale bloom on the guitar's first chord of a bar: a ring of light from outside the wheel.
const BLOOM = { life: 0.3, inner: 1.1, peak: 1.5, reach: 3.2, alpha: 0.45 };
const VIGNETTE_STOPS = [
  [0, 0.85],
  [0.12, 0.45],
  [0.26, 0],
  [0.52, 0],
  [0.66, 0.7],
  [1, 0.8],
];

/** Whether a heard mark is a repeat of the echo, which the parts write with an `eco` tone. */
const isEchoed = h => typeof h.hit.tone === 'string' && h.hit.tone.endsWith('eco');

/** The manguebeat background. `angleOf(step)`: a step's angle on the wheel. */
export function createManguebeatPainter({ beatsPerBar, beatSeconds, stepsPerBar, angleOf }) {
  const flashes = new Set(); // when each bright bloom started (seconds of the show), for the flash limit's test
  const offWords = createWordFade();

  /** `heave`: how much further than at rest the mud and the mangrove reach (0 for none); the clear centre keeps its size. */
  function field(ctx, g, mud, heave) {
    const r = g.scopeRadius,
      reach = FIELD.reach * (1 + heave),
      gradient = ctx.createRadialGradient(g.centreX, g.centreY, 0, g.centreX, g.centreY, r * reach);
    gradient.addColorStop(0, alphaOf(MANGUE_PALETTE.ground, 0));
    gradient.addColorStop(FIELD.clear / reach, alphaOf(MANGUE_PALETTE.ground, 0));
    gradient.addColorStop((FIELD.mud * (1 + heave)) / reach, alphaOf(MANGUE_PALETTE.mud, FIELD.mudAlpha * mud));
    gradient.addColorStop((FIELD.mangrove * (1 + heave)) / reach, alphaOf(MANGUE_PALETTE.mangrove, FIELD.mangroveAlpha * mud));
    gradient.addColorStop(1, alphaOf(MANGUE_PALETTE.ground, 0));
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, g.width, g.height);
  }

  function grain(ctx, g, amount, beat) {
    const r = g.scopeRadius,
      count = Math.round(GRAIN.count * amount),
      seed = beat * SEED_STEP;
    for (let k = 0; k < count; k++) {
      const a = hash(seed + k) * TAU,
        reach = r * lerp(GRAIN.from, GRAIN.reach, Math.sqrt(hash(seed + k + SEED_STEP)));
      const size = lerp(GRAIN.size[0], GRAIN.size[1], hash(seed - k)) * g.dpr,
        pick = hash(seed + k * 2 + 1);
      ctx.fillStyle = pick < GRAIN.rust ? MANGUE_PALETTE.rust : GRAIN_COLOURS[Math.floor(pick * GRAIN_COLOURS.length)];
      ctx.globalAlpha = GRAIN.alpha;
      ctx.fillRect(g.centreX + Math.cos(a) * reach - size / 2, g.centreY + Math.sin(a) * reach - size / 2, size, size);
    }
    ctx.globalAlpha = 1;
  }

  /**
   * The tide: slow, uneven rings creeping out from the wheel at `flow`, `strength` of them showing;
   * each wave takes its own colour and bends by `bend` of its radius. While the dub's echo repeats,
   * `echo` of each wave shows again a little further out, as the delay repeats a stroke.
   */
  function tide(ctx, g, flow, strength, bend, echo) {
    for (let i = 0; i < TIDE.count; i++) {
      // the waves are spaced unevenly, and each has its own edge, colour and width, so the tide never
      // repeats itself as a regular pattern
      const turns = (i + hash(TIDE.seed - i) * TIDE.uneven) / TIDE.count + flow * TIDE.rate,
        way = turns % 1,
        wave = i + Math.floor(turns) * TIDE.count,
        seed = TIDE.seed + wave * SEED_STEP,
        spin = (flow * TIDE.spin + hash(seed)) * TAU,
        alpha = Math.min(TIDE.most, TIDE.alpha * strength * (1 + TIDE.outer * way)) * Math.min(1, way / TIDE.rise, (1 - way) / TIDE.fall);
      ctx.strokeStyle = TIDE_COLOURS[Math.floor(hash(seed + 1) * TIDE_COLOURS.length)];
      ctx.lineWidth = TIDE.width * (1 + TIDE.widen * way) * (1 + hash(seed + 2)) * g.dpr;
      for (const [further, shown] of [
        [0, 1],
        [TIDE.ghost, TIDE.ghostAlpha * echo],
      ]) {
        if (!shown) continue;
        const radius = g.scopeRadius * (TIDE.from + way * TIDE.reach + further);
        ctx.globalAlpha = alpha * shown;
        ctx.beginPath();
        for (let k = 0; k <= TIDE.points; k++) {
          const a = (k / TIDE.points) * TAU,
            // the bend grows with the way out, so the ring is born round at the wheel's edge
            rr = radius * (1 + (hash(seed + (k % TIDE.points)) - 1 / 2) * TIDE.jag + bend * way * Math.sin(TIDE.lobes * a + spin));
          if (k) ctx.lineTo(g.centreX + Math.cos(a) * rr, g.centreY + Math.sin(a) * rr);
          else ctx.moveTo(g.centreX + Math.cos(a) * rr, g.centreY + Math.sin(a) * rr);
        }
        ctx.stroke();
      }
    }
    ctx.globalAlpha = 1;
  }

  /**
   * The picture's echo: the frame before, laid over itself larger by `zoom`, turned by `turn` radians,
   * `keep` of it. Growing from the wheel's centre, it carries nothing into the clear field under the
   * wheel. The caller saves the context before and restores it after.
   */
  function repeat(ctx, g, zoom, turn, keep) {
    ctx.globalAlpha = keep;
    ctx.translate(g.centreX, g.centreY);
    ctx.rotate(turn);
    ctx.scale(zoom, zoom);
    ctx.translate(-g.centreX, -g.centreY);
    ctx.drawImage(ctx.canvas, 0, 0);
  }

  /** An iron ring thrown by one stroke: it steps outward, a jagged circle, heavier on an accent. */
  function ironRing(ctx, g, h, fury) {
    const progress = h.age / RING.life,
      travel = RING.travel;
    const steps = Math.floor(h.age / beatSeconds) + 1 - (1 - (h.age / beatSeconds - Math.floor(h.age / beatSeconds))) ** 2;
    const radius = g.scopeRadius * (RING.from + (travel * steps) / RING.stepsPerTravel),
      rust = h.hit.step === 0 && h.hit.velocity >= ACCENT;
    const seed = Math.round(h.at * stepsPerBar) * SEED_STEP,
      jag = RING.jag * (1 + fury);
    ctx.strokeStyle = rust ? MANGUE_PALETTE.rust : MANGUE_PALETTE.iron;
    ctx.globalAlpha = RING.alpha * (1 - progress) * Math.min(1, h.hit.velocity);
    ctx.lineWidth = (rust ? RING.rustWidth : RING.width) * g.dpr;
    ctx.beginPath();
    for (let k = 0; k <= RING.points; k++) {
      const a = (k / RING.points) * TAU,
        rr = radius * (1 + (hash(seed + (k % RING.points)) - 1 / 2) * jag);
      const x = g.centreX + Math.cos(a) * rr,
        y = g.centreY + Math.sin(a) * rr;
      if (k) ctx.lineTo(x, y);
      else ctx.moveTo(x, y);
    }
    ctx.stroke();
  }

  /** `swing(i)`: how far cable `i` hangs to one side right now, in wheel radii, beside its shake. */
  function cables(ctx, g, count, shake, swing) {
    const r = g.scopeRadius,
      whole = Math.ceil(count);
    ctx.strokeStyle = MANGUE_PALETTE.cable;
    ctx.lineWidth = CABLE.width * g.dpr;
    for (let i = 0; i < whole; i++) {
      const a = TOP + ((i + 1 / 2) / whole) * TAU,
        wobble = shake * CABLE.shake * Math.sin(i * SEED_STEP) + swing(i);
      const x0 = g.centreX + Math.cos(a) * r * CABLE.from,
        y0 = g.centreY + Math.sin(a) * r * CABLE.from;
      const x1 = g.centreX + Math.cos(a) * r * CABLE.reach,
        y1 = g.centreY + Math.sin(a) * r * CABLE.reach;
      // the cable sags downward under its weight
      const mx = (x0 + x1) / 2 + Math.cos(a + Math.PI / 2) * r * wobble,
        my = (y0 + y1) / 2 + r * CABLE.sag;
      ctx.globalAlpha = CABLE.alpha * Math.min(1, count - i);
      ctx.beginPath();
      ctx.moveTo(x0, y0);
      ctx.quadraticCurveTo(mx, my, x1, y1);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }

  function antenna(ctx, g, pulse) {
    const r = g.scopeRadius,
      top = g.centreY - r * (ANTENNA.from + ANTENNA.length + ANTENNA.grow * pulse);
    ctx.strokeStyle = MANGUE_PALETTE.signal;
    ctx.lineWidth = ANTENNA.width * g.dpr;
    ctx.beginPath();
    ctx.moveTo(g.centreX, g.centreY - r * ANTENNA.from);
    ctx.lineTo(g.centreX, top);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(g.centreX, top, r * ANTENNA.dish, Math.PI, TAU);
    ctx.stroke();
  }

  function echoRing(ctx, g, h) {
    const repeat = Math.max(1, Math.round(Math.log(h.hit.velocity) / Math.log(1 / 2))); // softer: further out
    ctx.strokeStyle = MANGUE_PALETTE.mangrove;
    ctx.globalAlpha = ECHO.alpha * (1 - h.age / ECHO.life);
    ctx.lineWidth = ECHO.width * g.dpr;
    ctx.beginPath();
    ctx.arc(g.centreX, g.centreY, g.scopeRadius * (ECHO.from + ECHO.step * repeat), 0, TAU);
    ctx.stroke();
  }

  function bloom(ctx, g, h) {
    const life = 1 - h.age / BLOOM.life,
      r = g.scopeRadius;
    flashes.add(h.at * beatsPerBar * beatSeconds);
    const gradient = ctx.createRadialGradient(g.centreX, g.centreY, 0, g.centreX, g.centreY, r * BLOOM.reach);
    gradient.addColorStop(0, alphaOf(MANGUE_PALETTE.signal, 0));
    gradient.addColorStop(BLOOM.inner / BLOOM.reach, alphaOf(MANGUE_PALETTE.signal, 0));
    gradient.addColorStop(BLOOM.peak / BLOOM.reach, alphaOf(MANGUE_PALETTE.signal, (BLOOM.alpha * life).toFixed(ALPHA_DIGITS)));
    gradient.addColorStop(1, alphaOf(MANGUE_PALETTE.signal, 0));
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, g.width, g.height);
  }

  /** `frame`: the canvas geometry plus { position, params, recent, fresh } (src/background.js). */
  function draw(ctx, frame) {
    const g = frame,
      { position, params, recent } = frame;
    const look = key => lerp(params.from[key], params.to[key], params.mix);
    const energy = frame.energy ?? 0,
      flow = frame.flow ?? 0,
      beat = position * beatsPerBar;
    // the lines and the grain stay off the title and the readout: the cables ran through the
    // readout's rows (#87); the antenna is the one exception (docs/answered-suspicions.md)
    const clearOfWords = shapes => offWords(ctx, g, shapes);
    // how fresh the newest repeat of the echo is: each repeat the delay plays, softer as it is, and
    // each note of the clean guitar, which always plays into the echo, renews it
    let echo = 0;
    for (const h of recent) if (isEchoed(h) || h.voice === 'eco') echo = Math.max(echo, Math.exp(-h.age / FEEDBACK.decay));
    if (!frame.fresh) {
      const step = frame.step ?? FEEDBACK.frame,
        grow = FEEDBACK.zoom * lerp(FEEDBACK.calm, 1, energy) + FEEDBACK.echoZoom * echo;
      clearOfWords(() =>
        repeat(ctx, g, 1 + grow * step, FEEDBACK.turn * step * Math.sin(flow * FEEDBACK.sway * TAU), lerp(FEEDBACK.keep, FEEDBACK.echoKeep, echo)),
      );
    }
    ctx.fillStyle = alphaOf(MANGUE_PALETTE.ground, frame.fresh ? 1 : TRAIL_ALPHA);
    ctx.fillRect(0, 0, g.width, g.height);
    field(ctx, g, look('mud'), HEAVE.reach * energy * (1 - (beat - Math.floor(beat))) ** HEAVE.settle);
    let shake = 0,
      pulse = 0;
    for (const h of recent) {
      if (h.voice === 'guitarra') shake = Math.max(shake, h.hit.velocity * Math.exp(-h.age / CABLE.decay));
      if (h.voice === 'sampler') pulse = Math.max(pulse, Math.exp(-h.age / ANTENNA.decay));
    }
    const swing = CABLE.swing * (CABLE.calm + (1 - CABLE.calm) * energy);
    clearOfWords(() => {
      tide(ctx, g, flow, lerp(TIDE.bare, 1, look('mud')) * lerp(TIDE.calm, 1, energy), TIDE.bend * energy + TIDE.echoBend * echo, echo);
      grain(ctx, g, look('grain'), Math.floor(beat));
      cables(ctx, g, look('cables'), shake, i => swing * Math.sin((flow * CABLE.swings + hash(i)) * TAU));
    });
    antenna(ctx, g, pulse);
    clearOfWords(() => strokes(ctx, g, recent, look));
  }

  /** What the hits throw: the echo's rings, the iron rings, the guitar's bloom and the crab's sparks. */
  function strokes(ctx, g, recent, look) {
    const fury = look('fury');
    for (const h of recent) {
      const echoed = isEchoed(h);
      if (echoed && h.age < ECHO.life) echoRing(ctx, g, h);
      else if (!echoed && h.voice === 'main' && h.age < RING.life) ironRing(ctx, g, h, fury);
      else if (!echoed && h.voice === 'guitarra' && h.hit.step === 0 && h.hit.velocity >= ACCENT && h.age < BLOOM.life && look('flash') > 0) bloom(ctx, g, h);
    }
    ctx.globalAlpha = 1;
    // the crab's orange: a spark at the hit's angle for each accent of the main hand
    ctx.fillStyle = MANGUE_PALETTE.crab;
    for (const h of recent)
      if (h.voice === 'main' && h.hit.velocity >= ACCENT && h.age < ECHO.life) {
        const a = angleOf((h.at % 1) * stepsPerBar);
        ctx.globalAlpha = 1 - h.age / ECHO.life;
        ctx.beginPath();
        ctx.arc(g.centreX + Math.cos(a) * g.scopeRadius * RING.from, g.centreY + Math.sin(a) * g.scopeRadius * RING.from, RING.rustWidth * g.dpr, 0, TAU);
        ctx.fill();
      }
    ctx.globalAlpha = 1;
  }

  /** Darken top and bottom, where the title and the lanes sit, in the mud's own dark. */
  function vignette(ctx, g) {
    const gradient = ctx.createLinearGradient(0, 0, 0, g.height);
    for (const [stop, alpha] of VIGNETTE_STOPS) gradient.addColorStop(stop, alphaOf(MANGUE_PALETTE.ground, alpha));
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, g.width, g.height);
  }
  return {
    draw,
    vignette,
    /** The start times of the bright blooms drawn so far (seconds of the show). */
    flashTimes: () => [...flashes].sort((a, b) => a - b),
  };
}
