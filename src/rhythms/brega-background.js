// The brega background: a bar at night under one cold light. Everything comes out of the wheel and
// stays circular: a desaturated blue halo that breathes once every two bars, thin rings that contract
// slowly towards the wheel on each beat (heartbreak pulls inward), rose petals that leave the wheel on
// each new chord and fall away, and, on a phrase accent only, one soft rose bloom outward. The bar
// is never still (#63): motes of dust fall slowly through the cold light on the energy clock, more
// of them as the band fills, the halo breathes deeper with the music's energy, and the rings never
// vanish, only fade in the quiet scenes. Late at night in the bar (#85): the warm lights of the room,
// out of focus, drift out from the wheel to the stage's edges on the energy clock and swell on each
// bar's new chord; their blur breathes with the four-bar phrase and clears as the band thins (the
// breque); and the whole room, lights and dust, sways round the wheel once a bar, the xacumbum's
// two-step, as a slightly drunk listener sees it, wider as the band fills.
// Palette (docs/research/colour-and-visuals.md, § 5, brega): desaturated blue and muted rose on a
// dark ground; the slow, sad pole of Palmer et al. 2013. Motion is smooth and long-trailed.
// Safety (WCAG 2.3.1): the only bright change is the bloom, at most once per four bars; the lights
// glide and swell slowly; nothing is drawn under the wheel but the ground, so the wheel's dots keep
// their contrast. Everything but the trail is a function of the show position, the same for every
// viewer (#78).
import { hash, lerp } from '../util.js';

export const BREGA_PALETTE = {
  ground: '#0a0b18', // the bar at night
  blue: '#2b3566', // the cold light
  wine: '#8c3b5a', // the rose's dark petals
  rose: '#c98ba0', // muted rose
  light: '#d8d4e8', // the pale light of the spot
  amber: '#d6ad7c', // the bar's warm lamps: the horns' low amber on the wheel
};
const HEX = /^#(..)(..)(..)$/;
const ALPHA_DIGITS = 3;
/** `rgba()` of a palette colour. */
const alphaOf = (hex, alpha) =>
  `rgba(${HEX.exec(hex)
    .slice(1)
    .map(pair => parseInt(pair, 16))
    .join(',')},${Math.max(0, alpha).toFixed(ALPHA_DIGITS)})`;
const TAU = Math.PI * 2;

const TRAIL_SECONDS = 0.9; // long trails: the frame before fades slowly into the night
// The halo, in wheel radii: dark under the wheel, brightest just outside it, gone by `reach`.
// It breathes `breath` of its reach in silence and `deep` times that at full energy.
const HALO = { inside: 1, peak: 1.35, reach: 3.2, alpha: 0.42, breathBars: 2, breath: 0.07, deep: 2.4 };
// Rings born far out that contract towards the wheel over `beats`, one each beat.
// A scene never shows less than `least` of them, and they show `calm` of their strength in silence.
const RINGS = { from: 2.7, to: 1.12, beats: 2, alpha: 0.3, width: 1.5, least: 0.45, calm: 0.6 };
// Motes of dust in the cold light: each appears beside the wheel and, in 1 / `rate` seconds of the
// energy clock, falls `fall` wheel radii while it drifts `out`, further out than down, so none falls
// back across the wheel; `few` of them hang in silence and all at full energy. Sizes in wheel radii.
const MOTES = {
  count: 36,
  few: 0.45,
  from: 1.16,
  spread: 1.1,
  out: 0.7,
  fall: 0.55,
  rate: 0.11,
  rates: 0.8,
  size: 0.008,
  sizes: 0.012,
  alpha: 0.5,
  draws: 4,
  seed: 877,
};
// The sway: the room turns round the wheel by up to `angle` radians, one way in the first half of
// each bar and back in the second, `calm` of it in silence and all of it at full energy.
const SWAY = { angle: 0.13, calm: 0.35 };
// The bar's lights, out of focus: each appears at `from` wheel radii and, in about 1 / `rate` seconds
// of the energy clock, drifts towards a point of the stage and `past` its edge, growing, fading in
// over the first `fadeIn` of the way and out over the last `fadeOut`; `few` of them glow in silence
// and all at full energy, `dim` as bright in the dimmest scene. A light's disc is `size` (plus up to
// `sizes`) of its distance from the wheel, wider by `blur` at the height of the phrase's breath,
// which the energy scales, so the lights come into focus when the band thins (the breque). On each
// bar's chord they swell by `swell` in `attack` seconds, then fade through the bar. Many small
// lights move more of the picture than a few large ones, which overlap. They are slow moving
// glows, not flashes: `node lab/motion.mjs brega` counts at most two flashes a second in a cell.
const LIGHTS = {
  count: 220,
  few: 0.45,
  from: 1.3,
  past: 0.25,
  fadeIn: 0.15,
  fadeOut: 0.1,
  rate: 0.1,
  rates: 0.6,
  size: 0.08,
  sizes: 0.08,
  blur: 0.4,
  phraseBars: 4,
  gap: 0.06,
  alpha: 0.35,
  dim: 0.5,
  swell: 0.5,
  attack: 0.08,
  seed: 409,
  draws: 5,
  colours: ['amber', 'amber', 'rose', 'light'],
};
// A light's disc: drawn `size` pixels wide in `levels` steps of blur; its light holds `shoulder` of its
// middle out to `sharp` of its radius in focus, `soft` of it at the most blur.
const SPRITE = { size: 64, levels: 4, sharp: 0.5, soft: 0.15, shoulder: 0.8 };
// Petals: born on the wheel's edge on a new chord, drifting out and falling, fading over `bars`. They
// drift out faster than they fall, so none falls back across the wheel.
const PETALS = { from: 1.18, out: 0.22, fall: 0.14, bars: 3, size: [0.045, 0.085], alpha: 0.42, spin: 0.6, fadeIn: 0.25 };
// The bloom: one soft rose ring outward on a phrase accent.
const BLOOM = { from: 1.15, reach: 2.4, seconds: 1.3, alpha: 0.32, width: 2.5 };
const SEED = { angle: 131, size: 137, colour: 139, spin: 149 };
const VIGNETTE_STOPS = [
  [0, 0.85],
  [0.12, 0.45],
  [0.26, 0],
  [0.52, 0],
  [0.66, 0.74],
  [1, 0.9],
];

/**
 * The background of the brega show. `petalBars(bar)`: how many petals a bar's chord releases (0 for
 * none); `accentBars`: the bars whose downbeat blooms; `barSeconds`: one bar's length.
 */
export function createBregaPainter({ beatsPerBar, barSeconds, petalBars, accentBars }) {
  const accents = [...accentBars].sort((a, b) => a - b);

  function halo(ctx, g, position, glow, energy) {
    const r = g.scopeRadius,
      breath = HALO.breath * lerp(1, HALO.deep, energy) * Math.sin((TAU * position) / HALO.breathBars),
      reach = r * HALO.reach * (1 + breath);
    const gradient = ctx.createRadialGradient(g.centreX, g.centreY, 0, g.centreX, g.centreY, reach);
    gradient.addColorStop(0, alphaOf(BREGA_PALETTE.blue, 0));
    gradient.addColorStop((r * HALO.inside) / reach, alphaOf(BREGA_PALETTE.blue, 0));
    gradient.addColorStop((r * HALO.peak) / reach, alphaOf(BREGA_PALETTE.blue, HALO.alpha * glow));
    gradient.addColorStop(1, alphaOf(BREGA_PALETTE.blue, 0));
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, g.width, g.height);
  }

  function rings(ctx, g, position, strength) {
    if (strength <= 0) return;
    const beats = position * beatsPerBar;
    ctx.lineWidth = RINGS.width * g.dpr;
    for (let k = 0; k < RINGS.beats; k++) {
      const phase = (beats - Math.floor(beats) + k) / RINGS.beats;
      const eased = 1 - (1 - phase) ** 2; // fast out of the beat, settling on the wheel
      ctx.strokeStyle = alphaOf(BREGA_PALETTE.light, RINGS.alpha * strength * Math.sin(Math.PI * phase));
      ctx.beginPath();
      ctx.arc(g.centreX, g.centreY, g.scopeRadius * lerp(RINGS.from, RINGS.to, eased), 0, TAU);
      ctx.stroke();
    }
  }

  /** The room's turn round the wheel at `position`, in radians: once a bar, wider with `energy`. */
  const swayAt = (position, energy) => SWAY.angle * lerp(SWAY.calm, 1, energy) * Math.sin(TAU * position);

  /** How far out of focus the lights are at `position` (0 sharp to 1): the phrase's breath, scaled by `energy`. */
  const blurAt = (position, energy) => (energy * (1 - Math.cos((TAU * position) / LIGHTS.phraseBars))) / 2;

  /** How far the stage's edge is from the wheel's centre at `angle`, in wheel radii. */
  const edgeOf = (g, angle) => {
    const dx = Math.cos(angle),
      dy = Math.sin(angle),
      across = dx > 0 ? (g.width - g.centreX) / dx : dx < 0 ? -g.centreX / dx : Infinity,
      down = dy > 0 ? (g.height - g.centreY) / dy : dy < 0 ? -g.centreY / dy : Infinity;
    return Math.min(across, down) / g.scopeRadius;
  };

  /** How much each bar's chord swells the lights at `position`: 1 at its height, `attack` seconds in, fading through the bar. */
  function swellAt(position) {
    const inBar = position - Math.floor(position);
    return (1 - inBar) ** 2 * Math.min(1, (inBar * barSeconds) / LIGHTS.attack);
  }

  /** A light's soft disc in `colour` and `blur`, as a gradient centred on `x`, `y` (`radius` is its stop 1). */
  function discGradient(ctx, colour, blur, x, y, radius) {
    const gradient = ctx.createRadialGradient(x, y, 0, x, y, radius);
    gradient.addColorStop(0, alphaOf(colour, 1));
    gradient.addColorStop(lerp(SPRITE.sharp, SPRITE.soft, blur), alphaOf(colour, SPRITE.shoulder));
    gradient.addColorStop(1, alphaOf(colour, 0));
    return gradient;
  }

  const sprites = new Map();
  /**
   * One light's disc at `alpha`: a sprite drawn once per colour and blur step and reused, as a gradient
   * per light and frame triples the frame's time. shortcut: with no OffscreenCanvas (Node's tests) the
   * same disc is filled with its own gradient; drop it once the tests have a canvas.
   */
  function disc(ctx, colour, blur, x, y, radius, alpha) {
    const level = Math.round(blur * SPRITE.levels) / SPRITE.levels;
    ctx.globalAlpha = alpha;
    if (typeof OffscreenCanvas !== 'function') {
      ctx.fillStyle = discGradient(ctx, colour, level, x, y, radius);
      ctx.beginPath();
      ctx.ellipse(x, y, radius, radius, 0, 0, TAU);
      ctx.fill();
      return;
    }
    const key = `${colour}${level}`;
    if (!sprites.has(key)) {
      const canvas = new OffscreenCanvas(SPRITE.size, SPRITE.size),
        sprite = canvas.getContext('2d'),
        half = SPRITE.size / 2;
      sprite.fillStyle = discGradient(sprite, colour, level, half, half, half);
      sprite.fillRect(0, 0, SPRITE.size, SPRITE.size);
      sprites.set(key, canvas);
    }
    ctx.drawImage(sprites.get(key), x - radius, y - radius, 2 * radius, 2 * radius);
  }

  /** The bar's warm lights at `flow`, turned by `sway`: `amount` of them (0 to 1), as bright as `glow`, `blur` out of focus, swelling by `swelling`. */
  function lights(ctx, g, flow, sway, amount, glow, blur, swelling) {
    const r = g.scopeRadius,
      shown = LIGHTS.count * lerp(LIGHTS.few, 1, amount),
      swell = 1 + LIGHTS.swell * swelling;
    for (let i = 0; i < Math.ceil(shown); i++) {
      const seed = LIGHTS.seed + i * LIGHTS.draws,
        turns = hash(seed) + flow * LIGHTS.rate * (1 + LIGHTS.rates * hash(seed + 1)),
        way = turns % 1,
        // each pass heads for a new point anywhere on the stage, so the lights fill its long reaches too
        place = seed + 2 + Math.floor(turns) * LIGHTS.seed,
        angle = Math.atan2(hash(place + 1) * g.height - g.centreY, hash(place) * g.width - g.centreX) + sway,
        out = lerp(LIGHTS.from, edgeOf(g, angle) * (1 + LIGHTS.past), way),
        size = out * (LIGHTS.size + LIGHTS.sizes * hash(seed + LIGHTS.draws - 2)) * (1 + LIGHTS.blur * blur),
        // a disc never reaches under the wheel
        distance = Math.max(out, 1 + LIGHTS.gap + size),
        x = g.centreX + Math.cos(angle) * r * distance,
        y = g.centreY + Math.sin(angle) * r * distance,
        alpha = LIGHTS.alpha * lerp(LIGHTS.dim, 1, glow) * swell * Math.min(1, way / LIGHTS.fadeIn, (1 - way) / LIGHTS.fadeOut) * Math.min(1, shown - i),
        colour = BREGA_PALETTE[LIGHTS.colours[Math.floor(hash(seed + LIGHTS.draws - 1) * LIGHTS.colours.length)]];
      if (alpha <= 0) continue;
      disc(ctx, colour, blur, x, y, size * r, Math.min(1, alpha));
    }
    ctx.globalAlpha = 1;
  }

  /** The motes in the light at `flow`, turned by `sway`: `amount` of them (0 to 1 of the whole set). */
  function motes(ctx, g, flow, sway, amount) {
    const r = g.scopeRadius,
      hanging = MOTES.count * lerp(MOTES.few, 1, amount);
    ctx.fillStyle = BREGA_PALETTE.light;
    for (let i = 0; i < Math.ceil(hanging); i++) {
      const seed = MOTES.seed + i * MOTES.draws,
        turns = hash(seed) + flow * MOTES.rate * (1 + MOTES.rates * hash(seed + 1)),
        way = turns % 1,
        // each fall starts at a new place round the wheel
        place = seed + 2 + Math.floor(turns) * MOTES.seed,
        angle = hash(place) * TAU + sway,
        from = MOTES.from + MOTES.spread * hash(place + 1),
        size = r * (MOTES.size + MOTES.sizes * hash(seed + MOTES.draws - 1));
      ctx.globalAlpha = MOTES.alpha * Math.sin(Math.PI * way) * Math.min(1, hanging - i);
      ctx.beginPath();
      ctx.ellipse(
        g.centreX + Math.cos(angle) * r * (from + MOTES.out * way),
        g.centreY + Math.sin(angle) * r * (from + MOTES.out * way) + r * MOTES.fall * way,
        size,
        size,
        0,
        0,
        TAU,
      );
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  function petals(ctx, g, position) {
    const r = g.scopeRadius;
    for (let bar = Math.floor(position) - PETALS.bars; bar <= Math.floor(position); bar++) {
      const count = bar >= 0 ? petalBars(bar) : 0,
        age = (position - bar) * barSeconds,
        life = 1 - (position - bar) / PETALS.bars;
      if (!count || age < 0 || life <= 0) continue;
      const travel = age;
      for (let i = 0; i < count; i++) {
        const seed = bar * count + i,
          angle = hash(seed * SEED.angle) * TAU,
          size = r * lerp(PETALS.size[0], PETALS.size[1], hash(seed * SEED.size));
        const x = g.centreX + Math.cos(angle) * r * (PETALS.from + PETALS.out * travel),
          y = g.centreY + Math.sin(angle) * r * (PETALS.from + PETALS.out * travel) + r * PETALS.fall * travel;
        ctx.fillStyle = alphaOf(
          hash(seed * SEED.colour) < 1 / 2 ? BREGA_PALETTE.rose : BREGA_PALETTE.wine,
          PETALS.alpha * life * Math.min(1, age / PETALS.fadeIn),
        );
        ctx.beginPath();
        ctx.ellipse(x, y, size, size / 2, angle + travel * PETALS.spin * (hash(seed * SEED.spin) - 1 / 2) * TAU, 0, TAU);
        ctx.fill();
      }
    }
  }

  /** The accent bars whose bloom is still visible at `position`, with its age in seconds. */
  const bloomsAt = position => accents.map(bar => ({ bar, age: (position - bar) * barSeconds })).filter(b => b.age >= 0 && b.age < BLOOM.seconds);

  function blooms(ctx, g, position) {
    ctx.lineWidth = BLOOM.width * g.dpr;
    for (const { age } of bloomsAt(position)) {
      const progress = age / BLOOM.seconds;
      ctx.strokeStyle = alphaOf(BREGA_PALETTE.rose, BLOOM.alpha * (1 - progress) ** 2);
      ctx.beginPath();
      ctx.arc(g.centreX, g.centreY, g.scopeRadius * lerp(BLOOM.from, BLOOM.reach, Math.sqrt(progress)), 0, TAU);
      ctx.stroke();
    }
  }

  /** `frame`: the canvas geometry plus { position, params, step, fresh } (src/background.js). */
  function draw(ctx, frame) {
    const { position, params } = frame;
    const look = key => lerp(params.from[key], params.to[key], params.mix);
    ctx.save();
    ctx.globalAlpha = frame.fresh ? 1 : 1 - Math.exp(-frame.step / TRAIL_SECONDS);
    ctx.fillStyle = BREGA_PALETTE.ground;
    ctx.fillRect(0, 0, frame.width, frame.height);
    ctx.globalAlpha = 1;
    const energy = frame.energy ?? 0;
    const flow = frame.flow ?? 0,
      sway = swayAt(position, energy);
    const glow = look('glow'),
      swell = swellAt(position);
    halo(ctx, frame, position, glow, energy);
    lights(ctx, frame, flow, sway, energy, glow, blurAt(position, energy), swell);
    rings(ctx, frame, position, Math.max(RINGS.least, look('rings')) * lerp(RINGS.calm, 1, energy));
    motes(ctx, frame, flow, sway, energy);
    petals(ctx, frame, position);
    blooms(ctx, frame, position);
    ctx.restore();
  }

  /** Darken top and bottom, where the title and the lanes sit, in the brega's own ground colour. */
  function vignette(ctx, g) {
    const gradient = ctx.createLinearGradient(0, 0, 0, g.height);
    for (const [stop, alpha] of VIGNETTE_STOPS) gradient.addColorStop(stop, alphaOf(BREGA_PALETTE.ground, alpha));
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, g.width, g.height);
  }

  return {
    draw,
    vignette,
    /** When each bright change (a bloom) starts, in seconds of the show: for the flash limit's test. */
    flashTimes: () => accents.map(bar => bar * barSeconds),
  };
}
