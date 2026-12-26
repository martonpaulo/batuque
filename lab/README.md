# Sound lab

The tools that measure a show's sound against the owner's reference recordings
([`docs/research/references.md`](../docs/research/references.md)). An agent cannot hear: this lab
is its ear. The method, what each number means and what was learned are in
[`docs/research/sound-lab.md`](../docs/research/sound-lab.md).

The lab is a research instrument, not part of the site or of `pnpm validate`. Its reference audio is
copyrighted: it stays in `lab/.data/` (ignored by Git), or in the folder `BATUQUE_LAB_DATA` names.

## Set up

```sh
python3 -m venv lab/.data/venv && source lab/.data/venv/bin/activate
pip install --index-url https://download.pytorch.org/whl/cpu torch torchaudio
pip install -r lab/requirements.txt
pip install --no-deps basic-pitch==0.4.0
python lab/fetch-references.py                 # 30-second official previews of references.json
python lab/sep.py lab/.data/refs/*/*.wav       # Demucs stems beside each file
python lab/addrefs.py                          # the reference features cache
```

The first run downloads the models (Demucs, CLAP, audiobox-aesthetics, beat_this) from their
public hosts. Everything runs on a CPU.

## Full recordings

Round two reads the whole of each reference
([`docs/research/round-two.md`](../docs/research/round-two.md#how-to-read-four-references)). The
full recordings are in the project's `cloud/refs-full/` folder, copied to the owner's private Google Drive, as
YouTube refuses a cloud session. `lab/.data/refs-full` is a link to it. On a new computer, run
`bench cloud start batuque`, then `mkdir -p lab/.data && ln -s ../../cloud/refs-full lab/.data/refs-full`:

- `lab/.data/refs-full/<rhythm>/<NN>-<name> [<YouTube id>].webm`: Opus at 48 kHz, as
  `yt-dlp -f bestaudio` saved it. A number that ends in «x» is an extra version of a song and is
  not one of the rhythm's counted references.
- `lab/.data/refs-full/manifest.tsv`: one line per file with its id, length, channel and title.
- Which video stands for which reference is listed in `cloud/refs-full/references-audio-README.md`
  (ignored by Git, beside `manifest.tsv`). Fetch a missing one by the id listed there, never from a search:

```sh
yt-dlp --no-playlist -f bestaudio -o "lab/.data/refs-full/<rhythm>/<NN>-<name> [%(id)s].%(ext)s" "https://www.youtube.com/watch?v=<id>"
```

`sections.py` needs only ffmpeg, NumPy, SciPy and librosa, so a Mac that will not hold the models
can still map the recordings:

```sh
python3 -m venv lab/.data/venv && lab/.data/venv/bin/pip install librosa==1.0.1 scipy==1.18.1
lab/.data/venv/bin/python lab/sections.py selftest
lab/.data/venv/bin/python lab/sections.py map "lab/.data/refs-full/forro/04-numa-sala-de-reboco [Y8I75h26EIw].webm"
lab/.data/venv/bin/python lab/sections.py rhythm forro      # each song's map, each song's mean, then the mean of the songs
lab/.data/venv/bin/python lab/sections.py pulse forro       # each song's pulse periods and the shape of its level
```

A beat tracker may lock on a dotted value or on half the beat: `reference-sections.txt` says so on
its tempo column. `pulse` settles it: the shortest strong period its onsets repeat at is the
subdivision that is played, and the felt beat is a multiple of it. It also gives the second from
which a recording holds its body level (whether a piece opens whole or thin) and its dips (stops).

## Use

`render.mjs` opens the browser the page tests use (`tests/support/browser.js`: the pinned Chrome
`node tools/install-browser.mjs` downloads, a cloud session's Chromium, or the one `CHROME_PATH`
names), so it needs nothing beyond `pnpm install`.

```sh
node lab/render.mjs out/tutti.wav forro --from 60 --to 76               # a bar range: seconds
node lab/render.mjs out/solo.wav forro --from 60 --to 76 --only sanfona
node lab/render.mjs out/full.wav forro                                  # the whole show: 5 to 15 seconds
lab/.data/venv/bin/python lab/sections.py map out/full.wav              # the show in the same facts as a reference's map
lab/.data/venv/bin/python lab/sections.py pulse out/full.wav            # and its pulse periods and level shape
lab/.data/venv/bin/python lab/cell.py out/full.wav                      # where its pulse falls: the beat with no tracker, and each band's repeat at it
lab/.data/venv/bin/python lab/cell.py selftest
lab/.data/venv/bin/python lab/mix.py rhythm forro out/full.wav          # loudness, band shares, width and the level between strokes, beside its references
lab/.data/venv/bin/python lab/mix.py selftest
lab/.data/venv/bin/python lab/part.py takes brega guitarra                 # one part alone: when its takes speak, their tuning, ring and brightness, how far they are retuned
lab/.data/venv/bin/python lab/part.py pitched brega                         # the pitched layer of the references, for an instrument with no stem
lab/.data/venv/bin/python lab/part.py selftest
lab/.data/venv/bin/python lab/drop.py out/tutti.wav 9.14                   # how it enters a drop at that second: the windows after it against the body before
lab/.data/venv/bin/python lab/drop.py selftest
python lab/analyze.py one out/full.wav forro   # similarity, bands, stems, width, density, aesthetics
python lab/toy.py out/full.wav forro           # «a band» against «a toy keyboard»
python lab/analyze.py tag out/solo.wav "an accordion" "a harmonica" "a synthesizer" "an organ"
python lab/style.py --window 0 30 out/full.stems                        # tempo, drum grid, note facts
python lab/analyze.py refs                     # the references scored against themselves
```

| File                        | What it does                                                                          |
| :-------------------------- | :------------------------------------------------------------------------------------ |
| `render.mjs`                | Renders a show, or bars of it, or some instruments, through the real page to a WAV    |
| `sep.py`                    | Separates a WAV into drums, bass, other and vocals with Demucs; writes `inst.wav` too |
| `analyze.py`                | Scores a render against the genre's references; zero-shot tags a render with CLAP     |
| `toy.py`                    | The probe that follows the owner's complaint: a band of the genre or a toy keyboard   |
| `style.py`                  | Tempo, the drum grid per sixteenth in three bands, bass and melody note facts         |
| `sections.py`               | Maps a recording into sections with facts; weighs a rhythm's songs the same; pulse    |
| `cell.py`                   | Where a listener's pulse falls: the beat with no tracker, each band's repeat at it    |
| `mix.py`                    | A recording's production facts with no model, and a render against its references     |
| `drop.py`                   | How a recording enters a drop: the level of short windows after it against its body   |
| `part.py`                   | One part's takes read alone, and the pitched layer of a mix where no stem exists      |
| `plan.mjs`                  | The notes a voice of a show plays, with their takes, for `part.py`                    |
| `full-spans.json`           | The spans that are music in a recording that holds several songs, or some talk        |
| `reference-sections.txt`    | `sections.py rhythm` over every counted full recording, as measured on 2026-11-28     |
| `reference-pulse.txt`       | `sections.py pulse` over every counted full recording, as measured on 2026-11-28      |
| `show-sections.txt`         | `sections.py map` and `pulse` over each show's own render, as measured on 2026-11-28  |
| `addrefs.py`                | Rebuilds the reference features after `references.json` or the audio changes          |
| `fetch-references.py`       | Downloads the previews `references.json` lists                                        |
| `references.json`           | The owner's references the lab holds, each with its catalogue id                      |
| `reference-style-facts.txt` | `style.py` over every reference, as measured on 2026-11-17                            |
| `second-ear-prompt.md`      | The prompt the owner gives an audio-capable model, as a second, descriptive ear       |

Add a reference: put its row in `references.json` (the key is `<genre>/<index>-<id>`), then run
`fetch-references.py`, `sep.py` on the new file and `addrefs.py`.

## Motion

`motion.mjs` measures a show's background through the page, with motion on
([#63](https://github.com/martonpaulo/batuque/issues/63)). It draws three seconds in the middle of
each scene with the call the video export makes, reads the background scaled down to a grid of
cells, and prints per scene: the engine's own energy, the share of cells whose lightness changes by
one step (CIE L\*) in half a second, the mean change between two frames, and the flashes (opposing
changes of 10 % relative luminance in one cell within a second, and the share of cells with more
than three, the limit of WCAG 2.3.1). Per show it prints how the change follows the energy over the
scenes. A cell is about a hundredth of the stage's width, so one small shape that crosses it counts
as a change of that cell; the limit of WCAG 2.3.1 is about a quarter of a 10° field, which is far
more cells at once. So each scene's line ends with that area
([#67](https://github.com/martonpaulo/batuque/issues/67)): the largest share of a 10° field (341 by
256 CSS px, upright or on its side) whose cells make more than three flashes in the same second,
and when; the show's last line says whether any scene passes a quarter. A flash to or from a
saturated red is not told apart from any other. A scene asked for whole (`--seconds` as long as the
scene or longer) is measured from its first frame to one second into the next scene, so every
second of the show, a second that crosses a scene change too, is in a measurement
([#76](https://github.com/martonpaulo/batuque/issues/76)); `--scenes` measures only the scenes it
names. `--wheel` also measures the wheel and the show's own graphics
([#82](https://github.com/martonpaulo/batuque/issues/82)): a second line per scene gives the moving
share and the mean change of the wheel alone and of the graphics alone, each on the ground's colour,
and the flashes and the worst 10° field of the stage with both drawn over the background. It takes
about twice the time. `--live 60` measures what a screen of 60 frames a second draws for a viewer
([#118](https://github.com/martonpaulo/batuque/issues/118)): the page's own loop, playing, on clocks
the lab moves; the echo makes it another picture than the export's 30. `--density` sets the device px
per CSS px, 2 or 3 on a phone.

```sh
node lab/motion.mjs coco                       # one show: about a minute
node lab/motion.mjs coco frevo --seconds 2     # several, a shorter window
node lab/motion.mjs brega --shots out/brega    # also one picture of the stage per scene
node lab/motion.mjs maracatu --seconds 600     # each scene whole and across its change of scene, for the flash limit
node lab/motion.mjs maracatu --seconds 600 --scenes martelo,finale  # only these scenes
node lab/motion.mjs maracatu --window 1440x900 # at a desktop's window, where the stage is larger
node lab/motion.mjs coco forro brega --wheel   # the wheel and the graphics too
node lab/motion.mjs maracatu --seconds 600 --live 60 --density 3  # as a phone's screen draws it, for the flash limit
```

Measure a background before the owner looks at it, and compare with the run before the change.
