// The notes one voice of a show plays, as JSON on stdout, for lab/part.py: which take plays each and at what rate.
// usage: node lab/plan.mjs <rhythm> <voice>
import { RHYTHMS } from '../src/rhythms/index.js';
import { createShow } from '../src/show.js';
import { planStudio } from '../src/studio.js';

const [id, voice] = process.argv.slice(2);
const rhythm = RHYTHMS.find(each => each.id === id);
if (!rhythm?.sounds.studio?.voices[voice]) {
  console.error('usage: node lab/plan.mjs <rhythm> <voice>, a voice of a show the studio plays');
  process.exit(2);
}
const choice = Object.fromEntries(rhythm.sounds.choices.map(each => [each.id, each.defaultOption]));
const { strokes, chorus } = rhythm.sounds.studio.voices[voice];
const roots = Object.fromEntries(
  Object.values(strokes(choice))
    .flat()
    .map(take => [take.file, take.root ?? null]),
);
const notes = [...planStudio(rhythm, createShow(rhythm), choice).values()]
  .flat()
  .filter(event => event.voice === voice)
  .flatMap(event => event.sources.map(({ file, rate }) => ({ file, rate, root: roots[file] })));
console.log(JSON.stringify({ notes, chorus: chorus ?? null }));
