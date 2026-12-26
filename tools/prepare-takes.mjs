#!/usr/bin/env node
// Cut, trim and normalise the recorded takes of the studio instruments (src/studio.js) from their CC0
// sources, write them as sounds/<group>-<n>.wav masters, and write src/rhythms/recorded-takes.js:
// every group's files, with the measured pitch (MIDI, cents as a fraction) of a pitched take and the
// velocity layer of each. Encode the new masters after: node tools/encode-sounds.mjs <names>.
//
// Usage: node tools/prepare-takes.mjs --library <dir> --vsco <dir> --vcsl <dir> --coco <dir> [group…]
//   --library: the sounds/library folder of the sound-library branch (Freesound previews)
//   --vsco:    a checkout of github.com/sgossner/VSCO-2-CE
//   --vcsl:    a checkout of github.com/sgossner/VCSL (the brega groups)
//   --coco:    the sounds/incoming-coco folder of the old coco-sounds branch
//   --hohner:  the unpacked FreePats «Button Accordion HN» sound bank (the forró sanfona's right hand)
//   --fsbs:    the samples/bridge folder of the FreePats «FSBS Electric Guitar Clean» bank (the brega's guitar)
//   --freesound: a folder of Freesound HQ previews named <sound id>.mp3 (the bregafunk's drum hits)
// Sources and authors: CREDITS.md. Without group names every group is rebuilt.
//
// Or: node tools/prepare-takes.mjs --trim <take>…
//   cuts masters already in sounds/ where they speak, by the same rule, when their sources are not at hand.
import { spawnSync } from 'node:child_process';
import { existsSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { decode, midiOfHz, midiOfLabel, onsets, pitchOf, RATE, readWav, SEMITONES, STROKE, speaksAt, writeWav } from './audio-file.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SOUNDS = path.join(ROOT, 'sounds');
const OUT_MODULE = path.join(ROOT, 'src', 'rhythms', 'recorded-takes.js');
const PEAK = 0.89; // −1 dBFS, the level the other masters peak near
const FADE_SECONDS = 0.03;
const PRE_ROLL = 0.002;
const PICK = 0.2; // of a plucked note's peak: the pick reaches it at once, the finger's noise before it does not
const SILENCE = 10 ** (-60 / 20);

const REED = 0.25; // a reed sounds only once the bellows press: its first breath is not the note
const BOW = 0.05; // a bow swells into its note, and the swell is the sound

// group → its takes. `from`: source root and path; `hit`: which hit of a recording with several
// (0 = the first); `length`: the longest the take may last, in seconds, for its group or for itself; `layer`: velocity layer
// (0 soft … 1 loud); `existing`: a master already in sounds/, listed as it is; `onset`: the share of its peak at
// which an instrument that speaks slowly begins (a stroke's is STROKE; tests/takes.test.js reads the same share).
const v = (file, layer, extra = {}) => ({ from: `vsco:${file}`, layer, ...extra });
const lib = (file, extra = {}) => ({ from: `library:${file}`, ...extra });
const files = (folder, names) => names.map(name => lib(`${folder}/${name}.mp3`));
const coco = (file, extra = {}) => ({ from: `coco:${file}`, ...extra });
const fs = (id, extra = {}) => ({ from: `freesound:${id}.mp3`, ...extra });
const vcsl = (file, layer, extra = {}) => ({ from: `vcsl:${file}`, layer, ...extra });
// The bank names its notes an octave above where they sound: the label is the pitch measured.
const hohner = note => ({ from: `hohner:Button Accordion HN ${note}.flac`, label: note.slice(0, -1) + (Number(note.slice(-1)) - 1) });
const fsbs = name => ({ from: `fsbs:${name}.flac`, label: name.split('_')[0] });
const rr = (make, ids, layers) => ids.flatMap(id => layers.map(([tag, layer]) => make(id, tag, layer)));
const series = (file, count, extra = {}) => [...Array(count).keys()].map(hit => lib(file, { hit, ...extra }));
// VSCO names some notes an octave below where they sound: `octave` moves the label to the real pitch.
const notes = (dir, prefix, names, layers, suffix, octave = 0) =>
  names.flatMap(name =>
    layers.map(([tag, layer]) => v(`${dir}/${prefix}${name}${tag}${suffix}`, layer, { label: name.slice(0, -1) + (Number(name.slice(-1)) + octave) })),
  );

export const GROUPS = {
  // ---- forró ----
  'zabumba-aberto': {
    length: 0.9,
    takes: [
      ...rr(
        (n, tag, layer) => v(`Percussion/BDrumNewhit_v${tag}_rr${n}_Sum.wav`, layer),
        [1, 2],
        [
          ['4', 0.5],
          ['6', 0.8],
          ['7', 1],
        ],
      ),
      lib('zabumba/alfaia-hit.mp3', { layer: 0.9 }),
      lib('zabumba/alfaia-hit-combined.mp3', { layer: 0.9 }),
    ],
  },
  'zabumba-abafada': {
    length: 0.45,
    takes: [
      lib('zabumba/bassdrum-muted-mf.mp3', { layer: 0.5 }),
      lib('zabumba/bassdrum-muted-ff.mp3', { layer: 0.9 }),
      lib('zabumba/alfaia-hit-stick.mp3', { layer: 0.9 }),
      lib('surdo/surdo-short.mp3', { layer: 0.7 }),
      { existing: 'alfaia-dry-body-answer', layer: 0.7 },
    ],
  },
  bacalhau: {
    length: 0.35,
    takes: [...files('bacalhau', ['alfaia-rim', 'ethnic-stick-rimshot', 'rimclick-dw-01', 'rimclick-dw-02', 'side-stick']), { existing: 'stick' }],
  },
  'triangulo-aberto': {
    length: 1.6,
    takes: rr(
      (n, tag, layer) => v(`Percussion/Triangle${n}-Hit_v${tag[0]}_rr${tag[1]}_Sum.wav`, layer),
      [3, 6],
      [
        ['11', 0.5],
        ['12', 0.5],
        ['21', 0.9],
        ['22', 0.9],
      ],
    ),
  },
  'triangulo-fechado': {
    length: 0.3,
    takes: rr(
      (n, tag, layer) => v(`Percussion/Triangle${n}-HitM_v${tag[0]}_rr${tag[1]}_Sum.wav`, layer),
      [3, 6],
      [
        ['11', 0.5],
        ['12', 0.5],
        ['21', 0.9],
        ['22', 0.9],
      ],
    ),
  },
  sanfona: {
    pitched: true,
    length: 1.2,
    takes: ['C3', 'E3', 'G3', 'A3', 'C4', 'E4', 'G4', 'C5', 'E5'].map(note => lib(`accordion/accordion-${note}.mp3`, { label: note })),
  },
  // the right hand of the forró: a Hohner button accordion, its seventeen recorded notes, sounding B2 to G5
  'sanfona-hohner': {
    pitched: true,
    length: 1.3,
    onset: REED,
    takes: ['B3', 'D4', 'F#4', 'G4', 'A4', 'B4', 'C5', 'D5', 'E5', 'F#5', 'G5', 'A5', 'B5', 'C6', 'D6', 'E6', 'G6'].map(hohner),
  },
  'sanfona-baixo': {
    pitched: true,
    onset: REED,
    length: 1.4,
    takes: [
      lib('accordion/accordion-bass-C.mp3', { label: 'C3' }),
      lib('accordion/accordion-bass-F.mp3', { label: 'F3' }),
      lib('accordion/accordion-bass-G.mp3', { label: 'G3' }),
    ],
  },
  'rabeca-arco': {
    pitched: true,
    onset: BOW,
    length: 2,
    takes: notes(
      'Strings/Solo Violin/Arco Vib',
      'LLVln_ArcoVib_',
      ['G3', 'C4', 'E4', 'G4', 'A4', 'C5', 'E5', 'G5', 'A5', 'C6'],
      [
        ['_p', 0.5],
        ['_f', 0.9],
      ],
      '.wav',
    ),
  },
  'rabeca-spic': {
    pitched: true,
    length: 0.5,
    takes: notes(
      'Strings/Solo Violin/spic',
      'LLVln_spic_',
      ['G3', 'C4', 'E4', 'G4', 'A4', 'C5'],
      [
        ['_v1_rr1', 0.5],
        ['_v2_rr1', 0.9],
        ['_v2_rr2', 0.9],
      ],
      '.wav',
      1,
    ),
  },
  bandolim: {
    pitched: true,
    length: 0.7,
    takes: [
      lib('mandolin/mandolin-cue-20.mp3', { hit: 3 }),
      lib('mandolin/mandolin-cue-21.mp3', { hit: 1 }),
      lib('mandolin/mandolin-cue-21.mp3', { hit: 3 }),
      lib('mandolin/mandolin-cue-21.mp3', { hit: 4 }),
      lib('mandolin/mandolin-cue-22.mp3', { hit: 0 }),
      lib('mandolin/mandolin-cue-22.mp3', { hit: 1 }),
      lib('mandolin/mandolin-cue-22.mp3', { hit: 2 }),
      lib('mandolin/mandolin-cue-22.mp3', { hit: 3 }),
      lib('mandolin/mandolin-tremolo.mp3', { hit: 0 }),
      lib('mandolin/mandolin-tremolo.mp3', { hit: 1 }),
      lib('mandolin/mandolin-tremolo.mp3', { hit: 4 }),
      lib('mandolin/mandolin-tremolo.mp3', { hit: 7 }),
      lib('mandolin/mandolin-tremolo.mp3', { hit: 9 }),
    ],
  },
  'cavaquinho-c': { length: 0.45, takes: [lib('cavaquinho-ukulele/ukulele-C6-fast.mp3')] },
  'cavaquinho-f': { length: 0.45, takes: [lib('cavaquinho-ukulele/ukulele-F-fast.mp3')] },
  'cavaquinho-g': { length: 0.45, takes: [lib('cavaquinho-ukulele/ukulele-G-fast.mp3')] },
  baixo: {
    pitched: true,
    length: 1.2,
    takes: [
      ...['E1', 'F#1', 'G1', 'A1', 'B1', 'C2', 'D2', 'E2'].map(note => lib(`electric-bass/bass-picked-${note}.mp3`)),
      ...files('electric-bass', ['bass-finger-G1', 'bass-finger-D1', 'bass-finger-A2', 'bass-finger-G-precision']),
    ],
  },
  // ---- coco ----
  caixa: {
    length: 0.5,
    takes: rr(
      (n, tag, layer) => v(`Percussion/Snare2-HitSN_v${tag}_rr${n}_Sum.wav`, layer),
      [1, 2],
      [
        ['1', 0.2],
        ['3', 0.4],
        ['5', 0.6],
        ['7', 0.8],
        ['9', 1],
      ],
    ),
  },
  'pandeiro-grave': { length: 0.45, takes: [coco('pandeiro-grave.wav'), coco('pandeiro-couro.wav'), coco('pandeiro-seco.wav')] },
  'pandeiro-platinela': {
    length: 0.4,
    takes: [
      coco('pandeiro-platinela.wav', { layer: 0.8 }),
      ...rr(
        (n, tag, layer) => v(`Percussion/Tamb1-Hit_v${tag}_rr${n}_Sum.wav`, layer),
        [1, 2],
        [
          ['1', 0.5],
          ['2', 0.9],
        ],
      ),
    ],
  },
  palmas: {
    length: 0.35,
    takes: [
      coco('palmas-uma.wav'),
      coco('palmas-roda.wav'),
      coco('palmas-abafada.wav'),
      coco('palmas-pulseira.wav'),
      lib('snare-clap/clap-anu-01.mp3'),
      lib('snare-clap/clap-anu-08.mp3'),
    ],
  },
  // ---- bregafunk ----
  bumbo: { length: 0.8, takes: [lib('808/808-kick-short.mp3'), lib('808/808-kick-smooth.mp3'), lib('808/808-kick-tr808.mp3')] },
  grave808: {
    pitched: true,
    length: 1.6,
    takes: [...series('808/808-sub-sine-C.mp3', 3, { label: 'C1' }), lib('808/808-sub-fort.mp3'), lib('808/808-sub-boom-C.mp3', { label: 'C1' })],
  },
  lata: {
    length: 0.4,
    takes: [
      ...files('lata', ['lata-bucket-hit', 'lata-coffee-can', 'lata-peanut-can', 'lata-pot-fingertap', 'lata-pot-slap']),
      ...series('lata/lata-bucket-stick.mp3', 3),
      ...series('lata/lata-garbage-can-spoon.mp3', 2),
    ],
  },
  // The show's drum machine as recorded hits (#88): of every CC0 hit found, the ones whose spectrum
  // and decay sit nearest the hits of the four references (docs/rhythms/bregafunk.md, Sounds).
  'bregafunk-bumbo': { length: 0.6, takes: [fs('614398'), fs('689557'), fs('808183')] },
  'bregafunk-lata': { length: 0.45, takes: [fs('262516'), fs('841328'), fs('841327')] },
  'bregafunk-palma': { length: 0.45, takes: [fs('667125'), fs('262659'), fs('262660')] },
  'chimbal-fechado': {
    length: 0.25,
    takes: ['01', '02', '03', '04'].map(n => lib(`hihat/hihat-closed-${n}.mp3`)),
  },
  'chimbal-aberto': { length: 0.9, takes: ['01', '02'].map(n => lib(`hihat/hihat-open-${n}.mp3`)) },
  piano: {
    pitched: true,
    length: 1.6,
    takes: ['C3', 'G3', 'C4', 'G4', 'C5'].flatMap(note =>
      [
        ['mf', 0.5],
        ['f', 0.9],
      ].flatMap(([dynamic, layer]) => [1, 2].map(n => v(`Keys/Upright Nr1/UR1_${note}_${dynamic}_RR${n}.wav`, layer))),
    ),
  },
  'trompete-sus': {
    pitched: true,
    length: 1.4,
    takes: notes(
      'Brass/Trumpet/susvib',
      'Sum_SHTrumpet_susvib_',
      ['G3', 'A#3', 'D4', 'F4', 'A4', 'C5'],
      [
        ['_v1_rr1', 0.5],
        ['_v2_rr1', 0.9],
      ],
      '.wav',
      1,
    ),
  },
  'trompete-stac': {
    pitched: true,
    length: 0.6,
    takes: notes(
      'Brass/Trumpet/stac',
      'Sum_SHTrumpet_stac_',
      ['G3', 'A#3', 'D4', 'F4', 'A4', 'C5'],
      [
        ['_v2_rr1', 0.6],
        ['_v3_rr1', 0.9],
        ['_v3_rr2', 0.9],
      ],
      '.wav',
      1,
    ),
  },
  'trombone-stac': {
    pitched: true,
    length: 0.6,
    takes: notes(
      'Brass/Tenor Trombone/stac',
      'tenortbn_stac_',
      ['F2', 'A#2', 'D3', 'F3'],
      [
        ['_v3_rr1', 0.7],
        ['_v3_rr2', 0.7],
        ['_v4_rr1', 0.9],
      ],
      '.wav',
      1,
    ),
  },
  // the bregafunk hook: a concert flute, tongued short (two dynamics, two round robins) and held with
  // vibrato. VSCO names these an octave below where they sound; `hit: 0` trims the breath before the note.
  'flauta-stac': {
    pitched: true,
    length: 0.45,
    takes: ['A3', 'C4', 'E4', 'A4'].flatMap(note =>
      [
        ['v2_rr1', 0.6],
        ['v3_rr1', 0.9],
        ['v3_rr2', 0.9],
      ].map(([tag, layer]) => v(`Woodwinds/Flute/stac/LDFlute_stac_${note}_${tag}.wav`, layer, { label: note[0] + (Number(note[1]) + 1), hit: 0 })),
    ),
  },
  'flauta-sus': {
    pitched: true,
    length: 0.9,
    takes: ['A3', 'C4', 'E4', 'A4'].map(note =>
      v(`Woodwinds/Flute/susvib/LDFlute_susvib_${note}_v1_1.wav`, 0.8, { label: note[0] + (Number(note[1]) + 1), hit: 0 }),
    ),
  },
  'atabaque-grave': {
    length: 0.7,
    takes: [
      ...rr(
        (n, tag, layer) => v(`Percussion/Conga-HitN_v${tag}_rr${n}_Sum.wav`, layer),
        [1, 2],
        [
          ['1', 0.4],
          ['2', 0.7],
          ['3', 1],
        ],
      ),
      coco('atabaque-rum.wav', { layer: 0.9 }),
    ],
  },
  'atabaque-agudo': {
    length: 0.5,
    takes: [
      ...rr(
        (n, tag, layer) => v(`Percussion/Quinto-HitN_v${tag}_rr${n}_Sum.wav`, layer),
        [1, 2],
        [
          ['1', 0.4],
          ['2', 0.7],
          ['3', 1],
        ],
      ),
      coco('atabaque-rumpi.wav', { layer: 0.9 }),
      coco('atabaque-le.wav', { layer: 0.9 }),
    ],
  },
  // ---- brega ----
  'brega-tom-agudo': {
    length: 0.5,
    takes: ['v3_rr1', 'v4_rr2'].map(tag =>
      vcsl(`Membranophones/Struck Membranophones/Tom 1/Stick/TomH_HitS_${tag}_Mid.wav`, tag.startsWith('v3') ? 0.6 : 0.95),
    ),
  },
  'brega-tom-grave': {
    length: 0.55,
    takes: ['v3_rr1', 'v4_rr2'].map(tag =>
      vcsl(`Membranophones/Struck Membranophones/Tom 2/Stick/TomL_HitS_${tag}_Mid.wav`, tag.startsWith('v3') ? 0.6 : 0.95),
    ),
  },
  // the keyboard: a Yamaha TX81Z FM piano, two velocity layers per note
  'brega-teclado': {
    pitched: true,
    length: 1.2,
    takes: ['E4', 'G#4', 'C5', 'E5', 'G#5'].flatMap(note =>
      [
        ['vl2', 0.5],
        ['vl3', 0.9],
      ].map(([tag, layer]) => vcsl(`Electrophones/TX81Z/FM Piano/FMPiano_${note}_${tag}.wav`, layer, { label: note })),
    ),
  },
  // the string pad: viola and violin sections with vibrato (VSCO names these an octave low)
  'brega-cordas': {
    pitched: true,
    onset: BOW,
    length: 1.6,
    takes: [
      ...notes('Strings/Viola Section/susvib', 'ViolaEns_susvib_', ['E2', 'G2', 'B2', 'D3', 'F3'], [['_v2_1', 0.7]], '.wav', 1),
      ...notes('Strings/Violin Section/susVib', 'VlnEns_susVib_', ['G2', 'A2', 'B2', 'D3', 'F#3', 'A3'], [['_v2', 0.7]], '.wav', 1),
    ],
  },
  // a clean electric guitar: short picked notes and two sustained ones; the manguebeat's second guitar plays them
  'brega-guitarra': {
    pitched: true,
    length: 1.2,
    takes: [
      ...[
        ['B-low', 'B3'],
        ['C', 'C4'],
        ['D', 'D4'],
        ['E', 'E4'],
        ['F', 'F4'],
        ['G', 'G4'],
        ['A', 'A4'],
      ].map(([name, label]) => lib(`guitar-clean/clean-${name}.mp3`, { label })),
      lib('guitar-clean/clean-note-D-sustain.mp3', { label: 'D4' }),
      lib('guitar-clean/clean-note-A-sustain.mp3', { label: 'A4' }),
    ],
  },
  // the brega's guitar (#80): single notes of one clean electric guitar, each cut where the pick strikes. The bank names
  // a note, its string and its recording; of each note's four, those whose brightness and loudness are nearest the
  // others', so a phrase keeps one sound. The short takes serve the part's sixteenths and eighths alone, the longer ones its held notes too.
  'brega-solinho': { pitched: true, length: 0.4, onset: PICK, takes: ['C#4_s5_02', 'E4_s6_03', 'G4_s6_02'].map(fsbs) },
  'brega-solinho-longo': {
    pitched: true,
    onset: PICK,
    takes: [
      ['G3_s4_03', 0.85],
      ['B3_s5_04', 0.74],
      ['C#4_s5_03', 0.8],
      ['E4_s6_01', 0.66],
      ['G4_s6_03', 0.6],
      ['G4_s6_04', 0.72],
      ['B4_s6_02', 0.6],
      ['B4_s6_04', 0.66],
    ].map(([name, length]) => ({ ...fsbs(name), length })),
  },
  // a five-horn section falling off a note: on the tonic (unison) and on the dominant (major chord)
  'brega-queda': { length: 1, takes: [lib('horn-section/horns-fall-A-unison.mp3'), lib('horn-section/horns-fall-Emaj.mp3')] },
  // ---- the rooms ----
  'sala-pequena': { length: 2.5, room: true, takes: [lib('reverb-ir/ir-room-01.mp3')] },
  'sala-viva': { length: 1.1, room: true, takes: [lib('reverb-ir/ir-living-room.mp3')] },
};

/** The samples from where `share` of their peak sounds, a moment early and faded in, so nothing clicks. */
function fromSpeech(samples, share) {
  const preRoll = Math.round(PRE_ROLL * RATE),
    from = speaksAt(samples, share) - preRoll;
  if (from <= 0) return samples;
  const out = samples.slice(from);
  for (let i = 0; i < preRoll; i++) out[i] *= i / preRoll;
  return out;
}

/** The samples of one take: from where it speaks, trimmed of the silence after it, faded and normalised. */
function cut(samples, spec, group) {
  const starts = spec.hit === undefined ? [0] : onsets(samples, spec.ratio ? { ratio: spec.ratio } : undefined);
  if (spec.hit !== undefined && spec.hit >= starts.length) throw new Error(`only ${starts.length} hits in ${spec.from}`);
  const preRoll = Math.round(PRE_ROLL * RATE),
    hit =
      spec.hit === undefined ? samples : samples.slice(Math.max(0, starts[spec.hit] - preRoll), (starts[spec.hit + 1] ?? Number.POSITIVE_INFINITY) - preRoll);
  // a room's response begins with its first sample; everything else begins where it speaks
  const spoken = group.room ? hit : fromSpeech(hit, group.onset ?? STROKE);
  const longest = Math.min(spoken.length, Math.round((spec.length ?? group.length) * RATE));
  let to = longest,
    peak = 0;
  for (let i = 0; i < longest; i++) peak = Math.max(peak, Math.abs(spoken[i]));
  while (to > 1 && Math.abs(spoken[to - 1]) < peak * SILENCE) to--;
  const out = spoken.slice(0, to),
    fade = Math.min(out.length, Math.round(FADE_SECONDS * RATE));
  for (let i = 0; i < fade; i++) out[out.length - 1 - i] *= i / fade;
  const scale = PEAK / (peak || 1);
  for (let i = 0; i < out.length; i++) out[i] *= scale;
  return out;
}

/** The share of its peak at which a master speaks: its group's `onset`, or a stroke's. */
export const shareOf = file => GROUPS[file.replace(/-\d+$/, '')]?.onset ?? STROKE;

/** Cut masters of sounds/ where they speak. A take that already starts there is left byte for byte as it is. */
function trim(names) {
  for (const name of names) {
    const file = path.join(SOUNDS, `${name}.wav`),
      { samples } = readWav(file),
      out = fromSpeech(samples, shareOf(name));
    if (out !== samples) writeWav(file, out);
    console.log(`${name}: ${(((samples.length - out.length) / RATE) * 1000).toFixed(1)} ms cut`);
  }
}

const HALF_OCTAVE = SEMITONES / 2;
const CENTS = 100;
const MISTUNED = 1; // semitones: no instrument of the banks is further from its label
/** The measured pitch, folded to the labelled octave when the label is known (reeds sound in octaves). */
function rootOf(samples, label) {
  const hz = pitchOf(samples);
  if (!hz) return label ? midiOfLabel(label) : null; // a note with no clear pitch is left out
  let midi = midiOfHz(hz);
  if (label) {
    const expected = midiOfLabel(label);
    while (midi - expected > HALF_OCTAVE) midi -= SEMITONES;
    while (expected - midi > HALF_OCTAVE) midi += SEMITONES;
    if (Math.abs(midi - expected) > MISTUNED) return expected; // an overtone was measured, not the note
  }
  return Math.round(midi * CENTS) / CENTS;
}

async function main() {
  const args = process.argv.slice(2);
  if (args[0] === '--trim') return trim(args.slice(1));
  const roots = {},
    only = [];
  for (let i = 0; i < args.length; i++) {
    if (args[i].startsWith('--')) roots[args[i].slice(2)] = args[++i];
    else only.push(args[i]);
  }
  const previous = existsSync(OUT_MODULE) ? (await import(pathToFileURL(OUT_MODULE).href)).TAKES : {};
  const table = { ...previous };
  for (const [id, group] of Object.entries(GROUPS)) {
    if (only.length && !only.includes(id)) continue;
    table[id] = group.takes
      .map((spec, i) => {
        let samples, file;
        if (spec.existing) {
          file = spec.existing;
          samples = decode(path.join(SOUNDS, `${file}.wav`));
        } else {
          const [rootName, rel] = spec.from.split(/:(.*)/s);
          if (!roots[rootName]) throw new Error(`pass --${rootName} <dir> for ${spec.from}`);
          samples = cut(decode(path.join(roots[rootName], rel)), spec, group);
          file = group.takes.length === 1 ? id : `${id}-${i + 1}`;
          writeWav(path.join(SOUNDS, `${file}.wav`), samples);
        }
        const take = { file };
        if (group.pitched) take.root = rootOf(samples, spec.label);
        if (take.root === null) {
          console.warn(`${file}: no pitch found, left out`);
          return null;
        }
        if (spec.layer !== undefined) take.layer = spec.layer;
        return take;
      })
      .filter(Boolean);
    console.log(`${id}: ${table[id].map(take => (take.root ? `${take.file}@${take.root}` : take.file)).join(' ')}`);
  }
  const body = JSON.stringify(table, null, 2);
  writeFileSync(
    OUT_MODULE,
    `// Written by tools/prepare-takes.mjs: every recorded take of the studio instruments, by group, with\n// the measured pitch (MIDI) of a pitched take and the velocity layer (0 soft, 1 loud) of each.\nexport const TAKES = ${body};\n`,
  );
  // the module is source: format it as the gate expects
  spawnSync(path.join(ROOT, 'node_modules', '.bin', 'biome'), ['format', '--write', OUT_MODULE], { stdio: 'inherit' });
}
if (import.meta.main) await main();
