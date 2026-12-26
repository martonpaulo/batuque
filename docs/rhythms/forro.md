# Forró pé-de-serra

The forró show: `?ritmo=forro`, package [`src/rhythms/forro.js`](../../src/rhythms/forro.js). The
spec is [`expansion-decisions.md`](../research/expansion-decisions.md), the forró script of
[`scripts.html`](../sketches/scripts.html) and the forró background of
[`backgrounds.html`](../sketches/backgrounds.html). This page records each choice the build made and
why ([#21](https://github.com/martonpaulo/baque-virado/issues/21)).

## Contents

- [Music](#music)
- [Sounds](#sounds)
- [Visuals](#visuals)
- [Round two: a first reading of the references](#round-two-a-first-reading-of-the-references)

## Music

The owner's reference is «Forró no Malagueta» (Forróçacana), studio and live
([`references.md`](../research/references.md)). The show takes its tempo, groove, density, register
and balance from it, measured on the recordings; the tune is original. Where the recording and an
earlier study disagree, the recording decides and the line below says so.

- **Tempo and metre.** 100 BPM for the whole show, counted on the quarter note: the felt pulse, one
  dance step per beat. A beat tracker gives 97 BPM for the studio recording and 103 for the live
  one, and 100 sits inside the researched baião range of 85 to 110
  ([`pernambuco-rhythms-feeling.md`](../research/pernambuco-rhythms-feeling.md)). The show ran at
  120 before, the top of another source's range. 2/4 on an 8-step wheel, one bar per turn: 1.2 s
  per turn. 80 bars, 1:36.
- **Form.** Round two's, which the owner approved ([#92](https://github.com/martonpaulo/batuque/issues/92)): the band is whole from the first bar, and
  each scene brings one trait forward.

  | Scene          | Bars | What plays                                                                                   |
  | :------------- | ---: | :------------------------------------------------------------------------------------------- |
  | Abertura       |    8 | The riff twice: the sanfona with the trio, the bass and the cavaquinho                       |
  | Primeira parte |   16 | Part A twice; the rabeca and the bandolim join the repeat                                    |
  | Segunda parte  |   20 | The riff, then part B twice, everyone                                                        |
  | Jogo de fole   |    8 | No tune: the bellows shake over the trio and the bass                                        |
  | Breque         |    4 | One bar of V7, everyone on 1 and silence, and the sanfona alone on the riff's first two bars |
  | Baião          |   16 | Part A twice with everyone, over the zabumba's 3 + 3 + 2                                     |
  | Final          |    8 | The riff, its first three bars again, and the A minor chord held to the show's last step     |

  Every scene but the first declares how it is entered, the zabumba's fill or the tune's own
  pick-up, and no boundary is cold (`tests/rhythms.test.js`).
- **The riff**, the tune to sing back: four bars by the sanfona in A dorian, its accents in 3 + 3 + 2
  (mi, sol, lá; sol, mi, ré, mi; ré, fá♯, sol; fá♯, ré, mi). It sounds four times: twice in Abertura,
  at the head of Segunda parte and in Final, where the last chord is its answer.
- **Swing.** None on the grid. No forró timing study exists here, so the wheel stays straight; the
  triângulo's off-beat sixteenths sit about 10 % late in the sound only (16 % was read too, and
  moved no measure). What moves is the pattern: in every second bar the trio answers the bar before
  it. The zabumba's pressed stroke falls a sixteenth later, the bacalhau adds a ghost stroke, and the
  triângulo leaves its first opening closed. Which bar answers depends on the bar's number alone.
- **Mode and harmony.** A dorian: a minor mode with a major sixth (F sharp). The reference is in a
  minor key, and the research names dorian beside mixolydian for the baião. The second part moves
  to D mixolydian, the same seven notes heard from D, whose flat seventh is C natural: the «major
  with a flat seventh» of the research, now as a contrast inside the tune. Five chords: Am (i),
  D (IV), G (♭VII), C (♭III) and E7 (V7), which borrows G sharp for the cadence.
- **Tune.** Original, in two parts of eight bars, each ending on a cadence. Part A (Am, Am, D, D, Am,
  G, E7, Am): a run of sixteenths up to a held top note that arrives a sixteenth early, with a
  slide into it; the same shape over IV; the bellows rebounding on thirds; V7 to i. Part B (D, C,
  D, C, G, D, E7, E7): the flat seventh held on the first beat, chords in 3 + 3 + 2, and two bars
  of V7 that lead back. No bar of a part repeats another.
- **Density and register.** Measured on the reference with a transcription model: about 10 to 12
  note onsets per beat in the melodic instruments, their median pitch between F sharp 4 and B 4;
  the bass 2.5 to 3.2 notes per beat around E2. The show's tutti measures 11 notes per beat at a
  median of A4, and its bass 2.9 notes per beat at a median of D2.
- **Zabumba.** The maceta plays the baião cell (dotted eighth, sixteenth, eighth: steps 1, 4 and 5,
  the last one pressed, abafada) and a pick-up on the last sixteenth (step 8), as the reference's
  low drum does on every bar. The bacalhau plays the off-beats (3 and 7). The cell changes, as the
  research asks: 3 + 3 + 2 in the Baião scene, a fill in the last bar of each phrase, and an answer
  in every second bar (Swing).
- **Triângulo.** Every sixteenth, closed by the hand, open on the off-beat eighths but for one in four.
- **Sanfona.** Two voices of one instrument: the right hand (the tune) and the left hand, «fole»
  (bass button on the beat, chord button on the off-beat, with a second, lighter chord as the
  bellows come back). In the Jogo de fole the bellows shake on every sixteenth (the resfolego),
  with the accents in 3 + 3 + 2.
- **Bass.** It plays with the maceta (steps 1, 4, 5 and 8), leaves the root for the fifth, the
  third and the octave, and leans into the next chord a sixteenth early, often by a semitone.
- **Cavaquinho.** Down on the off-beat, up on the sixteenth after it, in two bars that alternate.
- **Rabeca and bandolim.** In part A the rabeca holds long notes under the tune and answers in its
  gaps; in part B it doubles the first four bars in unison. The bandolim plays the tune's eighth
  notes a diatonic third below.
- **Breque.** One more bar of V7, then everyone on 1 and silence to the end of the bar; the sanfona
  alone plays the riff's first two bars, and the band comes back on the Baião. The end is everyone on
  1, on the A minor chord, held to the show's last step.

## Sounds

Every instrument is recorded and played through the studio ([`studio.md`](studio.md)); sources are
in [`CREDITS.md`](../../CREDITS.md).

- **Zabumba**: open head from a concert bass drum (three dynamics, two round robins) and two alfaia
  hits. The bass drum takes sound near 62 Hz; the reference's zabumba sounds near 95 Hz and falls
  20 dB in about 50 ms, so the takes play 1.45 times faster, which brings both to it. The pressed
  note comes from muted bass drums, a stick hit, a short surdo and the dry alfaia.
- **Bacalhau**: five stick and rim clicks and the maracatu's stick.
- **Triângulo**: two triangles, open and muted, two dynamics and two round robins each.
- **Sanfona**: a Hohner button accordion, seventeen recorded notes from B2 to G5, each with its two
  reeds beating. A note plays a take recorded at most two semitones away. A held note opens with
  the bellows (50 ms), the others with a finger (6 ms); a grace note slides up a semitone into its
  note; the chord buttons are three recorded notes together; the bass buttons are the three
  recorded bass notes. The recording is strong from 500 to 1000 Hz and dull above, so its channel
  cuts 10 dB there and opens the top.
- **Rabeca**: a solo violin, spiccato for a sixteenth and arco with vibrato for longer notes.
- **Bandolim**: twelve single mandolin notes cut from longer recordings.
- **Cavaquinho**: no cavaquinho recording under CC0 was found. It strums the bandolim's single
  notes: four strings down, three coming back, spread over a few milliseconds, each string its own
  take. A ukulele strummed the same way measured closer to a toy keyboard and was dropped.
- **Baixo**: ten electric bass notes, picked and fingered.

### Mix

The balance follows the four references, each with the same weight, read on 2026-12-22 for [#92](https://github.com/martonpaulo/batuque/issues/92) with
`lab/mix.py rhythm forro` (no model). The low drum keeps its place under 120 Hz and gives up the band
above it, which is cut on the zabumba alone, the voice that filled it; the sanfona's body, from 250 Hz
to 2 kHz, is no longer cut on the whole band. The numbers are under
[What round two built](#what-round-two-built).

The first round followed one song, «Forró no Malagueta», with a source-separation model and an
audio-text model (CLAP) on a tutti scene. Its numbers, of 2026-11-17:

| Measure                                       | Before           | Now              | Reference        |
| :-------------------------------------------- | :--------------- | :--------------- | :--------------- |
| Similarity to the reference (CLAP, 0 to 1)    | 0.83             | 0.90             | 0.97 (to itself) |
| «A forró band», not «a toy keyboard» (0 to 1) | 0.74             | 0.99             | 0.99 to 1.00     |
| Drums, bass, other (dB of the total)          | −5.8, −8.4, −2.3 | −3.6, −7.7, −4.1 | −3.5, −7.1, −4.9 |

- Offline mixes of each instrument alone showed what moved the similarity: the triângulo 6 dB down
  and the bass 3 dB down, the cavaquinho 5 dB and the rabeca 4 dB up. The reference's melodic stem
  is itself heard by the model as plucked strings as much as accordion.
- The drums-bass-other row of «Now» was measured before the last balance change; the final values
  are in the change's report.

The zabumba leads the timing; the triângulo's off-beat sixteenths sit about 10 % of a sixteenth late.

## Visuals

- **Palette.** The forró palette of [`colour-and-visuals.md`](../research/colour-and-visuals.md),
  `FORRO` in [`src/theme.js`](../../src/theme.js). Each instrument takes its material colour: the
  zabumba's leather, the bacalhau's rod, the triângulo's steel, the sanfona's red body (the tune)
  and mother-of-pearl buttons (the left hand), the rabeca's varnish, the bandolim's spruce. The
  cavaquinho takes the faded teal and the bass the incoming dusk blue, as no material sets them
  apart. The sanfona's red is `#cf5649`, lighter than the research's `#c4473a`, so its
  name, written in its colour, has 4.5:1 against the forró's own ground
  ([#68](https://github.com/martonpaulo/batuque/issues/68), D48; read on the show's ground since
  [#91](https://github.com/martonpaulo/batuque/issues/91)).
- **Background.** Its own, through the engine's one `background.create()` hook, in
  [`forro-backdrop.js`](../../src/rhythms/forro-backdrop.js), circular
  and coming out of the wheel: a dusk sky from bonfire orange to night indigo, whose warm light
  shrinks toward the wheel over the show (saudade is light leaving); a sanfona bellows that opens
  and closes once per bar around the wheel; bandeirinhas thrown outward by the zabumba's low head.
  The night follows the music's energy ([#63](https://github.com/martonpaulo/batuque/issues/63)):
  the bellows open wider the busier the trio is and their pleats travel round on the energy clock,
  the warm light leans out and back with them, and sparks of the fogueira rise from the wheel all
  the time, more of them and faster as the music fills. The stage has [one motion for everyone](../product.md#rhythm-shows).
  The sky stays night inside the wheel's edge, where its step numbers sit, and the light starts just
  outside; the bellows and the flags turn outside the numbers. Measured on screenshots at 393 x 852
  and 1440 x 900, the faintest wheel mark (an off-beat number) keeps 3.97:1 against what is behind
  it, and the sanfona's red dots 4.08:1 against the face; with the light at the rim, they fell to
  1.4:1 and 2.6:1.
- **The sertão and a dance hall** ([#83](https://github.com/martonpaulo/batuque/issues/83)). The
  owner found the forró's stage still beside the maracatu's and asked for the sertão, a sala de
  reboco (a hall with rough plastered walls) and couples dancing. The measure is the share of the
  picture that moves (`node lab/motion.mjs`, a phone's window, three seconds in the middle of each
  scene): the maracatu moves in 61 % to 87 %, the forró moved in 17 % to 27 %, and its change
  followed the energy with r = 0.90. The forró keeps the night under its wheel and its graphics,
  25.5 % of a phone's stage, so its target is 45 % in every scene, the maracatu's calmest scene
  over the rest of the picture. What moves now, and what drives it:
  - **The heat of the sertão**: slow warm bands in the bonfire's ember rise off the wheel's edge and
    travel out to the stage's corners, faster as the trio fills (the energy clock) and a little
    every bar, so the air shimmers in the breque's silence too; they glow brighter with the energy
    and fade as the night comes over the show. A band passes a place in about a second.
  - **The plaster of the sala de reboco**: a grain of cordel paper, leather and flame specks round
    the wheel, the wall lit by the warm light. It sways to one side in the first half of each bar
    and back in the second, with the couples' steps, wider as the trio fills, drifts slowly round on
    the energy clock, and dims as the warm light leaves over the show.
  - **The couples of the salão**: pairs of soft discs, a lady in the sanfona's red, the flame or
    the faded teal (the chita dresses) and a gentleman in leather, come onto the floor at the
    wheel's edge and dance out across the hall on the energy clock. Each pair turns half round in a
    bar and steps two to one side and two to the other, as the forró's basic step does; more pairs
    dance, and brighter, as the trio fills.
  - The night at the bottom, under the readout and the lanes, covers 70 % to 88 % of the picture
    (82 % to 95 % on the stage's own), so the heat, the plaster and the couples show faintly there.
    The plaster and the couples thin out before the title and the readout and leave nothing on them,
    with no straight edge ([#87](https://github.com/martonpaulo/batuque/issues/87),
    [#119](https://github.com/martonpaulo/batuque/issues/119)); the sky, the heat, the bellows, the
    sparks and the flags go on behind the words, and nothing is drawn under the wheel but the night.

  Measured after the change: 50 % to 60 % (52 % to 60 % over whole scenes at a phone's window,
  49 % to 60 % at a desktop's over three seconds), and the change follows the energy with r = 0.97 (0.90 before); no
  10° field flashes. `tests/forro.test.js` keeps a floor of 43 % over a shorter window. The plaster
  and the dancers are drawn from cached sprites; a background frame on a phone's canvas takes
  22 ms in headless Chromium (7 ms before), where the maracatu's whole frame takes 59 ms. Since the
  plaster and the couples thin out before the words
  ([#119](https://github.com/martonpaulo/batuque/issues/119)), the first measure reads 49 % to 60 % at
  both windows, with r = 0.96 on a phone's and 0.95 on a desktop's, no 10° field flashes in more than
  0.3 %, and a frame takes about a tenth longer than with the straight edge.
- **The wheel dances too** ([#83](https://github.com/martonpaulo/batuque/issues/83)). The show
  position alone moves it as a whole, by the bar and by the zabumba:
  - **The couples' step**: it steps 2.5 % of its width and leans 4° to one side in the first half of
    each bar and to the other in the second, in time with the couples and the plaster behind it, and
    is upright on the bar line.
  - **The zabumba**: each stroke of the low head pushes it 5 % larger and lights a low glow of the
    drum's own leather round its scale, by the stroke's velocity; both are gone within a beat. In
    the breque's silence only the step is left.

  The glow adds about 0.06 of relative luminance to the night, under the 0.1 of a flash. The wheel
  stays inside its own box, clear of the readout. The wheel alone is measured with
  `node lab/motion.mjs forro --wheel`: it moves in 39 %, in the breque, to 58 % of its square (33 % to
  35 % before; the maracatu's in 19 % to 24 %). `tests/scope.test.js` holds how far it steps, leans
  and is pushed, and `tests/forro.test.js` keeps a floor of its change.
- **Flash safety (WCAG 2.3.1).** The background changes no brightness on the beat. The pulse is motion: the
  wheel's hand, the bellows, the flags and the couples' steps; the heat's bands change a place slowly. The show's own graphics do light on a stroke, in small
  parts: the largest, a head of the zabumba, is 1.4 % of the main square, and the fastest, one
  button of the jogo de fole on every sixteenth (6.7 a second), is 0.1 % of it, both far under the
  quarter of the central field a flash needs. The measure that
  follows is of the background alone, taken before the graphics. Measured in headless Chromium, 30 frames per second over
  two bars of the first round's Rabeca e bandolim scene: the largest change of mean relative luminance in any
  eighth of the screen's width and height is 0.004 per frame, far below the 0.10 of a flash.
- **Only what sounds.** The wheel draws only the voices the scene plays, with no ghost of the ones
  to come (the maracatu draws them faint): after the breque the sanfona is alone on the wheel too, and the key
  over the lanes names at most six voices, on two lines at most
  ([#61](https://github.com/martonpaulo/batuque/issues/61)).
- **Graphics of its own** ([#54](https://github.com/martonpaulo/batuque/issues/54),
  [`forro-graphics.js`](../../src/rhythms/forro-graphics.js)), in the stage's main square, with
  the wheel smaller beside the readout:
  - **Sanfona.** The right hand's keyboard, the white and black keys from the lowest to the
    highest note the tune plays in the whole show (mi to lá, an octave and a fourth). A key is lit,
    in the sanfona's red with a brighter outline and a dot where the finger is, for as long as its
    note is written, over the bar line too; thirds and the
    last chord light their keys together. Under it, the left hand's buttons as the instrument has
    them: one column a note, each a fifth above the one before (dó, sol, ré, lá, mi, si), and one
    row a kind (the bass, the major chord, the minor chord, the seventh), each row standing to the
    right of the one above by an eighth of a column, so it stays under its own note's name. A button lights with its stroke, in the buttons' pearl, as bright as
    the stroke is strong, for a sixteenth, and fades over the next: the bass alternates between a
    column and its neighbour, and the jogo de fole shows its accents in 3 + 3 + 2 on one button.
  - **Zabumba.** The drum from the side: the head the maceta plays above, the head the bacalhau
    plays below, the shell between them and each head's name beside it. A head lights while its
    stroke rings (0.3 s for the maceta's open stroke, 0.14 s for the bacalhau). A stroke of the
    maceta pressed into the skin lights the middle of the head alone, for 0.14 s, and stops the
    ring of the open stroke before it, as the hand does.
  - Both read the show position alone: the keys and the buttons from the engine's hits of the bar
    and of the bar before, the heads from the strokes that just sounded. A muted
    sanfona or zabumba shows disabled and lights nothing. In a scene where the instrument does not
    play, its graphic is at rest.
  - Every label is the stage's label size as the page renders it, no two names overlap and
    nothing is drawn outside the main circle (`tests/page.test.js`).
- **Widgets.** The wheel, smaller, the lanes and the readout stay; the maracatu score, swing table and
  waves do not, as forró has no measured swing and no notated baques here. The readout shows what
  each scene teaches: the triângulo's closed and open strokes, the zabumba cell, the bacalhau on
  the off-beats, the chords and their degrees, the mode with its flat seventh, the doubling, the
  3 + 3 + 2 accents, and the totals at the end. The centre names the Baião, the BREQUE and the FIM.

## Round two: a first reading of the references

The forró's reading, made on 2026-11-28 from the whole of the four recordings the owner named
([`references.md`](../research/references.md)), by the method of
[`round-two.md`](../research/round-two.md#how-to-read-four-references), which also says what a reading is: a
proposal; what came of it is under [What round two built](#what-round-two-built). The forró's section maps are in
[`lab/reference-sections.txt`](../../lab/reference-sections.txt) and its pulse periods and level shapes in
[`lab/reference-pulse.txt`](../../lab/reference-pulse.txt). The first round read one
of the four, «Forró no Malagueta».

The four are three dance feels: two xotes («Numa Sala de Reboco» and «Meu Cenário»), a baião-paced
forró («Forró no Malagueta») and a faster forró («Forrobodó»).

What the four forró recordings share, each trait with the trust its measurement earns:

| Trait                             | Evidence                                                                                                                                                                                                                            | Trust  |
| :-------------------------------- | :---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | :----- |
| The band plays from the first bar | Each recording holds its body level from its first 0 to 5 seconds, and none has a dip of 8 dB longer than half a second: no build-up and no long stop                                                                               | High   |
| The sanfona's range leads         | The bands from 250 Hz to 1 kHz hold the most energy in the mean of the four; the low drum sits from 60 to 120 Hz, and under 60 Hz there is almost nothing (23 dB under the whole)                                                   | High   |
| Held sound over the percussion    | The percussive share of the energy is 0.13 to 0.27: the sanfona and the voice, not the zabumba and the triângulo, make most of the sound                                                                                            | High   |
| Three tempos, one family          | The onsets repeat at a beat of 784 ms, 714 ms, 610 ms and 453 ms: about 76, 84, 98 and 132 BPM. Their mean is 97. The beat tracker read three of them at a ratio (152, 172 and 129)                                                 | Medium |
| A steady grid of sixteenths       | The shortest strong period is the sixteenth in three of the four (180, 157 and 116 ms), and the onsets repeat at the beat with a strength of 0.31 to 0.61 through a whole song                                                      | Medium |
| The low drum's cell               | In «Forrobodó», whose bars fold at the felt tempo, the low band has a stroke on the beat, one on the third or fourth sixteenth and a pick-up before the next bar. In the two xotes it has a stroke on each eighth of the first beat | Low    |
| Minor keys                        | By the chroma, three of the four sit in a minor key (E minor with its dominant, A minor with D minor, B minor); «Forrobodó» is in D and G major                                                                                     | Low    |
| The sanfona frames the song       | In «Meu Cenário» the opening, the middle passage and the ending are one alike section, the least percussive of the song (0.07 to 0.09): the sanfona alone with the trio. The other maps do not separate it                          | Low    |

The forró against the literature ([`brega-forro.md`](../research/brega-forro.md),
[`pernambuco-rhythms-feeling.md`](../research/pernambuco-rhythms-feeling.md)):

- **Agrees.** The order of the tempos, xote under baião under the faster forró. The trio led by the
  sanfona, with the triângulo keeping sixteenths. The zabumba's cell of a dotted eighth and a
  sixteenth. The sanfona that plays «melody, intros and interludes».
- **Disagrees.** No tempo range of the sources holds all four: the two xotes sit at 76 and 84,
  between a dissertation's 70 to 80 and a web source's 85 to 110.
- **Not measured.** The mixolydian or dorian mode: the chroma gives a key, not a scale. The
  triângulo's open stroke and the bacalhau: both are inside the bands above 2 kHz.

What the reading could not do:

- Tell the instruments apart. No stems were separated on this Mac.
- Find the bar line: the fold starts on the strongest low stroke.
- Say which passages are the sanfona alone in three of the four songs.

Against the show of the first round, rendered through the page and read with the same tool: its tempo, 100
BPM, is the middle of the four. It holds its energy from 60 to 250 Hz, 2 to 4 dB over the
references, and is 5 to 8 dB short from 250 Hz to 2 kHz, where the sanfona's body is: the tune sits
under the zabumba and the bass, as the first round measured. Its onsets repeat at the beat with a
strength of 0.74, above every reference (0.31 to 0.61): it is more even than people play.

The elements for the forró show to exalt, as the owner approved them:

1. **The sanfona as the singer**: one opening riff a room can sing back, stated in the first bars,
   that returns between the parts and closes the piece.
2. **The resfolego**: the bellows pushed and pulled in rhythm, the sanfona's own percussion.
3. **Zabumba and triângulo as one swing**: the maceta low, the bacalhau answering on the off-beat,
   the triângulo opening on the off-beat; under the tune, never over it.
4. **The longing in the mode**: a minor colour with the flat seventh held, as three of the four
   references are in a minor key.
5. **The breque**: one short stop of the whole band, and the sanfona alone bringing it back.

The form approved, about 1:40 at 100 BPM: the riff with the trio from the first bar; the tune's
first part; the riff again; the second part, on the flat seventh; the jogo de fole, with the
zabumba and the triângulo in front; the breque and the sanfona's pick-up; the first part with
everyone; the riff once more and a held chord. The tempo stays at 100 BPM.

### What round two built

The form above is the show's script now ([Music](#music), [#92](https://github.com/martonpaulo/batuque/issues/92)): the five elements, 80 bars at 100
BPM. The show before and after, rendered through the page and read with the same commands
(`lab/sections.py map` and `pulse`, `lab/mix.py rhythm forro`), beside the four references:

| Fact                            | Before                 | After            | The four references         |
| :------------------------------ | :--------------------- | :--------------- | :-------------------------- |
| Body level held from            | 5.0 s of 104 s         | 0.0 s of 97 s    | the first 0 to 5 s          |
| Strength at the beat, a section | 0.82, 0.72, 0.68, 0.70 | 0.76, 0.58, 0.71 | 0.31 to 0.61                |
| Loudness                        | -13.3 LUFS             | -11.8 LUFS       | -12.3 to -7.2 LUFS          |
| Band 60 to 120 Hz               | -4.3 dB                | -7.4 dB          | -8.0 to -5.0 dB             |
| Band 120 to 250 Hz              | -4.6 dB                | -7.4 dB          | -9.7 to -7.5 dB             |
| Band 250 to 500 Hz              | -10.1 dB               | -6.6 dB          | -7.5 to -5.6 dB             |
| Band 500 Hz to 1 kHz            | -11.8 dB               | -5.9 dB          | -7.2 to -6.0 dB             |
| Band 1 to 2 kHz                 | -15.9 dB               | -11.5 dB         | -12.3 to -7.8 dB            |
| Band 4 to 8 kHz                 | -15.9 dB               | -16.8 dB         | -20.9 to -17.2 dB           |
| Stops                           | one of 0.5 s           | 1.5 s and 1.0 s  | none in three; one of 0.5 s |

What the reading leaves open:

- **The strength at the beat is over the references in two of the three sections.** The trio's answer
  in every second bar brought it down by 0.01 to 0.06, and the triângulo's lilt by nothing. A
  part of it is the drums' own evenness, which four changes of pattern did not move; whether the show
  swings is the owner's ear to say.
- **The breque is longer than any reference's.** The bar of silence is 1.1 s, as approved, and the
  sanfona alone after it reads as a second dip, 10 dB under the band.
