// The frevo package: its show script, its sounds and the rules its music and colours keep
// (docs/frevo.md).
import assert from 'node:assert/strict';
import { existsSync, statSync } from 'node:fs';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { isDeepStrictEqual } from 'node:util';
import { meterOf } from '../src/music.js';
import { CAIXA_CELL, FREVO, FREVO_LINES, MAX_BORROW, midiOf, nearestSample, PANDEIRO_BAR, soundingIn } from '../src/rhythms/frevo.js';
import { FREVO_PALETTE } from '../src/rhythms/frevo-background.js';
import { BARS_PER_PAGE, barLayout, barPieces, FREVO_GRAPHICS, spell, valvesFor, withAccidentals } from '../src/rhythms/frevo-graphics.js';
import { createShow } from '../src/show.js';
import { planStudio } from '../src/studio.js';
import { COLORS } from '../src/theme.js';

const show = createShow(FREVO);
const DEFAULTS = Object.fromEntries(FREVO.sounds.choices.map(choice => [choice.id, choice.defaultOption]));
const soundPath = (name, extension) => fileURLToPath(new URL(`../sounds/${name}${extension}`, import.meta.url));
const allFiles = choices => [...FREVO.sounds.choices.flatMap(c => c.files(choices[c.id])), ...FREVO.sounds.fixedFiles];
const PHONE_BYTES = 880_000; // every default sample of the melodic show, before Play (docs/frevo.md)

const BASE = ['surdo', 'tarol', 'pandeiro', 'tuba'];
const HORNS = ['trombone', 'trompete', 'sax', 'clarinete'];
const STEPS = 8; // sixteenths in a bar
/** A voice's written notes that start in a bar of a scene, as [step, note, sixteenths]. */
const lineIn = (voice, id, bar) => (FREVO_LINES[voice].get(show.sceneById(id).start + bar) || []).map(note => [note.step, note.note, note.steps]);

test('frevo is 2/4 at 144 BPM on an 8-step wheel: seven scenes as the script lists them, about 1:30', () => {
  const meter = meterOf(FREVO);
  assert.equal(FREVO.bpm, 144); // the middle of the four references' tempos (docs/frevo.md, Round two)
  assert.equal(meter.stepsPerBar, STEPS);
  assert.deepEqual(
    show.SCENES.map(scene => [scene.id, scene.bars]),
    [
      ['entrada', 16],
      ['la-e-ca', 16],
      ['base', 8],
      ['fotografia', 8],
      ['segunda', 16],
      ['repeticao', 16],
      ['final', 20],
    ],
  );
  assert.ok(show.TOTAL_BARS >= 96 && show.TOTAL_BARS <= 112, `${show.TOTAL_BARS} bars`); // 80 to 93 s at this tempo
  for (let bar = 0; bar < show.TOTAL_BARS; bar++)
    for (const h of show.hitsInBar(bar)) {
      assert.ok(h.grid >= bar && h.grid < bar + 1, `${h.voice} at ${h.grid} is outside bar ${bar}`);
      assert.equal(h.swing, 0, 'frevo has no swing');
    }
});

test('the whole orchestra plays from the first bar, and no scene has fewer voices than the base', () => {
  const voicesIn = bar => new Set(show.hitsInBar(bar).map(h => h.voice));
  // the first bar is the pick-up: the caixa rolls into its rufo and every voice is in by beat 2, inside the first second
  assert.deepEqual([...voicesIn(0)].sort(), Object.keys(FREVO.voices).sort());
  assert.ok(meterOf(FREVO).barSeconds < 1);
  assert.deepEqual([...voicesIn(1)].sort(), Object.keys(FREVO.voices).sort());
  // every plain bar of every scene plays the whole base; the bars that are not plain are the rolls, the stop and the last chord
  const special = [];
  for (let bar = 0; bar < show.TOTAL_BARS; bar++) {
    const scene = show.sceneAt(bar);
    if (scene.mode(bar - scene.start) !== 'normal') special.push(`${scene.id} ${bar - scene.start}`);
    else for (const voice of BASE) assert.ok(voicesIn(bar).has(voice), `bar ${bar} of ${scene.id} has no ${voice}`);
  }
  assert.deepEqual(special, ['entrada 0', 'fotografia 6', 'fotografia 7', 'segunda 0', 'final 16', 'final 17', 'final 18', 'final 19']);
  // every scene but the first declares how it is entered, and no boundary of the show is cold
  assert.ok(show.SCENES.slice(1).every(scene => scene.leadIn !== null));
  assert.deepEqual(
    show.boundaries().filter(boundary => boundary.cold),
    [],
  );
});

test('the caixa cell is twelve sixteenths, then the rufo, over two bars', () => {
  const tokens = CAIXA_CELL.join(' ').split(' ');
  assert.equal(tokens.filter(token => token === 'X' || token === 'x').length, 12);
  assert.equal(tokens.indexOf('r'), 12);
});

test('the pandeiro plays a sixteenth-note ostinato: every step of the bar, grave on each beat', () => {
  const bar = show.sceneById('base').start;
  const steps = show
    .hitsInBar(bar)
    .filter(h => h.voice === 'pandeiro')
    .map(h => h.hit.step)
    .sort((a, b) => a - b);
  assert.deepEqual(steps, [...Array(meterOf(FREVO).stepsPerBar).keys()]);
  assert.deepEqual(
    PANDEIRO_BAR.split(' ').flatMap((token, step) => (token === 'X' ? [step] : [])),
    [0, FREVO.stepsPerBeat],
  );
});

test('every note plays a take within four semitones of it, the nearest within two, and every take exists', () => {
  const plan = planStudio(FREVO, show, DEFAULTS);
  for (const events of plan.values())
    for (const event of events)
      for (const source of event.sources) {
        assert.ok(existsSync(soundPath(source.file, '.m4a')), `${source.file} is missing`);
        assert.ok(Math.abs(Math.log2(source.rate) * 12) <= MAX_BORROW + 1e-9, `${event.voice} ${source.file} retunes too far`);
      }
  assert.deepEqual(nearestSample('trompete', 'bb5').slice(2), [1]);
  for (const [voice, line] of Object.entries(FREVO_LINES))
    for (const note of [...line.values()].flat()) assert.ok(note.stroke, `${voice} ${note.note} has no take`);
  assert.equal(midiOf('bb4'), 70);
});

test('every sound option has its files beside their WAV masters; the phone set stays under 880 KB', () => {
  for (const choice of FREVO.sounds.choices)
    for (const [option] of choice.options)
      for (const name of allFiles({ ...DEFAULTS, [choice.id]: option })) {
        assert.ok(existsSync(soundPath(name, '.m4a')), `${name}.m4a`);
        assert.ok(existsSync(soundPath(name, '.wav')), `${name}.wav`);
      }
  const bytes = allFiles(DEFAULTS).reduce((sum, name) => sum + statSync(soundPath(name, '.m4a')).size, 0);
  assert.ok(bytes < PHONE_BYTES, `the default samples weigh ${bytes} bytes`);
});

test('the first part is played three times, each after its pick-up bar, and the second part moves to the relative major', () => {
  const THEME_BARS = 14; // the bars every statement shares after its pick-up bar; its last note leads somewhere else each time
  for (const scene of ['la-e-ca', 'final'])
    for (let bar = 1; bar <= THEME_BARS; bar++) assert.deepEqual(lineIn('sax', scene, bar), lineIn('sax', 'entrada', bar), `${scene}, bar ${bar}`);
  // a scene with the tune opens on its pick-up: three notes on beat 2 of its first bar
  for (const scene of ['entrada', 'la-e-ca', 'fotografia', 'final'])
    assert.deepEqual(
      lineIn('sax', scene, 0).map(([step, note]) => [step, note]),
      [
        [4, 'd4'],
        [6, 'g4'],
        [7, 'a4'],
      ],
      `no pick-up in ${scene}`,
    );
  assert.notDeepEqual(lineIn('sax', 'segunda', 1), lineIn('sax', 'entrada', 1));
  const scenes = Object.fromEntries(FREVO.scenes.map(scene => [scene.id, scene]));
  assert.equal(scenes.entrada.chords[1], 'Gm');
  assert.equal(scenes.segunda.chords[1], 'Bb');
  assert.equal(scenes.final.chords.at(-1), 'Gm', 'the show ends on the tonic');
});

test('the fanfare is the pick-up and the first two bars of the tune, by palhetas, trompetes and trombones in octaves, three times', () => {
  // bar of the fanfare, step, note name without its octave, sixteenths
  const FANFARE = [
    [0, 4, 'd', 2],
    [0, 6, 'g', 1],
    [0, 7, 'a', 1],
    [1, 0, 'bb', 4],
    [1, 4, 'a', 2],
    [1, 6, 'g', 2],
    [2, 0, 'd', 6],
    [2, 6, 'c', 1],
    [2, 7, 'bb', 1],
  ];
  const from = (voice, start) =>
    [0, 1, 2].flatMap(bar => (FREVO_LINES[voice].get(start + bar) || []).map(note => [bar, note.step, note.note.replace(/\d/, ''), note.steps]));
  const together = [...Array(show.TOTAL_BARS).keys()].filter(bar =>
    ['sax', 'trompete', 'trombone'].every(voice => isDeepStrictEqual(from(voice, bar), FANFARE)),
  );
  assert.deepEqual(
    together,
    ['entrada', 'fotografia', 'final'].map(id => show.sceneById(id).start),
  );
  assert.deepEqual(together, [0, 40, 80]);
  // the palhetas' notes, and the trombones an octave under them wherever they have a take
  const notes = (voice, start) => [0, 1, 2].flatMap(bar => (FREVO_LINES[voice].get(start + bar) || []).map(note => note.note));
  for (const start of together) {
    assert.deepEqual(notes('sax', start), ['d4', 'g4', 'a4', 'bb4', 'a4', 'g4', 'd5', 'c5', 'bb4']);
    assert.deepEqual(notes('trombone', start), ['d4', 'g3', 'a3', 'bb3', 'a3', 'g3', 'd4', 'c4', 'bb3']);
    assert.deepEqual(notes('trompete', start), ['d5', 'g4', 'a4', 'bb4', 'a4', 'g4', 'd5', 'c5', 'bb4']);
    // and they sound: each of the three bars strikes every horn
    for (const bar of [0, 1, 2])
      for (const voice of HORNS)
        assert.ok(
          show.hitsInBar(start + bar).some(h => h.voice === voice),
          `${voice} in bar ${start + bar}`,
        );
  }
});

test('the fotografia stops for one bar, everyone on 1 and then silence, and the caixa rolls back in; the last chord is held to the last step', () => {
  const { barSeconds } = meterOf(FREVO),
    stepSeconds = barSeconds / STEPS,
    fotografia = show.sceneById('fotografia');
  const cuts = [...Array(fotografia.bars).keys()].filter(bar => fotografia.mode(bar) === 'cut');
  assert.equal(cuts.length, 1);
  const stop = fotografia.start + cuts[0],
    struck = show.hitsInBar(stop),
    after = show.hitsInBar(stop + 1);
  assert.deepEqual([...new Set(struck.map(h => h.hit.step))], [0]);
  assert.deepEqual([...new Set(struck.map(h => h.voice))].sort(), Object.keys(FREVO.voices).sort());
  // the horns' chord is short, and nothing is struck from the sixteenth after it to the next bar
  for (const voice of HORNS)
    assert.ok(
      FREVO_LINES[voice].get(stop).every(note => note.staccato && note.steps === 1),
      `${voice} holds the stop's chord`,
    );
  const silence = (STEPS - 1 + Math.min(...after.map(h => h.hit.step))) * stepSeconds;
  assert.ok(silence >= 0.4, `the stop's silence is ${silence.toFixed(2)} s`);
  // the caixa alone comes back, swelling, and its rufo falls under the pick-up of the second part
  assert.deepEqual([...new Set(after.map(h => h.voice))], ['tarol']);
  const velocities = [...after, ...show.hitsInBar(stop + 2).filter(h => h.voice === 'tarol' && h.hit.tone !== 'muted')].map(h => h.hit.velocity);
  assert.deepEqual(
    [...velocities].sort((a, b) => a - b),
    velocities,
  );
  assert.equal(show.sceneAt(stop + 2).id, 'segunda');
  assert.ok(show.hitsInBar(stop + 2).some(h => h.voice === 'tarol' && h.hit.tone === 'rufo' && h.hit.step === FREVO.stepsPerBeat));
  assert.deepEqual(lineIn('sax', 'segunda', 0), [
    [4, 'f4', 2],
    [6, 'bb4', 1],
    [7, 'c5', 1],
  ]);

  // the end: every horn's last note starts on a downbeat, lasts two bars and ends on the show's last step
  const totalSteps = show.TOTAL_BARS * STEPS,
    final = show.sceneById('final');
  for (const voice of HORNS) {
    const last = [...FREVO_LINES[voice].values()].flat().reduce((a, b) => (b.bar * STEPS + b.step > a.bar * STEPS + a.step ? b : a));
    assert.deepEqual([last.step, last.steps, last.bar * STEPS + last.step + last.steps], [0, 2 * STEPS, totalSteps], `${voice}'s last note`);
  }
  assert.deepEqual(
    ['sax', 'trompete', 'trombone'].map(voice => lineIn(voice, 'final', final.bars - 2)[0][1]),
    ['bb4', 'bb5', 'd4'], // the fanfare's first note on top of the tonic chord
  );
  assert.equal(final.isEnd, true);
  assert.deepEqual(show.hitsInBar(show.TOTAL_BARS - 1), []); // nothing new in the last bar: the chord rings
  // the studio stops each held note inside the show, with room for its release
  const plan = planStudio(FREVO, show, DEFAULTS);
  let held = 0;
  for (const [step, events] of plan)
    for (const event of events) {
      if (step < totalSteps - 2 * STEPS || event.length === null) continue; // a stroke with no length rings as it was played
      held++;
      assert.ok(step * stepSeconds + event.length < show.TOTAL_SECONDS - 0.1, `${event.voice} rings to ${(step * stepSeconds + event.length).toFixed(2)} s`);
    }
  assert.equal(held, HORNS.length);
});

test("the second part is played twice: the repeat runs in sixteenths and holds the saxofones' highest note of the show", () => {
  const pitches = (voice, id, bar) => lineIn(voice, id, bar).map(([step, note]) => [step, note]);
  const PART_BARS = [...Array(15).keys()].map(bar => bar + 1); // after the pick-up bar
  const changed = PART_BARS.filter(bar => !isDeepStrictEqual(pitches('sax', 'repeticao', bar), pitches('sax', 'segunda', bar)));
  assert.deepEqual(changed, [2, 4, 8, 9, 11]);
  // a run: five sixteenths or more, one after the other
  const runOf = bar => {
    const steps = lineIn('sax', 'repeticao', bar)
      .filter(([, , length]) => length === 1)
      .map(([step]) => step);
    return steps.filter((step, i) => i === 0 || step === steps[i - 1] + 1).length;
  };
  for (const bar of [2, 4, 8, 11]) assert.ok(runOf(bar) >= 4, `bar ${bar} of the repeat runs ${runOf(bar)} sixteenths`);
  assert.equal(runOf(8), STEPS); // a whole bar up the scale, into the top note
  // the clarinete keeps the tune under the runs, and the metais leave the saxofones' own runs free
  for (const bar of PART_BARS) assert.deepEqual(pitches('clarinete', 'repeticao', bar), pitches('sax', 'segunda', bar), `bar ${bar}`);
  for (const bar of [2, 4, 11]) assert.deepEqual(lineIn('trompete', 'repeticao', bar), []);
  // the top
  const all = [...FREVO_LINES.sax.values()].flat(),
    top = all.filter(note => note.midi === Math.max(...all.map(each => each.midi)));
  assert.deepEqual(
    top.map(note => [note.note, show.sceneAt(note.bar).id, note.bar - show.sceneById('repeticao').start, note.steps]),
    [['bb5', 'repeticao', 9, 6]],
  );
  assert.match(FREVO.readout(show.sceneById('repeticao')).markup, /nota mais alta<\/span><span>si♭</);
});

test('the horns sing: held notes of many lengths, sections of several players, the metais in the gaps of the tune', () => {
  const plan = planStudio(FREVO, show, DEFAULTS);
  const events = voice => [...plan.values()].flat().filter(event => event.voice === voice);
  const sung = events('sax').filter(event => event.length !== null); // all but the stop's staccato chord
  const lengths = new Set(sung.map(event => event.length.toFixed(2)));
  assert.ok(lengths.size >= 6, `the saxofones play ${lengths.size} note lengths`);
  assert.ok(Math.max(...sung.map(event => event.length)) > meterOf(FREVO).beatSeconds, 'no held note longer than a beat');
  const section = event => event.sources.length >= 2 && new Set(event.sources.map(source => source.file)).size === event.sources.length;
  // the saxofones: two players on two takes; one player only from the F up, where their takes end
  const alone = events('sax').filter(event => !section(event));
  assert.ok(
    alone.every(
      event => event.sources.length === 1 && Math.log2(event.sources[0].rate) * 12 + midiOf(event.sources[0].file.split('-').at(-1)) >= midiOf('f5') - 1e-9,
    ),
    'a saxofone note with one player, or two on one take',
  );
  assert.ok(alone.length < events('sax').length / 10, `${alone.length} saxofone notes with one player`);
  assert.ok(
    events('trompete')
      .filter(event => event.stroke === 'curta')
      .every(section),
    'a staccato trompete note with one player',
  );
  // an answer sounds while the tune holds a note: the saxofones start no note from its first step to its last
  const laEca = show.sceneById('la-e-ca');
  for (let bar = laEca.start; bar < laEca.start + laEca.bars; bar++) {
    const answer = FREVO_LINES.trompete.get(bar) || [];
    if (!answer.some(note => note.staccato) || answer.length < 3) continue;
    const tune = (FREVO_LINES.sax.get(bar) || []).filter(note => note.step >= answer[0].step && note.step <= answer.at(-1).step);
    assert.deepEqual(tune, [], `bar ${bar + 1}: the tune moves under the answer`);
  }
});

/** WCAG relative luminance and contrast. */
const luminance = hex => {
  const channel = i => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * channel(1) + 0.7152 * channel(3) + 0.0722 * channel(5);
};
const contrast = (a, b) => (Math.max(luminance(a), luminance(b)) + 0.05) / (Math.min(luminance(a), luminance(b)) + 0.05);

test('each voice reads at 3:1 on the wheel, and no red passes R/(R+G+B) 0.8', () => {
  for (const [voice, { color }] of Object.entries(FREVO.voices)) assert.ok(contrast(color, COLORS.void) >= 3, `${voice} ${color}`);
  for (const hex of [...Object.values(FREVO_PALETTE), ...Object.values(FREVO.voices).map(v => v.color)]) {
    const [r, g, b] = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16));
    assert.ok(r / (r + g + b) < 0.8, hex);
  }
});

// ---------- its own graphics: the tune's score and the trompete's valves (#55) ----------
const STEPS_PER_BAR = STEPS;
const startOf = id => show.sceneById(id).start;
const TUNE = startOf('entrada') + 1; // the first bar of the tune, after its pick-up bar
const [G4, B4, D5] = [32, 34, 36]; // degrees: a note's place among the seven of each octave, as a staff writes it
/** A bar's pieces as short text: `34b:1` a B flat of one sixteenth, `r4` a rest, `~` a tie on that side. */
const written = bar =>
  barPieces(soundingIn('sax', bar), STEPS_PER_BAR).map(piece =>
    piece.rest
      ? `r${piece.steps}`
      : `${piece.tiedFrom ? '~' : ''}${piece.degree}${{ '-1': 'b', 0: '', 1: 's' }[piece.alter]}:${piece.steps}${piece.tiedTo ? '~' : ''}`,
  );

test('a length is written with the fewest note values, and a bar as its notes, ties and rests', () => {
  assert.deepEqual(FREVO.graphics.ids, FREVO_GRAPHICS);
  assert.deepEqual(
    [1, 2, 3, 4, 5, 6, 7, 8].map(steps => spell(steps)),
    [[1], [2], [3], [4], [4, 1], [6], [6, 1], [8]],
  );
  // a bar with nothing is one rest of the whole bar; a gap inside a bar is never a dotted rest
  assert.deepEqual(barPieces([], STEPS_PER_BAR), [{ step: 0, steps: STEPS_PER_BAR, rest: true }]);
  assert.deepEqual(
    barPieces([{ step: 7, steps: 1, degree: G4, alter: 0 }], STEPS_PER_BAR).map(piece => [piece.step, piece.steps, piece.rest]),
    [
      [0, 4, true],
      [4, 2, true],
      [6, 1, true],
      [7, 1, false],
    ],
  );
  // five sixteenths are a quarter tied to a sixteenth, and both light as the one note they write
  const five = barPieces([{ step: 0, steps: 5, degree: D5, alter: 0 }], STEPS_PER_BAR);
  assert.deepEqual(
    five.map(piece => [piece.steps, piece.rest, piece.tiedFrom ?? null, piece.tiedTo ?? null]),
    [
      [4, false, false, true],
      [1, false, true, false],
      [2, true, null, null],
      [1, true, null, null],
    ],
  );
  assert.deepEqual(
    [five[0].sounds, five[1].sounds],
    [
      [0, 5],
      [0, 5],
    ],
  );
});

test('the score writes the tune as the package wrote it: values, accidentals and notes held over a bar line', () => {
  const palhetas = TUNE;
  // «d5 - - - - - c5 bb4»: a dotted quarter and two sixteenths; the B is flat, as the key has it
  assert.deepEqual(written(palhetas + 1), ['36:6', '35:1', '34b:1']);
  // «bb4 - - a4 - - g4 -» then «- - - - . g4 b4 d5»: 3 + 3 + 2, the last note tied over the bar line,
  // a sixteenth's rest, and a B natural the key lacks
  assert.deepEqual(written(palhetas + 6), ['34b:3', '33:3', '32:2~']);
  assert.deepEqual(written(palhetas + 7), ['~32:4', 'r1', '32:1', '34:1', '36:1']);
  assert.equal(B4, 34);
  // the part's last note: a half, tied to a dotted eighth in the bar after it; a sixteenth's rest, then the pick-up of the next statement
  assert.deepEqual(written(palhetas + 14), ['32:8~']);
  assert.deepEqual(written(palhetas + 15), ['~32:3', 'r1', '29:2', '32:1', '33:1']);
  // a scene with no tune: every bar is one whole rest
  assert.deepEqual(written(startOf('base') + 1), ['r8']);
  // every bar of the show fills its bar, piece after piece, and pages of four bars fill every scene
  for (let bar = 0; bar < show.TOTAL_BARS; bar++) {
    let at = 0;
    for (const piece of barPieces(soundingIn('sax', bar), STEPS_PER_BAR)) {
      assert.equal(piece.step, at, `bar ${bar}: a piece at ${piece.step}, after ${at}`);
      at += piece.steps;
    }
    assert.equal(at, STEPS_PER_BAR, `bar ${bar} holds ${at} sixteenths`);
  }
  for (const scene of show.SCENES) assert.equal(scene.bars % BARS_PER_PAGE, 0, `${scene.id}: ${scene.bars} bars`);
});

test('every note of the tune and of the trompete sounds where it is written, and every trompete note has its valves', () => {
  let blown = 0;
  for (let bar = 0; bar < show.TOTAL_BARS; bar++) {
    for (const voice of ['sax', 'trompete'])
      assert.deepEqual(
        soundingIn(voice, bar)
          .filter(note => note.step >= 0)
          .map(note => note.step),
        show
          .hitsInBar(bar)
          .filter(h => h.voice === voice)
          .map(h => h.hit.step),
        `${voice} in bar ${bar}`,
      );
    for (const note of soundingIn('trompete', bar)) {
      blown++;
      assert.ok(valvesFor(note.midi) !== null, `bar ${bar}: no fingering for MIDI ${note.midi}`);
      assert.ok(FREVO.copy.graphics.notes[note.pitch], `bar ${bar}: no name for «${note.pitch}»`);
    }
  }
  assert.ok(blown > 60, `the trompete plays only ${blown} notes`);
  // a B flat trumpet sounds a tone under its written note: a sounding B flat is its open C
  assert.deepEqual(valvesFor(midiOf('bb4')), []);
  assert.deepEqual(valvesFor(midiOf('a4')), [2]); // written B
  assert.deepEqual(valvesFor(midiOf('g5')), [1, 2]); // written A
  assert.deepEqual(valvesFor(midiOf('fs5')), [2, 3]); // written G sharp
  assert.deepEqual(valvesFor(midiOf('c6')), [1]); // written D
  assert.deepEqual(valvesFor(midiOf('e3')), [1, 2, 3]); // written F sharp, its lowest note
  assert.equal(valvesFor(midiOf('eb3')), null);
});

test('a note shows its accidental where it leaves the key or returns to it, and a bar gives a sign the room it needs', () => {
  const FLATS = [6, 2], // the key's si and mi, as letters from dó
    palhetas = TUNE,
    shown = bar => withAccidentals(barPieces(soundingIn('sax', bar), STEPS_PER_BAR), FLATS);
  const signs = bar => shown(bar).map(piece => (piece.rest ? 'r' : piece.accidental));
  // «a4 - cs5 e5 d5 - c5 a4»: a sharp, the natural the key's mi flat needs, and the natural that takes the sharp back
  assert.deepEqual(signs(palhetas + 13), [null, 1, 0, null, 0, null]);
  // a note tied over the bar line shows no sign again; the si natural after it does
  assert.deepEqual(signs(palhetas + 7), [null, 'r', null, 0, null]);
  // a bar with no sign next to a neighbour, and an eighth before its bar line, is spaced evenly («d5 - - f5 - - d5 -»)
  const even = barLayout(shown(startOf('segunda') + 1), STEPS_PER_BAR);
  for (const [step, middle] of even.entries()) assert.ok(Math.abs(middle - (step + 1 / 2) / STEPS_PER_BAR) < 1e-9, `step ${step} at ${middle}`);
  // «- - - - . g4 b4 d5»: the natural stands after a sixteenth whose flags reach right, so its sixteenth is wider,
  // and the sixteenth after the rest is wider too, so the rest stands clear of the next head (#103)
  const wide = barLayout(shown(palhetas + 7), STEPS_PER_BAR),
    gaps = wide.slice(1).map((middle, step) => middle - wide[step]);
  assert.ok(gaps[5] > 2 * gaps[0] && gaps[5] < 2.5 * gaps[0], `the natural's sixteenth is ${(gaps[5] / gaps[0]).toFixed(2)} of a plain one`);
  assert.ok(gaps[4] > gaps[0] && gaps[4] < gaps[5], `the rest's sixteenth is ${(gaps[4] / gaps[0]).toFixed(2)} of a plain one`);
  for (const step of [0, 1, 2, 3, 6]) assert.ok(Math.abs(gaps[step] - gaps[0]) < 1e-9, `step ${step}`);
  assert.ok(wide[STEPS_PER_BAR - 1] < 1, 'the last note stands inside its bar');
  // #103: the room every bar of the show gives its signs leaves two pieces at least three quarters of an even sixteenth apart
  for (let bar = 0; bar < show.TOTAL_BARS; bar++) {
    const pieces = shown(bar),
      middles = barLayout(pieces, STEPS_PER_BAR),
      nearest = Math.min(...pieces.slice(1).map((piece, i) => middles[piece.step] - middles[pieces[i].step]));
    assert.ok(nearest >= 0.75 / STEPS_PER_BAR, `bar ${bar}: two pieces ${(nearest * STEPS_PER_BAR).toFixed(2)} of an even sixteenth apart`);
  }
});
