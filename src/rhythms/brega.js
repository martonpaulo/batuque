// Brega: Recife's romantic brega, everything the engine plays and shows that belongs to this rhythm.
// Instrumental, a keyboard-led dance band: bumbo, caixa and chimbal (the xacumbum base, 3 + 3 + 2), a
// walking bass, the keyboard's string pad and short chords, its lead with the theme, a guitar in
// thirds that answers it, a tom fill (virada) before each chorus, a one-bar break (breque) and the
// horns' answer (vinheta). 4/4 at one tempo, a 16-step wheel, one bar per turn. A minor (heartbreak),
// the last chorus a whole tone higher. The melodies are original to this project; choices, sources
// and the measurements on the owner's reference: docs/rhythms/brega.md.
import { BETWEEN, label, marksAt, notation, row, stat, stats } from '../readout-markup.js';
import { rollReadout } from '../roll.js';
import { fgAlpha } from '../theme.js';
import { BREGA_PALETTE, createBregaPainter } from './brega-background.js';
import { BREGA_GRAPHICS, createBregaGraphics } from './brega-graphics.js';
import { sceneStarts, straightMeter } from './meter.js';
import { midiOf, recordedChoices, studioSounds, takes } from './studio-kit.js';

// The owner's reference («Uma Mulher É Igual uma Flor», Banda Musa do Calipso, and two other bands'
// versions) measures 135 to 136 BPM; docs/research/brega-forro.md, § 1c, gives 130 to 150. The two
// bumbos and the caixa split the bar 3 + 3 + 2 in eighths, so a dancer feels a slow two-step.
const BPM = 136;
const BEATS_PER_BAR = 4;
const STEPS_PER_BEAT = 4;
const STEPS_PER_BAR = BEATS_PER_BAR * STEPS_PER_BEAT;
const STEP_SECONDS = 60 / BPM / STEPS_PER_BEAT;
const BAR_SECONDS = STEP_SECONDS * STEPS_PER_BAR;
const SIXTEENTHS = [...Array(STEPS_PER_BAR).keys()];
const KEY_CHANGE = 2; // semitones: the last chorus and the end, a whole tone up (B minor)

// Velocities.
const ACCENT = 1;
const PLAIN = 0.85;
const MEDIUM = 0.72;
const SOFT = 0.6;
const GHOST = 0.45;

// Material colours inside the brega palette: the rhythm section in cold blues and steel, the
// harmony and the melodies in roses, the horns in a low amber. Each keeps 3:1 on the wheel's face.
const COLOR = {
  bumbo: '#8592d6',
  caixa: BREGA_PALETTE.light,
  chimbal: '#9fb3c8',
  tom: '#b0a4de',
  baixo: '#7d93d0',
  cordas: BREGA_PALETTE.rose,
  teclado: '#e3b6c6',
  guitarra: '#d98fa8',
  tema: '#f2d3de',
  metais: '#d6ad7c',
};

// ring/size: where and how big the voice sits on the wheel. boom: the bumbo pushes the background.
// pitched: a melodic voice keeps its tuning on every hit. The tom shares the caixa's ring (guide:
// false): it plays only in the fills, where the caixa rests. No voice swings: brega is programmed
// straight (docs/research/brega-forro.md: «none or slight»), so the grid stays straight.
const VOICES = {
  bumbo: { instrument: 'bumbo', ring: 98, size: 5.6, swing: null, color: COLOR.bumbo, boom: 1 },
  caixa: { instrument: 'caixa', ring: 90, size: 4.2, swing: null, color: COLOR.caixa, crack: true },
  chimbal: { instrument: 'chimbal', ring: 82, size: 2.6, swing: null, color: COLOR.chimbal, toneScale: { aberto: 1.4 } },
  tom: { instrument: 'tom', ring: 90, size: 4.4, swing: null, color: COLOR.tom, guide: false },
  baixo: { instrument: 'baixo', ring: 74, size: 4.6, swing: null, color: COLOR.baixo, pitched: true },
  cordas: { instrument: 'cordas', ring: 66, size: 3.6, swing: null, color: COLOR.cordas, pitched: true },
  teclado: { instrument: 'teclado', ring: 58, size: 3, swing: null, color: COLOR.teclado, pitched: true },
  guitarra: { instrument: 'guitarra', ring: 50, size: 3.4, swing: null, color: COLOR.guitarra, pitched: true },
  tema: { instrument: 'metais', ring: 42, size: 3.6, swing: null, color: COLOR.tema, pitched: true, spark: true },
  metais: { instrument: 'metais', ring: 35, size: 3.6, swing: null, color: COLOR.metais, pitched: true },
};
// The order also seeds the per-hit variation of the sound: keep it stable.
const VOICE_ORDER = Object.keys(VOICES);

// ---------- harmony ----------
// One chord per bar. `third`: semitones from the root to the chord's third (the bass walks through
// it). The pad voices each chord close, with the smallest move from the chord before; the keyboard
// plays the same voicing an octave above. `horns`: the stab, voiced for trompetes over a trombone.
const MINOR_THIRD = 3;
const MAJOR_THIRD = 4;
const CHORDS = {
  Am: { bass: 'A1', third: MINOR_THIRD, pad: ['A3', 'C4', 'E4'], horns: ['E4', 'A4', 'C5'], symbol: 'Am', name: 'lá menor' },
  Dm: { bass: 'D2', third: MINOR_THIRD, pad: ['A3', 'D4', 'F4'], horns: ['D4', 'F4', 'A4'], symbol: 'Dm', name: 'ré menor' },
  G: { bass: 'G2', third: MAJOR_THIRD, pad: ['G3', 'B3', 'D4'], horns: ['D4', 'G4', 'B4'], symbol: 'G', name: 'sol maior' },
  C: { bass: 'C2', third: MAJOR_THIRD, pad: ['G3', 'C4', 'E4'], horns: ['E4', 'G4', 'C5'], symbol: 'C', name: 'dó maior' },
  F: { bass: 'F2', third: MAJOR_THIRD, pad: ['A3', 'C4', 'F4'], horns: ['C4', 'F4', 'A4'], symbol: 'F', name: 'fá maior' },
  Em: { bass: 'E2', third: MINOR_THIRD, pad: ['G3', 'B3', 'E4'], horns: ['E4', 'G4', 'B4'], symbol: 'Em', name: 'mi menor' },
  E7: { bass: 'E2', third: MAJOR_THIRD, pad: ['G#3', 'D4', 'E4'], horns: ['D4', 'G#4', 'E5'], symbol: 'E7', name: 'mi com sétima' },
};
const OCTAVE = 12;
const FIFTH = 7;
// A minor, natural; over E7 the seventh degree is raised (G♯), the harmonic minor of the cadence.
const SCALE = [9, 11, 0, 2, 4, 5, 7];
const RAISED = { E7: [9, 11, 0, 2, 4, 5, 8] };
const THIRD = 2; // scale steps down to the third below
const SIXTH = 5; // and to the sixth below
/** The note `degrees` scale steps below `midi`, in the scale of its chord. */
function below(midi, symbol, degrees) {
  const scale = RAISED[symbol] || SCALE;
  let note = midi,
    found = 0;
  while (found < degrees) {
    note--;
    if (scale.includes(((note % OCTAVE) + OCTAVE) % OCTAVE)) found++;
  }
  return note;
}
/** The diatonic third below a note, in the scale of its chord: the guitar's second line. */
export const thirdBelow = (midi, symbol) => below(midi, symbol, THIRD);

// ---------- lines ----------
const NOTE = /^(\d+):([~=]*)([A-G][#b]?\d)\/(\d+)$/;
/**
 * One bar of a line, as written: `step:note/length` for each note, steps and lengths in sixteenths
 * (`4:E5/3` plays E5 on the second beat for three sixteenths). `~` before the note: the player bends
 * up into it. `=`: the guitar's second voice goes a sixth below, not a third.
 */
export function parseBar(text) {
  return text
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .map(token => {
      const match = NOTE.exec(token);
      if (!match || Number(match[1]) >= STEPS_PER_BAR) throw new Error(`not a note of a bar: ${token}`);
      const [, step, flags, note, length] = match;
      return { step: Number(step), midi: midiOf(note), length: Number(length), bend: flags.includes('~'), sixth: flags.includes('=') };
    });
}

// The theme, eight bars on the keyboard's lead: it starts after the beat, climbs the chord, pushes
// the next bar's note a sixteenth or an eighth early, and rests in bars 4 and 8, where the guitar
// answers. Bars 5 and 6 answer bars 1 and 2 from the top note. One chord per bar: the minor key's
// circle (i, iv, VII, III, VI, iv, V7, i).
export const THEME = [
  '2:A4/1 3:C5/1 4:~E5/4 8:D5/1 9:E5/1 10:C5/2 12:A4/2 14:C5/2',
  '0:D5/3 3:F5/3 6:~A5/4 10:G5/1 11:F5/1 12:E5/2 14:F5/2',
  '0:~D5/6 6:B4/2 8:D5/2 10:G5/3 13:F5/1 14:D5/2',
  '0:~E5/7 12:E5/1 13:F5/1 14:G5/1 15:G#5/1',
  '0:~A5/5 5:G5/1 6:F5/2 8:E5/1 9:F5/1 10:C5/2 12:A4/2 14:C5/2',
  '0:D5/3 3:F5/3 6:E5/2 8:D5/2 10:A4/2 12:D5/1 13:E5/1 14:F5/2',
  '0:~E5/4 4:D5/2 6:B4/2 8:~G#5/4 12:F5/1 13:E5/1 14:D5/1 15:B4/1',
  '0:~A4/8',
];
const THEME_CHORDS = ['Am', 'Dm', 'G', 'C', 'F', 'Dm', 'E7', 'Am'];
// The guitar answers in the theme's two rests.
const ANSWERS = ['', '', '', '6:G4/1 7:A4/1 8:C5/2 10:B4/1 11:A4/1 12:=G4/3', '', '', '', '6:E4/1 7:A4/1 8:C5/2 10:B4/1 11:C5/1 12:=A4/4'];
// The introduction: the theme's first two bars, then its cadence, on the lead alone.
const INTRO = [THEME[0], THEME[1], THEME[6], THEME[7]];
const INTRO_CHORDS = ['Am', 'Dm', 'E7', 'Am'];
// The guitar's part («solinho»): eight bars in the relative major, in thirds, that fall back to the
// dominant: the contrast to the theme.
const VERSE = [
  '0:E4/2 2:G4/2 4:C5/3 7:B4/1 8:C5/2 10:B4/2 12:A4/2 14:G4/2',
  '0:G4/3 3:A4/1 4:B4/2 6:=B4/4 10:A4/2 12:G4/2 14:B4/2',
  '0:C5/3 3:B4/3 6:A4/2 8:E4/2 10:A4/2 12:C5/2 14:B4/2',
  '0:=B4/6 6:G4/2 8:E4/2 10:G4/1 11:A4/1 12:=B4/4',
  '0:F4/2 2:A4/2 4:C5/3 7:B4/1 8:A4/2 10:C5/2 12:A4/2 14:F4/2',
  '0:G4/4 4:E4/2 6:G4/2 8:=C5/4 12:B4/1 13:C5/1 14:B4/2',
  '0:A4/3 3:G4/1 4:F4/2 6:D4/2 8:F4/2 10:A4/2 12:G4/1 13:F4/1 14:D4/2',
  '0:E4/2 2:G#4/2 4:B4/3 7:G#4/1 8:=B4/2 10:G#4/2 12:E4/2 14:G#4/2',
];
const VERSE_CHORDS = ['C', 'G', 'Am', 'Em', 'F', 'C', 'Dm', 'E7'];
// The vinheta: one bar of the guitar's call, then one bar of the horns' answer on the same chord.
const CALL = {
  Am: '0:E4/1 1:A4/1 2:C5/2 4:B4/1 5:A4/1 6:B4/2 8:C5/2 10:A4/2 12:=C5/4',
  Dm: '0:D4/1 1:F4/1 2:A4/2 4:G4/1 5:A4/1 6:C5/2 8:A4/2 10:F4/2 12:=A4/4',
  F: '0:F4/1 1:A4/1 2:C5/2 4:A4/2 6:F4/2 8:A4/2 10:C5/2 12:=C5/4',
  E7: '0:G#4/1 1:B4/1 2:G#4/2 4:E4/2 6:G#4/2 8:B4/3 11:G#4/1 12:=B4/4',
};
const VINHETA_CHORDS = ['Am', 'Am', 'Dm', 'Dm', 'F', 'F', 'E7', 'E7'];
const BASE_CHORDS = ['Am', 'G', 'F', 'E7']; // the loop the band enters on: down the minor key to its dominant
const HORN_STABS = [2, 6, 8]; // the answer: three stabs around the second bumbo, then the section falls off the note
const HORN_FALL = 10;
const HORN_PUNCHES = [8, 11, 14]; // the last chorus: three stabs in the theme's rests
const FALLS = { E7: 'queda-e' }; // the recorded fall from E; every other chord here holds an A
const FINAL_NOTE = '0:A4/16';
const DOUBLED_FROM = 2; // in the last chorus the guitar doubles the theme's notes of an eighth or more

// ---------- the show script ----------
// The band plays from the first bar, as a track of the genre does; each scene then shows one thing
// about the rhythm by arrangement: the other parts rest or drop back (`gain`: a voice's level in the
// scene) and the band returns whole.
// Each scene: id, bars, the voices per bar, the lanes (rows under the wheel), the chords per bar and
// each melodic line (bars as parseBar reads them). `transpose`: semitones up. `fill`: the bar (from
// the scene's end) that ends in a tom fill. `cut`: the bar where everyone hits 1, then silence.
const DRUMS = ['bumbo', 'caixa', 'chimbal'];
const BAND = [...DRUMS, 'baixo', 'cordas', 'teclado'];
const always = value => () => value;
const SCENE_LIST = [
  // the whole band from the first bar, with the head of the theme
  { id: 'introducao', bars: 4, voices: always([...BAND, 'tema']), lanes: ['tema', 'teclado', 'bumbo'], chords: INTRO_CHORDS, lines: { tema: INTRO } },
  // the base: the melody rests, the keyboard's chords stop, the kit comes forward
  {
    id: 'base',
    bars: 4,
    voices: always([...DRUMS, 'baixo', 'cordas']),
    lanes: DRUMS,
    chords: BASE_CHORDS,
    gain: { bumbo: 1.15, caixa: 1.15, chimbal: 1.1, baixo: 0.7, cordas: 0.7 },
  },
  // the bass: the strings stop, the bass comes forward over the kit and soft chords
  {
    id: 'baixo',
    bars: 4,
    voices: always([...DRUMS, 'baixo', 'teclado']),
    lanes: ['bumbo', 'baixo'],
    chords: BASE_CHORDS,
    gain: { baixo: 1.3, teclado: 0.65, chimbal: 0.8 },
  },
  // the keyboard: its chords and the strings forward, the band whole again
  { id: 'teclado', bars: 4, voices: always(BAND), lanes: ['cordas', 'teclado', 'baixo'], chords: BASE_CHORDS, gain: { teclado: 1.35, cordas: 1.3 } },
  {
    id: 'guitarra',
    bars: 8,
    voices: always([...BAND, 'guitarra']),
    lanes: ['guitarra', 'teclado', 'bumbo'],
    chords: VERSE_CHORDS,
    lines: { guitarra: VERSE },
    gain: { guitarra: 1.2 },
  },
  { id: 'virada', bars: 1, voices: always(['bumbo', 'tom']), lanes: ['tom', 'bumbo'], fill: 'whole' },
  {
    id: 'refrao',
    bars: 8,
    voices: always([...BAND, 'tema', 'guitarra']),
    lanes: ['tema', 'guitarra', 'baixo'],
    chords: THEME_CHORDS,
    lines: { tema: THEME, guitarra: ANSWERS },
    accents: [0, 4],
  },
  {
    id: 'breque',
    bars: 2,
    voices: bar => (bar === 0 ? BAND : ['bumbo']),
    mode: bar => (bar === 0 ? 'cut' : 'normal'),
    lanes: ['bumbo', 'caixa', 'baixo'],
    chords: ['Am', null],
    heartbeat: true,
    accents: [0],
  },
  {
    id: 'vinheta',
    bars: 8,
    voices: always([...DRUMS, 'tom', 'baixo', 'cordas', 'teclado', 'guitarra', 'metais']),
    lanes: ['guitarra', 'metais', 'tom'],
    chords: VINHETA_CHORDS,
    lines: { guitarra: VINHETA_CHORDS.map((chord, bar) => (bar % 2 ? '' : CALL[chord])) },
    horns: 'answer',
    fill: 'end',
  },
  {
    id: 'refrao-final',
    bars: 8,
    voices: always([...BAND, 'tema', 'guitarra', 'metais']),
    lanes: ['tema', 'guitarra', 'cordas'],
    chords: THEME_CHORDS,
    lines: { tema: THEME },
    guitarUnderTheme: true,
    horns: 'punch',
    transpose: KEY_CHANGE,
    accents: [0, 4],
  },
  {
    id: 'final',
    bars: 4,
    voices: always([...BAND, 'tema', 'tom']),
    mode: bar => (bar === 3 ? 'cut' : 'normal'),
    lanes: ['tema', 'tom', 'bumbo'],
    chords: ['F', 'Dm', 'E7', 'Am'],
    lines: { tema: [THEME[4], THEME[5], THEME[6], FINAL_NOTE] },
    transpose: KEY_CHANGE,
    fill: 'end-1',
    isEnd: true,
    accents: [3],
  },
];
const { starts: SCENE_STARTS, total: TOTAL_BARS } = sceneStarts(SCENE_LIST);
const sceneIndexOf = bar => SCENE_LIST.findLastIndex((_, i) => SCENE_STARTS[i] <= bar);

// A chord's root as a cifra writes it, by semitone from C.
const ROOT_NAMES = ['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'];
const SYMBOL = /^([A-G][#b]?)(.*)$/; // a chord symbol: its root, then its quality
/** The symbol of the chord that sounds in a bar of a scene, its root moved by the scene's
 * transposition (`F#7` where the last chorus plays E7 a whole tone up); null for a bar with no chord. */
export function chordSymbolAt(scene, barInScene) {
  const written = scene.chords?.[barInScene];
  if (!written) return null;
  const [, root, quality] = SYMBOL.exec(CHORDS[written].symbol);
  return ROOT_NAMES[(ROOT_NAMES.indexOf(root) + (scene.transpose || 0)) % ROOT_NAMES.length] + quality;
}

/** The chord of an absolute bar, with the transposition of its scene, or null. */
function chordAt(bar) {
  if (bar < 0 || bar >= TOTAL_BARS) return null;
  const i = sceneIndexOf(bar),
    symbol = SCENE_LIST[i].chords?.[bar - SCENE_STARTS[i]];
  return symbol ? { ...CHORDS[symbol], transpose: SCENE_LIST[i].transpose || 0 } : null;
}

// Every written note of every melodic voice, by absolute bar, transposed:
// { step, midi, length, bend, lower } (`lower`: the guitar's second voice).
const LINES = { tema: new Map(), guitarra: new Map() };
SCENE_LIST.forEach((scene, i) => {
  const up = scene.transpose || 0;
  for (const [voice, bars] of Object.entries(scene.lines || {}))
    bars.forEach((text, barInScene) => {
      const bar = SCENE_STARTS[i] + barInScene,
        symbol = scene.chords?.[barInScene];
      const notes = parseBar(text).map(note => ({ ...note, midi: note.midi + up, lower: below(note.midi, symbol, note.sixth ? SIXTH : THIRD) + up }));
      if (notes.length) LINES[voice].set(bar, notes);
    });
  // the last chorus: the guitar doubles the theme's longer notes in thirds, an octave down
  if (scene.guitarUnderTheme)
    for (let barInScene = 0; barInScene < scene.bars; barInScene++) {
      const bar = SCENE_STARTS[i] + barInScene;
      LINES.guitarra.set(
        bar,
        LINES.tema
          .get(bar)
          .filter(note => note.length >= DOUBLED_FROM)
          .map(note => ({ ...note, bend: false, midi: note.midi - OCTAVE, lower: note.lower - OCTAVE })),
      );
    }
});
export const BREGA_LINES = LINES;

// ---------- the parts each bar plays ----------
const hit = (step, velocity, tone) => (tone === undefined ? { step, velocity } : { step, velocity, tone });
const silentBar = () => Object.fromEntries(VOICE_ORDER.map(voice => [voice, []]));
const chordTone = (chord, length) => `${chord.symbol}:${chord.transpose}:${length}`;

// The xacumbum base, as the reference's three versions play it: the bumbo on 1 and on the fourth
// eighth (step 7 of 16), the caixa on the fourth beat, so the bar splits 3 + 3 + 2; the chimbal on
// the eighths. TURN: every fourth bar a third bumbo, a ghost caixa and an open chimbal lead out.
const CLOSED = [ACCENT, SOFT, PLAIN, PLAIN, PLAIN, SOFT, PLAIN, MEDIUM]; // one level per eighth
const EIGHTHS = SIXTEENTHS.filter(step => step % 2 === 0);
const OPEN_AT = 14;
export const BEAT = {
  bumbo: [hit(0, ACCENT), hit(6, PLAIN)],
  caixa: [hit(12, ACCENT)],
  chimbal: EIGHTHS.map((step, i) => hit(step, CLOSED[i], 'fechado')),
};
const TURN = {
  bumbo: [...BEAT.bumbo, hit(10, SOFT)],
  caixa: [...BEAT.caixa, hit(15, GHOST)],
  chimbal: BEAT.chimbal.map(h => (h.step === OPEN_AT ? hit(h.step, PLAIN, 'aberto') : h)),
};
const TURN_EVERY = 4;
const beatOf = barInScene => (barInScene % TURN_EVERY === TURN_EVERY - 1 ? TURN : BEAT);
// The keyboard's chords: short stabs between the bumbos and with the second one, two shapes in turn.
export const COMP = [
  [hit(2, PLAIN), hit(6, ACCENT), hit(8, SOFT), hit(10, PLAIN), hit(14, MEDIUM)],
  [hit(2, PLAIN), hit(6, ACCENT), hit(10, PLAIN), hit(12, SOFT), hit(14, MEDIUM)],
];
const KEY_LENGTH = 1.3; // sixteenths: the keyboard's stabs are short
// The heartbeat of the breque's second bar: the bumbo alone, lub-dub, twice.
export const HEARTBEAT = [hit(0, ACCENT), hit(3, SOFT), hit(8, PLAIN), hit(11, SOFT)];
// The virada: the three toms answer the base's 3 + 3 + 2, high to low, louder to the end.
const FILL_WHOLE = [...[0, 2, 3].map(step => [step, 'agudo']), ...[6, 8, 9].map(step => [step, 'medio']), ...[12, 13, 14, 15].map(step => [step, 'grave'])];
const FILL_HALF = [
  [8, 'agudo'],
  [9, 'agudo'],
  [10, 'medio'],
  [11, 'medio'],
  [12, 'grave'],
  [13, 'grave'],
  [14, 'grave'],
  [15, 'grave'],
];
const fillHits = fill => fill.map(([step, tone], i) => hit(step, SOFT + (ACCENT - SOFT) * (i / (fill.length - 1)), tone));

// The bass: the root with the first bumbo, the fifth with the second, then eighths that climb or
// fall through the chord and step into the next root from a semitone below (the walk measured on
// the reference: about two notes a beat, leaps of fifths and octaves). Three shapes take turns.
// Each note: [step, degree, length in sixteenths, velocity]; degrees: root, third, fifth, octave, approach.
const BASS_TOP = midiOf('A2'); // the highest note the recorded bass reaches
const BASS_SHAPES = [
  [
    [0, 'root', 5, ACCENT],
    [6, 'fifth', 2, PLAIN],
    [8, 'octave', 2, MEDIUM],
    [10, 'fifth', 2, MEDIUM],
    [12, 'octave', 2, PLAIN],
    [14, 'approach', 2, PLAIN],
  ],
  [
    [0, 'root', 3, ACCENT],
    [3, 'root', 2, GHOST],
    [6, 'fifth', 3, PLAIN],
    [10, 'octave', 2, PLAIN],
    [12, 'fifth', 2, MEDIUM],
    [14, 'approach', 2, PLAIN],
  ],
  [
    [0, 'root', 5, ACCENT],
    [6, 'root', 2, PLAIN],
    [8, 'third', 2, MEDIUM],
    [10, 'fifth', 2, PLAIN],
    [12, 'octave', 1, PLAIN],
    [13, 'fifth', 1, SOFT],
    [14, 'approach', 2, PLAIN],
  ],
];
const BASS_ORDER = [0, 1, 0, 2]; // the shape of each bar of a four-bar phrase
const inBassRange = note => (note > BASS_TOP ? note - OCTAVE : note);
function bassBar(bar, barInScene, chord) {
  const root = midiOf(chord.bass) + chord.transpose,
    next = chordAt(bar + 1);
  const degrees = {
    root,
    third: root + chord.third,
    fifth: inBassRange(root + FIFTH),
    octave: inBassRange(root + OCTAVE),
    approach: next ? midiOf(next.bass) + next.transpose - 1 : inBassRange(root + FIFTH),
  };
  return BASS_SHAPES[BASS_ORDER[barInScene % BASS_ORDER.length]].map(([step, degree, length, velocity]) => hit(step, velocity, `${degrees[degree]}:${length}`));
}

// A melody's levels: long notes sing, a note pushed ahead of the beat leans, passing sixteenths are light.
const LONG = 4; // sixteenths
const isPushed = note => note.step % STEPS_PER_BEAT !== 0 && note.length > 2;
const levelOf = note => (note.length >= LONG || isPushed(note) ? ACCENT : note.length === 1 ? SOFT : PLAIN);
const BEND = '~';
const melodic = (bar, voice) =>
  (LINES[voice].get(bar) || []).map(note =>
    hit(note.step, levelOf(note), voice === 'guitarra' ? `${note.midi},${note.lower}:${note.length}` : `${note.bend ? BEND : ''}${note.midi}:${note.length}`),
  );
const stab = (chord, step, velocity) => hit(step, velocity, `stab:${chord.symbol}:${chord.transpose}`);
/** The horns answer the guitar: stabs on the chord, then the section falls off the note. */
const hornsAnswer = chord => [
  ...HORN_STABS.map((step, i) => stab(chord, step, i === 1 ? ACCENT : PLAIN)),
  hit(HORN_FALL, ACCENT, FALLS[chord.symbol] || 'queda-a'),
];
/** In the last chorus the horns punch the theme's two rests. */
const hornsPunch = (chord, barInScene) => (ANSWERS[barInScene] ? HORN_PUNCHES.map(step => stab(chord, step, PLAIN)) : []);

// Bar modes: normal, and cut (everyone on 1, then silence: the breque's first bar and the end).
export function barHits(scene, barInScene) {
  const hits = allHits(scene, barInScene),
    playing = new Set(scene.voices(barInScene));
  // a voice that rests in a scene is not on the wheel: what the scene shows stands out
  return Object.fromEntries(VOICE_ORDER.map(voice => [voice, playing.has(voice) ? hits[voice] : []]));
}
function allHits(scene, barInScene) {
  const bar = scene.start + barInScene,
    chord = chordAt(bar),
    hits = silentBar();
  if (scene.mode(barInScene) === 'cut') {
    const length = scene.isEnd ? STEPS_PER_BAR : STEPS_PER_BEAT;
    hits.bumbo = [hit(0, ACCENT)];
    hits.caixa = [hit(0, ACCENT)];
    hits.chimbal = [hit(0, PLAIN, 'aberto')];
    hits.baixo = [hit(0, ACCENT, `${midiOf(chord.bass) + chord.transpose}:${length}`)];
    hits.cordas = [hit(0, PLAIN, chordTone(chord, length))];
    hits.teclado = [hit(0, PLAIN, chordTone(chord, length))];
    hits.tema = melodic(bar, 'tema');
    return hits;
  }
  if (scene.heartbeat) {
    hits.bumbo = HEARTBEAT;
    return hits;
  }
  const fillBar = { whole: true, end: barInScene === scene.bars - 1, 'end-1': barInScene === scene.bars - 2 }[scene.fill],
    fill = fillBar ? (scene.fill === 'whole' ? FILL_WHOLE : FILL_HALF) : null;
  const fillFrom = fill ? fill[0][0] : STEPS_PER_BAR,
    beat = beatOf(barInScene);
  hits.bumbo =
    fill === FILL_WHOLE
      ? [hit(0, ACCENT), hit(fill.find(([, tone]) => tone === 'medio')[0], PLAIN), hit(fill.find(([, tone]) => tone === 'grave')[0], PLAIN)]
      : beat.bumbo.filter(h => h.step < fillFrom);
  hits.caixa = beat.caixa.filter(h => h.step < fillFrom);
  hits.chimbal = beat.chimbal.filter(h => h.step < fillFrom);
  hits.tom = fill ? fillHits(fill) : [];
  if (chord) {
    hits.baixo = bassBar(bar, barInScene, chord);
    hits.cordas = [hit(0, SOFT, chordTone(chord, STEPS_PER_BAR))];
    hits.teclado = COMP[barInScene % COMP.length].map(h => hit(h.step, h.velocity, chordTone(chord, KEY_LENGTH)));
    if (scene.horns === 'answer' && barInScene % 2 === 1) hits.metais = hornsAnswer(chord);
    if (scene.horns === 'punch') hits.metais = hornsPunch(chord, barInScene);
  }
  hits.tema = melodic(bar, 'tema');
  hits.guitarra = melodic(bar, 'guitarra');
  return hits;
}

// How the background behaves in each scene (brega-background.js): the halo's glow and the rings'
// strength. The engine reads `speed` for the visual clock and blends zoom, rot, hue and keep, which
// this painter does not use.
const LOOK = { zoom: 0, rot: 0, hue: 0, keep: 0, seg: 0, warp: 0, pal: 0, speed: 1 };
const SCENE_LOOKS = {
  introducao: { ...LOOK, glow: 0.45, rings: 0 },
  base: { ...LOOK, glow: 0.5, rings: 0.6 },
  baixo: { ...LOOK, glow: 0.55, rings: 0.8 },
  teclado: { ...LOOK, glow: 0.7, rings: 0.8 },
  guitarra: { ...LOOK, glow: 0.75, rings: 0.9 },
  virada: { ...LOOK, glow: 0.6, rings: 1 },
  refrao: { ...LOOK, glow: 1, rings: 1 },
  breque: { ...LOOK, glow: 0.35, rings: 0.4 },
  vinheta: { ...LOOK, glow: 0.8, rings: 0.9 },
  'refrao-final': { ...LOOK, glow: 1, rings: 1 },
  final: { ...LOOK, glow: 0.8, rings: 0.6 },
};
// Petals leave the wheel on each new chord of the pad: few in the verse, more in the choruses.
const PETALS_BY_SCENE = { teclado: 2, guitarra: 3, refrao: 5, vinheta: 2, 'refrao-final': 6, final: 4, breque: 3 };
const petalBars = bar => {
  const i = sceneIndexOf(bar),
    scene = SCENE_LIST[i];
  return scene.chords?.[bar - SCENE_STARTS[i]] && scene.voices(bar - SCENE_STARTS[i]).includes('cordas') ? PETALS_BY_SCENE[scene.id] || 0 : 0;
};
// The phrase accents that bloom: the first bar of each chorus phrase, the breque's hit and the end.
export const ACCENT_BARS = SCENE_LIST.flatMap((scene, i) => (scene.accents || []).map(bar => SCENE_STARTS[i] + bar));

// ---------- sound: the studio (src/studio.js) ----------
// A dance band played live: every instrument is a recorded take (tools/prepare-takes.mjs,
// CREDITS.md); the band's reverb is a generated plate. The drums keep the grid, as
// the genre's kits and click tracks do (human-feel.md, rule 12), and vary by take, layer and level.
// The players drift with a correlated feel around the keyboard.
const TONE = /^(.+):(-?\d+(?:\.\d+)?)$/; // a pitched hit's tone: what it plays, then its length in sixteenths
const lengthOf = tone => Number(TONE.exec(tone)[2]) * STEP_SECONDS;
/** The notes of a chord's tone (`Am:2:16`), close voiced; the keyboard plays them an octave up. */
const chordNotes = (tone, octaves = 0) => {
  const [symbol, transpose] = tone.split(':');
  return CHORDS[symbol].pad.map(note => midiOf(note) + Number(transpose) + octaves * OCTAVE);
};
const hornNotes = tone => {
  const [, symbol, transpose] = tone.split(':');
  return CHORDS[symbol].horns.map(note => midiOf(note) + Number(transpose));
};
const MEDIO = 1.12; // the middle tom: the high one tuned down and the low one tuned up, to meet
// the stabs' range (C4 to F♯5): the loud trompete takes below A5, the trombone's two top notes
const HIGHEST_TRUMPET = midiOf('A5');
const LOWEST_TROMBONE = midiOf('B3');
const STAB_LAYER = 0.8;
const STAB_LENGTH = 1.5; // sixteenths

const PLATE = 'brega-plate'; // the band's reverb: a bright digital plate (tools/make-brega-plate.mjs)
// The lead's bend: the trompete starts the note a whole tone low and lips up into it.
const BEND_FROM = 2; // semitones below
const BEND_SECONDS = 0.07;
const GUITAR_HOLD = 0.9; // of the written length: the guitar lifts between notes
const SHORT_TAKE = 0.3; // seconds: a longer note plays one of the guitar's longer takes
const BASS_HOLD = 0.85;
const DOTTED_EIGHTH = 3 * STEP_SECONDS;
const KICK_SECONDS = 0.13;
const STUDIO = {
  room: PLATE,
  roomLevel: 1.1,
  output: 0.5, // room for the drums' peaks: the band is not pressed against the master compressor
  lead: 'teclado',
  // one tape echo for the guitar and the lead, a dotted eighth long, to one side
  echo: { time: DOTTED_EIGHTH, feedback: 0.38, lowpass: 3600, highpass: 350, level: 0.55, pan: -0.45, room: 0.4 },
  // the bus: less under 50 Hz and more chest, as the references measure
  tone: [
    { type: 'highpass', frequency: 50, Q: 0.8 },
    { type: 'peaking', frequency: 110, gain: 2, Q: 0.8 },
    { type: 'peaking', frequency: 1500, gain: -2, Q: 0.8 },
    { type: 'highshelf', frequency: 5500, gain: 3 },
  ],
  voices: {
    bumbo: {
      seed: 51,
      role: 'grid',
      gain: 1.05,
      send: 0.06,
      release: 0.07,
      bright: [5000, 16000],
      eq: [
        { type: 'highpass', frequency: 55, Q: 0.9 },
        { type: 'peaking', frequency: 95, gain: 4, Q: 1.1 },
        { type: 'peaking', frequency: 3200, gain: 4, Q: 0.9 },
      ],
      strokes: () => ({ hit: takes('bumbo') }),
      shape: () => ({ stroke: 'hit', length: KICK_SECONDS }), // a kit's bumbo is short: the 808's long tail is cut
    },
    caixa: {
      seed: 52,
      role: 'grid',
      gain: 0.95,
      pan: 0.06,
      send: 0.34, // the caixa's long plate is the sound of the genre's records
      eq: [{ type: 'peaking', frequency: 210, gain: 3, Q: 1 }],
      strokes: () => ({ hit: takes('caixa').filter(take => take.layer >= 0.4) }),
    },
    chimbal: {
      seed: 53,
      role: 'grid',
      gain: 0.95,
      pan: 0.42,
      send: 0.12,
      bright: [7000, 18000],
      // a soft sixteenth between the eighths, now and then
      ghosts: [
        { step: 3, probability: 0.35, velocity: 0.3, tone: 'fechado' },
        { step: 11, probability: 0.45, velocity: 0.3, tone: 'fechado' },
        { step: 15, probability: 0.3, velocity: 0.35, tone: 'fechado' },
      ],
      strokes: () => ({ fechado: takes('chimbal-fechado'), aberto: takes('chimbal-aberto') }),
    },
    tom: {
      seed: 54,
      role: 'grid',
      gain: 0.85,
      pan: -0.25,
      send: 0.3,
      strokes: () => ({
        agudo: takes('brega-tom-agudo'),
        medio: takes(['brega-tom-agudo', { rate: 1 / MEDIO }], ['brega-tom-grave', { rate: MEDIO }]),
        grave: takes('brega-tom-grave'),
      }),
    },
    baixo: {
      seed: 55,
      role: 'follower',
      gain: 0.8,
      send: 0.03,
      release: 0.05,
      bright: [900, 4500],
      eq: [
        { type: 'highpass', frequency: 55, Q: 0.7 },
        { type: 'peaking', frequency: 130, gain: 4, Q: 0.9 },
        { type: 'peaking', frequency: 800, gain: 2, Q: 1 },
      ],
      zone: 5,
      maxZone: 5,
      // the picked notes, and the fingered G2 for the top of the walk (the fingered A2 joins them in round two, #94)
      strokes: () => ({ nota: takes('baixo').filter(take => !take.file.endsWith('-11')) }),
      shape: tone => ({ stroke: 'nota', notes: [Number(TONE.exec(tone)[1])], length: lengthOf(tone) * BASS_HOLD }),
    },
    cordas: {
      seed: 56,
      role: 'follower',
      gain: 0.16,
      pan: -0.1,
      send: 0.45,
      attack: 0.14, // the pad swells in
      release: 0.45,
      zone: 4,
      maxZone: 5,
      bright: [3500, 9000],
      eq: [{ type: 'highpass', frequency: 180, Q: 0.7 }],
      chorus: { rate: 0.45, depth: 0.004, mix: 0.6 },
      strokes: () => ({ acorde: takes('brega-cordas') }),
      shape: tone => ({ stroke: 'acorde', notes: chordNotes(tone), length: lengthOf(tone) }),
    },
    teclado: {
      seed: 57,
      role: 'lead',
      gain: 0.3,
      pan: 0.38,
      send: 0.22,
      release: 0.06,
      eq: [{ type: 'highpass', frequency: 220, Q: 0.7 }],
      zone: 4,
      maxZone: 5,
      chorus: { rate: 0.8, depth: 0.003, mix: 0.5 },
      strokes: () => ({ acorde: takes('brega-teclado') }),
      shape: tone => ({ stroke: 'acorde', notes: chordNotes(tone, 1), length: lengthOf(tone), strum: 0.006 }),
    },
    tema: {
      seed: 58,
      role: 'follower',
      gain: 0.42,
      pan: 0.05,
      send: 0.35,
      echo: 0.18,
      release: 0.1,
      zone: 4,
      maxZone: 5,
      bright: [5000, 14000],
      // sustained takes with the player's own vibrato; a sixteenth is a tongued, staccato take
      strokes: () => ({ nota: takes('trompete-sus'), curta: takes('trompete-stac').filter(take => take.root < HIGHEST_TRUMPET) }),
      shape: tone => {
        const [, note, length] = TONE.exec(tone),
          bend = note.startsWith(BEND),
          midi = Number(bend ? note.slice(BEND.length) : note);
        if (Number(length) === 1) return { stroke: 'curta', notes: [midi] };
        return bend
          ? { stroke: 'nota', notes: [midi - BEND_FROM], length: lengthOf(tone), glide: { semitones: BEND_FROM, at: 0, over: BEND_SECONDS } }
          : { stroke: 'nota', notes: [midi], length: lengthOf(tone) };
      },
    },
    guitarra: {
      seed: 59,
      role: 'follower',
      gain: 0.5,
      pan: -0.3,
      send: 0.3,
      echo: 0.45,
      release: 0.15,
      zone: 2, // a note plays its own take or a neighbour's: retuned further, the pick and the body move from note to note (#80)
      maxZone: 4,
      // more body and less edge: with the guitar in front the scene was short of the references from 500 Hz to 1 kHz, and over them from 2 to 4 kHz
      eq: [
        { type: 'highpass', frequency: 160, Q: 0.7 },
        { type: 'peaking', frequency: 700, gain: 4, Q: 0.8 },
        { type: 'peaking', frequency: 3000, gain: -3, Q: 0.8 },
      ],
      chorus: { rate: 0.8, depth: 0.0014, mix: 0.5 }, // bends each copy by 12 cents: a pedal's width, not a wobble
      strokes: () => ({ nota: takes('brega-solinho', 'brega-solinho-longo'), longa: takes('brega-solinho-longo') }),
      shape: tone => {
        const [notes] = tone.split(':'),
          length = lengthOf(tone) * GUITAR_HOLD;
        return { stroke: length > SHORT_TAKE ? 'longa' : 'nota', notes: notes.split(',').map(Number), length, strum: 0.012 };
      },
    },
    metais: {
      seed: 60,
      role: 'follower',
      gain: 0.45,
      pan: 0.25,
      send: 0.32,
      strokes: () => ({
        stab: [
          ...takes('trompete-stac').filter(take => take.layer > STAB_LAYER && take.root < HIGHEST_TRUMPET),
          ...takes('trombone-stac').filter(take => take.root > LOWEST_TROMBONE),
        ],
        'queda-a': takes('brega-queda').slice(0, 1),
        'queda-e': takes('brega-queda').slice(1),
      }),
      shape: tone => (tone.startsWith('stab:') ? { stroke: 'stab', notes: hornNotes(tone), length: STEP_SECONDS * STAB_LENGTH } : { stroke: tone }),
    },
  },
};
// One option per instrument, so the desktop gives each its volume.
const SOUND_CHOICES = recordedChoices(STUDIO, [
  ['bumbo', 'bumbo', ['bumbo'], 'bumbo eletrônico'],
  ['caixa', 'caixa', ['caixa'], 'caixa gravada'],
  ['chimbal', 'chimbal', ['chimbal'], 'chimbal gravado'],
  ['tom', 'tom', ['tom'], 'tons gravados'],
  ['baixo', 'baixo', ['baixo'], 'baixo elétrico'],
  ['cordas', 'naipe de cordas', ['cordas'], 'violas'],
  ['teclado', 'teclado', ['teclado'], 'piano FM'],
  ['guitarra', 'guitarra', ['guitarra'], 'guitarra limpa'],
  ['metais', 'naipe de metais', ['metais', 'tema'], 'trompetes e trombones'],
]);

// ---------- copy ----------
const countFromOne = steps => steps.map(step => step + 1).join(BETWEEN);
const DRUMMING = new Set(SCENE_LIST.flatMap(scene => [...Array(scene.bars).keys()].flatMap(bar => scene.voices(bar))));
const READ = {
  tempo: 'andamento',
  tempoValue: `${BPM} BPM, do início ao fim`,
  meter: 'compasso',
  meterValue: `${BEATS_PER_BAR}/4, ${STEPS_PER_BAR} semicolcheias`,
  bar: '1 compasso',
  barValue: `${BAR_SECONDS.toFixed(2).replace('.', ',')} s`,
  key: 'tom',
  keyValue: 'lá menor',
  theme: 'tema',
  themeValue: `${THEME.length} compassos`,
  groove: 'xacumbum',
  grooveValue: '3 + 3 + 2: bumbo, bumbo, caixa',
  withBumbo: 'com o bumbo',
  bassValue: 'fundamental e quinta, depois anda',
  progression: 'harmonia',
  stabs: 'acordes curtos',
  pad: 'cordas',
  padValue: 'um acorde por compasso',
  thirds: 'terças',
  thirdsValue: 'a segunda voz uma terça abaixo',
  high: 'agudo',
  middle: 'médio',
  low: 'grave',
  chorus: 'refrão',
  chorusValue: `${THEME.length} compassos, a guitarra responde`,
  pause: 'compasso de pausa',
  heartbeat: 'bumbo sozinho',
  question: 'pergunta',
  answer: 'resposta',
  keyChange: 'modulação',
  keyChangeValue: 'um tom acima: si menor',
  scenes: 'cenas',
  voices: 'vozes',
  bars: 'compassos',
  howItEnds: 'como termina',
  endValue: 'virada e acorde final',
};
const COPY = {
  name: 'brega',
  // the words of its own graphics (src/rhythms/brega-graphics.js)
  graphics: {
    label: 'Cifras: o acorde de cada compasso da cena, o que soa agora em destaque. Bateria vista de cima: cada peça acende quando é tocada.',
    chords: 'cifras',
    kit: 'bateria',
    toms: { agudo: READ.high, medio: READ.middle, grave: READ.low }, // the names the Virada's readout gives them
  },
  description: 'Brega do Recife: o xacumbum da bateria, baixo, teclado, cordas, guitarra em terças e metais, um de cada vez e depois juntos, em lá menor.', // the page's search and preview description
  themeColor: BREGA_PALETTE.ground, // the page's theme-color: the rhythm's own ground colour
  feminineInstruments: ['caixa', 'guitarra'], // "som da caixa", "som do bumbo"
  scenes: {
    introducao: { chip: 'Introdução', eyebrow: 'a banda inteira, o tema no trompete', title: 'Brega' },
    base: { chip: 'Base', eyebrow: 'xacumbum: bumbo, bumbo, caixa', title: 'Base' },
    baixo: { chip: 'Baixo', eyebrow: 'o baixo anda com o bumbo', title: 'Baixo' },
    teclado: { chip: 'Teclado', eyebrow: 'cordas e acordes curtos', title: 'Teclado' },
    guitarra: { chip: 'Guitarra', eyebrow: 'solinho em terças', title: 'Guitarra' },
    virada: { chip: 'Virada', eyebrow: 'virada de tons', title: 'Virada' },
    refrao: { chip: 'Refrão', eyebrow: 'o tema no trompete, a guitarra responde', title: 'Refrão' },
    breque: { chip: 'Breque', eyebrow: 'pausa de um compasso', title: 'Breque' },
    vinheta: { chip: 'Vinheta', eyebrow: 'metais respondem à guitarra', title: 'Vinheta' },
    'refrao-final': { chip: 'Refrão final', eyebrow: 'um tom acima', title: 'Refrão final' },
    final: { chip: 'Final', eyebrow: 'tema e acorde final', title: 'Fim' },
  },
  patterns: {},
  voices: {
    bumbo: 'bumbo',
    caixa: 'caixa',
    chimbal: 'chimbal',
    tom: 'tom',
    baixo: 'baixo',
    cordas: 'cordas',
    teclado: 'teclado',
    guitarra: 'guitarra',
    tema: 'tema',
    metais: 'metais',
  },
  instruments: {},
  hands: {},
  centre: { cut: 'BREQUE', end: 'FIM' },
  read: READ,
};

// ---------- readout layouts ----------
const T = READ;
/** One bar of hits as marks: a stroke for a loud hit, a soft stroke for a soft one. */
const marks = hits => hits.reduce((bar, h) => bar.with(h.step, h.velocity > SOFT ? 'strong' : 'soft'), marksAt(STEPS_PER_BAR, []));
const seqRow = (voice, text, hits) => ({ name: text, color: VOICES[voice].color, inst: voice, marks: marks(hits), count: hits.length });
const rows = (...list) => notation(STEPS_PER_BEAT, list);
const SHORT = 1;

/** The melody roll of a scene: its melodic voices, bar by bar (the guitar's two lines alike). */
function sceneRoll(scene, voices, band) {
  const lines = voices
    .filter(voice => LINES[voice])
    .flatMap(voice => {
      const notesOf = pick =>
        [...Array(scene.bars).keys()].flatMap(bar =>
          (LINES[voice].get(scene.start + bar) || []).map(note => ({ slot: bar * STEPS_PER_BAR + note.step, midi: pick(note), length: note.length || SHORT })),
        );
      const upper = { id: voice, color: VOICES[voice].color, notes: notesOf(note => note.midi) };
      return voice === 'guitarra' ? [upper, { id: voice, color: VOICES[voice].color, notes: notesOf(note => note.lower) }] : [upper];
    });
  const horns =
    voices.includes('metais') && scene.horns === 'answer'
      ? [...Array(scene.bars).keys()]
          .filter(bar => bar % 2 === 1)
          .map(bar => ({
            slot: bar * STEPS_PER_BAR + HORN_STABS[0],
            midi: midiOf(CHORDS[scene.chords[bar]].horns.at(-1)),
            length: HORN_FALL - HORN_STABS[0] + STEPS_PER_BEAT,
          }))
      : [];
  if (horns.length) lines.push({ id: 'metais', color: VOICES.metais.color, notes: horns });
  return rollReadout({ bars: scene.bars, stepsPerBar: STEPS_PER_BAR, stepsPerBeat: STEPS_PER_BEAT, lines, band });
}
const progression = chords => chords.map(symbol => CHORDS[symbol].symbol).join(BETWEEN);
const sceneOf = id => ({ ...SCENE_LIST.find(scene => scene.id === id), start: SCENE_STARTS[SCENE_LIST.findIndex(scene => scene.id === id)] });

const LAYOUTS = {
  introducao: () =>
    row(label(T.tempo), T.tempoValue) +
    row(label(T.meter), T.meterValue) +
    row(label(T.bar), T.barValue) +
    row(label(T.key), T.keyValue) +
    row(label(T.theme, COLOR.tema), T.themeValue, 'metais'),
  base: () =>
    rows(seqRow('bumbo', COPY.voices.bumbo, BEAT.bumbo), seqRow('caixa', COPY.voices.caixa, BEAT.caixa), seqRow('chimbal', COPY.voices.chimbal, BEAT.chimbal)) +
    row(label(T.groove), T.grooveValue),
  baixo: () => {
    const bass = bassBar(sceneOf('baixo').start, 0, chordAt(sceneOf('baixo').start));
    return rows(seqRow('bumbo', COPY.voices.bumbo, BEAT.bumbo), seqRow('baixo', COPY.voices.baixo, bass)) + row(label(T.withBumbo), T.bassValue, 'baixo');
  },
  teclado: () =>
    row(label(T.progression), progression(BASE_CHORDS)) +
    rows(seqRow('teclado', COPY.voices.teclado, COMP[0])) +
    row(label(T.stabs, COLOR.teclado), countFromOne(COMP[0].map(h => h.step)), 'teclado') +
    row(label(T.pad, COLOR.cordas), T.padValue, 'cordas'),
  virada: () =>
    rows(
      ...['agudo', 'medio', 'grave'].map((tone, i) =>
        seqRow(
          'tom',
          [T.high, T.middle, T.low][i],
          FILL_WHOLE.filter(([, t]) => t === tone).map(([step]) => hit(step, PLAIN)),
        ),
      ),
    ),
  breque: () =>
    stats('two', stat(1, T.pause, COLOR.caixa), stat(HEARTBEAT.length, T.heartbeat, COLOR.bumbo)) + rows(seqRow('bumbo', COPY.voices.bumbo, HEARTBEAT)),
};
const ROLLS = {
  guitarra: scene => ({ ...sceneRoll(scene, ['guitarra']), rows: row(label(T.thirds, COLOR.guitarra), T.thirdsValue, 'guitarra') }),
  refrao: scene => ({ ...sceneRoll(scene, ['tema', 'guitarra']), rows: row(label(T.chorus, COLOR.tema), T.chorusValue, 'metais') }),
  vinheta: scene => ({
    ...sceneRoll(scene, ['guitarra', 'metais']),
    rows: row(label(T.question, COLOR.guitarra), COPY.voices.guitarra, 'guitarra') + row(label(T.answer, COLOR.metais), COPY.voices.metais, 'metais'),
  }),
  'refrao-final': scene => ({
    ...sceneRoll(scene, ['tema', 'guitarra']),
    rows: row(label(T.keyChange), T.keyChangeValue),
  }),
};
const FINAL = show =>
  stats('', stat(SCENE_LIST.length, T.scenes, COLOR.tema), stat(DRUMMING.size, T.voices, COLOR.bumbo), stat(show.totalBars, T.bars, fgAlpha(1))) +
  row(label(T.howItEnds), T.endValue);
const FOCUS = { base: '', baixo: 'baixo', teclado: 'teclado', guitarra: 'guitarra', virada: 'tom', breque: 'bumbo' };

/**
 * The readout for a scene: its markup, the roll whose cursor follows the bar, and the instrument the
 * whole readout is about (`focus`, '' for none), so a muted one shows disabled.
 */
function readout(scene, show) {
  const focus = FOCUS[scene.id] || '';
  if (ROLLS[scene.id]) {
    const { markup, score, rows } = ROLLS[scene.id](scene);
    return { markup: rows + markup, score, focus };
  }
  const layout = scene.id === 'final' ? FINAL : LAYOUTS[scene.id] || (() => '');
  return { markup: layout(show), score: null, focus };
}

export const BREGA = {
  id: 'brega',
  ...straightMeter(BPM, BEATS_PER_BAR, STEPS_PER_BEAT),
  scenes: SCENE_LIST,
  sceneDefaults: {},
  barHits,
  voices: VOICES,
  shapeVoices: ['baixo', 'tema'], // the voices whose hits draw a shape on the wheel, in drawing order
  looks: SCENE_LOOKS,
  background: {
    create: options => createBregaPainter({ ...options, beatsPerBar: BEATS_PER_BAR, barSeconds: BAR_SECONDS, petalBars, accentBars: ACCENT_BARS }),
  },
  readout,
  // its own graphics in the stage's main square: the chord chart and the drum kit's map (#49)
  graphics: { ids: BREGA_GRAPHICS, create: (element, context) => createBregaGraphics(element, { ...context, symbolAt: chordSymbolAt }) },
  waves: null,
  sounds: studioSounds(STUDIO, SOUND_CHOICES, 'refrao-final'), // every instrument but the tom plays its part there
  copy: COPY,
};
