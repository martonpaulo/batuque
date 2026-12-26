// Frevo: everything the engine plays and shows that belongs to this rhythm. An instrumental frevo in
// the lyrical, minor-key vein of a frevo de bloco, at the pace of a frevo de rua, played by a frevo
// orchestra: surdo, caixa and pandeiro, the tuba on the bass, the palhetas (saxofones and clarinete)
// and the metais (trompetes and trombones). The orchestra enters whole on the pick-up, and its
// opening gesture is the fanfare that returns. 2/4 at one tempo, an 8-step wheel, one bar per turn.
// Positions are sixteenths of the bar (0–7). The melodies are original to this project; choices and
// sources are in docs/frevo.md.
import { label, notation, row, stat, stats } from '../readout-markup.js';
import { rollReadout } from '../roll.js';
import { fgAlpha } from '../theme.js';
import { createFrevoPainter, FREVO_PALETTE } from './frevo-background.js';
import { createFrevoGraphics, FREVO_GRAPHICS } from './frevo-graphics.js';
import { sceneStarts, straightMeter } from './meter.js';
import { recordedChoices, studioSounds, takes } from './studio-kit.js';

const BPM = 144; // the middle of the four references' tempos (docs/frevo.md, Round two)
const BEATS_PER_BAR = 2;
const STEPS_PER_BEAT = 4;
const STEPS_PER_BAR = BEATS_PER_BAR * STEPS_PER_BEAT;
const BAR_SECONDS = (60 / BPM) * BEATS_PER_BAR;
const STEP_SECONDS = BAR_SECONDS / STEPS_PER_BAR;
const STEPS = [...Array(STEPS_PER_BAR).keys()];
const LAST_EIGHTH = STEPS_PER_BAR - 2; // the step an anticipation and the tuba's approach note land on
const EIGHTH = STEPS_PER_BEAT / 2;

// Velocities.
const ACCENT = 1;
const PLAIN = 0.82;
const SOFT = 0.55;
const GHOST = 0.45;

// Material colours inside the frevo palette: brass in golds from bright to deep, the reeds in
// greens, the rest in the flag colours, the caixa's chrome near white. Each one keeps at least 3:1
// on the wheel's face.
const COLOR = {
  surdo: '#f04a40', // the palette's red, lifted: its name reads at 4.5:1 on the frevo's ground
  tarol: '#e6ecff', // chrome
  pandeiro: '#5b93ff', // the palette's blue, lifted to read on the dark wheel
  tuba: '#d98a2b', // deep brass
  trombone: '#ffad33', // brass
  trompete: FREVO_PALETTE.yellow, // bright brass
  sax: FREVO_PALETTE.green,
  clarinete: '#9fe8c0', // the reeds' green, lighter: the clarinete sings above the saxofones
};

// ring/size: where and how big the voice sits on the wheel. The roles the views read: boom (shakes
// the background), spark (a spark at the hit's angle). No voice swings: frevo pushes through
// anticipations, not swing, and no measured swing exists (docs/frevo.md).
const VOICES = {
  surdo: { instrument: 'surdo', ring: 99, size: 5.6, swing: null, color: COLOR.surdo, boom: 1 },
  tarol: { instrument: 'tarol', ring: 91, size: 3, swing: null, color: COLOR.tarol },
  pandeiro: { instrument: 'pandeiro', ring: 83, size: 3, swing: null, color: COLOR.pandeiro },
  tuba: { instrument: 'tuba', ring: 75, size: 4.6, swing: null, color: COLOR.tuba, boom: 0.5 },
  trombone: { instrument: 'trombone', ring: 67, size: 3.6, swing: null, color: COLOR.trombone },
  trompete: { instrument: 'trompete', ring: 59, size: 3.4, swing: null, color: COLOR.trompete, spark: true },
  sax: { instrument: 'sax', ring: 51, size: 3, swing: null, color: COLOR.sax },
  clarinete: { instrument: 'clarinete', ring: 43, size: 2.6, swing: null, color: COLOR.clarinete },
};
// The order also seeds the per-hit variation of the sound: keep it stable.
const VOICE_ORDER = Object.keys(VOICES);
const RHYTHM_SECTION = ['surdo', 'tarol', 'pandeiro'];
const BASE = [...RHYTHM_SECTION, 'tuba'];
const PALHETAS = ['sax', 'clarinete'];
const METAIS = ['trombone', 'trompete'];
const MELODIC = [...METAIS, ...PALHETAS];

// ---------- notes ----------
const PITCH_CLASS = { c: 0, d: 2, e: 4, f: 5, g: 7, a: 9, b: 11 };
const ACCIDENTAL = { b: -1, s: 1, '': 0 };
const OCTAVE_SEMITONES = 12;
const NOTE_NAME = /^([a-g])(b|s)?(\d)$/; // a letter, a flat or a sharp, an octave
const MIDI_OCTAVE_OFFSET = 1;
/** MIDI number of a note name such as 'bb5', 'fs4' or 'c6'. */
export function midiOf(name) {
  const [, letter, accidental, octave] = name.match(NOTE_NAME);
  return PITCH_CLASS[letter] + ACCIDENTAL[accidental || ''] + OCTAVE_SEMITONES * (Number(octave) + MIDI_OCTAVE_OFFSET);
}
const NAMES = ['c', 'cs', 'd', 'eb', 'e', 'f', 'fs', 'g', 'gs', 'a', 'bb', 'b'];
const noteName = midi => `${NAMES[midi % OCTAVE_SEMITONES]}${Math.floor(midi / OCTAVE_SEMITONES) - MIDI_OCTAVE_OFFSET}`;
const pitchClass = midi => midi % OCTAVE_SEMITONES;
const classesOf = text => text.split(' ').map(name => PITCH_CLASS[name[0]] + ACCIDENTAL[name.slice(1)]);

/**
 * A line as written, bar by bar: eight tokens a bar, one per sixteenth. '.' rests; a note name
 * starts a note; '-' holds the note before it (also over the bar line); '!' after a name accents
 * the note and '^' makes it staccato. Returns the notes, each with its bar, step and length in steps.
 */
function parseLine(firstBar, bars) {
  const notes = [];
  let held = null;
  bars.forEach((text, i) => {
    const tokens = text.trim().split(/\s+/);
    if (tokens.length !== STEPS_PER_BAR) throw new Error(`frevo: a bar of ${tokens.length} tokens: ${text}`);
    tokens.forEach((token, step) => {
      if (token === '-') {
        if (!held || held.staccato) throw new Error(`frevo: nothing to hold in ${text}`);
        held.steps += 1;
        return;
      }
      held = null;
      if (token === '.') return;
      const note = token.replace(/[!^]/g, '');
      held = { bar: firstBar + i, step, note, midi: midiOf(note), steps: 1, accent: token.includes('!'), staccato: token.includes('^') };
      notes.push(held);
    });
  });
  return notes;
}

// ---------- harmony ----------
// G minor, and its relative major (B♭) in the second part. Each chord: what the tuba plays (root,
// third, fifth), its tones and the scale a passing note is harmonised in, and the two notes the
// trombones mark under the tune (pad).
const chord = (symbol, [root, third, fifth], tones, scale, pad) => ({
  symbol,
  root,
  third,
  fifth,
  tones: classesOf(tones),
  scale: classesOf(scale),
  pad: pad.map(midiOf),
});
const CHORDS = {
  Gm: chord('Gm', ['g2', 'bb2', 'd2'], 'g bb d', 'g a bb c d eb f', ['bb3', 'd4']),
  D7: chord('D7', ['d2', 'fs2', 'a2'], 'd fs a c', 'd eb fs g a bb c', ['c4', 'fs4']),
  G7: chord('G7', ['g2', 'b2', 'd3'], 'g b d f', 'g ab b c d eb f', ['b3', 'f4']),
  Cm: chord('Cm', ['c2', 'eb2', 'g2'], 'c eb g', 'c d eb f g a bb', ['c4', 'eb4']),
  A7: chord('A7', ['a2', 'cs3', 'e3'], 'a cs e g', 'a bb cs d e f g', ['cs4', 'g4']),
  Bb: chord('B♭', ['bb1', 'd2', 'f2'], 'bb d f', 'bb c d eb f g a', ['bb3', 'd4']),
  Bb7: chord('B♭7', ['bb1', 'd2', 'ab2'], 'bb d f ab', 'bb c d eb f g ab', ['bb3', 'd4']),
  F7: chord('F7', ['f2', 'a2', 'c3'], 'f a c eb', 'f g a bb c d eb', ['c4', 'eb4']),
  Eb: chord('E♭', ['eb2', 'g2', 'bb2'], 'eb g bb', 'eb f g a bb c d', ['g3', 'bb3']),
};
const MINOR_THIRD = 3;
const SIXTH = 9; // the widest gap between a tune note and the part under it
const SCALE_THIRD = 2; // scale steps
/**
 * The note a second player sings under `midi`: under a chord tone, the next chord tone at least a
 * minor third below; under a passing note, the scale's third below.
 */
function partBelow(midi, harmony) {
  if (harmony.tones.includes(pitchClass(midi))) {
    for (let below = midi - MINOR_THIRD; below >= midi - SIXTH; below--) if (harmony.tones.includes(pitchClass(below))) return below;
  }
  const degree = harmony.scale.indexOf(pitchClass(midi));
  if (degree < 0) return midi - MINOR_THIRD;
  const under = harmony.scale[(degree - SCALE_THIRD + harmony.scale.length) % harmony.scale.length];
  return midi - ((pitchClass(midi) - under + OCTAVE_SEMITONES) % OCTAVE_SEMITONES);
}

// ---------- the tune ----------
// Part A, 16 bars in G minor: two-bar gestures, a sung note and then a long one (the metais answer
// under it); bars 3 and 4 repeat 1 and 2 a step lower; the note of bar 8 arrives on the last
// eighth of bar 7 (the bambeando); bars 9 to 12 climb to the top over G7 and Cm (the Alto da Sé,
// on the IV degree); a cadence through A7 and D7 closes it. Its last note ends in the sixteenth
// bar, where the pick-up of what comes next sounds.
const REST = '. . . . . . . .';
const HOLD = '- - - - - - - -'; // the note of the bar before, through the whole bar
const PICKUP_A = '. . . . d4 - g4 a4';
const PICKUP_A_HIGH = '. . . . d5 - g4 a4'; // the trompetes' pick-up: they have no take near d4, so its first note is an octave up
const PART_A = [
  'bb4 - - - a4 - g4 -',
  'd5 - - - - - c5 bb4',
  'a4 - - - g4 - fs4 -',
  'a4 - - - - . fs4 a4',
  'c5 - - - bb4 - a4 -',
  'eb5 - - - - - d5 c5',
  'bb4 - - a4 - - g4 -',
  '- - - - . g4 b4 d5',
  'f5 - - - eb5 - d5 -',
  'd5 - b4 - - - c5 d5',
  'eb5 - - - d5 - c5 -',
  'g4 - - - - . c5 eb5',
  'd5 - - c5 - - bb4 -',
  'a4 - cs5 e5 d5 - c5 a4',
  'g4 - - - - - - -',
];
const A_CHORDS = ['Gm', 'Gm', 'D7', 'D7', 'D7', 'D7', 'Gm', 'Gm', 'G7', 'G7', 'Cm', 'Cm', 'Gm', 'A7|D7', 'Gm'];
const ALTO_DA_SE = { from: 9, to: 12 }; // bars 9 to 12 of each part
// The fanfare, the tune a listener hums: the pick-up and the first two bars of the first part. In
// these bars of a scene that opens with it, the whole orchestra plays it in unison and octaves.
const FANFARE_BARS = [0, 1, 2];
const TAIL = '- - - - . . . .'; // a part's last note ends in the bar after it
const TAIL_TO_A = '- - - . d4 - g4 a4'; // and the pick-up of the first part follows it
const PICKUP_B = '. . . . f4 - bb4 c5';
const TAIL_TO_B = '- - - . f4 - bb4 c5';
// Part B, 16 bars in B♭ major: the same breath, in the 3 + 3 + 2 of the caixa; the top note (G) on
// the IV chord (E♭) in bars 9 and 10.
const PART_B = [
  'd5 - - f5 - - d5 -',
  'bb4 - - - - . bb4 c5',
  'd5 - - eb5 - - c5 -',
  'a4 - - - - . a4 bb4',
  'c5 - - eb5 - - c5 -',
  'a4 - - c5 - - f5 -',
  'd5 - - - - - - -',
  '- - - . bb4 - d5 f5',
  'g5 - - - - - f5 eb5',
  'f5 - - eb5 - - bb4 -',
  'd5 - - - - . bb4 d5',
  'f5 - - d5 - - b4 -',
  'c5 - - eb5 - - g5 -',
  'f5 - - eb5 - c5 a4 -',
  'bb4 - - - - - - -',
];
const B_CHORDS = ['Bb', 'Bb', 'F7', 'F7', 'F7', 'F7', 'Bb', 'Bb7', 'Eb', 'Eb', 'Bb', 'G7', 'Cm', 'F7', 'Bb'];
// The repeat of part B: the saxofones run in sixteenths where the tune held a long note (bars 2, 4
// and 11), climb the scale through the whole of bar 8 and reach their highest note of the show, a
// B♭, in the Alto da Sé. The run stays under the A flat: from there up the saxofones have one held
// take, which the top note plays. Every other bar is the tune as it was.
const PART_B_RUNS = [
  PART_B[0],
  'bb4 - - f4 g4 a4 bb4 c5',
  PART_B[2],
  'a4 - - eb4 f4 g4 a4 bb4',
  PART_B[4],
  PART_B[5],
  'd5 - - - - - - -',
  'bb4 c5 d5 eb5 f5 g5 f5 g5',
  'bb5 - - - - - g5 eb5',
  PART_B[9],
  'd5 - - - bb4 c5 d5 eb5',
  PART_B[11],
  PART_B[12],
  PART_B[13],
  PART_B[14],
];
const RUNS_ALONE = [1, 3, 10]; // the bars of the repeat where the saxofones run and the metais leave them the room
// The metais answer under the tune's long notes, staccato and syncopated, each answer ending on an
// accented held note.
const ANSWERS_A = [
  REST,
  '. . bb4^ d5^ . g5! - .',
  REST,
  '. . a4^ c5^ . fs5! - .',
  REST,
  '. . c5^ . fs5^ a5! - .',
  REST,
  '. d5^ g5^ . bb5! - . .',
  REST,
  '. . . d5^ f5^ g5! - .',
  REST,
  '. . eb5^ g5^ . c6! - .',
  REST,
  'e5^! . . . fs5^! . . .',
  '. . d5^ g5^ . bb5! - .',
];
const ANSWERS_B = [
  REST,
  '. . d5^ f5^ . bb5! - .',
  REST,
  '. . c5^ eb5^ . a5! - .',
  REST,
  REST,
  '. . bb4^ d5^ f5^ bb5! - .',
  '. . . . bb4 - d5 f5',
  'g5! - - - - - f5 eb5', // the Alto da Sé: the trompetes join the tune
  'f5 - - eb5 - - bb4 -',
  '. . f5^ . bb5! - . .',
  REST,
  REST,
  'a5^! . . a5^! . . . .',
  '. . d5^ f5^ . bb5! - .',
];
const ANSWERS_B_RUNS = ANSWERS_B.map((bar, i) => (RUNS_ALONE.includes(i) ? REST : bar));
const ATTACKS = 'fs5^! . . a5^! . . c6! -'; // the metais call the orchestra back: three attacks in 3 + 3 + 2, on the dominant
const STOP = { palhetas: 'eb5^! . . . . . . .', metais: 'fs5^! . . . . . . .' }; // the fotografia's chord: the tune's next note, caught on the dominant
const LAST_CHORD = { palhetas: 'bb4! - - - - - - -', metais: 'bb5! - - - - - - -' }; // the final chord: the fanfare's first note, held

// ---------- the show script ----------
// The form the owner approved for round two (docs/frevo.md, Music): the orchestra is whole from the
// pick-up, and each scene brings one trait of the rhythm forward. A scene opens on its pick-up bar,
// the last bar of the phrase before it, so a jump to a scene hears its pick-up. Each scene: id,
// bars, kinds (its bars that are not plain, by bar), lanes (rows under the wheel), named (the centre
// names its tópica), pad (the trombones mark the harmony where the trompetes rest), tutti (the bars
// where the trombones play the tune an octave under the palhetas), the chords per bar ('A7|D7': a
// chord per beat), each melodic voice's line, one text per bar of the scene (a voice with no line
// rests), and how the scene is entered (`leadIn`, src/show.js).
// A bar's kind, and the mode the engine reads for it (the centre's cue, the background's pose):
// entry (the caixa's roll into its rufo, and the band in on beat 2 under the pick-up), roll (the
// caixa alone, swelling), cut (everyone on 1, then silence) and ring (nothing new: the chord of the
// bar before rings).
const BAR_KINDS = { normal: 'normal', entry: 'roll', roll: 'roll', cut: 'cut', ring: 'cut' };
const rests = bars => Array(bars).fill(REST);
const palhetas = line => ({ sax: line, clarinete: line });
const SCENE_LIST = [
  {
    id: 'entrada',
    bars: 16,
    kinds: { 0: 'entry' },
    lanes: ['sax', 'trompete', 'tarol', 'surdo'],
    tutti: FANFARE_BARS,
    chords: ['D7', ...A_CHORDS],
    lines: { ...palhetas([PICKUP_A, ...PART_A]), trompete: [PICKUP_A_HIGH, ...PART_A] },
  },
  {
    id: 'la-e-ca',
    bars: 16,
    leadIn: 'ringOver',
    lanes: ['sax', 'trompete', 'trombone'],
    named: true,
    pad: true,
    chords: ['Gm|D7', ...A_CHORDS],
    lines: { ...palhetas([TAIL_TO_A, ...PART_A]), trompete: [REST, ...ANSWERS_A] },
  },
  {
    id: 'base',
    bars: 8,
    leadIn: 'ringOver',
    lanes: BASE,
    pad: true,
    chords: ['Gm', 'Gm', 'Gm', 'D7', 'D7', 'Gm', 'Gm', 'D7'],
    // the tune rests; in the last bar the metais call the orchestra back
    lines: { ...palhetas([TAIL, ...rests(7)]), trompete: [...rests(7), ATTACKS] },
  },
  {
    id: 'fotografia',
    bars: 8,
    leadIn: 'fill',
    kinds: { 6: 'cut', 7: 'roll' },
    lanes: ['sax', 'trompete', 'tarol', 'surdo'],
    named: true,
    tutti: FANFARE_BARS,
    chords: ['D7', ...A_CHORDS.slice(0, 5), 'D7', 'D7'],
    // the tune's first phrase by everyone, cut on the first note of its sixth bar
    lines: {
      ...palhetas([PICKUP_A, ...PART_A.slice(0, 5), STOP.palhetas, REST]),
      trompete: [PICKUP_A_HIGH, ...PART_A.slice(0, 5), STOP.metais, REST],
    },
  },
  {
    id: 'segunda',
    bars: 16,
    leadIn: 'fill',
    kinds: { 0: 'entry' },
    lanes: ['sax', 'trompete', 'tuba'],
    pad: true,
    chords: ['F7', ...B_CHORDS],
    lines: { ...palhetas([PICKUP_B, ...PART_B]), trompete: [REST, ...ANSWERS_B] },
  },
  {
    id: 'repeticao',
    bars: 16,
    leadIn: 'ringOver',
    lanes: ['sax', 'clarinete', 'trompete'],
    pad: true,
    chords: ['Bb|F7', ...B_CHORDS],
    // the saxofones run; the clarinete keeps the tune under them
    lines: { sax: [TAIL_TO_B, ...PART_B_RUNS], clarinete: [TAIL_TO_B, ...PART_B], trompete: [REST, ...ANSWERS_B_RUNS] },
  },
  {
    id: 'final',
    bars: 20,
    leadIn: 'ringOver',
    kinds: { 16: 'roll', 17: 'entry', 18: 'cut', 19: 'ring' },
    lanes: ['sax', 'trompete', 'tarol', 'surdo'],
    isEnd: true,
    tutti: [...FANFARE_BARS, 17],
    chords: ['Bb|D7', ...A_CHORDS, 'Gm', 'D7', 'Gm', 'Gm'],
    // the first part with everyone, then the caixa's roll, the pick-up once more and the chord
    lines: {
      ...palhetas([TAIL_TO_A, ...PART_A, REST, PICKUP_A, LAST_CHORD.palhetas, HOLD]),
      trompete: [PICKUP_A_HIGH, ...PART_A, REST, PICKUP_A_HIGH, LAST_CHORD.metais, HOLD],
    },
  },
];
const { starts: SCENE_STARTS, total: TOTAL_BARS } = sceneStarts(SCENE_LIST);
for (const scene of SCENE_LIST) {
  scene.mode = bar => BAR_KINDS[scene.kinds?.[bar] || 'normal'];
  if (scene.named) scene.pattern = scene.id; // a named scene's centre shows its tópica: the scene's own name
}
const sceneOfBar = bar => SCENE_LIST.findLastIndex((_, i) => SCENE_STARTS[i] <= bar);
/** The kind of an absolute bar; plain outside the show. */
const kindAt = bar => SCENE_LIST[sceneOfBar(bar)]?.kinds?.[bar - SCENE_STARTS[sceneOfBar(bar)]] || 'normal';
const rolls = bar => kindAt(bar) === 'roll' || kindAt(bar) === 'entry';

/** The chord at a step of an absolute bar. */
function chordAt(bar, step) {
  const scene = SCENE_LIST[sceneOfBar(bar)],
    symbols = scene?.chords?.[bar - SCENE_STARTS[sceneOfBar(bar)]];
  if (!symbols) return null;
  const halves = symbols.split('|');
  return CHORDS[halves[Math.min(halves.length - 1, Math.floor(step / STEPS_PER_BEAT))]];
}

// ---------- sound: the recordings ----------
// Samples, each at the pitch its name says (sounds/frevo-*.wav, CREDITS.md). A note plays a sample
// recorded near it, retuned by its playback rate (never more than two semitones). `curta`: a
// staccato note as it was played; `longa`: a held note, cut where the written note ends.
const SAMPLE_NOTES = {
  trompete: ['f4', 'g4', 'bb4', 'd5', 'f5', 'a5', 'c6'],
  'trompete-longo': ['bb4', 'd5', 'f5', 'a5', 'c6'],
  trombone: ['f3', 'bb3', 'd4', 'f4'],
  'trombone-longo': ['f3', 'c4', 'eb4', 'f4'],
  tuba: ['bb1', 'eb2', 'f2', 'bb2', 'd3', 'f3'],
  sax: ['c4', 'd4', 'e4', 'fs4', 'gs4', 'bb4', 'c5', 'd5', 'e5', 'f5'],
  'sax-longo': ['gs3', 'bb3', 'c4', 'd4', 'e4', 'fs4', 'gs4', 'bb4', 'c5', 'd5', 'e5', 'fs5', 'gs5'],
  clarinete: ['d4', 'f4', 'bb4', 'd5', 'f5'],
};
export const MAX_RETUNE = 2; // semitones
export const MAX_BORROW = 4; // semitones: how far a section's second player reaches for a take the first did not just play (the studio's own default zone)
/** The sample of `set` nearest to a note, and the playback rate that tunes it. */
export function nearestSample(set, note) {
  const midi = midiOf(note);
  const best = SAMPLE_NOTES[set].reduce((a, b) => (Math.abs(midiOf(b) - midi) < Math.abs(midiOf(a) - midi) ? b : a));
  return [`frevo-${set}-${best}`, 2 ** ((midi - midiOf(best)) / OCTAVE_SEMITONES), midi - midiOf(best)];
}
const reaches = (set, midi) => SAMPLE_NOTES[set].some(note => Math.abs(midiOf(note) - midi) <= MAX_RETUNE);
// The sets each horn plays its two kinds of note from, and how many parts it plays. The trompetes
// play their staccato notes in two parts (in unison where the part under a note is below their
// takes) and hold as one (few held takes), over the trombones.
// The saxofones sing in unison, two players on two takes (one player above the F where their takes
// end), and the clarinete sings the second part under them (`second`): two saxofones in close thirds,
// held, sound like a sanfona (docs/frevo.md, Sound).
const HORNS = {
  trompete: { curta: 'trompete', longa: 'trompete-longo', parts: 2, held: 1 },
  trombone: { curta: 'trombone', longa: 'trombone-longo', parts: 1 },
  sax: { curta: 'sax', longa: 'sax-longo', parts: 2, unison: true },
  clarinete: { curta: 'clarinete', longa: 'clarinete', parts: 1, second: true },
};
const LONG_STEPS = EIGHTH; // a note this long, or longer, is a held take cut to its length

// ---------- the lines ----------
// Every written note of every melodic voice, by absolute bar. A voice's line is read through the
// whole show, so a note is held over a scene's first bar line as over any other. The trombones'
// line is derived: the tune an octave under the palhetas in a tutti bar, the part under the
// trompetes elsewhere, and the chord's marks under the tune where a scene says so.
const LINES = Object.fromEntries(MELODIC.map(voice => [voice, new Map()]));
const addNote = (voice, note) => LINES[voice].set(note.bar, [...(LINES[voice].get(note.bar) || []), note]);
for (const voice of MELODIC) {
  const bars = SCENE_LIST.flatMap(scene => {
    const line = scene.lines[voice] || rests(scene.bars);
    if (line.length !== scene.bars) throw new Error(`frevo: ${scene.id} writes ${line.length} bars for ${voice}, of ${scene.bars}`);
    return line;
  });
  for (const note of parseLine(0, bars)) addNote(voice, note);
}
const TROMBONE_RANGE = [midiOf('eb3'), midiOf('g4')];
const COMPING = [3, LAST_EIGHTH]; // under the tune the trombones mark the caixa's second and third accents (3 + 3 + 2), softly
/** Whether the trombones have a take for a written note at this pitch, inside their range. */
function tromboneFits(note, midi) {
  const [low, high] = TROMBONE_RANGE;
  return midi >= low && midi <= high && reaches(note.steps >= LONG_STEPS && !note.staccato ? 'trombone-longo' : 'trombone', midi);
}
/**
 * The trombones' note under a trompete note: the third part of the chord under it (the trompetes
 * play the first two), an octave lower, kept inside the recorded range.
 */
function tromboneUnder(note, harmony) {
  const [low] = TROMBONE_RANGE;
  let midi = partBelow(partBelow(note.midi, harmony), harmony) - OCTAVE_SEMITONES;
  for (let tries = 0; tries < OCTAVE_SEMITONES && !tromboneFits(note, midi); tries++) midi = midi < low ? midi + OCTAVE_SEMITONES : partBelow(midi, harmony);
  return midi;
}
/** The tune's note an octave down, or in unison where that is under the trombones' takes. */
function tromboneOctave(note) {
  const under = note.midi - OCTAVE_SEMITONES;
  return under >= TROMBONE_RANGE[0] && (reaches('trombone', under) || reaches('trombone-longo', under)) ? under : note.midi;
}
const addTrombone = (note, midi) => addNote('trombone', { ...note, midi, note: noteName(midi) });
SCENE_LIST.forEach((scene, i) => {
  for (let bar = SCENE_STARTS[i]; bar < SCENE_STARTS[i] + scene.bars; bar++) {
    if (scene.tutti?.includes(bar - SCENE_STARTS[i])) {
      for (const note of LINES.sax.get(bar) || []) addTrombone(note, tromboneOctave(note));
      continue;
    }
    const lead = LINES.trompete.get(bar) || [];
    for (const note of lead) {
      const harmony = chordAt(bar, note.step);
      if (harmony) addTrombone(note, tromboneUnder(note, harmony));
    }
    const sounding = (LINES.trompete.get(bar - 1) || []).some(note => note.step + note.steps > STEPS_PER_BAR);
    if (!scene.pad || lead.length || sounding || kindAt(bar) !== 'normal') continue;
    COMPING.forEach((step, part) => {
      const midi = chordAt(bar, step).pad[part]; // the lower note, then the upper one
      addNote('trombone', { bar, step, note: noteName(midi), midi, steps: 1, pad: true, accent: false, staccato: true });
    });
  }
});
export const FREVO_LINES = LINES;

// The lines as the score and the valves read them (frevo-graphics.js): the notes that sound in each
// bar, a note held over a bar line in every bar it crosses. `degree`: its place among the seven
// notes of each octave (C0 is 0), where a staff writes it; `alter`: its flat or sharp.
const LETTERS = Object.keys(PITCH_CLASS);
const SOUNDING = Object.fromEntries(MELODIC.map(voice => [voice, new Map()]));
for (const voice of MELODIC)
  for (const note of [...LINES[voice].values()].flat()) {
    const [, letter, accidental = '', octave] = note.note.match(NOTE_NAME),
      last = note.bar + Math.floor((note.step + note.steps - 1) / STEPS_PER_BAR);
    for (let bar = note.bar; bar <= last; bar++)
      SOUNDING[voice].set(bar, [
        ...(SOUNDING[voice].get(bar) || []),
        {
          step: note.step - (bar - note.bar) * STEPS_PER_BAR,
          steps: note.steps,
          midi: note.midi,
          pitch: letter + accidental,
          degree: LETTERS.indexOf(letter) + LETTERS.length * Number(octave),
          alter: ACCIDENTAL[accidental],
        },
      ]);
  }
/** The written notes of a melodic voice that sound in an absolute bar: each { step, steps, midi, pitch, degree, alter }, `step` negative for a note held from a bar before. */
export const soundingIn = (voice, bar) => SOUNDING[voice].get(bar) || [];
const KEY_FLATS = 2; // G minor and its relative, B flat major: si and mi

// How each note sounds: its players' notes, which kind of take, how loud. A phrase is louder at its
// top, an accent louder still, a staccato note and a pad softer; a note followed by another is legato.
const VELOCITY = { held: 0.78, staccato: 0.7, pad: 0.5, accent: 0.18, perSemitone: 0.012, contour: 0.1, long: 0.04, floor: 0.35 };
const median = values => [...values].sort((a, b) => a - b)[Math.floor(values.length / 2)];
for (const voice of MELODIC) {
  const notes = [...LINES[voice].values()].flat(),
    centre = median(notes.map(note => note.midi)),
    starts = new Set(notes.map(note => note.bar * STEPS_PER_BAR + note.step)),
    ends = new Set(notes.map(note => note.bar * STEPS_PER_BAR + note.step + note.steps)),
    horn = HORNS[voice];
  for (const note of notes) {
    const harmony = chordAt(note.bar, note.step);
    const long = !note.staccato && note.steps >= LONG_STEPS && reaches(horn.longa, note.midi);
    note.stroke = long || !reaches(horn.curta, note.midi) ? 'longa' : 'curta';
    const set = horn[note.stroke];
    if (!reaches(set, note.midi)) throw new Error(`frevo: no ${voice} take near ${note.note} in bar ${note.bar + 1}`);
    const players = note.stroke === 'longa' ? (horn.held ?? horn.parts) : horn.parts;
    const below = harmony ? [partBelow(note.midi, harmony)].filter(midi => reaches(set, midi)) : [];
    // two players in unison need four takes within a borrow of the note, so neither repeats a take of the note before; the lab reads no
    // gain from a second player there (#95)
    const doubled = horn.unison && SAMPLE_NOTES[set].filter(take => Math.abs(midiOf(take) - note.midi) <= MAX_BORROW).length >= 2 * horn.parts;
    note.sounds =
      horn.second && below.length
        ? below
        : doubled
          ? [note.midi, note.midi]
          : players > 1 && !horn.unison
            ? [note.midi, ...(below.length ? below : [note.midi])]
            : [note.midi];
    note.legato = starts.has(note.bar * STEPS_PER_BAR + note.step + note.steps);
    note.opens = !ends.has(note.bar * STEPS_PER_BAR + note.step) && note.steps >= STEPS_PER_BEAT && !note.pad; // a long note after a breath
    const contour = Math.max(-VELOCITY.contour, Math.min(VELOCITY.contour, (note.midi - centre) * VELOCITY.perSemitone));
    note.velocity = note.pad
      ? VELOCITY.pad
      : Math.max(
          VELOCITY.floor,
          Math.min(
            ACCENT,
            (note.staccato ? VELOCITY.staccato : VELOCITY.held) +
              contour +
              (note.accent ? VELOCITY.accent : 0) +
              (note.steps >= STEPS_PER_BEAT ? VELOCITY.long : 0),
          ),
        );
  }
}

// ---------- the parts each bar plays ----------
const hit = (step, velocity, tone) => (tone ? { step, velocity, tone } : { step, velocity });
const silentBar = () => Object.fromEntries(VOICE_ORDER.map(voice => [voice, []]));
const melodic = (bar, voice) => (LINES[voice].get(bar) || []).map(note => hit(note.step, note.velocity, note.note));

// The percussion cell of two bars: caixa and surdo play twelve sixteenths, then the caixa's rufo
// (docs/research/pernambuco-rhythms-feeling.md, § Frevo). Accent places follow the 3+3+2 grouping.
export const CAIXA_CELL = ['X x x X x x X x', 'x X x X r . . .'];
export const SURDO_CELL = ['o . . . X . . o', 'o . . . X . . .']; // o: abafado (hand on the skin), X: aberto
export const PANDEIRO_BAR = 'X x x x X x x x'; // the sixteenth ostinato: X grave (thumb) on the beat, x platinela
const cellSteps = (text, mark) => text.split(' ').flatMap((token, step) => (token === mark ? [step] : []));
function caixaBar(cellBar) {
  const text = CAIXA_CELL[cellBar];
  return [
    ...cellSteps(text, 'X').map(step => hit(step, ACCENT, 'forte')),
    ...cellSteps(text, 'x').map(step => hit(step, SOFT, 'fraco')),
    ...cellSteps(text, 'r').map(step => hit(step, ACCENT, 'rufo')),
    ...(text.includes('r') ? STEPS.filter(step => step > text.split(' ').indexOf('r')).map(step => hit(step, SOFT, 'muted')) : []),
  ].sort((a, b) => a.step - b.step);
}
const surdoBar = cellBar => [
  ...cellSteps(SURDO_CELL[cellBar], 'o').map(step => hit(step, GHOST, 'abafado')),
  ...cellSteps(SURDO_CELL[cellBar], 'X').map(step => hit(step, ACCENT, 'aberto')),
];
const pandeiroBar = () => [
  ...cellSteps(PANDEIRO_BAR, 'X').map(step => hit(step, ACCENT, 'grave')),
  ...cellSteps(PANDEIRO_BAR, 'x').map(step => hit(step, SOFT, 'platinela')),
];

const WALK_EVERY = 4; // bars: the tuba walks up the chord in the last bar of each four of a phrase
/**
 * The tuba marks the beats: the root on 1 and the fifth on 2. It leads into a new chord from a
 * semitone below, on the last eighth, and walks root, third, fifth in the last bar of each four. A
 * phrase starts a bar after a multiple of four, as the show's first bar is a pick-up.
 */
function tubaBar(bar) {
  const first = chordAt(bar, 0),
    second = chordAt(bar, STEPS_PER_BEAT),
    next = chordAt(bar + 1, 0);
  if (!first) return [];
  const out = [hit(0, ACCENT, first.root)];
  const walks = bar % WALK_EVERY === 0 && second === first;
  if (walks) out.push(hit(EIGHTH, SOFT, first.third));
  out.push(hit(STEPS_PER_BEAT, PLAIN, second === first ? first.fifth : second.root));
  if (next && next !== second) out.push(hit(LAST_EIGHTH, PLAIN, noteName(midiOf(next.root) - 1)));
  else if (walks) out.push(hit(LAST_EIGHTH, SOFT, first.third));
  return out;
}

/** The tarol swells in sixteenths and ends in its rufo; one bar, or the first of two. */
function rollBar(barInRoll, rollBars) {
  const total = rollBars * STEPS_PER_BAR;
  return STEPS.map(step => {
    const at = barInRoll * STEPS_PER_BAR + step,
      velocity = SOFT / 2 + (1 - SOFT / 2) * (at / (total - 1)) ** 2;
    if (barInRoll === rollBars - 1 && step >= STEPS_PER_BEAT) return hit(step, velocity, step === STEPS_PER_BEAT ? 'rufo' : 'muted');
    return hit(step, velocity, velocity > PLAIN ? 'forte' : 'fraco');
  });
}

/** The band's entry on beat 2 of a pick-up bar: the surdo's open stroke, the pandeiro, and the tuba on the chord's root, then a semitone under the next one. */
function entryHits(bar) {
  return {
    surdo: [hit(STEPS_PER_BEAT, ACCENT, 'aberto')],
    pandeiro: pandeiroBar().filter(({ step }) => step >= STEPS_PER_BEAT),
    tuba: [hit(STEPS_PER_BEAT, ACCENT, chordAt(bar, STEPS_PER_BEAT).root), hit(LAST_EIGHTH, PLAIN, noteName(midiOf(chordAt(bar + 1, 0).root) - 1))],
  };
}

// What a bar plays, by its kind (BAR_KINDS). The melodic lines sound in every kind: a pick-up over a
// roll, the chord of a cut. A plain bar plays the cell, which starts with a phrase: a bar after the
// show's pick-up, so the rufo of its second bar falls in the last bar of every phrase.
function barHits(scene, barInScene) {
  const bar = scene.start + barInScene,
    kind = kindAt(bar);
  const hits = silentBar();
  for (const voice of MELODIC) hits[voice] = melodic(bar, voice);
  if (kind === 'ring') return hits;
  if (kind === 'roll' || kind === 'entry') {
    const second = rolls(bar - 1);
    hits.tarol = rollBar(second ? 1 : 0, second || rolls(bar + 1) ? 2 : 1);
    return kind === 'entry' ? { ...hits, ...entryHits(bar) } : hits;
  }
  if (kind === 'cut') {
    hits.surdo = [hit(0, ACCENT, 'aberto')];
    hits.tarol = [hit(0, ACCENT, 'forte')];
    hits.pandeiro = [hit(0, ACCENT, 'grave')];
    hits.tuba = [hit(0, ACCENT, chordAt(bar, 0).root)];
    return hits;
  }
  const cellBar = (bar + 1) % CAIXA_CELL.length;
  hits.surdo = surdoBar(cellBar);
  hits.tarol = caixaBar(cellBar);
  hits.pandeiro = pandeiroBar();
  hits.tuba = tubaBar(bar);
  return hits;
}

// How the background behaves in each scene (frevo-background.js): sombrinhas on the inner and the
// outer ring (fractions fade one in), the halo's glow and the fury (jitter). The engine reads
// `speed` for the visual clock and blends zoom, rot, hue and keep, which this painter does not use.
// The street is full from the first bar, as the orchestra is; the Base thins it and the end fills it.
const LOOK = { zoom: 0, rot: 0, hue: 0, keep: 0, speed: 1 };
const SCENE_LOOKS = {
  entrada: { ...LOOK, inner: 6, outer: 6, glow: 0.8, fury: 0.1 },
  'la-e-ca': { ...LOOK, inner: 6, outer: 8, glow: 0.8, fury: 0.1 },
  base: { ...LOOK, inner: 4, outer: 4, glow: 0.6, fury: 0 },
  fotografia: { ...LOOK, inner: 6, outer: 8, glow: 0.5, fury: 0 },
  segunda: { ...LOOK, inner: 7, outer: 8, glow: 0.9, fury: 0.2 },
  repeticao: { ...LOOK, inner: 8, outer: 10, glow: 0.95, fury: 0.25 },
  final: { ...LOOK, inner: 8, outer: 10, glow: 1, fury: 0.3 },
};

// ---------- sound: the studio (src/studio.js) ----------
// Every horn is a section, not one player: a second part a third or a sixth below (partBelow),
// each player on a take of its own, the players of one note starting a few milliseconds apart. A
// held note is a sustained take cut to the written length, with a slow attack, a release and a
// vibrato that comes in late; a long note after a breath scoops up to its pitch; a staccato note
// is a staccato take, as it was played. The surdo leads; the band follows it with a correlated
// drift; no swing. What the lab measured for each choice is in docs/frevo.md, Sound.
const LOUD_LAYER = 0.9;
// The trompetes' staccato notes also draw on the loud staccato takes recorded for the brega (the
// same trumpet, other strokes), so two players never share a take.
const SHARED_TAKES = { trompete: 'trompete-stac' };
const takesOf = set => [
  ...SAMPLE_NOTES[set].map(note => ({ file: `frevo-${set}-${note}`, root: midiOf(note) })),
  ...(SHARED_TAKES[set] ? takes(SHARED_TAKES[set]).flatMap(({ file, root, layer }) => (layer >= LOUD_LAYER ? [{ file, root }] : [])) : []),
];
const SPREAD = 0.007; // seconds between the players of one note
const OVERLAP = 0.03; // seconds a legato note rings into the next
const BREATH = 0.9; // the share of its length a note keeps before a rest
const TONGUE = 0.004; // seconds: the attack of a staccato note
const SCOOP = { semitones: 0.4, over: 0.07 }; // a long note after a breath starts a little flat and rises to its pitch
/** A horn as a studio voice: its takes, and the shape of the note written at a bar and step. */
const horn = (voice, { attack, scoops = false, borrow = MAX_RETUNE }) => ({
  zone: MAX_RETUNE,
  maxZone: borrow,
  strokes: () => ({ curta: takesOf(HORNS[voice].curta), longa: takesOf(HORNS[voice].longa) }),
  shape(_tone, _choice, at) {
    const note = LINES[voice].get(at.bar).find(written => written.step === at.step),
      written = note.steps * STEP_SECONDS;
    const length = note.staccato
      ? undefined // the staccato take rings as it was played
      : note.legato
        ? written + OVERLAP
        : written * BREATH;
    const scoop = scoops && note.opens;
    return {
      stroke: note.stroke,
      notes: scoop ? note.sounds.map(midi => midi - SCOOP.semitones) : note.sounds,
      glide: scoop ? { semitones: SCOOP.semitones, at: 0, over: SCOOP.over } : undefined,
      length,
      strum: SPREAD,
      gain: 1 / Math.sqrt(note.sounds.length),
      attack: note.staccato ? TONGUE : attack,
    };
  },
});
const MUFFLED = 0.7; // the abafado stroke, against the open one
const STUDIO = {
  room: 'sala-pequena',
  roomLevel: 0.9,
  // the voices enter the bus's glue about 4 dB under the first round's level, and the output makes it up: the glue flattens the strokes less
  output: 0.67,
  // the bus tone, set against the four references with lab/mix.py (docs/frevo.md, Sound): less of the horns' body under 500 Hz, a little
  // more from 500 Hz to 1 kHz, more air, and the surdo's weight under 60 Hz
  tone: [
    { type: 'peaking', frequency: 260, gain: -3, Q: 1.1 },
    { type: 'peaking', frequency: 700, gain: 1.5, Q: 1 },
    { type: 'highshelf', frequency: 3500, gain: 2 },
    { type: 'peaking', frequency: 45, gain: 4, Q: 1.2 },
    { type: 'peaking', frequency: 95, gain: -1.5, Q: 1.5 },
  ],
  lead: 'surdo',
  voices: {
    surdo: {
      seed: 41,
      role: 'lead',
      gain: 0.76,
      send: 0.12,
      bright: [900, 9000],
      strokes: () => ({
        aberto: [{ file: 'frevo-surdo-aberto' }, { file: 'alfaia-dry-surdo-main' }],
        abafado: [{ file: 'frevo-surdo-abafado' }, { file: 'zabumba-abafada-4' }],
      }),
      shape: tone => (tone === 'abafado' ? { stroke: 'abafado', gain: MUFFLED } : { stroke: 'aberto' }),
    },
    tarol: {
      seed: 42,
      role: 'follower',
      gain: 0.9,
      pan: 0.15,
      send: 0.16,
      strokes: () => ({
        hit: [
          { file: 'frevo-tarol-forte', layer: 0.9 },
          { file: 'frevo-tarol-fraco', layer: 0.4 },
        ],
        rufo: [{ file: 'frevo-tarol-rufo' }],
      }),
      shape: tone => (tone === 'muted' ? null : { stroke: tone === 'rufo' ? 'rufo' : 'hit' }),
    },
    pandeiro: {
      seed: 43,
      role: 'follower',
      gain: 0.85,
      pan: -0.45,
      send: 0.18,
      strokes: () => ({
        grave: [{ file: 'frevo-pandeiro-grave' }, { file: 'pandeiro-grave-3' }],
        platinela: [{ file: 'frevo-pandeiro-platinela' }, { file: 'pandeiro-platinela-1' }],
      }),
      shape: tone => ({ stroke: tone === 'grave' ? 'grave' : 'platinela' }),
    },
    tuba: {
      seed: 44,
      role: 'follower',
      gain: 0.55,
      send: 0.1,
      bright: [800, 6000],
      zone: MAX_RETUNE,
      maxZone: MAX_RETUNE,
      strokes: () => ({ curta: takesOf('tuba') }),
      shape: tone => ({ stroke: 'curta', notes: [midiOf(tone)] }),
    },
    trombone: {
      seed: 45,
      role: 'follower',
      gain: 0.6,
      pan: 0.4,
      send: 0.22,
      release: 0.1,
      bright: [1400, 12000],
      vibrato: { hz: 5, cents: 6, delay: 0.3 },
      ...horn('trombone', { attack: 0.012 }),
    },
    trompete: {
      seed: 46,
      role: 'follower',
      gain: 0.63,
      pan: 0.7,
      send: 0.24,
      release: 0.07,
      bright: [2200, 15000],
      vibrato: { hz: 5.8, cents: 10, delay: 0.24 },
      ...horn('trompete', { attack: 0.01, borrow: MAX_BORROW }),
    },
    sax: {
      seed: 47,
      role: 'follower',
      gain: 0.57,
      pan: -0.7,
      send: 0.24,
      release: 0.09,
      bright: [1800, 14000],
      vibrato: { hz: 5.4, cents: 18, delay: 0.2 },
      ...horn('sax', { attack: 0.028, scoops: true, borrow: MAX_BORROW }),
    },
    clarinete: {
      seed: 48,
      role: 'follower',
      gain: 0.19,
      pan: -0.5,
      send: 0.26,
      release: 0.09,
      bright: [2000, 14000],
      vibrato: { hz: 5.2, cents: 6, delay: 0.3 },
      ...horn('clarinete', { attack: 0.035 }),
    },
  },
};
// One recorded option per instrument, so the desktop gives each its volume.
const SOUND_CHOICES = recordedChoices(STUDIO, [
  ['surdo', 'surdo', ['surdo'], 'surdo de frevo'],
  ['tarol', 'caixa', ['tarol'], 'tarol'],
  ['pandeiro', 'pandeiro', ['pandeiro'], 'pandeiro'],
  ['tuba', 'tuba', ['tuba'], 'tuba'],
  ['trombone', 'trombone', ['trombone'], 'trombone'],
  ['trompete', 'trompete', ['trompete'], 'trompete'],
  ['sax', 'saxofone', ['sax'], 'sax tenor'],
  ['clarinete', 'clarinete', ['clarinete'], 'clarinete'],
]);

// ---------- copy ----------
const INSTRUMENT_COUNT = VOICE_ORDER.length;
// each note as a line may write it, with a flat or a sharp
const NOTE_WORDS = {
  c: 'dó',
  cs: 'dó♯',
  db: 'ré♭',
  d: 'ré',
  ds: 'ré♯',
  eb: 'mi♭',
  e: 'mi',
  f: 'fá',
  fs: 'fá♯',
  gb: 'sol♭',
  g: 'sol',
  gs: 'sol♯',
  ab: 'lá♭',
  a: 'lá',
  as: 'lá♯',
  bb: 'si♭',
  b: 'si',
};
const TOP_NOTE = [...LINES.sax.values()].flat().reduce((top, note) => (note.midi > top.midi ? note : top)); // the saxofones' highest note of the show
const READ = {
  tempo: 'andamento',
  tempoValue: `${BPM} bpm, do início ao fim`,
  meter: 'compasso',
  meterValue: `${BEATS_PER_BAR}/4, ${STEPS_PER_BAR} semicolcheias`,
  key: 'tom',
  keyValue: 'Sol menor',
  voices: 'vozes',
  cell: 'célula de 2 compassos', // the name over the base's rows
  question: 'pergunta',
  metais: 'metais',
  answer: 'resposta',
  palhetas: 'palhetas',
  major: 'tom',
  majorValue: 'Si♭ maior, o relativo de Sol menor',
  peak: 'Alto da Sé',
  peakValue: `compassos ${ALTO_DA_SE.from} a ${ALTO_DA_SE.to}, a partir do IV grau (Mi♭)`,
  runs: 'saxofones',
  runsValue: 'correm em semicolcheias',
  keeps: 'clarinete',
  keepsValue: 'mantém a melodia',
  top: 'nota mais alta',
  topValue: NOTE_WORDS[TOP_NOTE.note.replace(/\d/, '')],
  cutBars: 'parada',
  rollBars: 'rufo',
  stop: 'na parada',
  stopValue: 'todos no tempo 1, depois silêncio',
  scenes: 'cenas',
  bars: 'compassos',
  howItEnds: 'como termina',
  endValue: 'o tema com todos, o rufo e o acorde final',
};
const COPY = {
  name: 'frevo',
  // the words of its own graphics (src/rhythms/frevo-graphics.js)
  graphics: {
    label:
      'Partitura: a melodia do frevo em duas pautas de dois compassos, com a nota que soa em destaque e um cursor no ponto em que o show está. Pistos: os três pistos do trompete, abaixados conforme a nota que ele toca, com o nome da nota ao lado.',
    score: 'melodia',
    valves: 'trompete em si♭',
    notes: NOTE_WORDS,
  },
  description:
    'Frevo lírico em tom menor, no andamento do frevo de rua: a orquestra entra inteira, com surdo, caixa, pandeiro, tuba, saxofones, clarinete, trombones e trompetes, com som de instrumentos reais.', // the page's search and preview description
  themeColor: FREVO_PALETTE.ground, // the page's theme-color: the rhythm's own ground colour
  feminineInstruments: ['caixa', 'tuba'],
  scenes: {
    entrada: { chip: 'Entrada', eyebrow: 'a orquestra inteira desde a anacruse', title: 'Frevo' },
    'la-e-ca': { chip: 'Lá e cá', eyebrow: 'as palhetas cantam, os metais respondem', title: 'Lá e cá' },
    base: { chip: 'Base', eyebrow: 'percussão, tuba e trombones', title: 'Base' },
    fotografia: { chip: 'Fotografia', eyebrow: 'parada da orquestra', title: 'Fotografia' },
    segunda: { chip: 'Segunda parte', eyebrow: 'o tom maior', title: 'Segunda parte' },
    repeticao: { chip: 'Repetição', eyebrow: 'saxofones em semicolcheias', title: 'Repetição' },
    final: { chip: 'Final', eyebrow: 'o tema volta com todos', title: 'Fim' },
  },
  patterns: { 'la-e-ca': 'Lá e cá', fotografia: 'Fotografia' },
  voices: {
    surdo: 'surdo',
    tarol: 'caixa',
    pandeiro: 'pandeiro',
    tuba: 'tuba',
    trombone: 'trombone',
    trompete: 'trompete',
    sax: 'saxofone',
    clarinete: 'clarinete',
  },
  instruments: {},
  hands: {},
  centre: { roll: 'RUFO', cut: 'PARADA', end: 'FIM' },
  read: READ,
};

// ---------- readout layouts ----------
const T = READ;
const ROLL_LINE = { trompete: COLOR.trompete, trombone: COLOR.trombone, sax: COLOR.sax, clarinete: COLOR.clarinete };
/** One bar of a cell as marks: a stroke for a mark in `strong`, a soft one for a mark in `weak`, a roll for the rufo. */
const marks = (text, strong, weak) =>
  text.split(' ').map(token => (strong.includes(token) ? 'strong' : weak.includes(token) ? 'soft' : token === 'r' ? 'roll' : 'rest'));
/** An instrument's row of the base's cell: its two bars side by side. */
const cellRow = (voice, bars, weak) => ({
  name: COPY.voices[voice],
  color: COLOR[voice],
  inst: voice,
  marks: bars.flatMap(text => marks(text, ['X'], [weak])),
});

/** The melody roll of a scene: its melodic voices, bar by bar, each note as long as it is held, with the scene's band. */
function sceneRoll(scene, voices, band) {
  const slots = scene.bars * STEPS_PER_BAR;
  const lines = voices.map(voice => ({
    id: voice,
    color: ROLL_LINE[voice],
    notes: [...Array(scene.bars).keys()].flatMap(bar =>
      (LINES[voice].get(scene.start + bar) || []).map(note => ({
        slot: bar * STEPS_PER_BAR + note.step,
        midi: note.midi,
        length: Math.min(note.steps, slots - bar * STEPS_PER_BAR - note.step),
      })),
    ),
  }));
  return rollReadout({ bars: scene.bars, stepsPerBar: STEPS_PER_BAR, stepsPerBeat: STEPS_PER_BEAT, lines, band });
}
const barsOfMode = (scene, mode) => [...Array(scene.bars).keys()].filter(bar => scene.mode(bar) === mode).length;

const LAYOUTS = {
  entrada: () => row(label(T.tempo), T.tempoValue) + row(label(T.meter), T.meterValue) + row(label(T.key), T.keyValue) + row(label(T.voices), INSTRUMENT_COUNT),
  base: () =>
    notation(
      STEPS_PER_BEAT,
      [cellRow('surdo', SURDO_CELL, 'o'), cellRow('tarol', CAIXA_CELL, 'x'), cellRow('pandeiro', [PANDEIRO_BAR, PANDEIRO_BAR], 'x')],
      T.cell,
    ),
  fotografia: scene =>
    stats('two', stat(barsOfMode(scene, 'cut'), T.cutBars, COLOR.surdo), stat(barsOfMode(scene, 'roll'), T.rollBars, COLOR.tarol)) +
    row(label(T.stop), T.stopValue),
  final: () =>
    stats('', stat(SCENE_LIST.length, T.scenes, COLOR.trompete), stat(INSTRUMENT_COUNT, T.voices, COLOR.surdo), stat(TOTAL_BARS, T.bars, fgAlpha(1))) +
    row(label(T.howItEnds), T.endValue),
};
// The Alto da Sé in a scene's own bars: its first bar is the pick-up, so the part's bar 9 is the scene's bar of index 9.
const ALTO_BAND = { from: ALTO_DA_SE.from, to: ALTO_DA_SE.to + 1 };
const ROLLS = {
  'la-e-ca': scene => ({
    ...sceneRoll(scene, ['sax', 'trompete']),
    rows: row(label(T.question, COLOR.sax), T.palhetas) + row(label(T.answer, COLOR.trompete), T.metais),
  }),
  segunda: scene => ({
    ...sceneRoll(scene, ['sax', 'trompete'], ALTO_BAND),
    rows: row(label(T.major), T.majorValue) + row(label(T.peak), T.peakValue),
  }),
  repeticao: scene => ({
    ...sceneRoll(scene, ['clarinete', 'sax'], ALTO_BAND),
    rows: row(label(T.runs, COLOR.sax), T.runsValue) + row(label(T.keeps, COLOR.clarinete), T.keepsValue) + row(label(T.top), T.topValue),
  }),
};

/**
 * The readout for a scene: its markup, the score (or roll) whose cursor follows the bar, and the
 * instrument the whole readout is about (`focus`): none here, as every scene plays the orchestra.
 */
function readout(scene) {
  if (ROLLS[scene.id]) {
    const { markup, score, rows } = ROLLS[scene.id](scene);
    return { markup: rows + markup, score, focus: '' };
  }
  return { markup: LAYOUTS[scene.id](scene), score: null, focus: '' };
}

export const FREVO = {
  id: 'frevo',
  ...straightMeter(BPM, BEATS_PER_BAR, STEPS_PER_BEAT),
  voices: VOICES,
  shapeVoices: ['tuba', 'sax'], // the voices whose hits draw a shape on the wheel, in drawing order
  barHits,
  sceneDefaults: {},
  scenes: SCENE_LIST,
  looks: SCENE_LOOKS,
  background: { create: options => createFrevoPainter({ ...options, beatsPerBar: BEATS_PER_BAR }) },
  readout,
  waves: null,
  sounds: studioSounds(STUDIO, SOUND_CHOICES, 'final'), // every instrument plays its part in the final's first bars
  copy: COPY,
  // its own graphics in the stage's main square: the tune's score and the trompete's valves (#55)
  graphics: {
    ids: FREVO_GRAPHICS,
    create: (element, context) =>
      createFrevoGraphics(element, {
        ...context,
        stepsPerBar: STEPS_PER_BAR,
        beatsPerBar: BEATS_PER_BAR,
        tuneIn: bar => soundingIn('sax', bar),
        trumpetIn: bar => soundingIn('trompete', bar),
        flats: KEY_FLATS,
      }),
  },
};
