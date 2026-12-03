// The bregafunk's synthesizers, rendered in the page (`sounds.synth`): the 808 «grave», the keyboard
// stab and the riser. The genre makes these in a DAW, so they ARE its instruments. Its drum machine
// plays recorded hits (#88: the synthesized bumbo, lata and palma sounded like MIDI to the owner), and
// the flute, the horns, the hats and the atabaques are recorded takes too.
// Every sound is a pure function of its parameters and a seeded noise: no clock, no Math.random.
// Each instrument has several variants, so the studio's round robin never repeats one hit unchanged.
// Design notes and what the reference recordings showed: docs/rhythms/bregafunk.md, Sounds.
const TAU = 2 * Math.PI;
const SEMITONES = 12;
const A4 = { midi: 69, hz: 440 };
const hzOf = midi => A4.hz * 2 ** ((midi - A4.midi) / SEMITONES);
const FADE_SECONDS = 0.008; // every sound ends on a short fade, never on a step
const LCG = { multiplier: 1664525, increment: 1013904223, range: 2 ** 31 }; // Numerical Recipes' generator

/** A seeded white noise source: values in [−1, 1). */
function noiseOf(seed) {
  let state = seed >>> 0;
  return () => {
    state = (Math.imul(state, LCG.multiplier) + LCG.increment) >>> 0;
    return state / LCG.range - 1;
  };
}
/** The coefficient of a one-pole low-pass at `hz`. */
const poleOf = (hz, rate) => 1 - Math.exp((-TAU * hz) / rate);
const softClip = (x, drive) => Math.tanh(drive * x) / Math.tanh(drive);

/** `seconds` of sound from `sampleAt(time, index)`, peak-normalised to `peak`, with a fade at the end. */
function render(rate, seconds, peak, sampleAt) {
  const out = new Float32Array(Math.round(seconds * rate)),
    fade = Math.round(FADE_SECONDS * rate);
  let max = 0;
  for (let i = 0; i < out.length; i++) {
    out[i] = sampleAt(i / rate, i);
    max = Math.max(max, Math.abs(out[i]));
  }
  for (let i = 0; i < out.length; i++) out[i] *= (peak / (max || 1)) * Math.min(1, (out.length - 1 - i) / fade);
  return out;
}

// ---------- grave: the 808 bass, a sine with its octave, driven so its harmonics sit at 80 to 300 Hz ----------
// `octave`: level of the second harmonic beside the fundamental (the references' bass is strongest
// there, so it is over 1: the weight sits at 110 Hz, not under 60, #88); `drive`: the saturation; `blip`: how sharp the attack starts, falling in `blipSeconds`.
const BASSES = [
  { octave: 1.5, third: 0.2, drive: 1.3, blip: 1.2 },
  { octave: 1.6, third: 0.18, drive: 1.2, blip: 1 },
];
const BASS = { seconds: 1.3, peak: 0.9, blipSeconds: 0.018, attack: 0.004, decay: 1.1, third: 3 };
export const BASS_ROOTS = [31, 33, 34, 38, 40, 41, 45]; // G1 to A2: every root the bass line plays, and its octave slide
function bass(spec, midi, rate) {
  const hz = hzOf(midi);
  let phase = 0;
  return render(rate, BASS.seconds, BASS.peak, time => {
    phase += (TAU * hz * (1 + spec.blip * Math.exp(-time / BASS.blipSeconds))) / rate;
    const body = Math.sin(phase) + spec.octave * Math.sin(2 * phase) + spec.third * Math.sin(BASS.third * phase);
    return softClip((body / (1 + spec.octave + spec.third)) * Math.min(1, time / BASS.attack) * Math.exp(-time / BASS.decay), spec.drive);
  });
}

// ---------- teclado: the off-beat stab, three detuned sawtooths through a filter that closes fast ----------
const STABS = [
  { cents: [-9, 0, 8], open: 7000, closed: 1100, close: 0.07, decay: 0.16, seed: 41 },
  { cents: [-7, 0, 11], open: 6200, closed: 950, close: 0.08, decay: 0.17, seed: 42 },
];
const STAB = { seconds: 0.5, peak: 0.85, attack: 0.002, cents: 1200, sub: 0.15, drive: 1.6 };
export const STAB_ROOTS = [64, 67, 69, 70, 71, 74, 76, 77, 79, 81, 82]; // E4 to A#5: every chord tone the stab plays
/** One band-limited sawtooth sample at `phase` (0 to 1) advancing `step` per sample (polyBLEP). */
function saw(phase, step) {
  let value = 2 * phase - 1;
  if (phase < step) value += (phase / step - 1) ** 2;
  else if (phase > 1 - step) value -= ((phase - 1) / step + 1) ** 2;
  return value;
}
function stab(spec, midi, rate) {
  const steps = spec.cents.map(cents => (hzOf(midi) * 2 ** (cents / STAB.cents)) / rate),
    phases = spec.cents.map((_cents, i) => noiseOf(spec.seed + midi + i)() / 2 + 1 / 2); // free-running oscillators
  let sub = 0,
    first = 0,
    second = 0;
  return render(rate, STAB.seconds, STAB.peak, time => {
    let saws = 0;
    for (let k = 0; k < phases.length; k++) {
      phases[k] = (phases[k] + steps[k]) % 1;
      saws += saw(phases[k], steps[k]);
    }
    sub += (TAU * hzOf(midi)) / 2 / rate; // a sine an octave below, for the body
    const pole = poleOf(spec.closed + (spec.open - spec.closed) * Math.exp(-time / spec.close), rate);
    first += pole * (saws / phases.length + STAB.sub * Math.sin(sub) - first);
    second += pole * (first - second);
    return softClip(second * Math.min(1, time / STAB.attack) * Math.exp(-time / spec.decay), STAB.drive);
  });
}

// ---------- subida: the riser before the drop, noise through a band that climbs ----------
const RISER = { fromHz: 350, toHz: 7000, resonance: 0.35, peak: 0.7, seed: 51, curve: 2 };
function riser(seconds, rate) {
  const noise = noiseOf(RISER.seed);
  let low = 0,
    band = 0;
  return render(rate, seconds, RISER.peak, time => {
    const along = time / seconds,
      f = 2 * Math.sin((Math.PI * RISER.fromHz * (RISER.toHz / RISER.fromHz) ** along) / rate); // a state-variable filter
    low += f * band;
    band += f * (noise() - low - RISER.resonance * band);
    return band * along ** RISER.curve;
  });
}

const pitched = (prefix, specs, roots, make) =>
  Object.fromEntries(roots.flatMap(midi => specs.map((spec, i) => [`${prefix}-${midi}-${i + 1}`, rate => make(spec, midi, rate)])));
const RISER_NAME = 'bf-subida';

/** The synthesized sounds of the show, name → render(sampleRate); `riserSeconds`: the riser's length. */
export const synthOf = riserSeconds => ({
  ...pitched('bf-grave', BASSES, BASS_ROOTS, bass),
  ...pitched('bf-stab', STABS, STAB_ROOTS, stab),
  [RISER_NAME]: rate => riser(riserSeconds, rate),
});

const pitchedTakes = (prefix, specs, roots) => roots.flatMap(root => specs.map((_spec, i) => ({ file: `${prefix}-${root}-${i + 1}`, root })));
/** The studio takes of each synthesized instrument (src/studio.js): one per variant, and per root when pitched. */
export const SYNTH_TAKES = {
  grave: pitchedTakes('bf-grave', BASSES, BASS_ROOTS),
  stab: pitchedTakes('bf-stab', STABS, STAB_ROOTS),
  riser: [{ file: RISER_NAME }],
};
