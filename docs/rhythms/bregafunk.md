# Bregafunk

The bregafunk show: `/bregafunk`, package `src/rhythms/bregafunk.js`, built in
[#23](https://github.com/martonpaulo/baque-virado/issues/23). It follows the research in
`docs/research/brega-forro.md`, `docs/research/pernambuco-rhythms-feeling.md`,
`docs/research/music-cognition.md` and `docs/research/colour-and-visuals.md`, and the owner's
reference recording, «Viciou na Flauta» ([`references.md`](../research/references.md)). Where the
reference and the research disagree on sound or groove, the reference wins, and this page says so.
Every choice below was made by the agent, as the owner asked, and can be changed.

## Contents

- [Feeling and tempo](#feeling-and-tempo)
- [What the reference showed](#what-the-reference-showed)
- [The beat](#the-beat)
- [Melody and harmony](#melody-and-harmony)
- [Script](#script)
- [Sounds](#sounds)
- [Mix](#mix)
- [Colours](#colours)
- [Background and wheel motion](#background-and-wheel-motion)
- [Graphics](#graphics)
- [Widgets](#widgets)
- [Copy](#copy)
- [Engine hooks this rhythm added](#engine-hooks-this-rhythm-added)
- [Round two: a first reading of the references](#round-two-a-first-reading-of-the-references)

## Feeling and tempo

- Feeling: sensuality and provocation. The music cues follow music-cognition rule 15: a dark mode,
  a deep bass groove, a dark timbre on the low end, and a short bright hook on top.
- One tempo for the whole show: 170 BPM, inside the researched 160 to 180
  (`docs/research/brega-forro.md`, Tempo; D26 in `docs/decisions.md`). The reference measures
  170.0. The engine runs one 16-sixteenth bar per turn of the wheel (1.41 s). The HUD shows ♩ = 170
  and the first readout says «170 BPM».
- No swing: the beat is hard-quantized, as it is programmed in FL Studio.

## What the reference showed

Measured on the reference's separated stems (drums, bass, other) with onset detection per band,
note transcription and spectrograms. The show takes groove, density, register, instrumentation and
balance from it, never its melody.

| Fact                     | Reference                                            | The show before        | The show now                        |
| :----------------------- | :--------------------------------------------------- | :--------------------- | :---------------------------------- |
| Drum hits per bar of 170 | bumbo 1 and 9, lata 7 and 13, a clap with the 9      | the cell twice per bar | the reference's cell                |
| Chimbal                  | a few strokes on the eighths                         | all 16 sixteenths      | 4 strokes, a roll at phrase ends    |
| Onsets per second        | about 5                                              | about 10               | about 5 to 6                        |
| Bumbo                    | a click, a fast pitch drop, a 0.35 s tail near 57 Hz | a 48 Hz sine, no click | synthesized to that shape           |
| Bass                     | few clean harmonics, strongest at the octave         | a 32 Hz sine           | sine, octave and third, light drive |
| Lata                     | a body near 450 Hz under a short noise burst         | cans, buckets and pots | synthesized to that shape           |
| Hook                     | a flute: high, short notes, repeated notes, slides   | a trumpet              | a recorded flute                    |
| Mode                     | A minor with a flat second (A Phrygian)              | A minor                | A Phrygian                          |

The research's «bumbo on 1 and 9, lata on 4, 7, 12 and 15» wrote the dembow cell at twice the
reference's speed: in the reference the cell fills the whole 1.41 s bar. That halves the density,
and it is the largest single change in this page.

## The beat

| Voice     | Sixteenths (from 1)                  | Why                                                                                  |
| :-------- | :----------------------------------- | :----------------------------------------------------------------------------------- |
| bumbo     | 1, 9; a pick-up on 15 at phrase ends | Beats 1 and 3, hard and clear (rules 6 and 7)                                        |
| lata      | 7, 13; a second stroke on 14 at ends | With the first bumbo it groups the bar as 3 + 3 + 2 eighths, the dembow-like bounce  |
| palma     | 1, 5, 9, 13; soft on 3, 11 and 15    | A clap on every beat, strong on 5 and 13 (#75); soft where no lata marks a half beat |
| chimbal   | 3, 7, 11, 15                         | Dry, on each half beat between two beats; the last one open every other bar (#75)    |
| grave     | 1 (held), 9, and 13 sliding          | The 808 follows the bumbo; every other bar a note slides into the next bar's root    |
| teclado   | 7, 13                                | The synth stab plays with the lata, as in the reference; a pick-up at phrase ends    |
| tamborzão | 1, 4, 7, 11, 14 (3 3 4 3 3)          | The Rio atabaque line, played alone for 4 bars to show why bregafunk is not Rio funk |

The passinho scene doubles the bumbo (1, 4, 9, 12), answers the lata late (7, 13, 15) and moves
the grave with it (root, its octave, root, and a slide from the fifth).

## Melody and harmony

- A Phrygian (lá, si bemol, dó, ré, mi, fá, sol), the reference's dark colour. Eight bars of
  harmony: lá menor, si bemol, sol menor, lá menor, lá menor, si bemol, sol menor, mi. The last bar
  sits on the dominant, with its sol sustenido, so the phrase falls back to the tonic.
- The hook is original: an eight-bar flute tune of two four-bar phrases. Short tongued notes, pairs
  of fast repeated notes, a slide into each long note, and a rest after each call. The second bar
  repeats the first a step higher; the third runs down and climbs back; the fourth lands and
  leaves room. The second phrase repeats the first two bars, then climbs to sol 6 and runs down
  the dominant in eighths.
- It is stated first, alone (its first phrase), played whole in the batida, varied once on the
  pancadão (its fourth bar stutters the high mi in sixteenths) and comes back in the final (rule
  13). A test pins the form and the flute writing.
- The horns answer the flute where it rests (rule 14), on the pancadão: one stab after each call
  and a three-note pick-up into the second phrase, the frevo nod the sources describe.
- The grave plays the root under the first bumbo and the fifth under the second.

## Script

12 scenes, 65 bars, 1:32. Parts enter one at a time (rule 8), and the density goes build, full,
drop out, return (rule 9): Tema (the flute alone), Bumbo, Lata, Palma e chimbal, Grave, Teclado,
Batida completa, Tamborzão (the Rio contrast), Quebra, Pancadão, Passinho, Final.

- Quebra: the drums and the grave drop out. The flute, the stab and the chimbais go on, the palma
  claps every beat, a noise riser climbs over the last two bars, and in the last bar the flute
  stutters one note in sixteenths, then in 32nd notes, over a lata roll. The last beat is silent.
- Pancadão (the drop): everything comes back, with the horns and an open chimbal on 1.
- Final: the first phrase once more, then everyone on 1 of the last bar and silence.

A voice is drawn on the wheel only in the scenes where it plays, so each entry stands out.

## Sounds

The genre is made in a DAW, and its producers play recorded hits in it. So the drum machine is
recorded hits, and only the synthesizers are synthesized in the page
(`src/rhythms/bregafunk-synth.js`, the engine's `sounds.synth`). Every recorded take plays through
the studio ([`studio.md`](studio.md)), with sources in [`CREDITS.md`](../../CREDITS.md). The
recorded 808 kicks, 808 subs and cans of the first round measured as pure low sines and mixed
objects, far from the reference; the synthesized bumbo, lata and palma that replaced them sounded
like MIDI to the owner ([#88](https://github.com/martonpaulo/batuque/issues/88)). The hits now are
chosen by measurement, as [Recorded drum hits](#recorded-drum-hits) describes.

| Voice                | Sound                                                                                  | Takes      |
| :------------------- | :------------------------------------------------------------------------------------- | :--------- |
| bumbo                | recorded: two acoustic kick drums and a clicky kit kick                                | 3          |
| lata                 | recorded: a steel sheet struck with steel, and a bucket drum                           | 3          |
| palma                | recorded: a produced clap sample and two hand claps in a small room                    | 3          |
| grave                | synthesized: sine, octave and third with a pitch blip at the attack, lightly driven    | 2 per root |
| teclado              | synthesized: three detuned sawtooths through a filter that closes fast; also the riser | 2 per note |
| chimbal              | recorded closed and open hi-hats                                                       | 4 + 2      |
| flauta (the hook)    | recorded concert flute, staccato (two dynamics) and sustained with vibrato             | 15 + 4     |
| metais               | recorded trumpet and tenor trombone staccato                                           | 30         |
| atabaque (tamborzão) | recorded conga and quinto, three dynamics                                              | 15         |

- Every synthesized sound is a pure function of its parameters and a seeded noise. Each instrument
  has several variants and the studio's round robin never plays one twice in a row; a test renders
  them all.
- The flute: short notes play the staccato takes at 82 % of their length, so repeated notes
  separate; a note of three sixteenths or more plays a sustained take, which carries its own late
  vibrato; a slide starts two semitones flat and reaches the note in 45 ms. No note is retuned by
  more than four semitones.
- The grave slides by retuning its take while it sounds, as an 808 glide does.

### Recorded drum hits

Round three of [#88](https://github.com/martonpaulo/batuque/issues/88), 2026-12-03. Each hit of the
four references was read from their percussive part (librosa's HPSS): its third-octave spectrum
over its first 120 ms and its time to fall 20 dB. A hit low in the spectrum is a bumbo; the others
fall in two groups, the one with more body from 300 to 800 Hz the lata and the brighter one the
palma. Every candidate was read the same way, and ranked by its distance to each reference's
group (the RMS difference of the two spectra in dB, plus 6 dB per octave of difference in decay),
the four references weighing the same. About 400 CC0 hits of at most 2 s were read, from Freesound
searches for cans, buckets, metal hits, claps and kick drums.

| Voice | References, decay to -20 dB | Synthesized, distance | Recorded now, distance |
| :---- | :-------------------------- | :-------------------- | :--------------------- |
| bumbo | 52 to 212 ms                | 19.4 to 22.2          | 10.3 to 12.6           |
| lata  | 78 to 119 ms                | 12.7 to 14.7          | 8.3 to 10.6            |
| palma | 73 to 122 ms                | 12.9 to 14.7          | 8.6 to 10.7            |

- The synthesized lata put most of its power in one partial near 450 Hz, 7 to 14 dB over its
  neighbours: a tone, where the references' lata is broad from 300 Hz to 8 kHz. The recorded one is broad.
- The synthesized bumbo had about 20 dB less than the references from 1 to 8 kHz: no beater, no
  skin. The recorded kicks keep both.
- The synthesized palma rang for 155 to 185 ms; the references' clap falls in 73 to 122 ms.
- Objects that are not instruments (a drill, a dryer door, glass) ranked well too, and were left
  out by name. A candidate with a second hit inside its first 200 ms was left out, so each take is
  one stroke. Within a voice the takes sit close to each other (at most 8.1 dB apart), so the round
  robin sounds like one instrument, not the mixed objects of the first round.
- What the measurement cannot say: whether a hit sounds like the genre's lata. Only the owner's ear
  decides that.

## Mix

Tuned to the four references read whole ([#88](https://github.com/martonpaulo/batuque/issues/88)),
with [`lab/mix.py`](../../lab/mix.py): the loudness, the share of the power in nine bands, the width
and the level between two strokes, each read over a recording's body (the seconds within 3 dB of its
median level), a song first and then the mean of the songs. Round one tuned the mix to one reference
with its voice taken out, so the riff sat where an accompaniment would, and the show measured 3 to
5 dB short from 500 Hz to 2 kHz, where the references hold their singer. The owner heard it as
artificial.

Round two (2026-11-29) put the riff in front and filled the middle; the owner heard it and still
found it artificial, like MIDI. Round three (2026-12-03) replaced the synthesized drum machine with
recorded hits ([Recorded drum hits](#recorded-drum-hits)) and set the mix again around them.

- The riff is in front. The flute takes the singer's place: it plays at 0.4 of the bumbo's level,
  with 6 dB of presence at 1.6 kHz. Its short notes sound for 0.75 of their length (0.82 in round
  one, 0.6 in round two): the recorded hits leave more space between two strokes than the
  synthesized ones did, and the longer notes fill part of it.
- The drums still lead: the bumbo carries the low end, and the lata and the palma are loud. The lata
  and the palma each have 3 dB more over 5 kHz, where the recordings are darker than the
  references' hits; the chimbal is a little louder (0.32 of the bumbo, from 0.27).
- No filter on the bus lowers the middle. The bus lowers what is under 60 Hz by 2 dB: the recorded
  kicks carry more there than the synthesized one did.
- The bottom is lighter, and higher. The grave's octave is stronger than its root, as the
  references' bass has it. The bumbo and the grave each lose 4 dB around 180 Hz.
- The bumbo ducks the grave, the stab, the flute and the horns by half for 60 ms.
- Width: a slow stereo chorus on the lata, the palma, the stab and the horns; the chimbal to the
  right; the flute's echo, a dotted eighth behind, to the right. The bumbo and the grave stay in the
  centre.
- The room (the recorded living room) is at 0.75, from 0.45, with more of the palma (0.35), the lata
  (0.16) and the bumbo (0.06) sent to it: a recorded hit falls 20 dB in about 0.1 s, and without
  more room 6 % of the show's frames were 20 dB under its loud ones, at the top of the references.

Measured on 2026-12-03. «Main» is the site today (`main`, the same package as `8fa6fc9`), «Round
two» is `a530ef8`.

```sh
node lab/render.mjs out/bregafunk.wav bregafunk                              # the whole show, through the page
lab/.data/venv/bin/python lab/mix.py rhythm bregafunk out/bregafunk.wav      # the references, their mean, the render
lab/.data/venv/bin/python lab/cell.py out/bregafunk.wav                      # the beat, and the repeat at the bar
```

| Fact                                        | Four references, lowest to highest | Mean of the songs | Main  | Round two | Now   |
| :------------------------------------------ | :--------------------------------- | :---------------- | :---- | :-------- | :---- |
| Loudness, LUFS                              | -12.2 to -8.2                      | -10.1             | -9.9  | -9.9      | -10.8 |
| Peak over loudness, dB                      | 9.7 to 13.0                        | 11.2              | 11.2  | 11.1      | 11.4  |
| Level between two strokes, dB               | -15.9 to -11.4                     | -14.6             | -13.5 | -12.6     | -13.7 |
| Frames 20 dB under the loud ones, share     | 0.01 to 0.06                       | 0.03              | 0.03  | 0.03      | 0.04  |
| 20 to 60 Hz, dB share                       | -9.7 to -5.6                       | -7.8              | -4.7  | -6.3      | -6.1  |
| 60 to 120 Hz                                | -6.2 to -3.3                       | -4.7              | -5.0  | -5.2      | -5.9  |
| 120 to 250 Hz                               | -13.3 to -9.0                      | -10.6             | -8.4  | -9.3      | -10.3 |
| 250 to 500 Hz                               | -13.4 to -10.1                     | -12.1             | -13.9 | -11.9     | -11.8 |
| 500 Hz to 1 kHz                             | -10.2 to -8.9                      | -9.5              | -13.1 | -10.1     | -9.5  |
| 1 to 2 kHz                                  | -11.6 to -7.3                      | -9.7              | -14.8 | -10.2     | -8.1  |
| 2 to 4 kHz                                  | -14.8 to -11.8                     | -13.0             | -14.3 | -12.9     | -14.4 |
| 4 to 8 kHz                                  | -18.5 to -15.2                     | -16.8             | -15.4 | -15.6     | -18.0 |
| 8 to 16 kHz                                 | -20.2 to -17.5                     | -19.1             | -18.7 | -19.2     | -18.1 |
| Width from 120 Hz to 4 kHz, side to mid, dB | -17.6 to -14.1                     | -15.6             | -12.3 | -14.8     | -15.4 |
| Width under 120 Hz                          | -35.7 to -14.9                     | -27.1             | -43.5 | -44.8     | -35.5 |
| Beat a listener counts (`lab/cell.py`)      | 151 to 171 a minute                | -                 | 171   | 171       | 171   |
| All bands repeat at the bar (`lab/cell.py`) | 0.44 to 0.61                       | 0.53              | 0.79  | 0.80      | 0.76  |

What the numbers say:

- **Every fact `lab/mix.py` reads is inside the references**, the width under 120 Hz too, which
  was outside in both earlier rounds: the recorded hits and their room are not exactly the same in
  the two channels. Its margin is small (0.2 dB), as the bottom stays in the centre on purpose.
- **The tempo did not move**: the beat reads 351 ms, 171 a minute, as before.
- **The bar still repeats more exactly than any reference** (0.76, from 0.80). What makes two bars
  differ is the form's, with the round's next pass
  ([#47](https://github.com/martonpaulo/batuque/issues/47)).
- **The level between two strokes is lower than in round two** and inside: the recorded hits fall
  faster than the synthesized ones. Before the room and the longer flute notes, 6 % of the frames
  were 20 dB under the loud ones, at the references' highest.

None of these numbers says how a timbre sounds: the owner's ear decides, on the two renders.

## Colours

The palette follows `docs/research/expansion-decisions.md` (deep purple, lime on the latas, gold on
the drops, no romantic pink) over the ground `#0d0612` of `docs/research/colour-and-visuals.md`. The
pink `#ff2e88` of that note was dropped: the expansion decision says pink repeats brega.

| Voice     | Colour    | Reading                              |
| :-------- | :-------- | :----------------------------------- |
| bumbo     | `#c32ee1` | the parties' neon purple             |
| grave     | `#8457ff` | a deeper violet under the bumbo      |
| lata      | `#c6f432` | the lime of the paredão LEDs         |
| palma     | `#3fe0d0` | the turquoise of the LED strips      |
| chimbal   | `#d4dbe0` | the metal of the cymbals             |
| teclado   | `#f1e6cf` | the ivory of the keys                |
| flauta    | `#ff7a3d` | a phone screen lit in the dark       |
| metais    | `#ffd23f` | brass gold, and the gold of the drop |
| tamborzão | `#c4875a` | the atabaque's leather               |

The bumbo and the grave are a twentieth lighter than the research's `#b81fd6` and the first `#7d4dff`:
an instrument's name is written in its colour, and each now has 4.5:1 against the stage's base
colour ([#68](https://github.com/martonpaulo/batuque/issues/68), D48).

## Background and wheel motion

- `src/rhythms/bregafunk-background.js` replaces the kaleidoscope for this rhythm. Everything comes
  out of the wheel and stays circular: a large dark purple bloom on the bumbo and the grave (the
  sub-bass felt, not flashed), lime rays thrown from where the lata sits on the wheel, three rings
  that lean wide over beats 1 and 2 and tall over 3 and 4, gold rings on the drop's horns, leather
  rings for the tamborzão and small sparks for the chimbais of the quebra. The party follows the
  music's energy ([#63](https://github.com/martonpaulo/batuque/issues/63)): the rings lean further
  the busier the beat is and turn slowly on the energy clock, up to four more rings join them one
  by one as the energy rises, every ring is drawn bolder the busier the beat is, and the paredão's
  small LEDs run outward from the wheel all the time.
- **A baile, as alive as the maracatu.** The owner found the stage still less animated than the
  maracatu's and wanted the wheel moved by the bass
  ([#86](https://github.com/martonpaulo/batuque/issues/86)). The measure is the share of the
  picture that moves (`node lab/motion.mjs`, a phone's window, three seconds in the middle of each
  scene): the maracatu moves in 62 % to 87 %, the bregafunk moved in 14 % to 34 %, and its change
  followed the energy with r = 0.93. The wheel covers nearly a quarter of a phone's stage, so the
  target is 47 % in every scene, the maracatu's calmest scene (61 % when #82 set it) over the rest
  of the picture, as for the coco. What moves now, and what drives it:
  - the club's moving lights: five soft beams from the wheel's edge out past the stage's corners in
    the purple, the turquoise, the violet and the lime of the palette, four more joining as the
    energy rises; they sweep on the energy clock, neighbours the other way, so they cross like a
    baile's moving heads, and they swell with the bass;
  - the room breathes with the bass: the bumbo's dark purple bloom now reaches the stage's corners
    at full strength, and the grave lights it half as far as the bumbo, so each bumbo still kicks
    it over the grave's hum;
  - the darkening under the lanes is lighter than the engine's (70 % of the night at the bottom,
    not 95 %), so the lights and the bass reach the floor; the lanes keep their own dark rows.

  Measured after the change: 51 % to 75 %, and the change follows the energy with r = 0.96. Over
  whole scenes, at a phone's and at a desktop's window, every scene moves in 57 % to 76 %, and the
  largest 10° field that flashes more than three times in a second is 0.2 %, in the drop, far inside
  the limit of 25 %. `tests/bregafunk.test.js` keeps a floor of 45 % over a shorter window. Since the
  shapes fade out before the title and the readout ([#115](https://github.com/martonpaulo/batuque/issues/115)),
  the first measure reads 48 % to 69 %, with r = 0.94. The moving lights stay faintly behind the
  words between the bass's strokes, so these stand in the room and not on a dark panel; whole, they
  took the labels to 2.9:1. At 60 frames a second the labels' lowest contrast is 4.7:1, as without them.
  The stage's rule holds: [one motion for everyone](../product.md#rhythm-shows).
- The wheel stays readable over it: under the wheel the bloom keeps 30 % of its strength, and the
  rays and the gold and leather rings are born just outside the wheel. Measured on rendered frames,
  the darkest wheel colour, the bumbo's purple, keeps at least 3.5:1 against the brightest pixel
  behind the wheel (WCAG 1.4.11); a test guards the 3:1.
- WCAG 2.3.1: bright emissions keep at least 0.34 s apart, so never more than 3 per second; a test
  runs the whole show to prove it. No full-screen flash.
- The pulse is carried by the wheel itself: it leans 2.5° to one side over beats 1 and 2 and to the
  other over 3 and 4, like hips in the passinho (a lean on every beat would last only 0.35 s at 170).
- The bass moves the wheel as a baile's speakers move the room
  ([#86](https://github.com/martonpaulo/batuque/issues/86)): each bumbo pushes it 4 % larger and
  lights a purple halo around its scale, the grave half as much, by the stroke's velocity, and both
  have faded within a beat (a time constant of 0.1 s; 3 % is left after a beat). On a phone the
  wheel's top number sits just under the title: 4 % keeps it clear at the strongest push, where 7 %
  touched the title's box; since the show has graphics of its own
  ([#57](https://github.com/martonpaulo/batuque/issues/57)) the wheel sits smaller beside the
  readout and keeps the same push. The halo is none under the wheel's face, brightest on the scale, and at
  its strongest it adds about 0.07 of relative luminance over the night, under the 0.1 of a flash. The strokes come from the timeline, not from
  the sound, so the wheel depends on the position only and the video export matches.
- The rays are drawn only in the band of the wheel, between the title and the readout: one thrown up
  or down ran through both ([#77](https://github.com/martonpaulo/batuque/issues/77)).

## Graphics

Graphics of its own ([#57](https://github.com/martonpaulo/batuque/issues/57),
[`bregafunk-graphics.js`](../../src/rhythms/bregafunk-graphics.js)), in the stage's main square,
with the wheel smaller beside the readout. They are drawn as a producer's pattern view: every part
shares one time axis, the bar's 16 sixteenths, with a line at each beat and one play line. Every
row carries its instrument's name, so the two groups have no label of their own.

- **Grade.** A piano roll over a step grid.
  - The piano roll shows the flute's theme: one row a semitone, from where the lowest slide starts
    (sol sustenido) up to mi, with a small keyboard on its left. Each note is a block as long as it
    is held; a note the flute slides into starts with a short ramp from two semitones under it, as
    long as the slide lasts (45 ms); a rolled note of the Parada is two half blocks. The block that
    sounds is lit, with a light outline, and its key takes the flute's colour and the same outline;
    a ramp is as faint as a line at rest until its note sounds.
  - The step grid shows the beat: one row for the bumbo, the lata, the palma and the chimbal, with
    the instrument's name and its colour on the left, and one cell a sixteenth, each with an
    outline, the beats in two shades as a drum machine's pads are, with the roll's beat lines
    carried down between the cells. A stroke fills its cell, stronger for a louder stroke. An
    open chimbal takes two cells, as it rings; a doubled one is two half cells. A struck cell
    lights at its stroke and fades over two sixteenths.
- **Grave.** The pitch of the grave over the bar, one row a semitone from lá to mi, with the same
  keyboard. Each note is a line at its pitch for its length. A slide is drawn where the synthesizer
  slides: it starts 30 % into the note and takes half of it (`GRAVE_GLIDE`). A faint line marks each
  pitch the grave plays in the show. The note that sounds is thicker, a dot rides it at the play
  position, and its key takes the grave's colour.
- A bar where a part rests keeps its empty rows, so each entry of the form shows: the Tema has no
  struck cell, the Batida no block, and the curve is empty until the Grave.
- A muted flute, drum or grave shows its part dimmed and lights nothing.
- Two passes of an independent interface audit found eight points in the first layout and six in
  the second; all were fixed. The play line is wider and brighter than a beat's line. A stroke
  that rings over two cells hides the empty cells under it, so it reads as one stroke. The lines
  that carry meaning at rest (an empty cell's outline, a beat's line, a black key's outline, the
  grave's pitch lines) read at 3:1 or more on the ground. Every part stays 45 units or less from
  the square's middle, clear of the background's rings, which are born about 47 units out. A
  resting white key is fainter than a lit one. The grave is named beside its keyboard, as the
  flute is, in place of two centred labels that differed by one letter («grade», «grave»).
- The motion lab reads at most 2 flashes a second on the stage with the graphics drawn, and no part
  of a 10° field over the limit.
- The notes come from the engine's timeline through two readers of the package (`fluteNote`,
  `graveNote`), and every light from the show position, so the video export matches playback. The
  ranges are read from the package's own riffs.
- The keyboard stab and the horns have no part here: they stay on the wheel and the lanes.

## Widgets

- Wheel: shapes of the lata over the bumbo.
- Lanes: the voices each scene is about, as in maracatu.
- Readout per scene: the tempo, mode and hook for the tema; the entering part for bumbo, palma,
  grave and teclado; sixteenth rows for the lata, the tamborzão contrast (Rio 3 3 4 3 3 against
  Recife 3 + 3 + 2 eighths) and the passinho; the three registers in the batida; counts on the
  quebra, pancadão and final.
- Not used: the percussion score and the sound waves. The beat is programmed on a grid, and the wheel
  and the sixteenth rows already show it; the swing table, since there is no swing.

## Copy

Brazilian Portuguese, with the producers' and the sources' terms: bumbo, lata, palma, chimbal,
grave, glissando, tamborzão, quebra, pancadão, passinho, naipe de metais.

## Engine hooks this rhythm added

Each is optional, and maracatu, which uses none, is unchanged:

- `sounds.synth`: name → render(sampleRate); the sample bank renders these instead of fetching.
- `voices[voice].pitched`: a melodic voice keeps its tuning, without the per-hit pitch jitter.
- `background.create()`: a rhythm draws its own background layer in place of the kaleidoscope.
- `wheelMotion(position, recent)`: the wheel leans with the pulse.
- `wheelPulse`: `{ voices: { voice: weight }, scale, glow, color, decay }`, the strokes that push
  the wheel larger and light its halo ([#86](https://github.com/martonpaulo/batuque/issues/86)).

## Round two: a first reading of the references

A reading made on 2026-11-17 from thirty-second previews, before the full recordings are in the lab
([#48](https://github.com/martonpaulo/baque-virado/issues/48)). All four references were read: «Viciou na Flauta» (two releases), «Tuf Tuf Pof Pof» (MC Reino),
«Dally» (Shevchenko e Elloco) and «Cafajeste» (MC Cego Abusado). Nothing here is built. The method is in
[`../research/round-two.md`](../research/round-two.md).

What the four share, by how far the measurement can be trusted:

| Trait              | Evidence                                                                                                                                                                                                                                                                          | Trust  |
| :----------------- | :-------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | :----- |
| Two tempos         | 171 BPM felt in «Viciou na Flauta», «Dally» and «Cafajeste»; 150 in «Tuf Tuf Pof Pof» and the second release of «Viciou na Flauta»                                                                                                                                                | High   |
| The drums stop     | In all four the drum stem falls by 15 to 60 dB for one to four bars, about every eight bars, and comes back whole; the bass is absent for whole stretches and enters as an event                                                                                                  | High   |
| Riffs of few notes | Three of the four sit on a minor triad (A with B flat and D in «Viciou na Flauta»; C sharp, E and G sharp in «Tuf Tuf Pof Pof»; B flat, D flat and F in «Dally»), three pitch classes holding 90 % or more of the time. «Cafajeste» uses five (A, C, E, D, G: A minor pentatonic) | High   |
| Minor keys         | A minor twice, C sharp minor, B flat minor                                                                                                                                                                                                                                        | High   |
| A short, low grave | Bass notes of 1.3 to 2.8 sixteenths, from E1 to B2: plucked, not held                                                                                                                                                                                                             | Medium |
| Few hits a bar     | «Tuf Tuf Pof Pof» folds to three strong strokes a bar and three soft ones                                                                                                                                                                                                         | Medium |
| The cell           | Bumbo on 1 and 9, lata on 7 and 13 with a pick-up on 15: clean in «Tuf Tuf Pof Pof», close in «Cafajeste», and what the first round read in «Viciou na Flauta»                                                                                                                    | Medium |

What the reading could not do: the bar fold came out smeared for three of the four excerpts (the
bar line was not found reliably in thirty seconds that start mid-song), so the cell rests on one
clean excerpt, a close one and the first round; and the length of a riff before it repeats did not measure. Both
need the full recordings.

The elements the show exalts (the owner accepted them on 2026-11-17, with the tempo of 171 BPM):

1. **The beat as the hook**: bumbo and lata, few strokes, hard.
2. **The grave**: short, tuned, following the bumbo.
3. **A riff of three notes**, two bars long, repeated: the eight-bar tune of the first round is the
   wrong shape for the genre.
4. **The stop and the drop**: the drums vanish for a bar or two and come back whole.
5. **Space**: what is left out.

The form, accepted the same day, about 1:30, with a 30-second cut that loops: the riff alone for two bars; the beat
drops; riff and beat; a stop; the grave enters; a longer stop with a rise; the drop with everything;
a last stop and the end on the riff.

### The full recordings (2026-11-17)

The owner fetched the whole of each reference; the lab read all four from start to end (bars from
the tracked beats, each bar folded on its own, the drums stem in four bands). The audio is kept by
the owner and is in no repository; its list is in `cloud/refs-full/references-audio-README.md`, which Git ignores.

| Recording                 | Length         | Tempo felt | Bumbo (low band)    | Lata and snare band | Drum stops                        |
| :------------------------ | :------------- | :--------- | :------------------ | :------------------ | :-------------------------------- |
| «Dally»                   | 2:25, 110 bars | 171        | 1 and 9             | 5, 7 and 13         | 9, the full beat first at 0:31    |
| «Cafajeste»               | 2:56, 110 bars | 171        | 1 and 9, soft on 13 | 7 and 13            | 15, the full beat first near 0:20 |
| «Tuf Tuf Pof Pof» (remix) | 2:42, 106 bars | 150        | 1 and 9, soft on 12 | 5, 13 and 15        | 12, the full beat first at 0:38   |
| «Viciou na Flauta»        | 2:22           | not read   | not read            | not read            | 2 found                           |

What the whole recordings add to the first reading:

- **The cell is confirmed.** In three full recordings the bumbo is on 1 and 9 and the lata on 13;
  the lata's other stroke is on 7 («Dally», «Cafajeste») or 5 («Dally», «Tuf Tuf Pof Pof»), with a
  pick-up on 15 in the remix. Trust is now high.
- **The beat does not open the track.** Each recording runs 20 to 40 seconds on the riff, the voice
  and teasing strokes before the first full beat. The previews, cut from the middle, hid this.
- **Stops are the form.** Nine to fifteen stops in about 110 bars, most of one to three bars, most
  often eight bars apart (then four, then sixteen). «Cafajeste» repeats one order of stops twice,
  44 bars apart: a verse and chorus cycle.
- **The grave plays the riff's notes.** In «Dally» and «Tuf Tuf Pof Pof» the bass and the melodic
  stem hold the same three pitch classes (91 to 95 % of the time): the grave is the riff an octave
  or two down, in short notes (1.1 to 2.1 sixteenths), four to nine a bar, not one note under each
  bumbo.
- **Not read:** «Viciou na Flauta». The beat tracker took it at 158 BPM with bars of 2.0 s, where
  its preview read 171, so its fold is smeared; it needs the bar line set by hand or another
  tracker. And the riff's length before it repeats still does not measure in any of the four.

What this changes in the accepted plan: the grave follows the riff, not only the bumbo; and the
form may tease for a few bars before the first drop, as the references do, while still opening on
the hook ([`../research/round-two.md`](../research/round-two.md), «What is still missing»). The owner
approved both on 2026-11-17 (D39): the grave plays the riff's notes, and four to eight bars tease
before the first drop, no longer, because the show has no voice to hold a listener.

### The pulse periods and the show (2026-11-28)

Read with `lab/sections.py pulse` and `map`
([`lab/reference-pulse.txt`](../../lab/reference-pulse.txt),
[`lab/show-sections.txt`](../../lab/show-sections.txt)), with no stems.

- **«Viciou na Flauta» is read now.** Its onsets repeat at a beat of 366 ms: 164 BPM, between the
  158 the beat tracker took and the 171 of its preview. «Dally» and «Cafajeste» repeat at 354 ms
  (170 BPM) and «Tuf Tuf Pof Pof» at 401 ms (150), as the first reading had them. The accepted
  171 BPM stands: three of the four sit at 164 to 170.
- **The beat does not open the track**, by the level too: «Dally» and «Cafajeste» hold their body
  level only from 27 and 24 seconds.
- **The show as it is**, rendered through the page: it holds its body level from 15.5 s, because
  its parts enter one at a time; it is 3 dB over the references under 250 Hz and 4 to 7 dB short
  from 500 Hz to 4 kHz, where the riff is. The first round measured the same from the stems: the
  flute about 13 dB under the bumbo.

### The pulse a listener counts (2026-11-28)

The owner heard the show, then the rewrite, and said that neither moves at the speed bregafunk has
([#75](https://github.com/martonpaulo/batuque/issues/75)). Two causes were possible: the show plays
the genre's cell at half its speed, or its grid is right and nothing in it marks the fast pulse.

[`lab/cell.py`](../../lab/cell.py) measures both with no beat tracker and no bar line, so the answer
does not depend on a tracker's choice of bar. The beat T is the strongest period the onsets of all
bands repeat at between 0.30 and 0.46 s. A band's number says how strongly its onsets repeat at a
period, from 0 to 1: a band that repeats at T strikes on every beat. The low band is the bumbo and
the grave (30 to 130 Hz); the mid band is the lata, the snare and the clap (300 Hz to 3 kHz). The
middle 60 % of each recording is read.

```sh
lab/.data/venv/bin/python lab/cell.py lab/.data/refs-full/bregafunk/*.webm   # the four references
node lab/render.mjs out/bregafunk.wav bregafunk                             # the show, through the page
lab/.data/venv/bin/python lab/cell.py out/bregafunk.wav
lab/.data/venv/bin/python lab/sections.py pulse out/bregafunk.wav           # a second reading, of the full band
```

| Recording                                 | Beat T                | One 3 + 3 + 2 cell, 4T | Low band, strokes a minute | Low band repeats at T | at 2T | Mid band repeats at T | at 4T | All bands at 4T |
| :---------------------------------------- | :-------------------- | :--------------------- | :------------------------- | :-------------------- | :---- | :-------------------- | :---- | :-------------- |
| «Viciou na Flauta»                        | 363 ms (165 a minute) | 1451 ms                | 273                        | 0.57                  | 0.51  | 0.60                  | 0.59  | 0.54            |
| «Tuf Tuf Pof Pof»                         | 398 ms (151)          | 1591 ms                | 318                        | 0.27                  | 0.43  | 0.52                  | 0.50  | 0.52            |
| «Dally»                                   | 351 ms (171)          | 1405 ms                | 397                        | 0.49                  | 0.50  | 0.47                  | 0.47  | 0.44            |
| «Cafajeste»                               | 351 ms (171)          | 1405 ms                | 284                        | 0.21                  | 0.49  | 0.60                  | 0.61  | 0.61            |
| The show on `main`, 170 BPM               | 351 ms (171)          | 1405 ms                | 323                        | 0.00                  | 0.51  | 0.24                  | 0.80  | 0.76            |
| The rewrite, `wip/bregafunk` at `1a6d2e7` | 351 ms (171)          | 1405 ms                | 282                        | 0.05                  | 0.12  | 0.22                  | 0.81  | 0.77            |

One onset frame is 12 ms, so the show's 353 ms beat reads as 351.

What the numbers say:

- **The grid is right.** The show's beat is the beat of «Dally» and «Cafajeste», and its bar of 16
  steps is four of those beats, 1.41 s. One 3 + 3 + 2 takes four beats in the references and in the
  show. Nothing plays in half time: the first cause is ruled out
  ([`../answered-suspicions.md`](../answered-suspicions.md)).
- **The low drum is as in the references.** Their low band repeats at 2T (0.43 to 0.51), a stroke
  every second beat, and so does the show's (0.51), with as many strokes a minute (273 to 397; the
  show 323). The bumbo on 1 and 9 stands.
- **The references strike on every beat in the mid band, and the show does not.** Their mid band
  repeats at T as strongly as at the bar (0.47 to 0.60). The show's reads 0.24 at T and 0.80 at the
  bar. With the bumbo on 1 and 9, the palma on 9 and nothing on 5 and 13, the show's only regular
  pulse is every second beat: 85 a minute, a clap on every second bumbo, which is a slow dance
  beat. This is what feels slow.
- **The show repeats its bar too exactly**: 0.76 over all bands, where the references read 0.44 to
  0.61. Their voice and their fills change each bar.
- `lab/sections.py pulse` reads the same from the full band: in the show's render the beat, 354 ms,
  repeats at 0.34 and the bar, 1411 ms, at 0.87; «Cafajeste» has 0.59 and 0.60
  ([`lab/reference-pulse.txt`](../../lab/reference-pulse.txt)).

What follows: `main` keeps its script until the rewrite replaces it whole. On `wip/bregafunk` the
palma strikes on every beat, strong on 5 and 13 and soft with the bumbo on 1 and 9, and the owner
hears that render before it lands. How exactly the bar repeats is the rewrite's form and riff
([#47](https://github.com/martonpaulo/batuque/issues/47)).

### The rewrite (2026-11-28, branch `wip/bregafunk`)

Written from the accepted elements and form above; it is heard by the owner before it reaches
`main`. What the script is now (`src/rhythms/bregafunk.js`):

- **171 BPM**, 64 bars, 1:30.
- **The riff**: three notes (lá, mi, si bemol: A Phrygian's tonic, fifth and flat second), two bars
  long, on the flute. Its second bar leaves its last beat empty, where the lata and, on the drop,
  the horns answer. The eight-bar tune of the first round is gone; the drop keeps one stuttered bar.
- **The grave** plays the riff's notes two octaves down: five or six notes a bar, each one or two
  sixteenths, with the bumbo on 1 and 9, and its last note slides back to the tonic.
- **The palma** strikes on every beat, strong on 5 and 13 and soft with the bumbo on 1 and 9
  ([#75](https://github.com/martonpaulo/batuque/issues/75)). The owner heard this rewrite with one
  palma a bar, on 9, and said it still felt slow. Measured with the lab's `cell.py` (on `main`,
  «The pulse a listener counts» of this document there): the references' mid band repeats at the
  beat at 0.47 to 0.60, and the rewrite's read 0.22, so its only regular pulse was every second
  beat. With the palma on every beat the render reads 0.57, and `lab/sections.py pulse` finds the
  beat, 348 ms, at 0.60. The stops, the breath and the tease keep their one palma. How exactly the
  bar repeats is unchanged (0.84 over all bands; the references read 0.44 to 0.61): that is the
  form's and the riff's to vary.
- **The half beat** ([#75](https://github.com/martonpaulo/batuque/issues/75), second pass). The
  owner heard the palma on every beat and said the show is better and still slow. The tempo is at the
  top of the references (151 to 171 beats a minute). What they have and the rewrite lacked: three of
  the four repeat at half the beat too (0.30 to 0.44 over all bands; the rewrite read 0.09), and they
  strike the mid band 295 to 390 times a minute (the rewrite: 220). So the chimbal's four strokes
  stand on the half beats between two beats (3, 7, 11 and 15) at a level that is heard as a pulse,
  and a soft palma stands on 3, 11 and 15, where the lata is not. Every eighth of a plain bar has a
  stroke, and no sixteenth is added. The render reads 0.43 at half the beat over all bands, 318
  strokes a minute in the mid band (0.47 at half the beat there), and `lab/sections.py pulse` finds
  174 ms as its first period, at 0.53, as in two of the references. The owner hears it beside the
  same render at 180 beats a minute, a tempo over every reference, which only he can choose.
- **The harmony** is the riff's: the stab is the tonic's root, fifth and octave in the first bar and
  the flat second's bare octave in the second. No chord adds a fourth note to the riff's three but
  the horns' third.
- **The form**, nine scenes, each entered as it declares (`leadIn`):

  | Scene         | Bars | What plays                                                                 | How it is entered            |
  | :------------ | :--- | :------------------------------------------------------------------------- | :--------------------------- |
  | Tema          | 4    | the riff alone twice, then teased by a palma and the lata                  | the show's first bar         |
  | Batida        | 4    | the beat whole, without the riff                                           | a pick-up: lata and bumbo    |
  | Tema e batida | 8    | riff and beat; its last bar is a stop                                      | the beat's fill              |
  | Grave         | 8    | the grave enters under riff and beat                                       | the drums drop out for a bar |
  | Parada        | 4    | no bumbo, no grave: palmas, the stab, the rise, a stutter, one silent beat | the beat's fill              |
  | Pancadão      | 16   | everything, with the horns; a stop in its eighth and its last bar          | the silent beat              |
  | Respiro       | 4    | the riff and the grave, with one palma a bar                               | the drums drop out           |
  | Passinho      | 12   | everything, the bumbo doubled; its last bar is a stop                      | a pick-up: lata and bumbo    |
  | Final         | 4    | the riff alone, then everyone on 1                                         | the drums drop out           |

- **Left out**: the Rio tamborzão scene and the one-instrument-at-a-time opening. The tamborzão's
  voice, takes and pattern are still in the package, unused, until the owner approves the form.
- **Not done on this branch**: the show's own graphics, which came later
  ([#57](https://github.com/martonpaulo/batuque/issues/57), [Graphics](#graphics)), and the mix: the first round measured
  the flute about 13 dB under the bumbo, and no level was changed here.
