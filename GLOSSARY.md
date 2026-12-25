# Glossary

One term per thing in Batuque. Code, issues and documents use the term; the site's copy is in
Brazilian Portuguese. Each definition follows
[`docs/product.md`](docs/product.md), which owns the rules.

| Term          | Definition                                                                                                                                              | Do not write                          |
| :------------ | :------------------------------------------------------------------------------------------------------------------------------------------------------ | :------------------------------------ |
| Rhythm        | One genre Batuque plays (maracatu, coco, frevo, forró, manguebeat, brega, bregafunk), kept as one package in `src/rhythms/` with its own path `/<id>/`. | genre page, style, track              |
| Show          | The fixed, timed performance of one rhythm: its scenes from first to last bar, with sound and pictures.                                                 | song, demo, animation, video          |
| Scene         | One named section of a show, with its own bars, title and look; the viewer can jump to it.                                                              | section, part, chapter, slide         |
| Roteiro       | The list of a show's scenes in the desktop's left column, which jumps to a scene. Copy: «Roteiro».                                                      | timeline, menu, playlist              |
| Stage         | The 9:16 picture that plays the show: title, wheel or graphic, readout and lanes over the background.                                                   | canvas, screen, player, viewport      |
| Reel          | The stage seen alone, as on a phone or in an exported video.                                                                                            | story, short, clip                    |
| Wheel         | The circle of the bar's steps (16, or 8 for a 2/4 rhythm), with one ring per instrument.                                                                | clock, dial, circle, scope (in copy)  |
| Lanes         | The scrolling rows of strokes at the bottom of the stage, one per instrument.                                                                           | piano roll, timeline, tracks          |
| Readout       | The block beside or under the wheel that names what plays now: counts, values, rows of strokes.                                                         | info panel, HUD, legend               |
| Graphic       | A rhythm's own musical drawing (a score, the hands on a pandeiro, a step grid) in the stage's main square.                                              | visualizer, chart, illustration       |
| Background    | The moving picture behind the stage's content, which follows the music's energy.                                                                        | wallpaper, effects                    |
| Sound option  | One choice of sound for an instrument, in the desktop's right column.                                                                                   | chip (in copy), preset, sample button |
| Baque         | A maracatu pattern the whole band plays; the maracatu show plays seven.                                                                                 | beat, groove, loop                    |
| Lead-in       | How a scene is entered: a fill, a pickup, parts that drop out, or a sound that rings over the bar line, declared as `leadIn` in a rhythm's package.     | transition, crossfade                 |
| Cold boundary | A change of scene that changes more than a quarter of the voices without a declared lead-in.                                                            | hard cut, jump cut                    |
