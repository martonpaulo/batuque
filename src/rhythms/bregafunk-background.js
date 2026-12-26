// The bregafunk background: a night party around the wheel. Everything comes out of the wheel and
// stays circular: a dark purple bloom on the bumbo (the sub-bass felt, not flashed), lime rays thrown
// from the lata like the LEDs of a paredão, rings that sway like hips on alternate beats, and gold only on
// the drop's horns. The party is never still (#63): the rings lean further the busier the music is
// and turn slowly on the energy clock, and the paredão's small LEDs run outward from the wheel all
// the time, more rows of them and faster as the beat fills. Bright emissions are limited to 3 per
// second (WCAG 2.3.1); an LED is a dot a few pixels wide that travels, never a change of the picture.
// Every viewer sees the same motion (#78).
// Palette and reasons: docs/rhythms/bregafunk.md.
import { alphaOf } from '../theme.js';
import { hash, lerp } from '../util.js';
import { createWordFade } from '../word-fade.js';

export const PALETTE = {
  ground: '#0d0612', // the night
  purple: '#c32ee1', // the parties' neon purple: the bumbo and the swaying rings
  violet: '#8457ff', // the grave, under the bumbo
  lime: '#c6f432', // the paredão LEDs: the lata
  tin: '#d4dbe0', // the metal of the chimbais
  aqua: '#3fe0d0', // the palma: the turquoise of the LED strips
  ivory: '#f1e6cf', // the keys
  orange: '#ff7a3d', // the flute hook: a phone screen lit in the dark
  gold: '#ffd23f', // the drop: the horns
  leather: '#c4875a', // the atabaque of the Rio tamborzão
};

const BEATS_PER_BAR = 4;
export const BEATS_PER_LEAN = 2; // the hips lean on alternate beats at 170, the wheel and the rings alike
const TAU = Math.PI * 2;
const MIN_FLASH_GAP = 0.34; // seconds between bright emissions: under 3 per second
const TRAIL_SECONDS = 0.14; // how fast the frame before fades into the night
// reach in wheel radii; under the wheel the bloom keeps only `under` of its strength, so the bumbo's
// purple keeps 3:1 against it (WCAG 1.4.11); it reaches the stage's farthest corner at least, and keeps
// `far` of its strength there, so the whole room breathes with the bass as a baile's speakers move it (#86)
// `voices`: how far each low voice lights it; the grave, which plays most steps of its scenes, half
// as far as the bumbo, so the bumbo still kicks it over the grave's hum.
const BLOOM = { voices: { bumbo: 1, grave: 0.5 }, decay: 0.4, reach: 3.4, alpha: 0.5, under: 0.3, far: 1, inner: '#4a0a5c' };
// `band`: the rays are drawn only this far over and under the wheel's centre, the band between the
// title and the readout: a ray thrown up or down ran through both (#77)
const RAYS = { count: 4, life: 0.45, from: 1.15, length: 0.9, travel: 2.6, width: 3, band: 1.2 }; // in wheel radii and CSS px
// The rings lean from `calm` of `sway` of their radius in
// silence to `full` of it at full energy, and each turns `turn` turns in a second of the energy
// clock, the outer ones slower (`lag` less for each ring out). `more`: the rings between them that
// join one by one as the energy rises, so a full beat fills the floor; every ring is
// drawn from `thin` of its width and strength in silence to `bold` of them at full energy.
const RINGS = {
  radii: [1.3, 1.65, 2.05],
  more: [1.48, 1.85, 2.3, 2.55],
  thin: 0.6,
  bold: 1.8,
  sway: 0.12,
  calm: 0.5,
  full: 1.5,
  turn: 0.05,
  lag: 0.3,
  width: 1.2,
  alpha: 0.28,
};
// The paredão's LEDs: `rows` lines of `perRow` dots running outward from the wheel's edge over
// `reach` wheel radii in 1 / `rate` seconds of the energy clock; `few` of the rows are lit in
// silence and all at full energy. Sizes in CSS px.
const LEDS = { rows: 10, perRow: 5, few: 0.4, from: 1.16, reach: 1.7, rate: 0.22, size: 3, alpha: 0.7, seed: 947 };
const LED_COLOURS = [PALETTE.purple, PALETTE.aqua, PALETTE.violet];
// The baile's moving lights (#86): `count` beams in silence and `more` besides at full energy,
// each a soft cone `width` radians wide from the wheel's edge (`from`, in wheel radii) out past the
// stage's corners. They sweep on the energy clock, `turn` turns a second, neighbours the other way,
// so they cross like a club's moving heads, and they brighten with the bass's bloom: in silence a
// beam keeps `1 - pump` of its `alpha`. A beam is light that travels and swells, never a flash.
// `behind`: how strongly they show behind the title and the readout, whole between the bass's strokes
// and none at its peak, where the bloom lights the words' ground by itself: the words keep their contrast
// and still stand in the room, not on a dark panel (#115). It is a share of what the trail fades in the
// frame, so a screen of 120 frames a second gathers no more light on the words than one of 30.
const LIGHTS = { count: 5, more: 4, width: 0.6, from: 1.15, turn: 0.14, alpha: 0.3, pump: 0.5, far: 0.6, behind: 0.4 };
const LIGHT_COLOURS = [PALETTE.purple, PALETTE.aqua, PALETTE.violet, PALETTE.lime];
const LIGHT_EDGE = [1, 2 / 3, 1 / 3]; // the cones each beam is drawn from, as shares of its width: soft at the sides
// The darkening at the top and the bottom, where the title and the lanes sit ([stop, alpha of the
// night], top to bottom): the engine's, lighter at the bottom, so the baile's lights and the bass
// reach the floor under the lanes (#86); the lanes keep their own dark rows.
const VIGNETTE_STOPS = [
  [0, 0.85],
  [0.12, 0.45],
  [0.26, 0],
  [0.6, 0],
  [0.75, 0.5],
  [1, 0.7],
];
const GOLD_RING = { life: 0.6, from: RAYS.from, travel: 2.2, width: 3 }; // born just outside the wheel, like the rays
const SPARK = { life: 0.3, radius: 1.25, size: 2 };
const WORDS_AWAY = 0.6; // wheel radii over which the shapes thin out beside, over and under the words: a short fade there drew the panel's outline (#115)
const angleAt = bar => (bar % 1) * TAU - Math.PI / 2; // where a hit sits on the wheel

export function createBregafunkBackground() {
  const offWords = createWordFade({ away: WORDS_AWAY });
  let emissions = [], // { kind, born, angle }
    lastFlash = -Infinity,
    lastTime = -Infinity,
    bloom = 0;
  const flashes = []; // when each bright emission started, for the flash limit's test
  const seen = new Set();

  /** New hits since the last frame become emissions, bright ones no closer than MIN_FLASH_GAP. */
  function collect(recent, time, sceneId) {
    for (const h of recent) {
      const key = `${h.voice}@${h.at}`;
      if (seen.has(key)) continue;
      seen.add(key);
      const born = time - h.age;
      if (BLOOM.voices[h.voice]) bloom = Math.max(bloom, BLOOM.voices[h.voice] * h.hit.velocity);
      const bright = h.voice === 'lata' || h.voice === 'metais';
      if (bright && born - lastFlash < MIN_FLASH_GAP && born !== lastFlash) continue;
      if (bright) {
        lastFlash = born;
        flashes.push(born);
      }
      if (h.voice === 'lata') emissions.push({ kind: 'rays', born, angle: angleAt(h.at) });
      else if (h.voice === 'metais') emissions.push({ kind: 'gold', born });
      else if (h.voice === 'tamborzao') emissions.push({ kind: 'leather', born });
      else if (h.voice === 'chimbal' && sceneId === 'parada') emissions.push({ kind: 'spark', born, angle: angleAt(h.at) });
    }
    if (seen.size > recent.length * 2) for (const key of [...seen].slice(0, seen.size - recent.length)) seen.delete(key);
  }

  /** The LEDs lit at `flow`: `amount` of the rows (0 to 1 of the whole set). */
  function leds(ctx, { centreX: cx, centreY: cy, scopeRadius: r, dpr }, flow, amount) {
    const lit = LEDS.rows * lerp(LEDS.few, 1, amount),
      size = LEDS.size * dpr;
    for (let row = 0; row < Math.ceil(lit); row++) {
      const a = ((row + hash(LEDS.seed + row)) / LEDS.rows) * TAU;
      ctx.fillStyle = LED_COLOURS[row % LED_COLOURS.length];
      for (let k = 0; k < LEDS.perRow; k++) {
        const way = (k / LEDS.perRow + hash(LEDS.seed - row) + flow * LEDS.rate) % 1,
          reach = r * (LEDS.from + LEDS.reach * way);
        ctx.globalAlpha = LEDS.alpha * Math.sin(Math.PI * way) * Math.min(1, lit - row);
        ctx.fillRect(cx + Math.cos(a) * reach - size / 2, cy + Math.sin(a) * reach - size / 2, size, size);
      }
    }
    ctx.globalAlpha = 1;
  }

  function lights(ctx, { width, height, centreX: cx, centreY: cy, scopeRadius: r }, flow, energy) {
    const reach = Math.hypot(width, height),
      shown = LIGHTS.count + LIGHTS.more * energy,
      pumped = 1 - LIGHTS.pump + LIGHTS.pump * Math.min(1, bloom);
    for (let k = 0; k < Math.ceil(shown); k++) {
      const way = k % 2 ? -1 : 1,
        centre = (k / (LIGHTS.count + LIGHTS.more) + way * flow * LIGHTS.turn) * TAU;
      const beam = ctx.createRadialGradient(cx, cy, r * LIGHTS.from, cx, cy, reach),
        colour = LIGHT_COLOURS[k % LIGHT_COLOURS.length],
        alpha = (LIGHTS.alpha * pumped * Math.min(1, shown - k)) / LIGHT_EDGE.length;
      beam.addColorStop(0, alphaOf(colour, alpha));
      beam.addColorStop(1, alphaOf(colour, alpha * LIGHTS.far));
      ctx.fillStyle = beam;
      for (const share of LIGHT_EDGE) {
        const half = (LIGHTS.width * share) / 2;
        ctx.beginPath();
        ctx.arc(cx, cy, reach, centre - half, centre + half);
        ctx.arc(cx, cy, r * LIGHTS.from, centre + half, centre - half, true);
        ctx.closePath();
        ctx.fill();
      }
    }
  }

  /** A ring's half-width on one axis for a lean: wider without limit, narrower by RINGS.sway at most, so no ring crosses the wheel's numbers. */
  const across = lean => Math.max(1 - RINGS.sway, 1 + lean);

  function draw(ctx, frame) {
    const { width, height, centreX: cx, centreY: cy, scopeRadius: r, params, recent, time, step, fresh } = frame;
    const faded = fresh ? 1 : 1 - Math.exp(-step / TRAIL_SECONDS);
    ctx.globalAlpha = faded;
    ctx.fillStyle = PALETTE.ground;
    ctx.fillRect(0, 0, width, height);
    ctx.globalAlpha = 1;
    // a jump back on the clock (a tool that draws an earlier position): what was born after it is
    // forgotten, or a ring would be drawn before its birth, with a negative radius
    if (time < lastTime) {
      emissions = [];
      seen.clear();
      lastFlash = -Infinity;
      bloom = 0;
    }
    lastTime = time;
    collect(recent, time, params.sceneId);
    bloom *= Math.exp(-step / BLOOM.decay);

    // the bumbo and the grave: a large dark bloom, felt rather than flashed
    if (bloom > 0) {
      const reach = Math.max(r * BLOOM.reach, Math.hypot(Math.max(cx, width - cx), Math.max(cy, height - cy))),
        glow = ctx.createRadialGradient(cx, cy, 0, cx, cy, reach);
      glow.addColorStop(0, alphaOf(BLOOM.inner, BLOOM.alpha * BLOOM.under * bloom));
      glow.addColorStop(r / reach, alphaOf(BLOOM.inner, BLOOM.alpha * BLOOM.under * bloom));
      glow.addColorStop((r * RAYS.from) / reach, alphaOf(BLOOM.inner, BLOOM.alpha * bloom));
      glow.addColorStop(1, alphaOf(BLOOM.inner, BLOOM.alpha * BLOOM.far * bloom));
      ctx.fillStyle = glow;
      ctx.fillRect(0, 0, width, height);
    }

    const energy = frame.energy ?? 0,
      flow = frame.flow ?? 0;
    offWords(ctx, frame, () => lights(ctx, frame, flow, energy), LIGHTS.behind * faded * (1 - Math.min(1, bloom)) ** 2);
    offWords(ctx, frame, () => shapes(ctx, frame, flow, energy));
    emissions = emissions.filter(e => time - e.born < Math.max(RAYS.life, GOLD_RING.life));
  }

  /** What stays off the title and the readout whole: a ray thrown at 45° ended in the title's first letter (#87). */
  function shapes(ctx, frame, flow, energy) {
    const { centreX: cx, centreY: cy, scopeRadius: r, dpr, position, params, time } = frame;
    // the hips: rings that lean wide over beats 1 and 2 and tall over 3 and 4
    const lean = Math.sin((Math.PI * position * BEATS_PER_BAR) / BEATS_PER_LEAN) * RINGS.sway * lerp(RINGS.calm, RINGS.full, energy),
      drop = params.sceneId === 'drop';
    const weight = lerp(RINGS.thin, RINGS.bold, energy);
    ctx.lineWidth = RINGS.width * weight * dpr;
    RINGS.radii.forEach((radius, i) => {
      const last = i === RINGS.radii.length - 1;
      ctx.strokeStyle = alphaOf(drop && last ? PALETTE.gold : PALETTE.purple, Math.min(1, RINGS.alpha * weight));
      ctx.beginPath();
      ctx.ellipse(cx, cy, r * radius * across(lean), r * radius * across(-lean), flow * RINGS.turn * (1 - RINGS.lag * i) * TAU, 0, TAU);
      ctx.stroke();
    });
    // the floor fills: one more ring for each step of the energy, the newest fading in
    ctx.strokeStyle = alphaOf(PALETTE.violet, Math.min(1, RINGS.alpha * weight));
    RINGS.more.forEach((radius, i) => {
      const shown = Math.min(1, energy * RINGS.more.length - i);
      if (shown <= 0) return;
      ctx.globalAlpha = shown;
      ctx.beginPath();
      ctx.ellipse(cx, cy, r * radius * across(-lean), r * radius * across(lean), -flow * RINGS.turn * TAU, 0, TAU);
      ctx.stroke();
    });
    ctx.globalAlpha = 1;
    leds(ctx, frame, flow, energy);

    ctx.globalCompositeOperation = 'lighter';
    for (const e of emissions) {
      const age = time - e.born;
      if (e.kind === 'rays') {
        const life = 1 - age / RAYS.life;
        if (life <= 0) continue;
        ctx.strokeStyle = alphaOf(PALETTE.lime, life);
        ctx.lineWidth = RAYS.width * dpr;
        const from = r * (RAYS.from + (1 - life) * RAYS.travel);
        ctx.save();
        ctx.beginPath();
        ctx.rect(0, cy - r * RAYS.band, ctx.canvas.width, 2 * r * RAYS.band);
        ctx.clip();
        for (let k = 0; k < RAYS.count; k++) {
          const a = e.angle + (k / RAYS.count) * TAU;
          ctx.beginPath();
          ctx.moveTo(cx + Math.cos(a) * from, cy + Math.sin(a) * from);
          ctx.lineTo(cx + Math.cos(a) * (from + r * RAYS.length), cy + Math.sin(a) * (from + r * RAYS.length));
          ctx.stroke();
        }
        ctx.restore();
      } else if (e.kind === 'gold' || e.kind === 'leather') {
        const life = 1 - age / GOLD_RING.life;
        if (life <= 0) continue;
        ctx.strokeStyle = alphaOf(e.kind === 'gold' ? PALETTE.gold : PALETTE.leather, life);
        ctx.lineWidth = GOLD_RING.width * dpr;
        ctx.beginPath();
        ctx.arc(cx, cy, r * (GOLD_RING.from + (1 - life) * GOLD_RING.travel), 0, TAU);
        ctx.stroke();
      } else {
        const life = 1 - age / SPARK.life;
        if (life <= 0) continue;
        ctx.fillStyle = alphaOf(PALETTE.tin, life);
        ctx.beginPath();
        ctx.arc(cx + Math.cos(e.angle) * r * SPARK.radius, cy + Math.sin(e.angle) * r * SPARK.radius, SPARK.size * dpr, 0, TAU);
        ctx.fill();
      }
    }
  }

  /** Darken the top and the bottom in the night's own colour. */
  function vignette(ctx, g) {
    const gradient = ctx.createLinearGradient(0, 0, 0, g.height);
    for (const [stop, alpha] of VIGNETTE_STOPS) gradient.addColorStop(stop, alphaOf(PALETTE.ground, alpha));
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, g.width, g.height);
  }
  return {
    draw,
    vignette,
    /** The start times of the bright emissions drawn so far (seconds of the background's clock). */
    flashTimes: () => flashes,
  };
}
