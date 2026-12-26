// The rules of tests/support/spacing.js on facts of one bar, with no browser (#77): the numbers are
// those measured on a phone of 375 by 667 px, before and after the change.
import assert from 'node:assert/strict';
import test from 'node:test';
import { STEPS } from '../src/graphics.js';
import { spacingProblems } from './support/spacing.js';

const bar = facts => ({
  scene: 'base',
  bar: 0,
  texts: [],
  overlaps: [],
  gaps: [],
  card: [],
  strokes: [],
  pairs: [],
  stats: [],
  wheel: null,
  graphic: [],
  shapes: [],
  ...facts,
});
const legendOf = legendLineGap => ({ kind: 'strokes', rows: [1.31, 1.31], legend: 3.15, legendLines: 2, legendLineGap, heading: null });

test('a legend of two lines is one caption: its lines stand much closer than its rows', () => {
  // the frevo's Base at line-height 1.2: the legend's lines 0.92cqw apart, its rows 1.31cqw
  assert.equal(spacingProblems([bar({ strokes: [legendOf(0.92)] })], STEPS).length, 1);
  assert.deepEqual(spacingProblems([bar({ strokes: [legendOf(0.64)] })], STEPS), []);
  // a legend of one line has no gap of its own
  assert.deepEqual(spacingProblems([bar({ strokes: [legendOf(null)] })], STEPS), []);
});

test('two pieces of a graphic that touch, or stand a hairline apart, are a problem', () => {
  const pair = gap => bar({ shapes: [{ a: 'button maior-C of sanfona', b: 'button menor-C of sanfona', gap }] });
  assert.match(spacingProblems([pair(-0.4)], STEPS)[0], /touch/);
  assert.equal(spacingProblems([pair(0.1)], STEPS).length, 1);
  assert.deepEqual(spacingProblems([pair(0.32)], STEPS), []);
});

test('two fret numbers of neighbouring sixteenths keep a caption’s step of the staff line between them', () => {
  // the manguebeat's Retorno, bar 4, the D string's «0» «0»: 0.32cqw apart read as «00» (#105)
  const frets = gap => bar({ shapes: [{ a: 'step 14 of tablatura', b: 'step 15 of tablatura', gap }] });
  assert.match(spacingProblems([frets(0.32)], STEPS)[0], /read as one/);
  assert.deepEqual(spacingProblems([frets(0.84)], STEPS), []);
});

test("a block of one row keeps its legend nearer the row than two rows of the readout's list stand", () => {
  // the bregafunk's Grave: the card's legend 2.63cqw under its row, the two facts under it 2.76cqw apart; 1.43cqw after the change
  const grave = legend =>
    bar({
      strokes: [{ kind: 'strokes', rows: [], legend, legendLines: 1, legendLineGap: null, heading: null }],
      gaps: [{ over: 'row «as notas do tema»', under: 'row «grave»', kinds: ['row', 'row'], gap: 2.76 }],
    });
  assert.equal(spacingProblems([grave(2.63)], STEPS).length, 1);
  assert.deepEqual(spacingProblems([grave(1.43)], STEPS), []);
  // and never nearer than a caption's step
  assert.equal(spacingProblems([grave(0.6)], STEPS).length, 1);
  // with no list in the readout, the legend has the pair's room
  assert.deepEqual(
    spacingProblems([bar({ strokes: [{ kind: 'strokes', rows: [], legend: 2.63, legendLines: 1, legendLineGap: null, heading: null }] })], STEPS),
    [],
  );
});

test('two labels side by side under their figures stand at least a group’s step apart', () => {
  // the forró's Fim on a phone: «INSTRUMENTOS» and «COMPASSOS» 12 to 15 px apart read as one line (#105)
  const labels = gap => bar({ stats: [{ a: 'instrumentos', b: 'compassos', gap }] });
  assert.match(spacingProblems([labels(1.9)], STEPS)[0], /less than a group's step/);
  assert.deepEqual(spacingProblems([labels(3.2)], STEPS), []);
});
