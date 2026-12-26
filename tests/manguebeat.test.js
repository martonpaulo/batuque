// The manguebeat package: its show script, its riff and echoes, its sounds and the rules its
// colours and flashes keep (docs/rhythms/manguebeat.md).
import assert from 'node:assert/strict';
import { existsSync, statSync } from 'node:fs';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { meterOf } from '../src/music.js';
import {
  ANSWER,
  BASS,
  BASS_ALONE,
  BASS_B,
  BASS_OPEN,
  bassNotesIn,
  CAIXA,
  GANZA,
  isEcho,
  isThrown,
  LICK,
  lastThrow,
  MAIN,
  MANGUEBEAT,
  MAX_DOUBLE_RETUNE,
  MAX_RETUNE,
  parseTone,
  RIFF,
  RIFF_B,
  RIFF_OPEN,
} from '../src/rhythms/manguebeat.js';
import { MANGUE_PALETTE } from '../src/rhythms/manguebeat-background.js';
import { copyLight, copyPlaces, FRETS, fretShare, MANGUEBEAT_GRAPHICS, placeOf, STRINGS } from '../src/rhythms/manguebeat-graphics.js';
import { midiOf } from '../src/rhythms/studio-kit.js';
import { createShow } from '../src/show.js';
import { planStudio } from '../src/studio.js';
import { COLORS } from '../src/theme.js';
import { assertMotionFloor } from './support/motion-floor.js';

const show = createShow(MANGUEBEAT);
const meter = meterOf(MANGUEBEAT);
const DEFAULTS = Object.fromEntries(MANGUEBEAT.sounds.choices.map(choice => [choice.id, choice.defaultOption]));
const soundPath = (name, extension) => fileURLToPath(new URL(`../sounds/${name}${extension}`, import.meta.url));
const PHONE_BYTES = 520_000; // every default take and the room, before Play (docs/rhythms/manguebeat.md)
const FELT_RANGE = [90, 105]; // docs/research/pernambuco-rhythms-feeling.md, § 4
const SHOW_SECONDS = [80, 130]; // about 1:20 to 2:10
const ECHO_STEPS = 3; // a dotted eighth, in sixteenths
const OCTAVE = 12;
const CELL = [0, 3, 6, 8, 11, 14]; // 3 + 3 + 2 sixteenths, twice a bar
const PICK_UPS = [7, 15]; // the answer hand, before beats 3 and 1
const LOUDEST_CAIXA = [6, 14]; // the «2» of each cell
const DRUMS = ['main', 'answer', 'caixa', 'ganza'];
const HOLE = [13, 14, 15]; // the sixteenths the riff's second bar leaves empty: the drums and the clean guitar answer there
const RIFF_ROUNDS = ['riff', 'celula', 'caixa', 'guitarra', 'banda']; // the scenes where the guitar plays the riff at its own pitch
const FULL_TEXTURE = 6; // voices sounding in a bar of the band: the drums, the bass and a guitar at least
const MOSTLY = 0.7; // the share of the show's bars with the full texture
const MIN_SCENE_GAIN = 0.6; // a part pulled back stays in the mix
const MAX_SCENE_GAIN = 1.3;
const MOST_OF_A_BAR = 0.75; // a riff sounds on at most this share of the bar's sixteenths
const marked = (text, mark = 'X') => text.split(' ').flatMap((token, step) => (token === mark ? [step] : []));
const hitsOf = (bar, voice, keep = () => true) => show.hitsInBar(bar).filter(h => h.voice === voice && keep(h));
const stepsOf = (bar, voice, keep) => hitsOf(bar, voice, keep).map(h => h.hit.step);
const written = h => !isEcho(h.hit.tone);
const bars = id => {
  const scene = show.sceneById(id);
  return [...Array(scene.bars).keys()].map(bar => scene.start + bar);
};

test('manguebeat is 4/4 at one felt tempo, the top of its range, on a 16-step wheel: the eleven scenes of round two, 49 bars', () => {
  assert.equal(MANGUEBEAT.id, 'manguebeat');
  assert.equal(MANGUEBEAT.copy.name, 'manguebeat');
  assert.ok(MANGUEBEAT.bpm >= FELT_RANGE[0] && MANGUEBEAT.bpm <= FELT_RANGE[1], `${MANGUEBEAT.bpm} BPM`);
  assert.equal(MANGUEBEAT.bpm, FELT_RANGE[1], 'the edge of the range nearest the reference recordings');
  assert.equal(meter.stepsPerBar, 16);
  assert.deepEqual(
    show.SCENES.map(scene => [scene.id, scene.bars, scene.leadIn]),
    [
      ['abertura', 4, null],
      ['riff', 4, 'fill'],
      ['celula', 4, 'fill'],
      ['caixa', 4, 'fill'],
      ['baixo', 4, 'fill'],
      ['guitarra', 4, 'fill'],
      ['dub', 4, 'ringOver'],
      ['retorno', 4, 'pickup'],
      ['segunda', 4, 'fill'],
      ['banda', 8, 'fill'],
      ['final', 5, 'fill'],
    ],
  );
  assert.equal(show.TOTAL_BARS, 49);
  assert.ok(show.TOTAL_SECONDS > SHOW_SECONDS[0] && show.TOTAL_SECONDS < SHOW_SECONDS[1], `${show.TOTAL_SECONDS} s`);
  for (let bar = 0; bar < show.TOTAL_BARS; bar++)
    for (const h of show.hitsInBar(bar)) assert.ok(h.grid >= bar && h.grid < bar + 1, `${h.voice} at ${h.grid} is outside bar ${bar}`);
  for (const scene of show.SCENES) assert.ok(MANGUEBEAT.readout(scene).markup.length > 0, scene.id);
});

test('the drum section opens alone, then the band is whole: no part waits for its turn, and only the dub and the edges thin it out', () => {
  const playing = bar => new Set(show.hitsInBar(bar).map(h => h.voice));
  for (const bar of bars('abertura')) assert.deepEqual([...playing(bar)].sort(), [...DRUMS, 'sampler'].sort(), `bar ${bar + 1}`);
  const [first] = bars('riff');
  assert.equal(first, 4);
  for (const voice of [...DRUMS, 'baixo', 'guitarra']) assert.ok(playing(first).has(voice), `${voice} is not in from bar ${first + 1}`);
  const THIN = ['abertura', 'dub', 'retorno', 'final']; // the drums alone, the drop and its way back
  let full = 0;
  for (const scene of show.SCENES)
    for (const bar of bars(scene.id)) {
      const voices = playing(bar);
      if (voices.size >= FULL_TEXTURE) full++;
      if (!THIN.includes(scene.id)) assert.ok(voices.size >= FULL_TEXTURE, `bar ${bar + 1} of ${scene.id} has only ${voices.size} voices`);
      // never one instrument alone for a whole bar, outside the last echo
      const instruments = new Set([...voices].map(voice => MANGUEBEAT.voices[voice].instrument));
      if (scene.id !== 'final') assert.ok(instruments.size >= 3, `bar ${bar + 1} of ${scene.id}: ${[...instruments]}`);
    }
  assert.ok(full / show.TOTAL_BARS > MOSTLY, `${full} of ${show.TOTAL_BARS} bars have the full texture`);
  // every scene is led into by the bar before it: a fill of the caixa, the answer hand's pick-up, or the echo (tested below)
  const PLAIN_CAIXA = CAIXA.map(text => text.split(' ').filter(token => token !== '.').length);
  for (const { to, leadIn } of show.boundaries()) {
    const before = show.sceneById(to).start - 1;
    if (leadIn === 'fill') assert.ok(stepsOf(before, 'caixa').length > Math.max(...PLAIN_CAIXA), `no fill leads into ${to}`);
    if (leadIn === 'pickup') assert.deepEqual(stepsOf(before, 'answer'), [12, 13, 14, 15], `no pick-up leads into ${to}`);
  }
  // a scene that brings a part forward names voices of the package, and never mutes one
  for (const scene of show.SCENES)
    for (const [voice, gain] of Object.entries(scene.gain || {})) {
      assert.ok(MANGUEBEAT.voices[voice], `${scene.id}: ${voice}`);
      assert.ok(gain >= MIN_SCENE_GAIN && gain <= MAX_SCENE_GAIN, `${scene.id} ${voice} ${gain}`);
    }
});

test('the alfaias play the coco cell, 3 + 3 + 2 twice a bar, in unison in Célula; elsewhere the answer hand plays the pick-ups', () => {
  assert.deepEqual(marked(MAIN), CELL);
  const last = bars('celula').at(-1);
  for (const bar of bars('celula')) {
    assert.deepEqual(stepsOf(bar, 'main'), CELL);
    if (bar !== last) for (const voice of ['answer', 'caixa']) assert.deepEqual(stepsOf(bar, voice), CELL, `${voice}, bar ${bar + 1}`);
  }
  assert.equal(ANSWER.length, 2);
  for (const bar of bars('caixa')) {
    assert.deepEqual(stepsOf(bar, 'main'), CELL);
    const answer = hitsOf(bar, 'answer');
    for (const pickUp of PICK_UPS)
      assert.ok(
        answer.some(h => h.hit.step === pickUp && h.hit.velocity > 0.5),
        `no pick-up at ${pickUp} in bar ${bar}`,
      );
    if (bar !== bars('caixa').at(-1)) assert.ok(!answer.some(h => CELL.includes(h.hit.step)), `the answer hand doubles the main hand in bar ${bar}`);
  }
});

test('the caixa accents the cell with the alfaias, ghost notes between; the ganzá plays every sixteenth with the same accents', () => {
  for (const text of CAIXA) {
    assert.deepEqual(marked(text), CELL);
    assert.ok(marked(text, 'x').length >= 4, 'ghost notes');
  }
  assert.deepEqual(marked(GANZA), CELL);
  assert.equal(GANZA.split(' ').length, meter.stepsPerBar);
  for (const bar of bars('caixa')) assert.equal(stepsOf(bar, 'ganza').length, meter.stepsPerBar);
  // the loudest caixa strokes are the syncopated ones, never the first beat
  const [bar] = bars('caixa');
  const loudest = Math.max(...hitsOf(bar, 'caixa').map(h => h.hit.velocity));
  assert.deepEqual(
    stepsOf(bar, 'caixa', h => h.hit.velocity === loudest),
    LOUDEST_CAIXA,
  );
});

// The hook (#93): one riff of two bars, a question and an answer, by the bass and the guitar in unison.
const line = text =>
  text.split(' ').flatMap((token, step) => (token === '.' || token === '-' || token.includes('*') ? [] : [[step, token.replace('!', '').replace(/\d/, '')]]));
test('the hook: a riff of two bars, bass and guitar in unison, every accent on the cell, a hole at its end for the drums', () => {
  assert.deepEqual(line(RIFF[0]), [
    [0, 'E'],
    [3, 'E'],
    [6, 'A'],
    [8, 'G'],
    [11, 'E'],
    [14, 'D'],
  ]);
  assert.deepEqual(line(RIFF[1]), [
    [0, 'E'],
    [3, 'G'],
    [6, 'A'],
    [8, 'G'],
    [11, 'E'],
  ]);
  for (const [guitar, bass] of [
    [RIFF, BASS],
    [RIFF_OPEN, BASS_OPEN],
    [RIFF_B, BASS_B],
  ])
    assert.deepEqual(guitar.map(line), bass.map(line));
  // the second part is the same riff a fourth up, but for the turn in its last bar
  const UP = { E: 'A', G: 'C', A: 'D', D: 'G' };
  for (const bar of [0, 1, 2])
    assert.deepEqual(
      line(RIFF_B[bar]),
      line(RIFF[bar % 2]).map(([step, note]) => [step, UP[note]]),
    );
  assert.deepEqual(line(RIFF_B[3]).at(-1), [14, 'B'], 'the turn ends on the fifth');
  const sounding = hits => new Set(hits.flatMap(h => [...Array(parseTone(h.hit.tone).steps).keys()].map(i => h.hit.step + i)));
  for (const id of [...RIFF_ROUNDS, 'segunda'])
    for (const bar of bars(id)) {
      const guitar = hitsOf(bar, 'guitarra', written),
        bass = hitsOf(bar, 'baixo', written),
        chords = guitar.filter(h => !parseTone(h.hit.tone).muted);
      for (const h of chords) assert.ok(CELL.includes(h.hit.step), `a guitar accent off the cell at ${h.hit.step}, bar ${bar}`);
      assert.deepEqual(
        chords.map(h => [h.hit.step, midiOf(parseTone(h.hit.tone).note) - OCTAVE]),
        bass.map(h => [h.hit.step, midiOf(parseTone(h.hit.tone).note)]),
        `the bass and the guitar part in bar ${bar + 1}`,
      );
      for (const part of [guitar, bass]) assert.ok(sounding(part).size <= meter.stepsPerBar * MOST_OF_A_BAR, `no space in bar ${bar}`);
      // the drums play in the hole
      if (HOLE.every(step => !sounding(guitar).has(step)))
        assert.ok(DRUMS.every(voice => stepsOf(bar, voice).some(step => HOLE.includes(step)) || voice === 'caixa'));
    }
  // the bass alone keeps the riff's notes and places, with its octave between, a note on each stroke of the alfaia
  for (const [bar, text] of BASS_ALONE.entries()) {
    const notes = line(text);
    for (const note of line(BASS[bar]))
      assert.ok(
        notes.some(([step, name]) => step === note[0] && name === note[1]),
        `bar ${bar + 1} has no ${note}`,
      );
    for (const step of CELL) assert.ok(notes.some(note => note[0] === step));
  }
});

test('where the hook returns: twice in each round, open before the drop, on the bass first after it, four times in the loudest round', () => {
  const heard = (bar, voice) =>
    hitsOf(bar, voice, written)
      .filter(h => !parseTone(h.hit.tone).muted)
      .map(h => [h.hit.step, parseTone(h.hit.tone).note.replace(/\d/, '')]);
  const statements = voice =>
    [...Array(show.TOTAL_BARS - 1).keys()].filter(bar => [0, 1].every(i => JSON.stringify(heard(bar + i, voice)) === JSON.stringify(line(RIFF[i]))));
  assert.deepEqual(statements('guitarra'), [4, 6, 8, 10, 12, 14, 20, 36, 38, 40, 42]);
  assert.deepEqual(statements('baixo'), [4, 6, 8, 10, 12, 14, 20, 28, 30, 36, 38, 40, 42]);
  const [, , , open] = bars('guitarra');
  assert.deepEqual(heard(open, 'guitarra'), line(RIFF[0]), 'the question is left open before the Dub');
  // in the Dub's last two bars the clean guitar plays the riff's rhythm in the echo
  const quoted = bars('dub').slice(2);
  for (const [i, bar] of quoted.entries())
    assert.deepEqual(
      stepsOf(bar, 'eco', written),
      line(RIFF[i]).map(([step]) => step),
    );
});

test('the clean guitar answers only in the hole of the riff, and lands on its next first beat', () => {
  assert.equal(LICK.length, 4);
  for (const [bar, text] of LICK.entries()) assert.deepEqual(marked(text, '.').length, bar % 2 ? meter.stepsPerBar - HOLE.length : meter.stepsPerBar - 3);
  for (const bar of bars('banda')) {
    const steps = stepsOf(bar, 'eco', written);
    assert.deepEqual(steps, (bar - bars('banda')[0]) % 2 ? HOLE : [0]);
  }
  for (const id of RIFF_ROUNDS.slice(0, -1)) for (const bar of bars(id)) assert.deepEqual(stepsOf(bar, 'eco', written), []);
});

test('every line is in E minor, natural or harmonic, and the riff starts on the tonic', () => {
  const E_MINOR = new Set(['E', 'F#', 'G', 'A', 'B', 'C', 'D', 'D#']);
  const notes = [BASS, BASS_ALONE, BASS_B, RIFF, RIFF_B, LICK].flatMap(phrase =>
    phrase.flatMap(bar => bar.split(' ').filter(token => token !== '.' && token !== '-')).map(token => token.replace(/[!*\d]/g, '')),
  );
  assert.ok(notes.length > 80);
  for (const note of notes) assert.ok(E_MINOR.has(note), note);
  assert.ok(RIFF[0].startsWith('E2'), 'the riff starts on the tonic');
  assert.ok(BASS[0].startsWith('E1'));
});

// The Dub is entered by a ring over the bar line (#79): the owner heard a dry cut. The bar before it
// throws its loudest caixa strokes and its guitar chords into the echo, whose repeats cross the line,
// and no sixteenth of the Dub's first bar is empty: a stroke, a held note or a repeat sounds on each.
test('the Dub is entered over the echo of the bar before it, and its first bar has no empty sixteenth', () => {
  const REPEATS = 4, // the repeats the wheel marks, the script's SHORT_ECHO
    [first] = bars('dub'),
    before = first - 1;
  const entry = show.boundaries().find(boundary => boundary.to === 'dub');
  assert.deepEqual([entry.from, entry.leadIn, entry.cold], ['guitarra', 'ringOver', false]);
  const thrown = voice => stepsOf(before, voice, written).filter(step => isThrown(voice, before, step));
  assert.deepEqual(thrown('caixa'), LOUDEST_CAIXA, 'the caixa throws its two loudest strokes');
  assert.ok(
    thrown('guitarra').length >= 2 && thrown('guitarra').at(-1) >= meter.stepsPerBar - ECHO_STEPS,
    'the guitar throws its chords, the last one a dotted eighth or less before the line',
  );
  for (const bar of bars('guitarra').slice(0, -1))
    for (const voice of ['caixa', 'guitarra'])
      assert.deepEqual(
        stepsOf(bar, voice, written).filter(step => isThrown(voice, bar, step)),
        [],
        `bar ${bar} throws nothing`,
      );
  const sounding = new Set();
  for (const h of show.hitsInBar(first)) {
    const length = typeof h.hit.tone === 'string' && /^[A-G]/.test(h.hit.tone) ? parseTone(h.hit.tone).steps : 1;
    for (let step = h.hit.step; step < h.hit.step + length; step++) sounding.add(step);
  }
  for (const voice of ['caixa', 'guitarra'])
    for (const step of thrown(voice)) for (let n = 1; n <= REPEATS; n++) sounding.add(step + n * ECHO_STEPS - meter.stepsPerBar);
  assert.deepEqual(
    [...Array(meter.stepsPerBar).keys()].filter(step => !sounding.has(step)),
    [],
    'a sixteenth of the Dub\u2019s first bar with nothing sounding',
  );
});

test('the dub echo: each mark a dotted eighth after a louder stroke, silent in the plan, its stroke thrown into the studio’s delay', () => {
  const echoes = [];
  for (const bar of bars('dub')) for (const h of show.hitsInBar(bar)) if (isEcho(h.hit.tone)) echoes.push(h);
  assert.ok(echoes.length > 10, `${echoes.length} echoes in the dub`);
  const sixteenths = (a, b) => Math.round((a.grid - b.grid) * meter.stepsPerBar);
  for (const echo of echoes) {
    const bar = Math.floor(echo.grid);
    const source = [...show.hitsInBar(bar - 1), ...show.hitsInBar(bar)].find(
      h => h.voice === echo.voice && sixteenths(echo, h) > 0 && sixteenths(echo, h) % ECHO_STEPS === 0 && h.hit.velocity > echo.hit.velocity,
    );
    assert.ok(source, `${echo.voice} echo at ${echo.grid} has no louder stroke a dotted eighth or more before it`);
  }
  // the dub drops the band: no ganzá, no distorted guitar
  for (const bar of bars('dub')) assert.deepEqual([...hitsOf(bar, 'ganza'), ...hitsOf(bar, 'guitarra')], []);
  // the studio's delay is that dotted eighth, and it sounds the marks: the plan holds no event for them
  const { echo } = MANGUEBEAT.sounds.studio;
  assert.ok(Math.abs(echo.time - (ECHO_STEPS * meter.beatSeconds) / MANGUEBEAT.stepsPerBeat) < 1e-9);
  const plan = planStudio(MANGUEBEAT, show, DEFAULTS);
  let thrown = 0,
    marks = 0;
  for (let bar = 0; bar < show.TOTAL_BARS; bar++)
    for (const h of show.hitsInBar(bar)) {
      const events = (plan.get(bar * meter.stepsPerBar + h.hit.step) || []).filter(event => event.voice === h.voice);
      if (isEcho(h.hit.tone)) {
        assert.deepEqual(events, [], `an echo mark of ${h.voice} sounds at bar ${bar} step ${h.hit.step}`);
        marks++;
      } else if (isThrown(h.voice, bar, h.hit.step)) {
        assert.ok(
          events.some(event => event.throw > 0),
          `${h.voice} at bar ${bar} step ${h.hit.step} is not thrown`,
        );
        thrown++;
      }
    }
  assert.ok(marks > thrown);
  assert.ok(thrown >= 10 && thrown <= 40, `${thrown} throws: an effect, not a wash`);
  assert.equal([...plan.values()].flat().filter(event => event.throw).length, thrown);
});

test('the show ends on one stroke for all, two bars of the drums alone, and their last stroke into the echo', () => {
  const [stroke, ...rest] = bars('final'),
    [, lastDrums, lastStroke, tail] = rest;
  for (const voice of Object.keys(MANGUEBEAT.voices).filter(voice => voice !== 'ganza')) assert.deepEqual(stepsOf(stroke, voice), [0], voice);
  assert.ok(show.hitsInBar(stroke).some(h => h.voice === 'guitarra' && parseTone(h.hit.tone).steps === meter.stepsPerBar));
  for (const bar of rest.slice(0, 2)) assert.deepEqual([...new Set(show.hitsInBar(bar).map(h => h.voice))].sort(), [...DRUMS, 'sampler'].sort());
  assert.ok(stepsOf(lastDrums, 'caixa').length > stepsOf(rest[0], 'caixa').length, 'the drums fill into their last stroke');
  assert.deepEqual(
    show
      .hitsInBar(lastStroke)
      .filter(written)
      .map(h => [h.voice, h.hit.step]),
    [...DRUMS.slice(0, 3), 'sampler'].map(voice => [voice, 0]),
  );
  for (const voice of ['main', 'caixa']) assert.ok(isThrown(voice, lastStroke, 0), voice);
  const tailHits = hitsOf(tail, 'main');
  assert.ok(tailHits.length > 0 && show.hitsInBar(tail).every(h => isEcho(h.hit.tone)));
  assert.ok(Math.max(...tailHits.map(h => h.hit.step)) < meter.stepsPerBar / 2, 'the last echo fades inside the show');
  const levels = [lastStroke, tail].flatMap(bar => hitsOf(bar, 'main', h => isEcho(h.hit.tone))).map(h => h.hit.velocity);
  assert.deepEqual(
    levels,
    [...levels].sort((a, b) => b - a),
  );
});

test('every planned take exists, a note retunes at most two semitones (a chord’s double three), the same render every time', () => {
  const plan = planStudio(MANGUEBEAT, show, DEFAULTS);
  const again = planStudio(MANGUEBEAT, show, DEFAULTS);
  assert.deepEqual([...plan.entries()], [...again.entries()]);
  const LIMIT = { baixo: MAX_RETUNE, guitarra: MAX_DOUBLE_RETUNE };
  const TUNING_SLACK = 0.2; // semitones: the recorded notes' own tuning and the double's few cents
  let doubled = 0,
    chords = 0;
  for (const events of plan.values())
    for (const event of events) {
      if (event.voice === 'guitarra') {
        const [first, twin] = event.sources;
        assert.ok(twin?.twin, 'the guitar is double-tracked');
        chords++;
        if (twin.file !== first.file) doubled++;
      }
      for (const source of event.sources) {
        assert.ok(existsSync(soundPath(source.file, '.m4a')) && existsSync(soundPath(source.file, '.wav')), source.file);
        if (LIMIT[event.voice])
          assert.ok(Math.abs(Math.log2(source.rate) * OCTAVE) <= LIMIT[event.voice] + TUNING_SLACK, `${event.voice} ${source.file} retunes too far`);
      }
    }
  assert.ok(doubled > chords / 2, `${doubled} of ${chords} chords doubled by a different take`);
});

test('every default take sits beside its WAV master; the phone set stays under 520 KB', () => {
  const names = [...new Set([...MANGUEBEAT.sounds.choices.flatMap(choice => choice.files(choice.defaultOption)), ...MANGUEBEAT.sounds.fixedFiles])];
  for (const name of names) assert.ok(existsSync(soundPath(name, '.m4a')) && existsSync(soundPath(name, '.wav')), name);
  const bytes = names.reduce((sum, name) => sum + statSync(soundPath(name, '.m4a')).size, 0);
  assert.ok(bytes < PHONE_BYTES, `the default takes weigh ${bytes} bytes`);
});

// ---------- colours and flashes ----------
const channel = c => {
  const v = c / 255;
  return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
};
const rgb = hex => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16));
const luminance = ([r, g, b]) => 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b);
const contrast = (a, b) => (Math.max(luminance(a), luminance(b)) + 0.05) / (Math.min(luminance(a), luminance(b)) + 0.05);
const WHEEL_COLOURS = Object.values(MANGUEBEAT.voices).map(voice => voice.color);

test('each voice reads at 3:1 on the wheel and on the mud, and no red passes R/(R+G+B) 0.8', () => {
  for (const [voice, { color }] of Object.entries(MANGUEBEAT.voices)) {
    assert.ok(contrast(rgb(color), rgb(COLORS.void)) >= 3, `${voice} ${color} on the wheel`);
    assert.ok(contrast(rgb(color), rgb(MANGUE_PALETTE.ground)) >= 3, `${voice} ${color} on the ground`);
  }
  for (const hex of [...Object.values(MANGUE_PALETTE), ...WHEEL_COLOURS]) {
    const [r, g, b] = rgb(hex);
    assert.ok(r / (r + g + b) < 0.8, hex);
  }
});

const FPS = 30;
const RADIUS = 120;
const GEOMETRY = { width: 400, height: 800, centreX: 200, centreY: 330, scopeRadius: RADIUS, dpr: 1 };
/** Draw the whole show at 30 frames a second on a context that records what `record` asks for. */
function drawShow(record = {}) {
  const noop = () => {};
  const gradient = () => ({ addColorStop: noop });
  const ctx = new Proxy(
    {},
    { get: (_target, key) => record[key] || (key === 'createRadialGradient' || key === 'createLinearGradient' ? gradient : noop), set: () => true },
  );
  const layer = MANGUEBEAT.background.create({ stepsPerBar: meter.stepsPerBar, angleOf: step => (step / meter.stepsPerBar) * Math.PI * 2 });
  for (let frame = 0; frame < show.TOTAL_SECONDS * FPS; frame++) {
    const position = frame / FPS / meter.barSeconds;
    const blend = show.blendAt(position, 1.5);
    const params = { from: MANGUEBEAT.looks[blend.from.id], to: MANGUEBEAT.looks[blend.to.id], mix: blend.amount, sceneId: blend.scene.id };
    layer.draw(ctx, {
      ...GEOMETRY,
      position,
      params,
      recent: show.recentHits(position, 2),
      fresh: frame === 0,
      energy: show.energyAt(position),
      flow: show.flowAt(position),
    });
  }
  return layer;
}

test('the background flashes at most 3 times in any second (WCAG 2.3.1)', () => {
  const flashes = drawShow().flashTimes();
  assert.ok(flashes.length > 0);
  for (const start of flashes) assert.ok(flashes.filter(t => t >= start && t < start + 1).length <= 3, `flashes from ${start.toFixed(2)} s`);
});

test('under the wheel the background stays dark: the wheel colours keep 3:1, and every shape is born outside it', () => {
  const ground = rgb(MANGUE_PALETTE.ground);
  let darkest = Infinity,
    nearest = Infinity;
  const near = (x, y) => {
    nearest = Math.min(nearest, Math.hypot(x - GEOMETRY.centreX, y - GEOMETRY.centreY));
  };
  drawShow({
    createRadialGradient: (_x0, _y0, r0, _x1, _y1, r1) => ({
      addColorStop: (offset, colour) => {
        if (r0 + offset * (r1 - r0) > RADIUS) return;
        const [r, g, b, a] = colour.match(/[\d.]+/g).map(Number);
        const under = [r, g, b].map((c, i) => c * a + ground[i] * (1 - a));
        for (const hex of WHEEL_COLOURS) darkest = Math.min(darkest, contrast(rgb(hex), under));
      },
    }),
    moveTo: near,
    lineTo: near,
    quadraticCurveTo: (_cx, _cy, x, y) => near(x, y),
    arc: (x, y, radius) => near(x + (x === GEOMETRY.centreX && y === GEOMETRY.centreY ? radius : 0), y),
    fillRect: (x, y, w, h) => {
      if (w < GEOMETRY.width) near(x + w / 2, y + h / 2);
    },
  });
  assert.ok(darkest >= 3, `a wheel colour at ${darkest.toFixed(2)}:1`);
  assert.ok(nearest > RADIUS, `a shape drawn ${nearest.toFixed(1)} px from the centre, inside the wheel`);
});

// #84: the owner found the manguebeat's stage far less alive than the maracatu's, whose calmest
// scene moves in 62 % of a phone's picture. The manguebeat may draw on 60 % of it at least: nothing
// under the wheel (21 %), and no shape on the title's band or the readout's box (#87). So its target is
// 37 % in every scene (62 % of 60 %), measured through the page with the motion lab, as a viewer sees
// it; half the lab's default window per scene keeps the test short.
const MOVING_FLOOR = 0.37;
const SECONDS_PER_SCENE = 1.5;
test('every scene of the manguebeat moves in more than a third of the picture, inside the flash limit', async () => {
  await assertMotionFloor(
    MANGUEBEAT.id,
    show.SCENES.map(scene => scene.id),
    { floor: MOVING_FLOOR, seconds: SECONDS_PER_SCENE },
  );
});

// ---------- its own graphics: the bass tablature on the neck and the echo's copies (#56) ----------
const SHOW = createShow(MANGUEBEAT);
const startOf = id => SHOW.SCENES.find(scene => scene.id === id).start;
const stringOf = midi => STRINGS[placeOf(midi).string].name;

test('every bass note of the show has a place on the neck, at its lowest fret', () => {
  assert.deepEqual(MANGUEBEAT.graphics.ids, MANGUEBEAT_GRAPHICS);
  const played = new Set();
  for (let bar = 0; bar < SHOW.TOTAL_BARS; bar++) for (const note of bassNotesIn(bar)) played.add(note.midi);
  assert.ok(played.size >= 5, `the bass plays only ${played.size} pitches`);
  for (const midi of played) assert.ok(placeOf(midi) !== null, `no place on the neck for MIDI ${midi}`);
  // E1 and A1 are open strings; G1 is the third fret of the E string; E2 the second of the D string, not the seventh of the A
  assert.deepEqual([stringOf(midiOf('E1')), placeOf(midiOf('E1')).fret], ['E', 0]);
  assert.deepEqual([stringOf(midiOf('A1')), placeOf(midiOf('A1')).fret], ['A', 0]);
  assert.deepEqual([stringOf(midiOf('G1')), placeOf(midiOf('G1')).fret], ['E', 3]);
  assert.deepEqual([stringOf(midiOf('E2')), placeOf(midiOf('E2')).fret], ['D', 2]);
  assert.deepEqual([stringOf(midiOf('C3')), placeOf(midiOf('C3')).fret], ['G', FRETS]);
  assert.equal(placeOf(midiOf('E1') - 1), null); // under the lowest string
  assert.equal(placeOf(midiOf('C3') + 1), null); // past the last fret drawn
  // the frets stand nearer each other towards the bridge, and the last is inside the neck drawn
  const widths = Array.from({ length: FRETS }, (_, n) => fretShare(n + 1) - fretShare(n));
  assert.equal(fretShare(0), 0);
  for (const [n, width] of widths.slice(1).entries()) assert.ok(width < widths[n], `fret ${n + 2} is not narrower than fret ${n + 1}`);
  assert.ok(fretShare(FRETS) < 1);
});

test("a bar's tablature is the bass line the script wrote, and a bar where the bass rests has none", () => {
  const first = bassNotesIn(startOf('riff'));
  assert.deepEqual(
    first.map(note => [note.step, note.steps, note.midi]),
    [
      [0, 2, midiOf('E1')],
      [3, 2, midiOf('E1')],
      [6, 2, midiOf('A1')],
      [8, 2, midiOf('G1')],
      [11, 2, midiOf('E1')],
      [14, 2, midiOf('D2')],
    ],
  );
  assert.equal(BASS[0], 'E1 - . E1 - . A1 - G1 - . E1 - . D2 -'); // the line those notes are read from
  assert.deepEqual(bassNotesIn(startOf('abertura')), []);
  for (let bar = 0; bar < SHOW.TOTAL_BARS; bar++)
    assert.deepEqual(
      bassNotesIn(bar).map(note => note.step),
      SHOW.hitsInBar(bar)
        .filter(h => h.voice === 'baixo')
        .map(h => h.hit.step),
      `bar ${bar + 1}`,
    );
});

test('the echo shows the newest stroke thrown into it, inside its own scene', () => {
  assert.equal(lastThrow(0.5), null); // the drums alone throw nothing
  assert.deepEqual(lastThrow(startOf('dub') + 0.1), { voice: 'main', at: startOf('dub'), repeats: 4 });
  assert.equal(lastThrow(startOf('celula') + 1.5), null); // a scene with no echo
  assert.equal(lastThrow(startOf('retorno') + 0.01), null); // the dub's strokes do not follow into the scene after it
  const end = lastThrow(startOf('final') + 4);
  assert.equal(end.repeats, 7);
  assert.equal(end.at, startOf('final') + 3); // the drums' last stroke
  // each throw is a written accent the wheel marks as thrown, and none is missed
  for (let step = 0; step < SHOW.TOTAL_BARS * 16; step++) {
    const bar = Math.floor(step / 16),
      thrown = Object.keys(MANGUEBEAT.voices).filter(voice => isThrown(voice, bar, step % 16)),
      found = lastThrow(step / 16);
    if (thrown.length)
      assert.ok(found !== null && found.at === step / 16 && thrown.includes(found.voice), `step ${step}: ${thrown} thrown, ${JSON.stringify(found)} shown`);
    else assert.ok(found === null || found.at < step / 16, `step ${step}: a throw nobody played`);
  }
});

test('a copy lights as it sounds and fades over two repeats', () => {
  const EVERY = 3;
  assert.equal(copyLight(1, 2.9, EVERY), 0); // not sounded yet
  assert.equal(copyLight(1, 3, EVERY), 1);
  assert.equal(copyLight(1, 6, EVERY), 0.5);
  assert.equal(copyLight(1, 9, EVERY), 0);
  assert.equal(copyLight(0, 0, EVERY), 1); // the stroke itself
});

test('the copies stand clear of each other inside the main circle, none larger than the one before, the row centred', () => {
  const ROW_Y = 76.5,
    RADIUS = 50;
  for (const repeats of [4, 7]) {
    const places = copyPlaces(repeats, 0.55);
    assert.equal(places.length, repeats + 1);
    for (const [n, [x, radius]] of places.entries()) {
      if (n > 0) {
        const [before, beforeRadius] = places[n - 1];
        assert.ok(radius <= beforeRadius, `copy ${n} is larger than copy ${n - 1}`);
        assert.ok(x - radius - (before + beforeRadius) > 1, `copies ${n - 1} and ${n} touch`);
      }
      const farthest = Math.hypot(Math.abs(x - RADIUS) + radius, Math.abs(ROW_Y - RADIUS) + radius);
      assert.ok(farthest <= RADIUS, `copy ${n} reaches ${farthest.toFixed(1)} from the centre, outside the main circle`);
      assert.ok(radius >= 1, `copy ${n} is too small to see`);
    }
    const left = places[0][0] - places[0][1],
      right = places.at(-1)[0] + places.at(-1)[1];
    assert.ok(Math.abs(left + right - 2 * RADIUS) < 1e-9, 'the row is centred');
  }
});
