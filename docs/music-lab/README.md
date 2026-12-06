# The music lab

`music-lab.html` is where Larksong started: one plain HTML file, opened with a double-click, that plays six tunes through a small synth and sequencer written in the same file. Nothing is built and nothing is loaded from the network.

The tunes were written on 6 December 2026 as candidates for the soundtrack of [Mosslight](https://github.com/janole/mosslight), a pixel-art platformer, to be picked by ear. The page there also showed the game's demo beside the tunes; that part is left out here, and the rest is unchanged.

| # | Tune | Style | Voices |
| --- | --- | --- | --- |
| 1 | Cloak & Lantern | Chiptune, A minor, 126 BPM | Two pulse waves, triangle bass, noise drums |
| 2 | Over the Log Bridge | Medieval folk, D dorian, 6/8 | Wooden flute, plucked lute, drone, frame drum, tambourine |
| 3 | Mothlight | Music-box waltz, E minor, 3/4 | Music box and its low comb, soft pad, round bass |
| 4 | Walled Town | 16-bit town theme, F major, 108 BPM | Ocarina, pizzicato strings, plucked bass, harp, tambourine |
| 5 | The Aqueduct | Ambient, B minor, 76 BPM | Bell, harp with an echo, deep pad, bass |
| 6 | Evening Walk | Cosy guitar and chip lead, G major, 100 BPM | Soft square lead, finger-picked guitar, bass, light drums |

Mothlight became Mosslight's soundtrack and Over the Log Bridge the tune of its walled town.

## What is in the file

- **Instruments** (`I`): each plays one note from a few Web Audio nodes made for that note. A pulse wave, a triangle, a flute (harmonics, breath, late vibrato), struck metal (sine partials that die at different speeds), a plucked string (Karplus-Strong, rendered once per pitch), a pad, a round bass, a pitched thump and a burst of filtered noise.
- **Notation**: a track is a line of bars split by `|`. A bar is `<note>:<steps>`, `[<note> <note>]:<steps>` for a chord and `_:<steps>` for a rest; a drum's bar is one character per step, a digit for a hit of that strength and a dot for none. Every bar is checked to add up to the tune's steps per bar.
- **Tunes** (`TUNES`): each is a tempo, a chord progression, and tracks. The accompaniments are made from the chord names by small helpers (`seq`, `cyc`, `each`); the melodies are written out.
- **Player**: a look-ahead scheduler on the audio clock, with a room (generated impulse response), an echo and a limiter.
- **`lab.measure(i)`** in the console renders a tune offline and reports its peak and RMS after the limiter. The `TRIMS` were set that way, so every tune plays at about the same loudness (RMS 0.056 to 0.065, peak up to 0.49).

Nobody heard the tunes before they were picked: they were written from theory and balanced by measurement.
