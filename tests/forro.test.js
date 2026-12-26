// The forró pé-de-serra package: the show script, the tune's rules.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { isDeepStrictEqual } from 'node:util';
import { meterOf } from '../src/music.js';
import { FORRO_PE_DE_SERRA as FORRO, FORRO_PIECES } from '../src/rhythms/forro.js';
import { FORRO_GRAPHICS, keysBetween, pressLight, soundingAt } from '../src/rhythms/forro-graphics.js';
import { pulseOf } from '../src/scope.js';
import { createShow } from '../src/show.js';
import { planStudio } from '../src/studio.js';
import { FORRO as FORRO_COLORS } from '../src/theme.js';
import { luminance } from './support/contrast.js';
import { assertMotionFloor } from './support/motion-floor.js';

const show = createShow(FORRO);
const { WRITTEN, PARTS, CHORDS, MODE, LEADING_NOTE, PATTERNS, TOKEN, midiOf, thirdBelow } = FORRO_PIECES;
const STEPS_PER_BAR = 8;
const PITCH_CLASSES = 12;
const pitchClass = name => midiOf(name) % PITCH_CLASSES;
const hitsOf = (bar, voice) => show.hitsInBar(bar).filter(h => h.voice === voice);
/** The note names of a hit's tone (`~C5+A4:2` gives C5 and A4). */
const namesOf = tone => tone.split(TOKEN.length)[0].replace(TOKEN.grace, '').split(TOKEN.join);

// The owner's reference («Forró no Malagueta») runs at 97 to 103 BPM; the researched baião range is
// 85 to 110 (docs/rhythms/forro.md). The show keeps between 1:20 and 2:10.
test('one tempo inside the researched range, 2/4 on an 8-step wheel, the seven scenes of the script, about 1:40', () => {
  assert.equal(FORRO.bpm, 100);
  assert.equal(meterOf(FORRO).stepsPerBar, STEPS_PER_BAR);
  assert.deepEqual(
    show.SCENES.map(scene => [scene.id, scene.bars]),
    [
      ['abertura', 8],
      ['primeira', 16],
      ['segunda', 20],
      ['fole', 8],
      ['breque', 4],
      ['baiao', 16],
      ['final', 8],
    ],
  );
  assert.ok(show.TOTAL_BARS >= 76 && show.TOTAL_BARS <= 88, `${show.TOTAL_BARS} bars`); // 91 to 106 s at this tempo
});

// The voice order seeds the per-hit sound variation (src/audio.js): keep it stable.
test('the voice order is pinned', () => {
  assert.deepEqual(Object.keys(FORRO.voices), ['grave', 'bacalhau', 'triangulo', 'fole', 'baixo', 'cavaquinho', 'sanfona', 'rabeca', 'bandolim']);
});

const BAND = ['grave', 'bacalhau', 'triangulo', 'fole', 'baixo', 'cavaquinho', 'sanfona'];
const LEFT_HAND = ['grave', 'triangulo', 'fole']; // the trio with the sanfona's left hand; the bacalhau rests in a fill and in a stop
const playingIn = bar => new Set(show.hitsInBar(bar).map(h => h.voice));

test('the whole band plays from the first bar, and no scene has fewer voices than the trio with the left hand', () => {
  for (const voice of BAND) assert.ok(playingIn(0).has(voice), `no ${voice} in the first bar`);
  // every bar of every scene plays the trio and the left hand, but the two bars the sanfona plays alone after the breque
  const alone = [];
  for (let bar = 0; bar < show.TOTAL_BARS; bar++) {
    const scene = show.sceneAt(bar);
    if (LEFT_HAND.every(voice => playingIn(bar).has(voice))) continue;
    alone.push(`${scene.id} ${bar - scene.start}`);
    assert.deepEqual([...playingIn(bar)], ['sanfona'], `bar ${bar}`);
  }
  assert.deepEqual(alone, ['breque 2', 'breque 3']);
  // the rabeca and the bandolim join for the repeat of the first part, and everyone plays from there
  const primeira = show.sceneById('primeira');
  assert.equal(playingIn(primeira.start).has('rabeca'), false);
  assert.equal(playingIn(primeira.start + 8).size, Object.keys(FORRO.voices).length);
  // every scene but the first declares how it is entered, and no boundary of the show is cold
  assert.ok(show.SCENES.slice(1).every(scene => scene.leadIn !== null));
  assert.deepEqual(
    show.boundaries().filter(boundary => boundary.cold),
    [],
  );
});

// The riff: docs/rhythms/forro.md, Music. Four bars in the 3 + 3 + 2 of the baião, stated twice at the
// start, once before the second part, and at the end, where the last chord is its answer.
test('the riff is four bars in A dorian, stated four times: twice to open, before the second part, and to close', () => {
  const RIFF = [
    [0, 0, 'E5', 3],
    [0, 3, 'G5', 3],
    [0, 6, 'A5', 4],
    [1, 2, 'G5', 1],
    [1, 3, 'E5', 1],
    [1, 4, 'D5', 2],
    [1, 6, 'E5', 2],
    [2, 0, 'D5', 3],
    [2, 3, 'F#5', 3],
    [2, 6, 'G5', 4],
    [3, 2, 'F#5', 1],
    [3, 3, 'D5', 1],
    [3, 4, 'E5', 4],
  ]; // bar of the riff, step, note, sixteenths
  const from = (start, bars) =>
    [...Array(bars).keys()].flatMap(bar =>
      hitsOf(start + bar, 'sanfona').map(h => [bar, h.hit.step, namesOf(h.hit.tone)[0], Number(h.hit.tone.split(TOKEN.length)[1])]),
    );
  const starts = [...Array(show.TOTAL_BARS).keys()].filter(bar => isDeepStrictEqual(from(bar, 4), RIFF));
  const [abertura, segunda, final] = ['abertura', 'segunda', 'final'].map(id => show.sceneById(id).start);
  assert.deepEqual(starts, [abertura, abertura + 4, segunda, final]);
  for (const [, , note] of RIFF) assert.ok(MODE.includes(note.replace(/\d/, '')), note);
  // its accents fall in 3 + 3 + 2, and the whole band is under it
  assert.deepEqual(
    hitsOf(abertura, 'sanfona').map(h => h.hit.step),
    [0, 3, 6],
  );
  // the last statement stops after its third bar: the held chord of the last bar is its answer
  assert.deepEqual(
    from(final + 4, 3),
    RIFF.slice(0, 10).map(([bar, step, note, steps]) => [bar, step, note, bar === 2 && step === 6 ? 2 : steps]),
  );
  // after the breque the sanfona plays its first two bars alone
  const breque = show.sceneById('breque').start;
  assert.deepEqual(from(breque + 2, 2), RIFF.slice(0, 7));
});

test('every written bar has eight sixteenths, and every part is whole phrases with a chord per bar', () => {
  for (const [id, part] of Object.entries(WRITTEN)) {
    for (const voice of ['sanfona', 'rabeca', 'baixo']) {
      assert.equal(part[voice].length, part.chords.length, `${id} ${voice}`);
      for (const bar of part[voice]) assert.equal(bar.split(' ').length, STEPS_PER_BAR, `${id} ${voice}: ${bar}`);
    }
    for (const chord of part.chords) assert.ok(CHORDS[chord], `${id}: ${chord}`);
  }
  assert.equal(WRITTEN.A.chords.length, 8);
  assert.equal(WRITTEN.B.chords.length, 8);
});

test('the tune stays in A dorian; only the cadence on V7 borrows the leading note', () => {
  const mode = new Set(MODE.map(name => pitchClass(`${name}4`)));
  const leading = pitchClass(`${LEADING_NOTE}4`);
  for (const [id, part] of Object.entries(PARTS))
    part.forEach((bar, index) => {
      for (const voice of ['sanfona', 'rabeca', 'bandolim'])
        for (const note of bar[voice])
          for (const name of note.notes) {
            const pitch = pitchClass(name);
            assert.ok(mode.has(pitch) || (pitch === leading && bar.chord === 'E7'), `${id} bar ${index + 1} ${voice}: ${name}`);
          }
    });
  const sixths = PARTS.A.flatMap(bar => bar.sanfona).filter(note => note.notes[0].startsWith('F#'));
  assert.ok(sixths.length > 0, 'part A plays the major sixth that makes the mode dorian');
});

test('part B lands the flat seventh of D on the first beat and holds it', () => {
  const [first] = PARTS.B[1].sanfona;
  assert.deepEqual([first.step, first.notes[0][0], first.steps >= 3], [0, 'C', true]);
});

test('each part ends on a cadence: A on V7 then i, B on two bars of V7 that lead back', () => {
  assert.deepEqual(WRITTEN.A.chords.slice(-2), ['E7', 'Am']);
  assert.deepEqual(WRITTEN.B.chords.slice(-2), ['E7', 'E7']);
  const [last] = PARTS.A.at(-1).sanfona;
  assert.equal(last.notes[0], 'A4');
});

// What made the old tune a nursery rhyme: a two-bar motif repeated, on the grid, one note at a time.
test('the tune is not a two-bar loop: no bar of a part repeats another, it runs in sixteenths, crosses the bar line and plays thirds', () => {
  for (const id of ['A', 'B']) {
    const bars = WRITTEN[id].sanfona;
    assert.equal(new Set(bars).size, bars.length, `part ${id} repeats a bar`);
    const notes = PARTS[id].flatMap(bar => bar.sanfona);
    assert.ok(notes.length / bars.length >= 5, `part ${id}: ${notes.length} notes in ${bars.length} bars`);
    assert.ok(
      notes.some(note => note.notes.length > 1),
      `part ${id} has no thirds`,
    );
    assert.ok(new Set(notes.map(note => note.steps)).size >= 3, `part ${id}: every note the same length`);
  }
  assert.ok(
    WRITTEN.A.sanfona.some(bar => bar.startsWith(TOKEN.hold)),
    'no note of part A is held over a bar line',
  );
  assert.ok(
    PARTS.A.flatMap(bar => bar.sanfona).some(note => note.grace),
    'no grace note',
  );
});

test('the bass walks: it plays with the low head, leaves the root, and leans into the next chord on the last sixteenth', () => {
  const low = PATTERNS.base.grave.map(([step]) => step);
  assert.deepEqual(low, [0, 3, 4, 7]);
  for (const id of ['A', 'B']) {
    const bars = PARTS[id];
    for (const bar of bars) assert.ok(bar.baixo.length >= 4, `part ${id}: ${bar.baixo.length} bass notes in a bar`);
    assert.deepEqual(
      bars[0].baixo.map(note => note.step),
      low,
    );
    const pitches = new Set(bars.flatMap(bar => bar.baixo.map(note => note.notes[0])));
    assert.ok(pitches.size >= 8, `part ${id}: only ${[...pitches]}`);
    for (const bar of bars) assert.equal(bar.baixo.at(-1).step, STEPS_PER_BAR - 1);
  }
});

test('the bandolim doubles the tune a third below, inside the mode', () => {
  assert.deepEqual(['C5', 'D5', 'E5', 'F#5', 'A4', 'B4', 'G#4'].map(thirdBelow), ['A4', 'B4', 'C5', 'D5', 'F#4', 'G4', 'E4']);
  const bar = show.sceneById('primeira').start + 8; // the repeat, where the bandolim plays
  const [tune] = hitsOf(bar, 'sanfona'),
    [third] = hitsOf(bar, 'bandolim');
  assert.equal(namesOf(third.hit.tone)[0], thirdBelow(namesOf(tune.hit.tone)[0]));
});

test('the zabumba plays its cell with the pick-up, a fill at each phrase end, and 3 + 3 + 2 in the Baião scene', () => {
  const steps = bar => hitsOf(bar, 'grave').map(h => h.hit.step);
  const trio = show.sceneById('primeira').start;
  assert.deepEqual(steps(trio), [0, 3, 4, 7]);
  assert.equal(hitsOf(trio, 'grave')[2].hit.tone, 'abafada');
  assert.deepEqual(steps(trio + 7), [0, 2, 3, 4, 6, 7]);
  // the riff is a phrase of four bars: its last bar has the fill too, and the bar before it has not
  assert.deepEqual(
    [steps(2), steps(3)],
    [
      [0, 3, 4, 7],
      [0, 2, 3, 4, 6, 7],
    ],
  );
  assert.deepEqual(steps(show.sceneById('baiao').start), [0, 3, 6]);
});

// The swing (docs/rhythms/forro.md, Music): in every second bar the trio answers, so a bar is not the
// bar before it; what a bar plays depends on its number in the scene alone.
test('two bars in a row of the trio differ, and a bar plays the same each time it is read', () => {
  const trio = bar => ['grave', 'bacalhau', 'triangulo'].map(voice => hitsOf(bar, voice).map(h => [h.hit.step, h.hit.velocity, h.hit.tone]));
  for (const id of ['abertura', 'primeira', 'segunda', 'fole', 'baiao', 'final']) {
    const { start } = show.sceneById(id);
    const [call, answer] = [trio(start), trio(start + 1)];
    call.forEach((voice, index) => {
      assert.notDeepEqual(voice, answer[index], `${id}: voice ${index} of the trio repeats its bar`);
    });
    assert.deepEqual(trio(start), call, `${id}: the bar changes when it is read again`);
    if (id !== 'fole') assert.deepEqual(trio(start + 2)[2], call[2], `${id}: the triângulo's two bars do not alternate`);
  }
  // one opening in four of the triângulo is left out, and the zabumba keeps the 1 and the pick-up of its cell
  const { start } = show.sceneById('primeira');
  const opens = bar => hitsOf(bar, 'triangulo').filter(h => h.hit.tone === 'aberto');
  assert.deepEqual(
    [opens(start), opens(start + 1)].map(list => list.map(h => h.hit.step)),
    [[2, 6], [6]],
  );
  assert.deepEqual(
    hitsOf(start + 1, 'grave').map(h => h.hit.step),
    [0, 3, 5, 7],
  );
});

test('in the jogo de fole the bellows shake on every sixteenth, accented in 3 + 3 + 2', () => {
  const chords = hitsOf(show.sceneById('fole').start, 'fole').filter(h => h.hit.tone.startsWith('a'));
  assert.equal(chords.length, STEPS_PER_BAR);
  const loudest = Math.max(...chords.map(h => h.hit.velocity));
  assert.deepEqual(
    chords.filter(h => h.hit.velocity === loudest).map(h => h.hit.step),
    [0, 3, 6],
  );
});

test('the breque stops for a bar, everyone on 1 and then silence, and the sanfona alone leads back; the last chord is held to the last step', () => {
  const breque = show.sceneById('breque'),
    { barSeconds } = meterOf(FORRO);
  const cuts = [...Array(breque.bars).keys()].filter(bar => breque.mode(bar) === 'cut');
  assert.deepEqual(cuts, [1]);
  const cut = show.hitsInBar(breque.start + 1);
  assert.deepEqual([...new Set(cut.map(h => h.hit.step))], [0]); // nothing after the 1
  for (const voice of BAND.filter(each => each !== 'bacalhau'))
    assert.ok(
      cut.some(h => h.voice === voice),
      `${voice} is not in the stop`,
    );
  assert.ok(((STEPS_PER_BAR - 2) * barSeconds) / STEPS_PER_BAR >= 0.4, 'the stop is shorter than 0.4 s'); // after the chord's two sixteenths
  // the end: every voice on 1, the tonic chord, held for the whole last bar
  const last = show.hitsInBar(show.TOTAL_BARS - 1);
  assert.ok(last.every(h => h.hit.step === 0));
  const tonic = new Set(['A', 'C', 'E']),
    chord = last.find(h => h.voice === 'sanfona').hit.tone;
  for (const name of namesOf(chord)) assert.ok(tonic.has(name[0]), name);
  assert.equal(namesOf(chord)[0][0], 'A');
  assert.equal(Number(chord.split(TOKEN.length)[1]), STEPS_PER_BAR, 'the last chord ends before the last step');
  assert.equal(show.sceneAt(show.TOTAL_BARS - 1).isEnd, true);
  // the studio stops each held note of the last bar inside the show
  const plan = planStudio(FORRO, show, Object.fromEntries(FORRO.sounds.choices.map(choice => [choice.id, choice.defaultOption]))),
    stepSeconds = barSeconds / STEPS_PER_BAR;
  let held = 0;
  for (const [step, events] of plan)
    for (const event of events) {
      if (step < (show.TOTAL_BARS - 1) * STEPS_PER_BAR || event.length === null) continue;
      held++;
      assert.ok(step * stepSeconds + event.length < show.TOTAL_SECONDS, `${event.voice} rings to ${(step * stepSeconds + event.length).toFixed(2)} s`);
    }
  assert.ok(held >= 2, `${held} held notes in the last bar`);
});

// docs/research/brega-forro.md, «What makes it special»: triângulo closed at about 60 % under the
// open accent. The levels between voices are the studio's (src/studio.js, docs/rhythms/forro.md).
test('the closed triângulo strokes sit under the open accent', () => {
  const bar = show.barTimeline(show.sceneById('abertura').start).voices;
  const triangle = bar.triangulo.map(h => [h.hit.tone, h.hit.velocity]),
    open = Math.min(...triangle.filter(([tone]) => tone === 'aberto').map(([, v]) => v));
  assert.ok(triangle.some(([tone]) => tone === 'fechado'));
  for (const [tone, v] of triangle) if (tone === 'fechado') assert.ok(v / open <= 0.7, `closed stroke at ${v / open} of the open one`);
});

// Owner limit: never one sample repeated unchanged, and a melodic take stays near its recorded note.
test('the sanfona plays recorded notes at most two semitones away, and the cavaquinho is strummed from single strings', () => {
  const { voices } = FORRO.sounds.studio;
  assert.equal(voices.sanfona.zone, 2);
  assert.ok(voices.sanfona.strokes({}).nota.length >= 12);
  assert.ok(voices.cavaquinho.strokes({}).corda.length >= 8);
  const down = voices.cavaquinho.shape('Am:d'),
    up = voices.cavaquinho.shape('Am:u');
  assert.deepEqual([down.notes.length, up.notes.length], [4, 3]);
  assert.ok(down.strum > 0 && up.strum > 0);
});

// The key over the lanes names each wheel voice the lanes do not show (src/lanes.js keyVoices): at
// most six in this show, on two lines at most. A voice the scene does not play draws nothing.
test('only the voices a scene plays reach the wheel, so the key names six voices at most', () => {
  const MAX_KEY_NAMES = 6;
  for (let bar = 0; bar < show.TOTAL_BARS; bar++) {
    const { scene, playing, voices } = show.barTimeline(bar);
    for (const voice of Object.keys(voices)) if (!playing.includes(voice)) assert.deepEqual(voices[voice], [], `${voice} in bar ${bar}`);
    const named = Object.keys(voices).filter(voice => voices[voice].length && !scene.lanes.includes(voice));
    assert.ok(named.length <= MAX_KEY_NAMES, `bar ${bar}: ${named}`);
  }
});

// ---------- its own graphics: the sanfona's two hands and the zabumba's two heads (#54) ----------
const { BASS_COLUMNS, BUTTON_ROWS, KEYBOARD_RANGE, rightHand, leftHand } = FORRO_PIECES;
const FIFTH = 7; // semitones
const octave = name => midiOf(`${name}3`);

test('the keyboard holds every note the right hand plays, from a white key to a white key', () => {
  assert.deepEqual(FORRO.graphics.ids, FORRO_GRAPHICS);
  assert.equal(typeof FORRO.graphics.create, 'function');
  const keys = keysBetween(...KEYBOARD_RANGE),
    onIt = new Set(keys.map(key => key.midi));
  assert.deepEqual(KEYBOARD_RANGE, [midiOf('E4'), midiOf('A5')]);
  assert.deepEqual([keys.at(0).black, keys.at(-1).black, keys.filter(key => !key.black).length, keys.filter(key => key.black).length], [false, false, 11, 7]);
  // a black key stands on the line after the white keys to its left: F#4 after E4 and F4
  assert.deepEqual(
    keys.find(key => key.midi === midiOf('F#4')),
    { midi: midiOf('F#4'), black: true, at: 2 },
  );
  // a range that starts or ends on a black key is widened to the white keys around it
  assert.deepEqual(
    keysBetween(midiOf('C#4'), midiOf('D#4')).map(key => key.midi),
    [midiOf('C4'), midiOf('C#4'), midiOf('D4'), midiOf('D#4'), midiOf('E4')],
  );
  let played = 0;
  for (let bar = 0; bar < show.TOTAL_BARS; bar++)
    for (const h of hitsOf(bar, 'sanfona')) {
      const { notes, steps } = rightHand(h.hit.tone);
      played += notes.length;
      for (const note of notes) assert.ok(onIt.has(note), `bar ${bar}: no key for MIDI ${note}`);
      // the graphic reads the bar and the one before it: a note ends in the bar after its own at the latest
      assert.ok(h.hit.step + steps <= 2 * STEPS_PER_BAR, `bar ${bar}: a note of ${steps} sixteenths from step ${h.hit.step}`);
    }
  assert.ok(played > 200, `the right hand plays only ${played} notes`);
});

test('every stroke of the left hand has its button, in columns a fifth apart', () => {
  assert.deepEqual(BUTTON_ROWS, ['baixo', 'maior', 'menor', 'setima']);
  for (const [i, column] of BASS_COLUMNS.slice(1).entries())
    assert.equal((octave(column) - octave(BASS_COLUMNS[i]) + PITCH_CLASSES) % PITCH_CLASSES, FIFTH, `${BASS_COLUMNS[i]} to ${column}`);
  const pressed = new Set();
  for (let bar = 0; bar < show.TOTAL_BARS; bar++)
    for (const h of hitsOf(bar, 'fole')) {
      const { row, column } = leftHand(h.hit.tone);
      assert.ok(BUTTON_ROWS.includes(row) && BASS_COLUMNS.includes(column), `bar ${bar}: no button for ${h.hit.tone}`);
      pressed.add(`${row}-${column}`);
    }
  // the tonic's bass and its fifth, the minor tonic, the three major chords and the dominant seventh
  for (const button of ['baixo-A', 'baixo-E', 'menor-A', 'maior-D', 'maior-G', 'maior-C', 'setima-E']) assert.ok(pressed.has(button), button);
  assert.deepEqual(leftHand('a:E7'), { row: 'setima', column: 'E' });
  assert.deepEqual(leftHand('b:D3'), { row: 'baixo', column: 'D' });
  for (const row of BUTTON_ROWS) assert.ok(FORRO.copy.graphics.rows[row].length > 0, row);
});

test('a key sounds for as long as its note is written, a button lights as strong as its stroke, then fades', () => {
  const notes = [
    { from: 3.875, to: 4.25, notes: [81] }, // held over the bar line
    { from: 4.25, to: 4.375, notes: [79] },
  ];
  assert.deepEqual(
    [3.8, 3.875, 4.1, 4.25, 4.3, 4.375].map(position => soundingAt(notes, position).flatMap(note => note.notes)),
    [[], [81], [81], [79], [79], []],
  );
  assert.equal(pressLight(0, 1), 1);
  assert.equal(pressLight(0.9, 0.45), 0.45); // a faint stroke of the jogo de fole
  assert.ok(Math.abs(pressLight(1.5, 1) - 0.5) < 1e-9); // fading
  assert.equal(pressLight(2, 1), 0);
  assert.equal(pressLight(-0.1, 1), 0); // a stroke still to come
});

// #78: the night moves the same for every viewer, whatever the system's motion setting.
test('the background moves within a bar: the bellows breathe', () => {
  const FPS = 30,
    BAR = 40, // a bar of the Rabeca scene, far from a scene change
    geometry = { width: 400, height: 800, centreX: 200, centreY: 330, scopeRadius: 120, dpr: 1 };
  /** What each frame of the bar draws: every path point, arc and gradient. */
  const framesOf = () => {
    const layer = FORRO.background.create({}),
      frames = [];
    const record =
      name =>
      (...shape) => {
        frames.at(-1).push([name, ...shape]);
      };
    const ctx = new Proxy(
      {},
      {
        get: (_target, key) =>
          key.startsWith('create')
            ? (...shape) => {
                record(key)(...shape);
                return { addColorStop: record('stop') };
              }
            : record(key),
        set: () => true,
      },
    );
    for (let frame = 0; frame < meterOf(FORRO).barSeconds * FPS; frame++) {
      const position = BAR + frame / FPS / meterOf(FORRO).barSeconds,
        recent = show.recentHits(position, 1.2);
      frames.push([]);
      layer.draw(ctx, { ...geometry, position, totalBars: BAR + 1, recent, energy: show.energyOf(recent), flow: show.flowAt(position) }); // `totalBars`: the dusk's slow change, held for the bar
    }
    return frames;
  };
  // the sky dims over the whole show: the bellows, the flags and the sparks are what moves in a bar
  const moving = framesOf().map(frame => JSON.stringify(frame.filter(([name]) => name !== 'createRadialGradient' && name !== 'stop')));
  assert.ok(moving.length > 1);
  assert.ok(
    moving.some(frame => frame !== moving[0]),
    'the bellows breathe',
  );
});

// #83: in the page the couples are drawn from sprites. A sprite canvas that records nothing stands in
// for OffscreenCanvas, which Node lacks.
const HALL = { width: 400, height: 800, centreX: 200, centreY: 330, scopeRadius: 120, dpr: 1 };
const NIGHT_EDGE = 1.21; // wheel radii: forro-backdrop.js WHEEL_EDGE, where the night under the wheel ends
/** Every sprite the background draws in a frame at `position` with `energy`: { x, y, size } of its middle. */
function spritesAt(position, energy) {
  const sprites = [];
  const saved = globalThis.OffscreenCanvas;
  globalThis.OffscreenCanvas = class {
    constructor(width, height) {
      Object.assign(this, { width, height });
    }
    getContext() {
      return new Proxy({}, { get: (_target, key) => (key.startsWith('create') ? () => ({ addColorStop: () => {} }) : () => {}), set: () => true });
    }
  };
  const ctx = new Proxy(
    {
      drawImage: (image, x, y, width = image.width) => sprites.push({ x: x + width / 2, y: y + width / 2, size: width }),
    },
    {
      get: (target, key) => target[key] ?? (key.startsWith('create') ? () => ({ addColorStop: () => {} }) : () => {}),
      set: () => true,
    },
  );
  try {
    FORRO.background.create({}).draw(ctx, { ...HALL, position, totalBars: show.TOTAL_BARS, recent: [], energy, flow: show.flowAt(position) });
  } finally {
    globalThis.OffscreenCanvas = saved;
  }
  return sprites;
}

test('couples dance in the hall from the wheel’s edge out, more of them as the trio fills, never under the wheel', () => {
  const dancers = sprites => sprites.filter(sprite => sprite.size < HALL.scopeRadius); // the plaster is one sprite as wide as the stage
  let innermost = Infinity;
  for (let position = 0; position < show.TOTAL_BARS; position += 0.37)
    for (const sprite of dancers(spritesAt(position, 1)))
      innermost = Math.min(innermost, Math.hypot(sprite.x - HALL.centreX, sprite.y - HALL.centreY) - sprite.size / 2);
  assert.ok(
    innermost >= HALL.scopeRadius * NIGHT_EDGE,
    `a dancer reaches ${(HALL.scopeRadius * NIGHT_EDGE - innermost).toFixed(1)} px into the night under the wheel`,
  );
  const BAR = 40;
  assert.ok(dancers(spritesAt(BAR, 1)).length > dancers(spritesAt(BAR, 0)).length, 'more couples dance at full energy');
  assert.equal(dancers(spritesAt(BAR, 0)).length % 2, 0, 'the dancers come in pairs');
  assert.equal(spritesAt(BAR, 0).filter(sprite => sprite.size >= HALL.scopeRadius).length, 1, 'the plaster is drawn');
});

// #83: the owner found the forró's stage still beside the maracatu's, whose calmest scene moves in 61 %
// of the picture. The forró keeps the night under its wheel and graphics, a quarter of a phone's stage
// (25.5 %), so its target is 45 % in every scene (61 % of the rest); measured through the page with the
// motion lab, as a viewer sees it. Half the lab's default window per scene keeps the test short, hence
// the small margin under the target.
const MOVING_FLOOR = 0.43;
const SECONDS_PER_SCENE = 1.5;
// The wheel is measured alone. The floor is the breque's, whose silence leaves it the couples' step only:
// it changes by 0.53 of a step of lightness a frame there, by 1.5 and more in every other scene;
// tests/scope.test.js keeps the zabumba's push.
const WHEEL_FLOOR = 0.5;
test('every scene of the forró moves in nearly half of the picture, and its wheel with it, inside the flash limit', async () => {
  await assertMotionFloor(
    FORRO.id,
    show.SCENES.map(scene => scene.id),
    { floor: MOVING_FLOOR, seconds: SECONDS_PER_SCENE, wheel: WHEEL_FLOOR },
  );
});

test('the wheel steps with the couples, and the zabumba’s low head pushes it and lights a glow under the flash threshold', () => {
  const { wheelMotion, wheelPulse } = FORRO;
  const first = wheelMotion(1 / 4),
    second = wheelMotion(3 / 4);
  assert.ok(first.shift > 0 && first.rotate > 0, 'one side in the bar’s first half');
  assert.ok(second.shift < 0 && second.rotate < 0, 'the other in its second');
  assert.ok(Math.abs(wheelMotion(5).rotate) < 1e-9 && Math.abs(wheelMotion(5).shift) < 1e-9, 'upright on the bar line');
  const stroke = (voice, age) => [{ voice, hit: { velocity: 1 }, age }];
  assert.equal(pulseOf(wheelPulse, stroke('grave', 0)), 1);
  assert.equal(pulseOf(wheelPulse, stroke('bacalhau', 0)), 0);
  assert.ok(pulseOf(wheelPulse, stroke('grave', meterOf(FORRO).beatSeconds)) < 0.05, 'gone within a beat');
  assert.ok(wheelPulse.glow > 0);
  // at its strongest over the night, the light it adds is under the 0.1 of a flash (WCAG 2.3.1)
  const { night } = FORRO_COLORS,
    channelOf = (hex, i) => parseInt(hex.slice(i, i + 2), 16),
    lit = `#${[1, 3, 5].map(i => Math.round(channelOf(wheelPulse.color, i) * wheelPulse.glow + channelOf(night, i) * (1 - wheelPulse.glow)).toString(16)).join('')}`;
  assert.ok(luminance(lit) - luminance(night) < 0.1, `the glow adds ${(luminance(lit) - luminance(night)).toFixed(3)} of luminance`);
});

// The trio answers its basic bar in every second bar, so a row of strokes drawn from the basic bar is
// true for half of a scene: only the opening, which says so, and the Baião, whose rows name the two
// cells it compares, draw one.
test('a readout that draws the trio’s basic bar says that the trio varies', () => {
  const markupOf = id => FORRO.readout(show.sceneById(id), { totalBars: show.TOTAL_BARS }).markup;
  const drawsTrio = show.SCENES.map(scene => scene.id).filter(id => /class="seq" data-inst="(zabumba|triangulo)"/.test(markupOf(id)));
  assert.deepEqual(drawsTrio, ['abertura', 'baiao']);
  assert.match(markupOf('abertura'), /o trio varia a cada 2 compassos/);
});
