# Manguebeat

The manguebeat show: `/manguebeat`, package [`src/rhythms/manguebeat.js`](../../src/rhythms/manguebeat.js)
with its background [`src/rhythms/manguebeat-background.js`](../../src/rhythms/manguebeat-background.js).
The spec is [`expansion-decisions.md`](../research/expansion-decisions.md), the `mangue` script of
[`scripts.html`](../sketches/scripts.html) and the `mangue` background of
[`backgrounds.html`](../sketches/backgrounds.html). This page records each choice the build made and
why ([#24](https://github.com/martonpaulo/baque-virado/issues/24)). On 2026-11-17 the music and the
mix were rewritten against the owner's reference recordings, measured: see
[Measured against the references](#measured-against-the-references). The riff and the form are round
two's ([#93](https://github.com/martonpaulo/batuque/issues/93)): see [What round two built](#what-round-two-built).

## Contents

- [References](#references)
- [Music](#music)
- [Sound](#sound)
- [Measured against the references](#measured-against-the-references)
- [Visuals](#visuals)
- [Widgets per scene](#widgets-per-scene)
- [Round two: a first reading of the references](#round-two-a-first-reading-of-the-references)
- [Open points](#open-points)

## References

The owner named four recordings, all by Nação Zumbi; no other recording decides anything here.

- «Coco Dub (Afrociberdelia)», Chico Science & Nação Zumbi: the main reference, a dub of a coco.
- «Meu Maracatu Pesa uma Tonelada», «Defeito Perfeito» and «Cicatriz», Nação Zumbi: the later,
  heavier band, with loud alfaias and thick distorted guitars in a full rock mix.

The show takes the groove, the instruments, the density, the balance and the mood from them, and
no melody or riff: every line is original. The target is heavy mangue rock with the dub of the
main reference.

## Music

- **Feeling.** Anger and weight, in a minor key
  ([`expansion-decisions.md`](../research/expansion-decisions.md), Feelings per show).
- **Tempo and metre.** 105 BPM for the whole show, counted on the quarter note: the top of the
  range of [`pernambuco-rhythms-feeling.md`](../research/pernambuco-rhythms-feeling.md), § 4
  («Tempo is about 90 to 105 BPM»), and the nearest to the main reference, which a beat tracker
  reads at 107 («Meu Maracatu Pesa uma Tonelada» also reads near 107). It was 100. 4/4 on a
  16-step wheel, one bar per turn: 2.29 s per turn. 49 bars, 1:52.
- **The hook.** One riff of two bars, played by the bass and the guitar in unison, an octave apart, over
  one key centre, E minor. The first bar asks and ends up on the seventh, D; the second answers,
  comes home to E and leaves its last three sixteenths empty. In that hole the drums play a pick-up
  and, in the loudest round, the clean guitar answers. Every accent is a stroke of the cell, so the
  whole band says one rhythm. The guitar plays power chords by their root, with muted chugs between.

  | Sixteenth | 1   | 4   | 7   | 9   | 12  | 15       |
  | :-------- | :-- | :-- | :-- | :-- | :-- | :------- |
  | Bar 1     | E   | E   | A   | G   | E   | D, above |
  | Bar 2     | E   | G   | A   | G   | E   | silence  |

  It is original: written from the approved elements, with no phrase taken from a reference. The guitar
  states it eleven times at its own pitch and the bass thirteen (`tests/manguebeat.test.js` pins the notes
  and each bar where it starts).
- **One track, not a roll call.** The drum section opens alone for four bars, which the owner approved
  with the form; from bar 5 the band is whole, and each scene brings one characteristic of the rhythm
  forward, not one instrument entering alone. The other parts drop back (a scene's `gain`: 1.2 for its
  subject, 0.8 for the rest, and 1.15 for every voice in the loudest round), thin out or stop for a few bars.
- **Scenes.** Eleven. Each is led into by the bar before it (`leadIn`), so none arrives cold on the
  bar line ([#46](https://github.com/martonpaulo/batuque/issues/46)):

  | Scene          | Bars | Entered by            | What it brings forward           | How the band does it                                                                |
  | :------------- | :--- | :-------------------- | :------------------------------- | :---------------------------------------------------------------------------------- |
  | Abertura       | 4    |                       | the drum section                 | alfaias, caixa and ganzá alone, over the record's noise                             |
  | Riff           | 4    | a fill                | the hook                         | the bass and the guitar come in, and the band is whole                              |
  | Célula         | 4    | a fill                | the cell, 3 + 3 + 2 twice a bar  | both alfaia hands and the caixa hit it together, in front                           |
  | Caixa          | 4    | a fill                | the ghost notes                  | the caixa in front, the answer hand and the guitar back                             |
  | Baixo          | 4    | a fill                | the bass under the alfaia        | the guitar stops; the bass plays the riff with its octave between                   |
  | Guitarra       | 4    | a fill                | the guitar on the cell's accents | the guitar in front; the last bar asks again and nobody answers                     |
  | Dub            | 4    | the echo ringing over | the drop and the echo            | bass, one stroke a bar, throws; the clean guitar ends on the riff, thin             |
  | Retorno        | 4    | the hand's pick-up    | the way back from the drop       | one layer a bar: the alfaias with the bass's riff, the caixa, the ganzá, the guitar |
  | Parte B        | 4    | a fill                | the second part                  | the riff a fourth up, and a turn on B back to E                                     |
  | Banda completa | 8    | a fill                | everything, the loudest round    | the riff four times, the clean guitar answering in its hole                         |
  | Final          | 5    | a fill                | the drums' last word             | one stroke for all, two bars of drums alone, their last stroke, its echo            |

- **The cell.** The drums of the main reference were separated and folded on the sixteenth grid:
  the low, middle and high bands are all strong on sixteenths 1, 4 and 7 of each half bar, with a
  pick-up on 8, and weak on beat 2. That is the coco's cell, 3 + 3 + 2, twice a bar, played by the
  whole drum section, with no backbeat. The show's first version had 3 + 3 + 4 + 3 + 3 for the
  alfaia and a backbeat on beats 2 and 4: the reference disagrees, and the reference wins.
- **Alfaias.** The main hand plays the cell (sixteenths 1, 4, 7, 9, 12, 15), heavy. In Célula
  the answer hand plays it too, in unison; elsewhere it plays the pick-ups before beats 3 and 1
  (sixteenths 8 and 16) and soft strokes between, answers the riff in its hole in every second bar,
  and fills at the end of each four-bar phrase.
- **Caixa.** The same cell, its loudest strokes the syncopated ones (sixteenths 7 and 15), never
  the first beat, with ghost notes around them, two alternating bars and a fill that closes each
  phrase. In Célula it leaves the ghost notes out. The studio adds ghosts that come and go.
- **Ganzá.** Every sixteenth, the accents on the cell (it was the third sixteenth of each beat).
- **Bass.** The riff, short notes and rests. Alone under the drums, in Baixo, it adds its octave between
  the accents and runs home through the hole, a note on each stroke of the main hand.
- **Second part.** The riff a fourth up: A, A, D, C, A, and its seventh, G, an octave down, where the
  recorded chords are. Its last bar turns on B, the fifth, back to E. The guitar chugs between D, C and B:
  the three share their recordings, and no recording sounds twice running.
- **Second guitar.** Clean, in the echo. It leads in the Dub, and in Banda completa it answers in the
  riff's hole: once down (B, A, G) to E, once up (E, G, A) to B, each landing on the next first beat.
- **Dub.** The band stops. One stroke of the alfaia a bar, thrown into the echo, which repeats it
  every three sixteenths, so its first three strokes are the cell's; a bass line with long notes; a
  caixa throw in every bar; the clean guitar's phrases. The bass drops out in the last bar, where
  the answer hand picks the band up.
  It is entered over the echo ([#79](https://github.com/martonpaulo/batuque/issues/79)): the
  Guitarra scene's last bar, the riff's question, throws its two loudest caixa strokes and its guitar chords into the
  echo, whose repeats cross the bar line (`leadIn: 'ringOver'`). In the Dub the bass holds its
  notes longer, the caixa throws one accent in every bar, and the clean guitar answers in the
  second bar, which was empty. Read as the reference's drop was (the level of 250 ms windows in
  the 5 s after the line, against the 4 s that end 1 s before it, 2026-11-29): the deepest window
  was 29.5 dB under the body and is 10.1 dB under it; «Coco Dub» reads 7.6 dB. The deepest 50 ms
  window was 36.4 dB under and is 16.4 dB; the reference reads 13.8 dB. Over 2.5 kHz the Dub is
  still 8 to 24 dB under its body in most windows, where the reference stays 2 to 7 dB under:
  the ganzá stops with the band, as the script wants.
  Its first two bars are as the owner accepted them. In the last two the clean guitar plays the riff's
  rhythm in the echo, so the hook is heard far away before the band brings it back.
- **Echo.** A dotted eighth: three sixteenths, 429 ms at 105 BPM. It is a real delay in the studio
  (feedback 0.55, each repeat darker and thinner, a little to the left, into the room), fed by
  throws: single strokes sent into it (the last bar before the Dub, the alfaia and the caixa in it, the
  clean guitar's accents in the loudest round, the drums' last stroke). The clean guitar always
  feeds it. The parts still write each repeat as a mark, softer each time, inside its own scene,
  so the wheel and the lanes show the echo as smaller dots; the marks make no sound of their own.
- **Final.** One stroke for all, the guitars and the bass held; two bars of the drum section alone, the
  second a fill; then one stroke of the alfaias and the caixa into the echo, seven repeats, and silence.

## Sound

Every voice plays through the studio ([`studio.md`](studio.md)): round robin with no immediate
repeat, velocity layers, a 1/f timing drift led by the main hand, a phrase swell over four bars
and a small room (`sala-pequena`). Sources are in [`CREDITS.md`](../../CREDITS.md).

| Voice          | Takes                                                                                                                                  | Source                            |
| :------------- | :------------------------------------------------------------------------------------------------------------------------------------- | :-------------------------------- |
| alfaia         | per hand, five layers: the repository's deep, click, body and short strokes and an alfaia hit of the zabumba group, tuned down         | the repository                    |
| caixa          | the recorded `caixa` group, all five layers, two takes each, double-tracked                                                            | VSCO 2 CE, VCSL                   |
| ganzá          | small shaker, two forward and two back strokes; the repository's rice ganzá                                                            | VCSL, the repository              |
| baixo          | the recorded `baixo` group: the seven notes of the lines and a fingered low E                                                          | the repository (Freesound)        |
| guitarra       | distorted power chords: three E5 takes, G5, D5, C5 palm-muted; E5 and G5 held, also cut short as stabs; double-tracked, left and right | Freesound, `cloud/sound-library/` |
| guitarra (eco) | the clean Stratocaster notes the brega played first, through a drive, a chorus and the echo                                            | Freesound                         |
| sampler        | a worn record's noise, two takes of 1.2 s, twice a bar                                                                                 | synthesized, seeded               |

- **Balance.** The drums lead, the bass sits under them, the guitars are wide: the measured balance
  of the references. The first version was the reverse: the bass was the loudest thing, the
  top end was 5 to 9 dB short from 1 kHz up, and the mix was almost mono. Round two found the
  alfaias 8 dB over every other voice, which hid the riff and the caixa: they came down about 5 dB,
  and the guitar and the caixa up 4 and 3. They are still the loudest voice.
- **Alfaias.** Tuned down three semitones (the main hand) and about two (the answer), because the
  references' drums carry their weight an octave band under the repository's recordings; a peak at
  3.5 kHz brings out the stick. The answer hand sits to the right. The wall: each hand is played by
  two drums (`double`), two different takes 12 ms apart on the two sides.
- **Caixa.** Louder and brighter (its low-pass opens to 19 kHz, a shelf above 5 kHz, less box at
  480 Hz), a soft drive, and two takes a few milliseconds apart.
- **Bass.** About 5 dB lower than before against the drums, round (low-pass at 3.2 kHz for the
  loudest note), with a soft drive, a shelf under 70 Hz for the weight and a peak at 800 Hz so the
  line reads on a small speaker.
- **Guitars.** The power chords play twice, two different takes, 11 ms and 7 cents apart, hard
  left and right, through a drive. A chord borrows a recorded one at most two semitones away; its
  double, or the same chord played twice running, at most three (`tests/manguebeat.test.js`). The
  riffs use the chords the takes can vary (E5, G5 and A5 freely; D5 and C5 only between other
  chords), so no chord repeats the same pair of recordings at once. The clean guitar's low-pass
  follows its velocity, as a wah pedal opens.
- **Bus.** A shelf of +5 dB under 60 Hz, −1 dB around 600 Hz and +1 dB above 2 kHz, set by
  the measured difference to the references.
- Timing templates (ms per sixteenth of the beat): the alfaias, the bass and the guitars share
  2, −5, −9, −8 (the off-beats a little early, milder than the maracatu's measured alfaias); the
  ganzá 0, 2, −6, −5; the caixa 0, 2, −2, 0. The sampler stays on the grid.
- The sampler has no instrument to record (the research says it must be synthesized): crackle,
  hiss, a slow wow and a low rumble from a seeded noise source, the same bytes on every run.
- A phone downloads every default take and the room: 52 files and the room, about 493 KB. The limit
  is 520 KB (`tests/manguebeat.test.js`), set by the agent, to confirm with the owner. The second
  guitar's nine takes added 82 KB; the four echo returns are no longer downloaded.

## Measured against the references

These are the first round's numbers, kept as its record; round two's are under
[What round two built](#what-round-two-built).

Measured with the sound lab of 2026-11-17 (Demucs stems, CLAP embeddings, long-term spectrum), on
the full band (bars 37 to 48: Parte B and Banda completa) and on the whole show's loudest windows.
«References» is the mean of the four recordings' instrumental stems; the CLAP row gives each
recording's similarity to the centre of the four. «Before» is the first version, at 100 BPM, with
the parts entering one at a time.

| Measure                                    | Before               | Full band now           | Whole show now       | References             |
| :----------------------------------------- | :------------------- | :---------------------- | :------------------- | :--------------------- |
| CLAP similarity to the references' centre  | 0.74 to 0.78         | 0.86                    | 0.85                 | 0.84, 0.94, 0.93, 0.91 |
| «Real band or MIDI file» probe             | 0.77 to 0.93         | 1.00                    | 1.00                 | 0.96 to 1.00           |
| Drums, bass, other (Demucs, dB of the sum) | −5.3, −2.0, −11.1    | −1.6, −7.9, −8.3        | not separated        | −2.2, −7.6, −9.5       |
| Side against mid (stereo width), dB        | −20.5                | −11.0                   | −12.1                | −9.2 (main one: −10.8) |
| Onsets a second                            | 4.7                  | 6.3                     | 6.6                  | 6.6                    |
| Crest factor, dB                           | 11.0                 | 11.8                    | 11.3                 | 12.3                   |
| Spectrum, worst band from 60 Hz to 8 kHz   | −7.2 dB (4 to 8 kHz) | +2.8 dB (250 to 500 Hz) | −3.0 dB (2 to 4 kHz) | 0                      |
| Spectrum, 20 to 60 Hz                      | −7.3 dB              | −0.1 dB                 | −0.7 dB              | 0                      |

- The drum grid of the full band, folded as the reference's was (low band, eight sixteenths of a
  half bar): 0.93, 0.45, 0.26, 1.00, 0.32, 0.72, 0.86, 0.43; the main reference: 1.00, 0.37, 0.23,
  0.74, 0.23, 0.36, 0.79, 0.51. Both are the 3 + 3 + 2 cell.
- Solo renders, tagged without training (CLAP): the guitars read as «a distorted electric guitar»
  (0.76) or «a clean electric guitar with delay» (0.18), not «a synthesizer» or «a MIDI keyboard»
  (0.01); the bass as «an electric bass guitar» (0.96); the alfaias as «large bass drums played
  with sticks» (0.99); the caixa as «a marching snare drum with ghost notes» (0.98).
- The similarity goal was 0.85. The band's second part scored 0.73 without the clean guitar and
  0.85 with it, which is why that guitar answers from Conversa to the end.
- Window by window (10 s), the whole show now stays between 0.77 and 0.86 while the band plays,
  and falls to 0.72 only in the dub's drop. With the parts entering one at a time the first 40
  seconds scored 0.58 to 0.73.
- The whole show is a little darker than the full band from 500 Hz to 4 kHz (−2 to −3 dB), because
  the scenes pull the guitars back or out.
- The audio-quality model (Audiobox aesthetics, production quality) gives the full band 6.6 and
  the references 7.0 to 8.0; the first version scored 7.3 to 7.4. The drive and the record's noise
  are the likely cost; it needs the owner's ear.

What the numbers do not show: whether it grooves. No number here replaces the owner's ear.

## Visuals

- Palette from [`colour-and-visuals.md`](../research/colour-and-visuals.md), section 5, Manguebeat:
  ground `#0b0a07`, mud `#3b2f22`, rust `#b3261e`, mangrove `#4f6b3a`, the antenna's pale
  `#d9d2b8`, with iron and cable greys and the crab's orange only on accents. Material colours on
  the wheel: the main hand crab orange, the answer raw leather, the caixa iron, the ganzá mangrove,
  the bass mud, the guitar rust and its echo tide water, each lifted to 3:1 or more on the wheel's
  face and on the ground.
- The background comes out of the wheel and stays circular: a mud and mangrove field from just
  outside it; a grain of mud, concrete and rust that changes on each beat (a nod to a pixel
  collage); an iron ring thrown by each stroke of the main hand, stepping outward on each beat,
  jagged by the scene's fury, rust on the bar's first beat; cables hanging from the wheel that
  shake on the guitar; an antenna on top that grows with the sampler; the echoes as thin mangrove
  rings that step outward. The mud follows the music's energy
  ([#63](https://github.com/martonpaulo/batuque/issues/63)): the tide creeps out from the wheel as
  slow, uneven rings of mangrove green on the energy clock; the cables swing all the time, wider
  the busier the band is; and the field heaves outward in one heavy step a beat. It keeps
  the stage's [one motion for everyone](../product.md#rhythm-shows).
- **As alive as the maracatu, and psychedelic** ([#84](https://github.com/martonpaulo/batuque/issues/84)).
  The owner found the stage far less animated than the maracatu's. The measure is the share of the
  picture that moves (`node lab/motion.mjs`, a phone's window, three seconds in the middle of each
  scene): the maracatu moves in 62 % to 87 %, the manguebeat moved in 9 % to 25 %. The manguebeat
  may draw on 60 % of a phone's picture at least: nothing under the wheel (21 %) and no shape on the
  title's band or the readout's box (#87, 15 % to 19 %). So its target is 37 % in every scene, the
  maracatu's calmest scene over that area. What moves now, and what drives it:
  - **The tide** is a tunnel of thirty bent rings that come out of the wheel's edge and roll out
    past the stage's corners on the energy clock, so they run fast when the band is full and slow
    in the introduction and the end. Each ring has its own place, width and colour (mangrove, the
    tide water at night, mud and wet rust), so the colours shift as the rings travel and never make
    a regular pattern. The rings bend in five slow lobes that turn, more as the energy rises; they
    widen and show more on their way out, where the vignette darkens them.
  - **The picture's own echo.** Each frame lays the frame before over itself, a little larger and
    turned back and forth, so every iron ring, cable and grain repeats outward as a tunnel. While
    the echo repeats (each repeat of the delay, and each note of the clean guitar, which always
    plays into it), the picture grows faster and keeps more of itself, the rings bend more and each
    ring shows a second time a little further out: in the Dub, the sound's repeats are repeats of
    the picture.
  - **The vignette** at the bottom lets more of the stage through (0.7 to 0.8 of the ground, from
    0.82 to 0.95), so the tide shows under the readout and the lanes; every lane colour keeps 3:1.

  Measured after the change: 42 % to 51 %, and the change follows the energy with r = 0.96 (0.95
  before). Over whole scenes, at a phone's and at a desktop's window, no 10° field passes the flash
  limit. `tests/manguebeat.test.js` keeps a floor of 37 % over a shorter window. Since the shapes fade
  out before the title and the readout ([#115](https://github.com/martonpaulo/batuque/issues/115)),
  the first measure reads 39 % to 48 %, with r = 0.95. Every shape is
  dark: no colour of the tide is bright enough for its change to make a flash, so the picture
  changes its shapes, not its brightness.
- Under the wheel the field is clear: every gradient stop under the wheel keeps the wheel colours at
  3:1 and every shape is born outside it (`tests/manguebeat.test.js`).
- Flash safety: the one bright emission is a pale ring of light on the guitar's first chord of a
  bar, in the scenes with `flash`: at most one a bar (2.29 s), far under 3 a second; the test draws
  the whole show at 30 frames a second and counts them. It starts outside the wheel. No red passes
  R/(R+G+B) 0.8.
- **Graphics of its own** ([#56](https://github.com/martonpaulo/batuque/issues/56),
  [`manguebeat-graphics.js`](../../src/rhythms/manguebeat-graphics.js)), in the stage's main square,
  with the wheel smaller beside the readout:
  - **Tablatura do baixo.** The neck of the bass: the nut, five frets at the instrument's spacing
    and the four strings. The note that sounds lights its string and its place: a dot behind its
    fret, or a ring left of the nut for an open string. Each note sits at its lowest fret, so the
    whole show stays in the first position. Under the neck, the bar's tablature: one line a
    string, a fret number where each note starts and a line for as long as it is held; the note
    that sounds is lit. A bar where the bass rests keeps its four empty lines.
  - **Eco.** The stroke a scene throws into the echo and one circle for each repeat the scene
    marks, four or seven. Each copy has 0.55 of the level of the one before, the delay's feedback,
    and its area follows; a copy lights as it sounds, every three sixteenths, and fades over two
    repeats, in the colour of the instrument whose stroke it is, named under the row. A scene
    with no echo shows the copies at rest, and a scene's copies do not follow into the next.
  - A muted bass dims the tablature and lights nothing, and a muted instrument's
    stroke lights no copy.
  - Every label is the stage's label size as the page renders it, and nothing is drawn outside
    the main circle (`tests/page.test.js`).

## Widgets per scene

| Scene          | Widget                                                    | Why                                   |
| :------------- | :-------------------------------------------------------- | :------------------------------------ |
| Abertura       | tempo, metre, bar length, who plays, the record's noise   | the drum section alone                |
| Riff           | a roll of the riff over the bass, its question and answer | the hook, two bars                    |
| Célula         | one row of marks, the cell, the strokes counted from 1    | both hands and the caixa on 3 + 3 + 2 |
| Caixa          | the caixa's two bars, accents and ghosts                  | the caixa accents the alfaia's cell   |
| Baixo          | a roll of the bass, where it meets the alfaia, notes      | a note on each stroke of the alfaia   |
| Guitarra       | a roll of the riff over the bass, key and chords          | the guitar and the bass under it      |
| Dub            | the main hand's row with the echo's repeats, the space    | three against the beat; the band out  |
| Retorno        | the entering instrument                                   | the layers return one per bar         |
| Parte B        | a roll of the second part over the bass, its chords       | the riff a fourth up                  |
| Banda completa | a roll of the riff and the clean guitar for the 8 bars    | who answers, and where                |
| Final          | scenes, instruments, bars                                 | the totals                            |

## Round two: a first reading of the references

The manguebeat's reading, made on 2026-11-28 from the whole of the four recordings the owner named
([`references.md`](../research/references.md)), by the method of
[`round-two.md`](../research/round-two.md#how-to-read-four-references), which also says what a reading is: a
proposal; what came of it is under [What round two built](#what-round-two-built). The manguebeat's section maps are in
[`lab/reference-sections.txt`](../../lab/reference-sections.txt) and its pulse periods and level shapes in
[`lab/reference-pulse.txt`](../../lab/reference-pulse.txt). The four weigh the same
now: [References](#references) above still calls «Coco Dub» the main one, as the first round did.
«Meu Maracatu Pesa uma Tonelada» was read in the live television performance the owner's list
names.

What the four manguebeat recordings share, each trait with the trust its measurement earns:

| Trait                        | Evidence                                                                                                                                                                                                                                 | Trust  |
| :--------------------------- | :--------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | :----- |
| The weight is in the low end | In every song the two bands from 60 to 250 Hz hold the most energy, and each band above 4 kHz sits 12 dB or more under them                                                                                                              | High   |
| One riff, one key            | «Defeito Perfeito» reads F sharp minor in all seven of its sections and the live «Meu Maracatu Pesa uma Tonelada» reads E in all; «Cicatriz» is two long sections. Once the band is whole, the sections of a song stay within about 1 dB | High   |
| A thin opening               | Three of the four hold their body level only from 14, 28 and 35 seconds. The live recording opens and ends on the drums alone (a percussive share of 0.44 and 0.50, against 0.20 to 0.27 in its body)                                    | Medium |
| The tempo                    | The onsets repeat at a beat of 555 ms, 575 ms and 610 ms in three songs: 108, 104 and 98 BPM. «Cicatriz» repeats at 418 ms: 144 BPM, or 72 felt in half time                                                                             | Medium |
| Threes against the beat      | «Coco Dub» repeats at three sixteenths (412 ms) and at the half bar; «Defeito Perfeito» at six sixteenths, and its low strokes fold three sixteenths apart; the live recording splits its beat in three (192 ms of 575)                  | Medium |
| A drop                       | «Coco Dub» falls 4 dB for 18 seconds with half the onsets (3.9 a second against 6 to 7), then returns whole; «Defeito Perfeito» thins to 4.7 onsets a second for 25 seconds at the same level                                            | Low    |

The manguebeat against the literature ([`frevo-manguebeat-coco.md`](../research/frevo-manguebeat-coco.md),
[`pernambuco-rhythms-feeling.md`](../research/pernambuco-rhythms-feeling.md)):

- **Agrees.** «A thundering drum core, booming bass»: the low end leads. «Riffs, not songs: one or
  two chords»: one key through a song. The dub's space: the drop. The tempo of about 90 to 105
  BPM, which the research marks as inferred: three of the four sit at 98 to 108.
- **Not measured.** The «heavy backbeat» a source describes. The first round found none in the
  separated drums of «Coco Dub»; this reading has no stems and cannot say for the other three.

What the reading could not do:

- Tell the alfaias from the bass, or the guitar from the caixa: no stems were separated on this Mac.
- Fold the bars of «Coco Dub» and «Cicatriz»: the beat tracker read both at 143.6 BPM, which is a
  dotted value of 108 in the first and may be double the felt tempo in the second.
- Read the riffs: their notes and their length before they repeat.

Against the show of the first round, rendered through the page and read with the same tool: its tempo, 105
BPM, is inside the three songs' 98 to 108, and its onsets repeat at the same two periods as «Coco
Dub»'s (430 ms and 1144 ms against 412 and 1109). It is 3 dB over the references under 120 Hz and
5 to 7 dB short from 500 Hz to 4 kHz, where the guitars and the caixa are; its percussive share is
0.16 against 0.22 to 0.27. It is whole from its fourth second, where three references open thin.

The elements for the manguebeat show to exalt, as the owner approved them on 2026-11-28 ([#47](https://github.com/martonpaulo/batuque/issues/47)):

1. **The wall**: several alfaias and the bass as one weight, the loudest thing in the mix.
2. **One riff with an identity**: guitar and bass on one chord, two bars long, repeated until it
   is the hook.
3. **Threes against the beat**: the cell 3 + 3 + 2, played by the whole drum section together.
4. **The drop and the echo**: the band stops, one stroke is thrown into the dotted-eighth echo,
   and the band returns whole.
5. **The drums alone at the edges**: the drum section opens the piece and has the last word.

The form, approved with them, about 1:55 at 105 BPM: four bars of the drum section alone, over the record's
noise; the riff enters with the bass and the band is whole; rounds of the riff, each bringing one
thing forward (the cell, the caixa's ghost notes, the bass under the alfaia, the guitar); the drop
into the echo; the return, one layer a bar; the second part, the riff a fourth up; the whole band
with the clean guitar answering, the loudest round; one stroke for everyone, two bars of the drums
alone, and the last stroke into the echo. The four bars of drums alone are an exception to «the
band plays from the start» ([`../product.md`](../product.md), Rhythm shows), as the bregafunk's
bars of teasing are; the owner approved it with the form.

### What round two built

Built on 2026-12-26 for [#93](https://github.com/martonpaulo/batuque/issues/93), hook and form first,
the mix after:

- All five elements and the form, in 49 bars, 1:52. [Music](#music) says how each one is played.
- The riff and its answer are new; the first round's four-bar riffs, its Mãos, Conversa and Corte scenes
  and the answers of the clean guitar are gone. The Dub keeps the entry the owner accepted ([#79](https://github.com/martonpaulo/batuque/issues/79)).
- The wall is two alfaia hands of two drums each and the bass. In the mix it came down: the alfaias were 8 dB over
  every other voice, and no riff was heard over them.

Read with the same tools before and after (`node lab/render.mjs out/show.wav manguebeat`, then
`lab/sections.py map` and `pulse` and `lab/mix.py`), beside the range of the four references:

| Fact                             | Before           | After            | The four references  |
| :------------------------------- | :--------------- | :--------------- | :------------------- |
| 20 to 60 Hz                      | -8.6 dB          | -10.3 dB         | -11.9 to -9.3 dB     |
| 60 to 120 Hz                     | -2.3 dB          | -4.2 dB          | -5.9 to -4.0 dB      |
| 500 Hz to 1 kHz                  | -16.7 dB         | -13.9 dB         | -15.2 to -8.4 dB     |
| 1 to 2 kHz                       | -17.8 dB         | -14.2 dB         | -15.5 to -10.0 dB    |
| 2 to 4 kHz                       | -19.9 dB         | -14.5 dB         | -14.8 to -10.3 dB    |
| Percussive share, whole show     | 0.16             | 0.26             | 0.22 to 0.27         |
| Percussive share, by section     | 0.15, 0.15, 0.17 | 0.26, 0.19, 0.28 | 0.22 to 0.27         |
| Loudness                         | -12.1 LUFS       | -10.5 LUFS       | -19.3 to -8.0 LUFS   |
| Deepest 250 ms window of the Dub | -10.1 dB         | -8.3 dB          | -7.6 dB («Coco Dub») |

The middle section, 0.19, is the Dub and the way back. The share follows what is played
([`sound-lab.md`](../research/sound-lab.md#limits-of-the-method)); here it moved because the alfaias' long low notes
had covered the strokes of every other voice.

Left for the owner's ear: whether the riff stays in the memory, and whether the alfaias still weigh enough.

## Open points

- The cell is measured on one recording's separated drums; the bass and guitar riffs are original
  and unchecked by a player. Check them with players.
- Recordings to look for: a real alfaia section in several takes per stroke (today the layers are
  edits of few recordings, tuned down), a metal ganzá, a rock caixa, more distorted chords (D5, C5
  and B5 have one take each, which limits the riff's harmony), a wah guitar, a fuzz bass.
- The echo's repeats ring past the end of their scene; the marks on the wheel stop at it.
- The four echo-return files in `sounds/` are no longer played; they can be deleted.
- Levels are by measurement; they need the owner's ear.
