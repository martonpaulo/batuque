// When the recorded takes speak (#117): a master that opens with silence, breath or hum makes its instrument late by a
// time that changes with the take the studio picks.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { RHYTHMS } from '../src/rhythms/index.js';
import { readWav, speaksAt } from '../tools/audio-file.mjs';
import { shareOf } from '../tools/prepare-takes.mjs';

const LATEST = 15; // ms: twice the spread of the studio's lead player (ROLES.lead in src/studio.js)
// The takes a show may play later than that, by the start of their names, each with its reason. The list only shrinks.
const ALLOWED = {
  maracatu: { 'agbe-maracatu': 'its sound is pinned as approved', 'ganza-caxixi': 'its sound is pinned as approved' },
  coco: {
    'agbe-maracatu': 'the show’s rewrite plays the trimmed coco-agbe instead (#27)',
    'ganza-caxixi': 'the show’s rewrite plays the trimmed coco-caxixi instead (#27)',
  },
  frevo: { 'frevo-tarol-rufo': 'a roll that grows into its last stroke: it starts with its first' },
  manguebeat: {
    'brega-guitarra': 'the eco voice: the show’s rewrite replaces it (#93)',
    'manguebeat-chiado': 'a worn record’s noise: it has no stroke',
  },
  brega: { 'brega-guitarra': 'the guitar’s new takes replace it (#80)' },
};

const lateness = {};
/** Milliseconds before a master speaks. */
const lateOf = file => {
  const { samples, rate } = readWav(fileURLToPath(new URL(`../sounds/${file}.wav`, import.meta.url)));
  return (speaksAt(samples, shareOf(file)) / rate) * 1000;
};

test('every take a show can play speaks at its place, but the few listed with a reason', () => {
  const late = [];
  for (const { id, sounds } of RHYTHMS) {
    const allowed = Object.keys(ALLOWED[id] ?? {}),
      needed = new Set();
    const files = new Set(sounds.choices.flatMap(choice => choice.options.flatMap(([option]) => choice.files(option))));
    for (const file of files) {
      if (sounds.synth?.[file]) continue; // rendered in the page: no recording
      lateness[file] ??= lateOf(file);
      if (lateness[file] <= LATEST) continue;
      const listed = allowed.find(name => file.startsWith(name));
      if (listed) needed.add(listed);
      else late.push(`${id}: ${file} speaks after ${lateness[file].toFixed(0)} ms`);
    }
    assert.deepEqual([...needed].sort(), allowed.sort(), `${id}: an allowed take is on time now, so it leaves the list`);
  }
  assert.deepEqual(late, []);
});
