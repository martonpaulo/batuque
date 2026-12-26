// The bregafunk package: one tempo, its sparse beat, the riff and the form of round two (the riff alone,
// the beat dropping whole, the grave on the riff's notes, the stops), the synthesized sounds, its
// background and the flash limit.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { meterOf } from '../src/music.js';
import {
  BEAT,
  BREGAFUNK,
  fluteNote,
  GRAPHIC_PARTS,
  GRAVE_PITCHES,
  GRAVE_RIFF,
  graveNote,
  HOOK,
  HOOK_VARIED_BAR,
  PASSINHO,
  ROOTS,
  TAMBORZAO,
} from '../src/rhythms/bregafunk.js';
import { createBregafunkBackground, PALETTE } from '../src/rhythms/bregafunk-background.js';
import { BREGAFUNK_GRAPHICS, cellLight, cellsOf, curveCorners, pitchAt } from '../src/rhythms/bregafunk-graphics.js';
import { SYNTH_TAKES } from '../src/rhythms/bregafunk-synth.js';
import { TAKES } from '../src/rhythms/recorded-takes.js';
import { midiOf } from '../src/rhythms/studio-kit.js';
import { pulseOf } from '../src/scope.js';
import { createShow } from '../src/show.js';
import { assertMotionFloor } from './support/motion-floor.js';

const show = createShow(BREGAFUNK);
const ALL_FILES = new Set(Object.values(TAKES).flatMap(list => list.map(take => take.file)));
const stepsOf = (bar, voice) =>
  show
    .hitsInBar(bar)
    .filter(h => h.voice === voice)
    .map(h => h.hit.step);
const fluteBars = () =>
  [...Array(show.TOTAL_BARS).keys()].map(bar => ({
    bar,
    scene: show.sceneAt(bar).id,
    notes: show
      .hitsInBar(bar)
      .filter(h => h.voice === 'flauta')
      .map(h => [h.hit.step, h.hit.tone]),
  }));
const asHits = bar => bar.map(([step, note, length, ornament]) => [step, `${note}:${length}${ornament ? `:${ornament}` : ''}`]);
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

test('one tempo for the whole show, 171 BPM: one 16-sixteenth bar of 1.40 s per turn, 64 bars in nine scenes', () => {
  const meter = meterOf(BREGAFUNK);
  assert.equal(BREGAFUNK.bpm, 171); // the owner's accepted tempo for round two: three of the four references sit at 164 to 170
  assert.equal(meter.stepsPerBar, 16);
  assert.ok(Math.abs(meter.barSeconds - 1.4) < 0.01, `${meter.barSeconds} s per turn`);
  assert.equal(show.TOTAL_BARS, 64);
  assert.ok(show.TOTAL_SECONDS >= 85 && show.TOTAL_SECONDS <= 95, `${show.TOTAL_SECONDS} s`); // about 1:30
  assert.deepEqual(
    show.SCENES.map(scene => [scene.id, scene.bars]),
    [
      ['tema', 4],
      ['batida', 4],
      ['juntos', 8],
      ['grave', 8],
      ['parada', 4],
      ['drop', 16],
      ['respiro', 4],
      ['passinho', 12],
      ['final', 4],
    ],
  );
  for (let bar = 0; bar < show.TOTAL_BARS; bar++) for (const h of show.hitsInBar(bar)) assert.equal(h.swing, 0, 'hard-quantized: no swing');
});

// #75: the owner heard a slow show and asked whether it plays in half time or on a wrong grid. Measured
// with lab/cell.py (docs/rhythms/bregafunk.md, «The pulse a listener counts»): «Dally» and «Cafajeste»
// repeat at a beat of 351 ms, and one 3 + 3 + 2 takes four beats there. The show's cell is its bar.
const REFERENCE_BEAT_MS = 351;
const CELL_BEATS = 4;
const CELL_TOLERANCE = 0.01; // one frame of the lab's onsets is 12 ms, under 1 % of the cell
test('one 3 + 3 + 2 cell takes four beats of the references, 351 ms each: the show does not play in half time', () => {
  const meter = meterOf(BREGAFUNK),
    cellMs = meter.barSeconds * 1000;
  assert.equal(BREGAFUNK.beatsPerBar, CELL_BEATS, 'the cell is one bar of four beats');
  assert.ok(Math.abs(cellMs / (CELL_BEATS * REFERENCE_BEAT_MS) - 1) < CELL_TOLERANCE, `one cell takes ${cellMs.toFixed(0)} ms`);
  // the cell is whole in one bar: the bumbo, then the lata twice, three, three and two eighths apart
  const lata = show.sceneById('batida');
  assert.deepEqual([stepsOf(lata.start, 'bumbo')[0], ...stepsOf(lata.start, 'lata')], [0, 6, 12]);
});

test('the first readout states the tempo the meter plays', () => {
  const { markup } = BREGAFUNK.readout(show.SCENES[0], { totalBars: show.TOTAL_BARS });
  assert.ok(markup.includes(`>${BREGAFUNK.bpm} BPM<`), markup);
  assert.equal(meterOf(BREGAFUNK).beatSeconds, 60 / BREGAFUNK.bpm);
});

// The reference recordings play about 5 onsets a second; the first version of this show played 10.
test('the beat is sparse: a few hard hits with space between them, never a wall of sixteenths', () => {
  const drop = show.sceneById('drop');
  let onsets = 0;
  for (let bar = drop.start; bar < drop.start + drop.bars; bar++) {
    const steps = new Set(show.hitsInBar(bar).map(h => h.hit.step));
    onsets += steps.size;
    assert.ok(steps.size <= 12, `bar ${bar} sounds on ${steps.size} of 16 sixteenths`);
    assert.ok(stepsOf(bar, 'chimbal').length <= 5, `the chimbal plays ${stepsOf(bar, 'chimbal').length} strokes in bar ${bar}`);
  }
  const rate = onsets / (drop.bars * meterOf(BREGAFUNK).barSeconds);
  assert.ok(rate >= 4 && rate <= 8, `${rate.toFixed(1)} onsets a second`);
});

test('the bumbo on 1 and 9 and the lata on 7 and 13 group the bar as 3 + 3 + 2 eighths', () => {
  const batida = show.sceneById('batida');
  assert.deepEqual(stepsOf(batida.start, 'lata'), BEAT.lata.steps);
  assert.deepEqual(stepsOf(batida.start, 'lata'), [6, 12]);
  assert.deepEqual(stepsOf(batida.start, 'bumbo'), [0, 8]);
  const tresillo = [BEAT.bumbo.steps[0], ...BEAT.lata.steps];
  assert.deepEqual(
    tresillo.map((step, i) => ((tresillo[(i + 1) % tresillo.length] - step + 16) % 16) / 2),
    [3, 3, 2],
  );
  // the passinho doubles the bumbo
  assert.deepEqual(stepsOf(show.sceneById('passinho').start, 'bumbo'), PASSINHO.bumbo.steps);
});

// #75: the references strike on every beat in the mid band (lab/cell.py: 0.47 to 0.60 at the beat),
// and the show clapped once a bar, with the second bumbo: its only regular pulse was every second
// beat, 85 a minute, and the owner heard a slow show. The palma now marks every beat. The two soft
// palmas between the beats are the second pass's, tested below.
test('the palma strikes on every beat, strong between the bumbos and soft with them, in a plain bar, a turn and the passinho', () => {
  const BEATS = [0, 4, 8, 12];
  const palmas = bar => show.hitsInBar(bar).filter(h => h.voice === 'palma' && BEATS.includes(h.hit.step));
  const batida = show.sceneById('batida'),
    passinho = show.sceneById('passinho');
  for (const [name, bar] of [
    ['a plain bar', batida.start],
    ['a turn', batida.start + batida.bars - 1],
    ['the passinho', passinho.start],
  ]) {
    assert.deepEqual(
      palmas(bar).map(h => h.hit.step),
      BEATS,
      name,
    );
    const [one, two, three, four] = palmas(bar).map(h => h.hit.velocity);
    assert.ok(two > one && four > three && two === four && one === three, `${name}: ${[one, two, three, four]}`);
    // the soft strokes are the bumbo's beats
    assert.deepEqual(
      stepsOf(bar, 'bumbo').filter(step => BEATS.includes(step)),
      [0, 8],
      name,
    );
  }
  // a stop and the breath keep their one palma: the form's thin bars stay thin
  const respiro = show.sceneById('respiro');
  assert.equal(show.hitsInBar(respiro.start).filter(h => h.voice === 'palma').length, 1);
});

// #75, second pass: with a palma on every beat the owner still heard a slow show. Three of the four
// references repeat at half the beat too (lab/cell.py: 0.30 to 0.44 over all bands, where the
// rewrite read 0.09) and strike the mid band 295 to 390 times a minute (the rewrite: 220).
test('every half beat of a plain bar has a stroke: the chimbal between the beats, and a soft palma where the lata is not', () => {
  const EIGHTHS = [0, 2, 4, 6, 8, 10, 12, 14],
    BETWEEN = [2, 6, 10, 14];
  const batida = show.sceneById('batida'),
    passinho = show.sceneById('passinho');
  for (const [name, bar] of [
    ['a plain bar', batida.start],
    ['a bar with the open chimbal', batida.start + 1],
    ['a turn', batida.start + batida.bars - 1],
    ['the passinho', passinho.start],
  ]) {
    const sounding = new Set(show.hitsInBar(bar).map(h => h.hit.step));
    assert.deepEqual(
      EIGHTHS.filter(step => !sounding.has(step)),
      [],
      `${name}: an eighth with no stroke`,
    );
    assert.deepEqual(
      stepsOf(bar, 'chimbal').filter(step => BETWEEN.includes(step)),
      BETWEEN,
      `${name}: the chimbal`,
    );
    const soft = show.hitsInBar(bar).filter(h => h.voice === 'palma' && BETWEEN.includes(h.hit.step));
    assert.deepEqual(
      soft.map(h => h.hit.step),
      [2, 10, 14],
      `${name}: the palmas between the beats`,
    );
    const strong = Math.max(
      ...show
        .hitsInBar(bar)
        .filter(h => h.voice === 'palma')
        .map(h => h.hit.velocity),
    );
    assert.ok(
      soft.every(h => h.hit.velocity <= strong / 2),
      `${name}: a palma between the beats is at most half the strong one`,
    );
  }
});

// Round two (docs/rhythms/bregafunk.md): the riff opens the show, a few strokes tease the beat, and
// the beat drops whole after four bars, as the references hold their beat back.
test('the riff opens alone, the beat is teased and then drops whole, and a scene plays only its voices', () => {
  assert.deepEqual([...new Set(show.hitsInBar(0).map(h => h.voice))], ['flauta']);
  assert.deepEqual([...new Set(show.hitsInBar(1).map(h => h.voice))], ['flauta']);
  assert.deepEqual(new Set(show.hitsInBar(2).map(h => h.voice)), new Set(['flauta', 'palma', 'lata']));
  assert.deepEqual(stepsOf(3, 'bumbo'), [14]); // the pick-up that pulls the first bar of the beat
  const batida = show.sceneById('batida');
  assert.equal(batida.start, 4);
  assert.deepEqual(new Set(show.hitsInBar(batida.start).map(h => h.voice)), new Set(['bumbo', 'lata', 'palma', 'chimbal']));
  for (let bar = 0; bar < show.TOTAL_BARS; bar++) {
    const { voices, playing } = show.barTimeline(bar);
    for (const voice of Object.keys(voices)) if (!playing.includes(voice)) assert.equal(voices[voice].length, 0, `${voice} in bar ${bar}`);
  }
  // every scene but the first declares how it is entered: no boundary of this show is cold
  assert.deepEqual(
    show.boundaries().filter(boundary => boundary.cold),
    [],
  );
});

test('the riff has three notes and is two bars long: stated alone, repeated, varied once on the drop, back at the end', () => {
  const bars = fluteBars();
  assert.equal(HOOK.length, 2);
  const classes = new Set(HOOK.flat().map(([, note]) => note.slice(0, -1)));
  assert.deepEqual([...classes].sort(), ['A', 'Bb', 'E']);
  for (const id of ['tema', 'juntos', 'grave'])
    for (let i = 0; i < 4; i++) assert.deepEqual(bars[show.sceneById(id).start + i].notes, asHits(HOOK[i % HOOK.length]), `${id}, bar ${i}`);
  const variations = bars.filter(b => same(b.notes, asHits(HOOK_VARIED_BAR)));
  assert.deepEqual(
    variations.map(b => b.scene),
    ['drop'],
    'varied once, in one bar of the drop',
  );
  const final = show.sceneById('final');
  for (let i = 0; i < final.bars - 1; i++) assert.deepEqual(bars[final.start + i].notes, asHits(HOOK[i % HOOK.length]), `final, bar ${i}`);
  assert.deepEqual([...new Set(show.hitsInBar(final.start).map(h => h.voice))], ['flauta']); // the end on the riff
});

// What the references' riffs are like: high, short notes, a repeated note, one line at a time, room after it.
test('the riff is written for a flute: high, monophonic, with a slide into each long note and room at its end', () => {
  const NOTES = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
  const midi = note => 12 * (Number(note.at(-1)) + 1) + NOTES[note[0]] + (note.includes('#') ? 1 : note.includes('b') ? -1 : 0);
  const pitches = [...HOOK.flat(), ...HOOK_VARIED_BAR].map(([, note]) => midi(note));
  assert.ok(Math.min(...pitches) >= midi('G4') && Math.max(...pitches) <= midi('A5'), 'inside the flute takes: G4 to A5');
  for (const [i, bar] of HOOK.entries()) {
    assert.ok(bar.length >= 4 && bar.length <= 9, `bar ${i} has ${bar.length} notes`);
    for (const [j, [step, , length]] of bar.entries())
      assert.ok(step + length <= (bar[j + 1]?.[0] ?? 16), `bar ${i}: the note on ${step + 1} runs into the next`);
  }
  assert.ok(HOOK.flat().filter(([, , , ornament]) => ornament).length >= 2, 'a slide into each long note');
  const [lastStep, , lastLength] = HOOK[1].at(-1);
  assert.ok(lastStep + lastLength <= 12, 'the last beat of the riff is left empty');
});

// In the references the bass holds the riff's own pitch classes, in notes of one to two sixteenths,
// four to nine a bar (docs/rhythms/bregafunk.md, The full recordings).
test('the grave scene ends its voices on the grave, so its entry card names the grave and the parada names no stat twice', () => {
  const grave = show.SCENES.find(scene => scene.id === 'grave');
  assert.equal(grave.voices(0).at(-1), 'grave'); // the entry card shows the last voice
  assert.notEqual(BREGAFUNK.copy.scenes.parada.eyebrow, '1 tempo em silêncio'); // the stat below it says so
});

test('the grave plays the notes of the riff, short, with the drums, and slides into the next phrase', () => {
  const grave = show.sceneById('grave');
  const riff = new Set(HOOK.flat().map(([, note]) => note.slice(0, -1)));
  for (let i = 0; i < grave.bars; i++) {
    const notes = show.hitsInBar(grave.start + i).filter(h => h.voice === 'grave');
    assert.ok(notes.length >= 4 && notes.length <= 9, `bar ${i}: ${notes.length} notes`);
    assert.equal(notes[0].hit.step, BEAT.bumbo.steps[0], `bar ${i} starts with the bumbo`);
    assert.ok(
      notes.some(h => h.hit.step === BEAT.bumbo.steps[1]),
      `bar ${i}: a note with the second bumbo`,
    );
    for (const h of notes) {
      const [from, to, length] = h.hit.tone.split(/[>:]/);
      assert.ok(riff.has(from.slice(0, -1)) && riff.has(to.slice(0, -1)), `bar ${i}: ${h.hit.tone} is not a note of the riff`);
      assert.ok(Number(length) <= 2, `bar ${i}: a note of ${length} sixteenths`);
    }
  }
  assert.deepEqual(GRAVE_RIFF[1].at(-1).slice(1), ['E2', 2, 0.85, 'A1']); // the slide back to the tonic
  assert.equal(ROOTS.Am, 'A1');
  // the Rio contrast left the script: the form is the riff, the beat, the grave and the stops
  assert.equal(TAMBORZAO.drum.steps.length, 5);
  assert.ok(!show.SCENES.some(scene => scene.id === 'tamborzao'));
});

test('the drums stop for a bar and come back whole, every eight bars of the drop, and the parada leaves its last beat silent', () => {
  const DRUMS = ['bumbo', 'lata', 'chimbal', 'grave'];
  const stops = [...Array(show.TOTAL_BARS).keys()].filter(
    bar => show.hitsInBar(bar).some(h => h.voice === 'flauta') && DRUMS.every(voice => stepsOf(bar, voice).length === 0) && bar > 1,
  );
  const drop = show.sceneById('drop');
  for (const bar of [show.sceneById('juntos').start + 7, drop.start + 7, drop.start + 15, show.sceneById('passinho').start + 11])
    assert.ok(stops.includes(bar), `bar ${bar} is a stop`);
  assert.deepEqual(stepsOf(drop.start + 8, 'bumbo'), [0, 8]); // back whole after the stop in the middle
  const parada = show.sceneById('parada');
  for (let i = 0; i < parada.bars; i++) {
    assert.equal(stepsOf(parada.start + i, 'bumbo').length, 0, 'no bumbo in the parada');
    assert.equal(stepsOf(parada.start + i, 'grave').length, 0, 'no grave in the parada');
  }
  const last = show.hitsInBar(parada.start + parada.bars - 1);
  assert.ok(last.length > 0);
  for (const h of last) assert.ok(h.hit.step < 12, `${h.voice} on ${h.hit.step + 1}`);
  // and no note rings into it, the riser included
  for (const h of last.filter(h => h.voice === 'flauta')) assert.ok(h.hit.step + Number(h.hit.tone.split(':')[1]) <= 12);
  const riser = show.hitsInBar(parada.start + parada.bars - 2).find(h => h.voice === 'teclado' && h.hit.tone.startsWith('subida'));
  assert.equal(riser.hit.step + Number(riser.hit.tone.split(':')[1]), 16 + 12);
  // the pancadão comes back with everything
  assert.equal(show.barTimeline(parada.start + parada.bars).playing.length, 8);
  assert.deepEqual(stepsOf(parada.start + parada.bars, 'bumbo'), [0, 8]);
});

// Owner limit: a synthesized voice is never one sample repeated unchanged, and all sound is a pure
// function of the show position.
// The mix is tuned to the four references read whole (#88, docs/rhythms/bregafunk.md, Mix): the riff takes
// the singer's place, so it sits in front; nothing on the bus lowers the middle, where the references
// hold their singer; and the grave's weight is at its octave, as the references' bass has it.
test('the mix puts the riff in front, cuts no middle on the bus, and weighs the grave at its octave', () => {
  const studio = BREGAFUNK.sounds.studio,
    lead = studio.voices.flauta.gain / studio.voices.bumbo.gain;
  assert.ok(lead >= 0.3, `the riff plays at ${lead.toFixed(2)} of the bumbo's level: an accompaniment's place`);
  assert.ok(
    studio.voices.flauta.eq.some(band => band.gain > 0 && band.frequency >= 1000 && band.frequency <= 2000),
    'the riff has presence from 1 to 2 kHz',
  );
  const MIDDLE = [250, 4000];
  assert.deepEqual(
    (studio.tone || []).filter(band => band.gain < 0 && band.frequency >= MIDDLE[0] && band.frequency <= MIDDLE[1]),
    [],
    'no filter on the bus lowers the middle',
  );
  // the power of a rendered grave at its root and at its octave (Goertzel): the octave is the stronger one
  const RATE = 44100,
    powerAt = (samples, hz) => {
      const k = 2 * Math.cos((2 * Math.PI * hz) / RATE);
      let a = 0,
        b = 0;
      for (const sample of samples) [a, b] = [sample + k * a - b, a];
      return a * a + b * b - k * a * b;
    };
  for (const take of SYNTH_TAKES.grave) {
    const samples = BREGAFUNK.sounds.synth[take.file](RATE).subarray(0, RATE / 2),
      root = 440 * 2 ** ((take.root - 69) / 12);
    assert.ok(powerAt(samples, 2 * root) > powerAt(samples, root), `${take.file}: the octave is under the root`);
  }
});

test('the synthesized sounds are deterministic, finite, and each instrument has several different takes', () => {
  const RATE = 44100;
  const synth = BREGAFUNK.sounds.synth;
  const rendered = Object.fromEntries(Object.entries(synth).map(([name, render]) => [name, render(RATE)]));
  for (const [name, samples] of Object.entries(rendered)) {
    assert.ok(samples.length > RATE / 10, `${name} lasts`);
    assert.ok(
      samples.every(value => Number.isFinite(value) && Math.abs(value) <= 1),
      `${name} is finite and inside ±1`,
    );
    assert.ok(Math.abs(samples.at(-1)) < 0.01, `${name} ends in silence`);
  }
  const first = SYNTH_TAKES.grave[0].file;
  assert.deepEqual([...synth[first](RATE)], [...rendered[first]], 'the same sound every time');
  for (const [voice, takes] of Object.entries(SYNTH_TAKES)) {
    for (const take of takes) assert.ok(rendered[take.file], `${voice}: ${take.file} is synthesized`);
    if (voice === 'riser') continue; // one riser, played once
    const [first, second] = takes.filter(take => take.root === takes[0].root);
    assert.ok(second, `${voice} has more than one take`);
    assert.notDeepEqual([...rendered[first.file]], [...rendered[second.file]], `${voice}: two takes differ`);
  }
  // every file the studio voices name is a recorded take the page can fetch or a synthesized sound
  for (const [voice, spec] of Object.entries(BREGAFUNK.sounds.studio.voices))
    for (const list of Object.values(spec.strokes({})))
      for (const take of list) assert.ok(synth[take.file] || ALL_FILES.has(take.file), `${voice}: ${take.file}`);
});

// The owner heard the synthesized drum machine as MIDI (#88): the bumbo, the lata and the palma are
// recorded hits, several takes each, never a sound rendered in the page.
test('the drum machine plays recorded hits, several takes each', () => {
  const { voices } = BREGAFUNK.sounds.studio;
  for (const voice of ['bumbo', 'lata', 'palma']) {
    const hits = voices[voice].strokes({}).hit;
    assert.ok(hits.length >= 3, `${voice} has ${hits.length} takes`);
    for (const take of hits) {
      assert.ok(!BREGAFUNK.sounds.synth[take.file], `${voice}: ${take.file} is synthesized`);
      assert.ok(ALL_FILES.has(take.file), `${voice}: ${take.file} is a recorded file the page fetches`);
    }
  }
});

test('the background flashes at most 3 times in any second (WCAG 2.3.1)', () => {
  const FPS = 30;
  const layer = createBregafunkBackground();
  const noop = () => {};
  const ctx = new Proxy({}, { get: (_target, key) => (key === 'createRadialGradient' ? () => ({ addColorStop: noop }) : noop), set: () => true });
  const geometry = { width: 400, height: 800, centreX: 200, centreY: 330, scopeRadius: 120, dpr: 1, shapes: [] };
  for (let frame = 0; frame < show.TOTAL_SECONDS * FPS; frame++) {
    const time = frame / FPS,
      position = time / meterOf(BREGAFUNK).barSeconds;
    const recent = show.recentHits(position, 1.2);
    layer.draw(ctx, {
      ...geometry,
      position,
      params: { sceneId: show.sceneAt(Math.floor(position)).id },
      recent,
      time,
      step: 1 / FPS,
      fresh: frame === 0,
      energy: show.energyOf(recent),
      flow: show.flowAt(position),
    });
  }
  const flashes = [...new Set(layer.flashTimes())];
  assert.ok(flashes.length > 0);
  for (const start of flashes) assert.ok(flashes.filter(t => t >= start && t < start + 1).length <= 3, `flashes from ${start.toFixed(2)} s`);
});

// #23: the bloom and the gold and leather rings stayed under the wheel's dots, and the bumbo's purple
// fell to 2.7:1 against them. Under the wheel the background must keep every wheel colour at 3:1
// (WCAG 1.4.11), and the rings are born outside it.
test('under the wheel the background keeps the wheel colours at 3:1 or more', () => {
  const FPS = 30,
    RADIUS = 120;
  const channel = c => {
    const v = c / 255;
    return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  };
  const luminance = ([r, g, b]) => 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b);
  const rgb = hex => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16));
  const ground = rgb(PALETTE.ground);
  let darkest = Infinity,
    innermostRing = Infinity;
  const record = {
    createRadialGradient: (_x0, _y0, r0, _x1, _y1, r1) => ({
      addColorStop: (offset, colour) => {
        if (r0 + offset * (r1 - r0) > RADIUS) return;
        const [r, g, b, a] = colour.match(/[\d.]+/g).map(Number);
        const under = [r, g, b].map((c, i) => c * a + ground[i] * (1 - a)); // over the night
        for (const voice of ['purple', 'violet']) {
          const ratio = (luminance(rgb(PALETTE[voice])) + 0.05) / (luminance(under) + 0.05);
          darkest = Math.min(darkest, ratio);
        }
      },
    }),
    arc: (_x, _y, radius) => {
      innermostRing = Math.min(innermostRing, radius);
    },
  };
  const ctx = new Proxy({}, { get: (_target, key) => record[key] || (() => {}), set: () => true });
  const layer = createBregafunkBackground(),
    { barSeconds } = meterOf(BREGAFUNK);
  const geometry = { width: 400, height: 800, centreX: 200, centreY: 330, scopeRadius: RADIUS, dpr: 1, shapes: [] };
  for (const id of ['passinho', 'drop']) {
    const scene = show.sceneById(id);
    for (let frame = 0; frame < scene.bars * barSeconds * FPS; frame++) {
      const time = scene.start * barSeconds + frame / FPS,
        position = time / barSeconds;
      const recent = show.recentHits(position, 1.2);
      layer.draw(ctx, {
        ...geometry,
        position,
        params: { sceneId: id },
        recent,
        time,
        step: 1 / FPS,
        fresh: frame === 0,
        energy: show.energyOf(recent),
        flow: show.flowAt(position),
      });
    }
  }
  assert.ok(darkest >= 3, `the wheel's purple at ${darkest.toFixed(2)}:1`);
  assert.ok(innermostRing > RADIUS, 'the gold and leather rings are born outside the wheel');
});

// #77: the lata throws four rays from the wheel, and one thrown up or down ran through the title
// and through the card under the wheel, between its rows. Every ray is drawn inside the band of
// the wheel, between the title and the readout.
test('the lata\u2019s rays are drawn only in the band of the wheel, clear of the title and the readout', () => {
  const FPS = 30,
    RADIUS = 150,
    geometry = { width: 400, height: 800, centreX: 200, centreY: 330, scopeRadius: RADIUS, dpr: 1, shapes: [] };
  let band = null, // the clip in force, as [top, bottom]
    pending = null,
    rays = 0;
  const unclipped = [];
  const record = {
    canvas: { width: geometry.width, height: geometry.height },
    createRadialGradient: () => ({ addColorStop: () => {} }),
    rect: (_x, y, _width, height) => {
      pending = [y, y + height];
    },
    clip: () => {
      band = pending;
    },
    restore: () => {
      band = null;
    },
    lineTo: (_x, y) => {
      rays++;
      if (!band || band[0] < geometry.centreY - RADIUS * 1.3 || band[1] > geometry.centreY + RADIUS * 1.3) unclipped.push(y);
    },
  };
  const ctx = new Proxy({}, { get: (_target, key) => record[key] ?? (() => {}), set: () => true });
  const layer = createBregafunkBackground(),
    { barSeconds } = meterOf(BREGAFUNK),
    scene = show.sceneById('batida');
  for (let frame = 0; frame < scene.bars * barSeconds * FPS; frame++) {
    const time = scene.start * barSeconds + frame / FPS,
      position = time / barSeconds,
      recent = show.recentHits(position, 1.2);
    layer.draw(ctx, {
      ...geometry,
      position,
      params: { sceneId: scene.id },
      recent,
      time,
      step: 1 / FPS,
      fresh: frame === 0,
      energy: show.energyOf(recent),
      flow: show.flowAt(position),
    });
  }
  assert.ok(rays > 0, 'the scene throws rays');
  assert.deepEqual(unclipped, [], 'a ray drawn with no clip to the band of the wheel');
});

test('the wheel leans on alternate beats, by position alone', () => {
  assert.deepEqual(BREGAFUNK.wheelMotion(0), { rotate: 0, scale: 1 });
  // at 170 the hips lean on alternate beats: one way over beats 1 and 2, the other over 3 and 4
  assert.ok(BREGAFUNK.wheelMotion(1 / 4).rotate > 0);
  assert.ok(BREGAFUNK.wheelMotion(1 / 8).rotate > 0, 'the second beat keeps the lean');
  assert.ok(BREGAFUNK.wheelMotion(3 / 4).rotate < 0, 'beats 3 and 4 lean the other way');
});

// #86: the owner wants the wheel moved by the bass as a baile's speakers move the room. The package
// declares the pulse of its low voices and the engine reads it from the timeline's strokes, so the
// export matches; the amount is one a viewer sees from across a room, and it is gone within a beat.
test('each bumbo pushes the wheel larger and lights its halo, the grave half as much, and both fade within a beat', () => {
  const pulse = BREGAFUNK.wheelPulse,
    beatSeconds = meterOf(BREGAFUNK).beatSeconds;
  const stroke = (voice, age, velocity = 1) => [{ voice, hit: { velocity }, age }];
  assert.equal(pulseOf(pulse, []), 0);
  assert.equal(pulseOf(pulse, stroke('bumbo', 0)), 1);
  // seen across a room: the wheel grows more than the 3 % it swelled before #86, and its halo lights up
  assert.ok(pulse.scale > 0.03, `the wheel grows by ${pulse.scale * 100} %`);
  assert.ok(pulse.glow >= 0.5, `the halo lights to ${pulse.glow}`);
  assert.equal(pulseOf(pulse, stroke('grave', 0)), 0.5);
  assert.equal(pulseOf(pulse, stroke('lata', 0)), 0, 'only the low voices push it');
  assert.ok(pulseOf(pulse, stroke('bumbo', beatSeconds)) < 0.05, 'gone within a beat');
  assert.ok(pulseOf(pulse, stroke('bumbo', 0, 0.5)) < pulseOf(pulse, stroke('bumbo', 0)), 'a softer stroke pushes less');
  // the bumbo's strokes on the show's own timeline push it: by the position alone
  const { stepsPerBar } = meterOf(BREGAFUNK),
    batida = show.sceneById('batida').start,
    first = show.hitsInBar(batida).find(h => h.voice === 'bumbo').hit.step;
  assert.ok(pulseOf(pulse, show.recentHits(batida + first / stepsPerBar + 0.001, 0.5)) > 0.8);
  // the halo's light at its strongest changes the picture by less than a flash (WCAG 2.3.1)
  const channel = c => {
    const v = c / 255;
    return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  };
  const rgb = hex => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16));
  const luminance = colour => 0.2126 * channel(colour[0]) + 0.7152 * channel(colour[1]) + 0.0722 * channel(colour[2]);
  const night = rgb(PALETTE.ground),
    lit = rgb(pulse.color).map((c, i) => c * pulse.glow + night[i] * (1 - pulse.glow));
  assert.ok(luminance(lit) - luminance(night) < 0.1, `the halo adds ${(luminance(lit) - luminance(night)).toFixed(3)} of luminance`);
});

// #86: the owner found the bregafunk's stage less alive than the maracatu's, whose calmest scene moves
// in 61 % of the picture. The wheel covers nearly a quarter of a phone's stage, so the target is
// 47 % in every scene (61 % of the rest), as for the coco; measured through the page with the
// motion lab, as a viewer sees it. Half the lab's default window per scene keeps the test short,
// hence the small margin under the target.
const MOVING_FLOOR = 0.45;
const SECONDS_PER_SCENE = 1.5;
test('every scene of the bregafunk moves in nearly half of the picture or more, inside the flash limit', async () => {
  await assertMotionFloor(
    BREGAFUNK.id,
    show.SCENES.map(scene => scene.id),
    { floor: MOVING_FLOOR, seconds: SECONDS_PER_SCENE },
  );
});

// #67: a tool that drew an earlier position after a later one (the motion lab, a scene at a time)
// left rings born «in the future»; the canvas refuses their negative radius and the page threw.
test('a jump back on the clock draws no ring before its birth', () => {
  const FPS = 30,
    radii = [];
  const record = {
    createRadialGradient: () => ({ addColorStop: () => {} }),
    arc: (_x, _y, radius) => radii.push(radius),
    ellipse: (_x, _y, radiusX, radiusY) => radii.push(radiusX, radiusY),
  };
  const ctx = new Proxy({}, { get: (_target, key) => record[key] || (() => {}), set: () => true });
  const layer = createBregafunkBackground(),
    { barSeconds } = meterOf(BREGAFUNK);
  const geometry = { width: 400, height: 800, centreX: 200, centreY: 330, scopeRadius: 120, dpr: 1, shapes: [] };
  const drawAt = (time, fresh = false) => {
    const position = time / barSeconds,
      recent = show.recentHits(position, 1.2);
    layer.draw(ctx, {
      ...geometry,
      position,
      params: { sceneId: show.sceneAt(Math.floor(position)).id },
      recent,
      time,
      step: 1 / FPS,
      fresh,
      energy: show.energyOf(recent),
      flow: show.flowAt(position),
    });
  };
  const drop = show.sceneById('drop'),
    end = (drop.start + drop.bars) * barSeconds;
  for (let time = drop.start * barSeconds; time < end; time += 1 / FPS) drawAt(time); // the horns' gold rings are alive
  const before = layer.flashTimes().length;
  for (let time = 0; time < 2 * barSeconds; time += 1 / FPS) drawAt(time, time === 0); // then the show's start
  assert.ok(radii.length > 0);
  assert.deepEqual(
    radii.filter(radius => !(radius >= 0)),
    [],
  );
  // and the bright emissions start again at once, not only when the clock passes the jump's origin
  for (let time = 0; time < end; time += 1 / FPS) drawAt(time, time === 0);
  const again = layer.flashTimes().slice(before);
  assert.ok(
    again.some(time => time < drop.start * barSeconds),
    'a ray or a ring is born before the drop on the second pass',
  );
});

// ---------- its own graphics: the step grid with the piano roll, and the grave's pitch curve (#57) ----------
const startOf = id => show.SCENES.find(scene => scene.id === id).start;
const hitsOf = (bar, voice) =>
  show
    .hitsInBar(bar)
    .filter(h => h.voice === voice)
    .map(h => h.hit);

test('the graphics read the show\u2019s own notes: every flute note is inside the piano roll, and every grave note inside its curve', () => {
  assert.deepEqual(BREGAFUNK.graphics.ids, BREGAFUNK_GRAPHICS);
  const { drums, theme, bass } = GRAPHIC_PARTS;
  assert.deepEqual(
    drums.map(row => row.voice),
    ['bumbo', 'lata', 'palma', 'chimbal'],
  );
  let flute = 0,
    slides = 0,
    grave = 0;
  for (let bar = 0; bar < show.TOTAL_BARS; bar++) {
    for (const note of hitsOf(bar, theme.voice).map(theme.noteOf)) {
      flute++;
      const lowest = note.slide ? note.midi - note.slide.semitones : note.midi; // a slide starts under its note
      if (note.slide) slides++;
      assert.ok(lowest >= theme.range[0] && note.midi <= theme.range[1], `bar ${bar + 1}: MIDI ${note.midi} is off the roll`);
      assert.ok(note.step + note.steps <= 16, `bar ${bar + 1}: a flute note passes the bar's end`);
    }
    for (const note of hitsOf(bar, bass.voice).map(bass.noteOf)) {
      grave++;
      for (const pitch of [note.from, note.to]) assert.ok(bass.pitches.includes(pitch), `bar ${bar + 1}: MIDI ${pitch} has no line`);
      assert.ok(note.step + note.steps <= 16, `bar ${bar + 1}: a grave note passes the bar's end`);
    }
  }
  assert.ok(flute > 200 && slides > 20 && grave > 150, `${flute} flute notes, ${slides} slides, ${grave} grave notes`);
  // the roll has a row for each semitone from where the lowest slide starts (sol sustenido) up to mi, and the curve from lá to mi
  assert.deepEqual(theme.range, [midiOf('A4') - 1, midiOf('E5')]);
  assert.deepEqual(GRAVE_PITCHES, ['A1', 'Bb1', 'E2'].map(midiOf));
  assert.deepEqual(bass.range, [midiOf('A1'), midiOf('E2')]);
});

test('a flute or a grave hit is read as the note the studio plays: its length, its slide, its two strokes', () => {
  assert.deepEqual(fluteNote({ step: 0, tone: 'A4:2' }), { step: 0, steps: 2, midi: midiOf('A4'), strokes: 1, slide: null });
  const slid = fluteNote({ step: 6, tone: 'E5:3:g' });
  assert.equal(slid.slide.semitones, 2);
  assert.ok(slid.slide.steps > 0.4 && slid.slide.steps < 0.6, `the slide takes ${slid.slide.steps} sixteenths`); // 45 ms at 171 BPM
  assert.equal(fluteNote({ step: 8, tone: 'E5:1:r' }).strokes, 2); // the parada's rolled notes
  // the parada's last bar: six single notes, then four rolled ones, then the silent beat
  const stutter = hitsOf(startOf('parada') + 3, 'flauta').map(fluteNote);
  assert.deepEqual(
    stutter.map(note => [note.step, note.strokes]),
    [
      [0, 1],
      [2, 1],
      [4, 1],
      [5, 1],
      [6, 1],
      [7, 1],
      [8, 2],
      [9, 2],
      [10, 2],
      [11, 2],
    ],
  );
  // the grave: the second bar of its riff ends on a slide from mi down to lá, by the synthesizer's own shares
  const second = hitsOf(startOf('grave') + 1, 'grave').map(graveNote);
  assert.deepEqual(
    second.map(note => [note.step, note.steps, note.from, note.to]),
    GRAVE_RIFF[1].map(([step, note, length, , to = note]) => [step, length, midiOf(note), midiOf(to)]),
  );
  const played = BREGAFUNK.sounds.studio.voices.grave.shape('E2>A1:2'),
    drawn = second.at(-1).glide;
  assert.ok(Math.abs(played.glide.at / played.length - drawn.at) < 1e-9 && Math.abs(played.glide.over / played.length - drawn.over) < 1e-9);
});

test('a stroke fills its cell: an open chimbal rings over two, a doubled one is two half cells, and a ringing cell ends at the next stroke', () => {
  const tones = GRAPHIC_PARTS.drums.find(row => row.voice === 'chimbal').tones;
  assert.deepEqual(
    cellsOf([
      { step: 0, velocity: 1 },
      { step: 8, velocity: 0.92 },
    ]),
    [
      { step: 0, span: 1, velocity: 1 },
      { step: 8, span: 1, velocity: 0.92 },
    ],
  );
  // an odd bar of the beat: the last chimbal is open
  const open = cellsOf(hitsOf(startOf('batida') + 1, 'chimbal'), tones, 16);
  assert.deepEqual(open.at(-1), { step: 14, span: 2, velocity: 0.8 });
  assert.deepEqual(
    open.slice(0, -1).map(cell => cell.span),
    [1, 1, 1],
  );
  // a phrase's last bar: two doubled strokes, four half cells
  const turn = cellsOf(hitsOf(startOf('batida') + 3, 'chimbal'), tones, 16);
  assert.deepEqual(
    turn.slice(-4).map(cell => [cell.step, cell.span]),
    [
      [14, 0.5],
      [14.5, 0.5],
      [15, 0.5],
      [15.5, 0.5],
    ],
  );
  // an open stroke on the bar's last sixteenth, or right before another stroke, keeps to its own cell
  assert.deepEqual(cellsOf([{ step: 15, velocity: 1, tone: 'open' }], tones, 16)[0].span, 1);
  assert.deepEqual(
    cellsOf(
      [
        { step: 4, velocity: 1, tone: 'open' },
        { step: 5, velocity: 1 },
      ],
      tones,
      16,
    ).map(cell => cell.span),
    [1, 1],
  );
  // no two cells of a row of the show overlap
  for (let bar = 0; bar < show.TOTAL_BARS; bar++)
    for (const row of GRAPHIC_PARTS.drums) {
      const cells = cellsOf(hitsOf(bar, row.voice), row.tones, 16);
      for (const [i, cell] of cells.slice(1).entries())
        assert.ok(cell.step >= cells[i].step + cells[i].span - 1e-9, `bar ${bar + 1}, ${row.voice}: two cells overlap at ${cell.step}`);
      assert.ok(
        cells.every(cell => cell.step + cell.span <= 16),
        `bar ${bar + 1}, ${row.voice}: a cell passes the bar's end`,
      );
    }
});

test('a struck cell lights at its stroke and has faded two sixteenths later, by the position alone', () => {
  const cell = { step: 4, span: 1 };
  assert.equal(cellLight(cell, 3.9), 0);
  assert.equal(cellLight(cell, 4), 1);
  assert.equal(cellLight(cell, 5), 0.5);
  assert.equal(cellLight(cell, 6), 0);
  assert.equal(cellLight({ step: 14, span: 2 }, 15), 0.5); // a ringing cell fades over its own length
});

test('the grave\u2019s line holds its pitch, slides where the synthesizer slides and ends on the lower note', () => {
  const held = { step: 0, steps: 2, from: 33, to: 33, glide: { at: 0.3, over: 0.5 } },
    slide = { step: 12, steps: 2, from: 40, to: 33, glide: { at: 0.3, over: 0.5 } };
  assert.deepEqual(curveCorners(held), [
    [0, 33],
    [2, 33],
  ]);
  assert.deepEqual(curveCorners(slide), [
    [12, 40],
    [12.6, 40],
    [13.6, 33],
    [14, 33],
  ]);
  assert.equal(pitchAt(held, 1), 33);
  assert.equal(pitchAt(slide, 12), 40);
  assert.equal(pitchAt(slide, 12.6), 40); // the slide starts 30 % into the note
  assert.ok(Math.abs(pitchAt(slide, 13.1) - 36.5) < 1e-9); // half way down
  assert.ok(Math.abs(pitchAt(slide, 13.6) - 33) < 1e-9); // and is over at 80 %
  assert.equal(pitchAt(slide, 13.99), 33);
});
