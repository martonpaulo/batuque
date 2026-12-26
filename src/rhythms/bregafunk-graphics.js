// The bregafunk's own graphics, in the stage's main square (#57), drawn as a producer's pattern
// view on one time axis, the bar's sixteenths: the grid («grade»), a piano roll of the flute's theme
// over a step grid of the drums, one row an instrument and one cell a sixteenth; and the curve
// («curva»), the pitch of the grave over the bar, with its slides. Every row carries its instrument's
// name, so the two groups have no label of their own. Both are functions of the show
// position: `update` reads the bar's notes from the engine's timeline and lights what sounds at the
// position. Nothing here has a clock of its own, so the video export matches playback
// (docs/product.md, Constraints).

import { setAttr, svgElement } from '../dom.js';
import { createGraphicImage, DECIMALS, DIM, LIT_FILL, OUTLINE, REST_LINE, room } from '../graphics.js';
import { COLORS } from '../theme.js';
import { clamp, polylinePath } from '../util.js';

export const BREGAFUNK_GRAPHICS = ['grade', 'curva']; // the ids of this show's graphics: no other show uses them

// The time axis every part shares. Every corner stays 45 units or less from the square's middle: the
// background's shapes are born about 47 units out, inside the main circle (tests/page.test.js).
const AXIS = { left: 31.1, right: 83.5 };
const NAME_X = 26; // the right end of a row's name
// The keyboard beside a pitched part: a white key is filled, a black one is `short` of it and an outline.
const KEYS = { left: 27.2, right: 29.8, short: 0.6, white: 0.35, line: 0.25, lit: 0.35 };
const BLACK_KEYS = [1, 3, 6, 8, 10]; // the semitones of an octave, from dó, that are black keys
const SEMITONES_PER_OCTAVE = 12;
// The piano roll: one row a semitone, the highest on top.
const ROLL = { top: 21.4, row: 2.1, gap: 0.2, inset: 0.25, radius: 0.4, rest: 0.42, slide: 0.5 };
// The step grid under it, a pair's step lower: one row a drum.
const GRID = { row: 3.1, gap: 0.6, inset: 0.25, half: 0.15, radius: 0.5, line: 0.35, chip: 0.9 }; // `half`: the inset of a half cell
// An empty cell: its outline reads at 3:1 on the ground, and its fill, of the foreground, alternates
// with the beats, as a drum machine's pads do.
const PAD = { fills: [0.1, 0.04], line: 0.3, outline: 0.45 };
const STRUCK = { soft: 0.12, loud: 0.6 }; // a struck cell's fill at rest, from the softest stroke to the loudest
const RING_STEPS = 2; // a struck cell stays lit, fading, for this many sixteenths
// The curve: one row a semitone, as the roll, a group's step under the grid.
const CURVE = { row: 2.05, line: 1, lit: 1.5, dot: 0.95, guide: 0.25, pitch: 0.35 }; // `pitch`: a line at a pitch the grave plays, at full strength
const NAME_REACH = 1; // the last drum's name reaches this far under its row, and the group's step is kept from the name
const SHADE = { white: 0.08, black: 0.03 }; // a row of a white key and of a black one: fills of the foreground
const PLAY_LINE = 0.5; // the play line, at full strength: wider and brighter than a beat's line
const DOT_LINE = 0.3;

const isBlackKey = midi => BLACK_KEYS.includes(((midi % SEMITONES_PER_OCTAVE) + SEMITONES_PER_OCTAVE) % SEMITONES_PER_OCTAVE);

/**
 * The cells a row's strokes fill: `{ step, span, velocity }` each, `step` and `span` in sixteenths.
 * `tones`: how a tone is drawn, `{ span }` for a stroke that rings over more than its cell and
 * `{ strokes }` for one that is several strokes in its cell. A ringing stroke ends where the next
 * one starts, and at the bar's end.
 */
export function cellsOf(hits, tones = {}, stepsPerBar = Infinity) {
  const sorted = [...hits].sort((a, b) => a.step - b.step);
  return sorted.flatMap(hit => {
    const { span = 1, strokes = 1 } = tones[hit.tone] ?? {},
      until = Math.min(sorted.find(next => next.step > hit.step)?.step ?? Infinity, stepsPerBar),
      length = Math.max(1, Math.min(span, until - hit.step));
    return Array.from({ length: strokes }, (_, n) => ({ step: hit.step + (n * length) / strokes, span: length / strokes, velocity: hit.velocity }));
  });
}

/** A struck cell's light `sixteenth` into the bar: 1 at the stroke, fading over its span or RING_STEPS, the longer. */
export function cellLight(cell, sixteenth) {
  const age = sixteenth - cell.step;
  return age < 0 ? 0 : clamp(1 - age / Math.max(cell.span, RING_STEPS), 0, 1);
}

/**
 * The grave's pitch (a MIDI number, with fractions) `sixteenth` into the bar, inside its `note`
 * `{ step, steps, from, to, glide: { at, over } }`: it holds `from`, slides from `at` of the note's
 * length over `over` of it, and holds `to`.
 */
export function pitchAt(note, sixteenth) {
  const progress = clamp((sixteenth - note.step) / note.steps, 0, 1);
  return note.from + (note.to - note.from) * clamp((progress - note.glide.at) / note.glide.over, 0, 1);
}

/** The corners of a grave note's line, as [sixteenth, pitch] each: two for a held note, four for one that slides. */
export function curveCorners(note) {
  const end = note.step + note.steps;
  if (note.from === note.to)
    return [
      [note.step, note.from],
      [end, note.to],
    ];
  const { at, over } = note.glide;
  return [
    [note.step, note.from],
    [note.step + note.steps * at, note.from],
    [note.step + note.steps * Math.min(1, at + over), note.to],
    [end, note.to],
  ];
}

/**
 * The bregafunk's graphics on `element`. `voices`: the show's voices (their colours and
 * instruments); `copy`: the rhythm's words; `stepsPerBar` and `stepsPerBeat`; `hitsInBar(bar)`: the
 * engine's timeline; `drums`: the step grid's rows, each `{ voice, tones }` (`tones` as `cellsOf`
 * takes them); `theme`: the piano roll's voice, `{ voice, range: [low, high], noteOf(hit) }`, a note
 * `{ step, steps, midi, strokes, slide }`; `bass`: the curve's voice, `{ voice, range, pitches,
 * noteOf(hit) }`, a note as `pitchAt` takes it; `volume`: each instrument's level, so a muted part
 * shows disabled; `labelPixels()`: the stage's label size as the page renders it now.
 */
export function createBregafunkGraphics(element, { voices, copy, stepsPerBar, stepsPerBeat, hitsInBar, drums, theme, bass, labelPixels, volume = {} }) {
  const { svg, label, resize } = createGraphicImage(element, copy.graphics.label, labelPixels);
  const stepWidth = (AXIS.right - AXIS.left) / stepsPerBar,
    xOf = sixteenth => AXIS.left + sixteenth * stepWidth;
  const rect = (x, y, width, height, radius, attributes, parent) => svgElement('rect', { x, y, width, height, rx: radius, ...attributes }, parent);
  const faint = opacity => ({ fill: COLORS.fg, 'fill-opacity': opacity });
  const pad = step => ({
    ...faint(PAD.fills[Math.floor(step / stepsPerBeat) % PAD.fills.length]),
    stroke: COLORS.fg,
    'stroke-width': PAD.line,
    'stroke-opacity': PAD.outline,
  });
  const rowName = (text, y, parent) => {
    const name = label(text, NAME_X, y, parent, 'end');
    setAttr(name, 'dominant-baseline', 'central');
    return name;
  };
  /** A pitched part's rows, the highest on top, with its keyboard: `{ yOf(midi), bottom, keys }`, `yOf` a row's middle. */
  const pitchRows = (parent, [low, high], top, row, gap) => {
    const yOf = midi => top + (high - midi + 1 / 2) * row,
      keys = new Map();
    for (let midi = high; midi >= low; midi--) {
      const black = isBlackKey(midi),
        y = yOf(midi) - (row - gap) / 2;
      rect(AXIS.left, y, AXIS.right - AXIS.left, row - gap, 0, faint(black ? SHADE.black : SHADE.white), parent);
      const width = (KEYS.right - KEYS.left) * (black ? KEYS.short : 1);
      const key = { ...faint(black ? 0 : KEYS.white), stroke: COLORS.fg, 'stroke-width': KEYS.line, 'stroke-opacity': black ? OUTLINE : 0 };
      keys.set(midi, rect(KEYS.left, y, width, row - gap, 0, key, parent));
    }
    return { yOf, keys, top, bottom: top + (high - low + 1) * row };
  };
  const beatLines = (parent, top, bottom) => {
    for (let step = stepsPerBeat; step < stepsPerBar; step += stepsPerBeat)
      svgElement(
        'line',
        { x1: xOf(step), x2: xOf(step), y1: top, y2: bottom, stroke: COLORS.fg, 'stroke-width': CURVE.guide, 'stroke-opacity': OUTLINE },
        parent,
      );
  };
  const playLine = (parent, top, bottom) => svgElement('line', { y1: top, y2: bottom, stroke: COLORS.fg, 'stroke-width': PLAY_LINE }, parent);
  /** The key of the note that sounds takes the instrument's colour and a light outline; the others rest. */
  const lightKey = (rows, lit, color) => {
    for (const [midi, key] of rows.keys) {
      const on = midi === lit,
        black = isBlackKey(midi);
      setAttr(key, 'fill', on ? color : COLORS.fg);
      setAttr(key, 'fill-opacity', on ? '1' : String(black ? 0 : KEYS.white));
      setAttr(key, 'stroke-width', on ? KEYS.lit : KEYS.line);
      setAttr(key, 'stroke-opacity', on ? '1' : String(black ? OUTLINE : 0));
    }
  };

  // ----- the grid: the piano roll of the theme over the drums' step grid -----
  const grid = svgElement('g', { 'data-graphic': BREGAFUNK_GRAPHICS[0] }, svg);
  const flute = voices[theme.voice];
  const roll = svgElement('g', { 'data-row': theme.voice, 'data-inst': flute.instrument }, grid);
  const rollRows = pitchRows(roll, theme.range, ROLL.top, ROLL.row, ROLL.gap);
  beatLines(roll, rollRows.top, rollRows.bottom - ROLL.gap);
  rowName(copy.voices[theme.voice], (rollRows.top + rollRows.bottom - ROLL.gap) / 2, roll);
  const rollNotes = svgElement('g', {}, roll);

  const gridTop = rollRows.bottom - ROLL.gap + room('pair');
  const rows = drums.map(({ voice, tones }, index) => {
    const { color, instrument } = voices[voice],
      y = gridTop + index * (GRID.row + GRID.gap),
      group = svgElement('g', { 'data-row': voice, 'data-inst': instrument }, grid);
    const pads = Array.from({ length: stepsPerBar }, (_, step) =>
      rect(xOf(step) + GRID.inset, y, stepWidth - 2 * GRID.inset, GRID.row, GRID.radius, pad(step), group),
    );
    rowName(copy.voices[voice], y + GRID.row / 2, group);
    // the row's colour, as the wheel and the lanes show the instrument
    svgElement('circle', { cx: (KEYS.left + KEYS.right) / 2, cy: y + GRID.row / 2, r: GRID.chip, fill: color }, group);
    return { voice, tones, color, instrument, y, group, pads, struck: svgElement('g', {}, group), cells: [] };
  });
  const gridBottom = gridTop + rows.length * (GRID.row + GRID.gap) - GRID.gap;
  beatLines(grid, gridTop, gridBottom); // between two cells, so the beats read in the grid as in the roll
  const gridLine = playLine(grid, rollRows.top, gridBottom);

  // ----- the curve: the grave's pitch over the bar -----
  const low = voices[bass.voice];
  const curve = svgElement('g', { 'data-graphic': BREGAFUNK_GRAPHICS[1], 'data-row': bass.voice, 'data-inst': low.instrument }, svg);
  const curveRows = pitchRows(curve, bass.range, gridBottom + NAME_REACH + room('groups'), CURVE.row, ROLL.gap);
  rowName(copy.voices[bass.voice], (curveRows.top + curveRows.bottom - ROLL.gap) / 2, curve);
  beatLines(curve, curveRows.top, curveRows.bottom - ROLL.gap);
  // a line at each pitch the grave plays in the show: where its notes rest
  for (const midi of bass.pitches)
    svgElement(
      'line',
      {
        x1: AXIS.left,
        x2: AXIS.right,
        y1: curveRows.yOf(midi),
        y2: curveRows.yOf(midi),
        stroke: low.color,
        'stroke-width': CURVE.pitch,
      },
      curve,
    );
  const curveNotes = svgElement('g', {}, curve);
  const curveLine = playLine(curve, curveRows.top, curveRows.bottom - ROLL.gap);
  const dot = svgElement(
    'circle',
    { r: CURVE.dot, fill: low.color, 'fill-opacity': 0, stroke: COLORS.void, 'stroke-width': DOT_LINE, 'stroke-opacity': 0 },
    curve,
  );

  let shownBar = null,
    themeNotes = [], // the bar's flute notes as drawn: { step, steps, midi, blocks }
    bassNotes = []; // the bar's grave notes as drawn: { step, steps, from, to, glide, path }
  const hitsOf = (bar, voice) =>
    hitsInBar(bar)
      .filter(h => h.voice === voice)
      .map(h => h.hit);
  /** Draw a bar: the flute's notes as blocks, the drums' strokes as cells, the grave's notes as lines. */
  const drawBar = bar => {
    shownBar = bar;
    rollNotes.replaceChildren();
    themeNotes = hitsOf(bar, theme.voice)
      .map(theme.noteOf)
      .map(note => {
        const group = svgElement('g', { 'data-note': note.step, 'data-midi': note.midi }, rollNotes),
          y = rollRows.yOf(note.midi),
          width = (note.steps * stepWidth) / note.strokes,
          blocks = Array.from({ length: note.strokes }, (_, n) =>
            rect(
              xOf(note.step) + n * width + ROLL.inset,
              y - (ROLL.row - ROLL.gap) / 2,
              width - 2 * ROLL.inset,
              ROLL.row - ROLL.gap,
              ROLL.radius,
              { fill: flute.color, 'fill-opacity': ROLL.rest, stroke: flute.color, 'stroke-width': CURVE.guide, 'stroke-opacity': REST_LINE },
              group,
            ),
          );
        // a note the flute slides into: a short ramp up to it, from where the slide starts
        const ramp = note.slide
          ? svgElement(
              'path',
              {
                d: polylinePath([
                  [xOf(note.step) + ROLL.inset, rollRows.yOf(note.midi - note.slide.semitones)],
                  [xOf(note.step + note.slide.steps), y],
                ]),
                fill: 'none',
                stroke: flute.color,
                'stroke-width': ROLL.slide,
                'stroke-linecap': 'round',
              },
              group,
            )
          : null;
        return { ...note, group, blocks, ramp };
      });
    for (const row of rows) {
      row.struck.replaceChildren();
      const cells = cellsOf(hitsOf(bar, row.voice), row.tones, stepsPerBar);
      // an empty cell under a struck one is not drawn, so a stroke that rings over two cells reads as one
      row.pads.forEach((box, step) => {
        setAttr(box, 'display', cells.some(cell => cell.step < step + 1 && cell.step + cell.span > step) ? 'none' : 'inline');
      });
      row.cells = cells.map(cell => ({
        ...cell,
        rest: STRUCK.soft + (STRUCK.loud - STRUCK.soft) * clamp(cell.velocity, 0, 1),
        box: rect(
          xOf(cell.step) + insetOf(cell),
          row.y,
          cell.span * stepWidth - 2 * insetOf(cell),
          GRID.row,
          GRID.radius,
          { 'data-cell': `${row.voice}:${cell.step}`, fill: row.color, stroke: row.color, 'stroke-width': GRID.line },
          row.struck,
        ),
      }));
    }
    curveNotes.replaceChildren();
    bassNotes = hitsOf(bar, bass.voice)
      .map(bass.noteOf)
      .map(note => ({
        ...note,
        path: svgElement(
          'path',
          {
            'data-grave': note.step,
            d: polylinePath(curveCorners(note).map(([sixteenth, pitch]) => [xOf(sixteenth), curveRows.yOf(pitch)])),
            fill: 'none',
            stroke: low.color,
            'stroke-linecap': 'round',
            'stroke-linejoin': 'round',
          },
          curveNotes,
        ),
      }));
  };
  const insetOf = cell => (cell.span < 1 ? GRID.half : GRID.inset);
  const isMuted = instrument => volume[instrument] === 'mute';
  const sounds = (note, sixteenth) => sixteenth >= note.step && sixteenth < note.step + note.steps;

  return {
    resize,
    build() {
      resize();
      shownBar = null; // a scene may play the same bar number's notes differently after a seek
    },
    /** `position`: bars on the timeline. Every note and every light is read from it alone. */
    update(position) {
      const bar = Math.floor(position),
        sixteenth = (position - bar) * stepsPerBar,
        x = xOf(sixteenth).toFixed(DECIMALS);
      if (bar !== shownBar) drawBar(bar);
      for (const line of [gridLine, curveLine]) {
        setAttr(line, 'x1', x);
        setAttr(line, 'x2', x);
      }
      // the piano roll: the note that sounds is lit, in its blocks and on the keyboard
      const fluteMuted = isMuted(flute.instrument),
        sung = fluteMuted ? null : (themeNotes.find(note => sounds(note, sixteenth)) ?? null);
      setAttr(roll, 'opacity', fluteMuted ? String(DIM) : '1');
      for (const note of themeNotes) {
        const now = note === sung;
        setAttr(note.group, 'data-now', now ? 'true' : 'false');
        if (note.ramp) setAttr(note.ramp, 'stroke-opacity', now ? '1' : String(REST_LINE));
        for (const block of note.blocks) {
          setAttr(block, 'fill-opacity', now ? String(LIT_FILL) : String(ROLL.rest));
          setAttr(block, 'stroke', now ? COLORS.fg : flute.color);
          setAttr(block, 'stroke-opacity', now ? '1' : String(REST_LINE));
        }
      }
      lightKey(rollRows, sung?.midi ?? null, flute.color);
      // the step grid: a struck cell lights at its stroke and fades
      for (const row of rows) {
        const muted = isMuted(row.instrument);
        setAttr(row.group, 'opacity', muted ? String(DIM) : '1');
        for (const cell of row.cells) {
          const light = muted ? 0 : cellLight(cell, sixteenth);
          setAttr(cell.box, 'data-lit', light > 0 ? 'true' : 'false');
          setAttr(cell.box, 'fill-opacity', (cell.rest + (LIT_FILL - cell.rest) * light).toFixed(DECIMALS));
          setAttr(cell.box, 'stroke-opacity', (REST_LINE + (1 - REST_LINE) * light).toFixed(DECIMALS));
        }
      }
      // the curve: the note that sounds is lit, and a dot rides its line
      const bassMuted = isMuted(low.instrument),
        held = bassMuted ? null : (bassNotes.find(note => sounds(note, sixteenth)) ?? null),
        pitch = held ? pitchAt(held, sixteenth) : null;
      setAttr(curve, 'opacity', bassMuted ? String(DIM) : '1');
      setAttr(curve, 'data-pitch', held ? pitch.toFixed(2) : '');
      for (const note of bassNotes) {
        const now = note === held;
        setAttr(note.path, 'data-now', now ? 'true' : 'false');
        setAttr(note.path, 'stroke-width', now ? CURVE.lit : CURVE.line);
        setAttr(note.path, 'stroke-opacity', now ? '1' : String(REST_LINE));
      }
      lightKey(curveRows, held ? Math.round(pitch) : null, low.color);
      setAttr(dot, 'fill-opacity', held ? '1' : '0');
      setAttr(dot, 'stroke-opacity', held ? '1' : '0');
      if (held) {
        setAttr(dot, 'cx', x);
        setAttr(dot, 'cy', curveRows.yOf(pitch).toFixed(DECIMALS));
      }
    },
  };
}
