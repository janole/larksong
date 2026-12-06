# Larksong

Tunes for small games and pages, written and generated in code and synthesized in the browser: no audio files, no samples, no network.

The project starts from six tunes written for [Mosslight](https://github.com/janole/mosslight)'s soundtrack. They play today from one plain file: open [`docs/music-lab/music-lab.html`](docs/music-lab/music-lab.html) with a double-click. [`docs/music-lab/README.md`](docs/music-lab/README.md) says what they are and how the file works.

## Where it is going

The app plays the six tunes from TypeScript modules on a library page, and a recipe compiles a tune from blocks (six styles, which play the six tunes again from recipes, and sixteen progressions), with a written melody or one generated from a seed; the workshop beside the library picks or rolls each part of a recipe. The rest is to come. The plan, in steps:

1. **A library.** The lab's synth and sequencer as TypeScript modules, and the tunes as data, with a page to browse and play them. More hand-written tunes follow.
2. **Blocks.** A tune put together from parts: a style (instruments and rhythm patterns), a chord progression, a tempo and a key.
3. **A generator.** A seeded melody generator on plain rules (chord tones on strong beats, mostly steps, a motif repeated and varied), so that a seed always gives the same tune and no language model is needed to play one.

## Working on it

The sources are strict TypeScript modules under `src/`, built with [Vite](https://vite.dev) into one self-contained `dist/index.html` that opens from a file with networking off.

- Node 22.18 or newer (it runs the TypeScript checks directly) and [pnpm](https://pnpm.io) (the version is pinned in `package.json`; `corepack enable` picks it up). Run `pnpm install` once.
- `pnpm run dev` serves the page with reloading; `pnpm run build` writes `dist/index.html`.
- `pnpm run ok` runs everything a change must pass: the build, the type check (`tsc`, `strict` with `noUncheckedIndexedAccess`), lint with fixes (ESLint with typescript-eslint's strict type-checked rules and the house formatting rules) and the data check (below). `pnpm run qa` is the same without fixing lint; CI runs it on every push and pull request.
- The render check (below) is run by hand; through `pnpm run test:render` it needs Playwright's Chromium once: `pnpm exec playwright install chromium`.
- `AGENTS.md` sums up the rules for changes.

## Where things live

The three layers stay apart: instruments (how a note sounds), tunes (which notes, as data) and the scheduler (when they sound, on the audio clock).

- `src/score.ts`: the `Score` type. A score is plain data: name, style, key, tempo, meter, bars, steps per bar, step time, swing, room, echo, trim and tracks. A track names its instrument by kind with its settings (`{ kind: "pluck", level: 0.26, bright: 0.55, ring: 1.3 }`), and holds its notes as a line in the notation (or drum bars), its pan, its room and echo sends and its gate.
- `src/notation.ts`: note names to MIDI and the bar parser. A bar is `<note>:<steps>`, `[<note> <note>]:<steps>` for a chord and `_:<steps>` for a rest; a drum bar is one character per step, a digit for a hit and `.` for none. A bar that doesn't add up to the score's steps per bar throws.
- `src/voices.ts`: the nine instruments (pulse, triangle, flute, struck metal, plucked string, pad, round bass, thump, noise hit), one function per kind from its settings to a voice that plays one note, and each pitched kind's note range (`ranges`).
- `src/player.ts`: plays a score on an `AudioContext` through its room, its echo and the master limiter, with a look-ahead scheduler 1.5 s ahead so a background tab keeps playing. Stopping fades the notes and lets the room and echo ring out.
- `src/render.ts`: renders a score with an `OfflineAudioContext` and measures it: peak, RMS and the largest sample-to-sample step, after the limiter.
- `src/check.ts`: what the render check and the levelling measure in the page: notes against each instrument's range, level, the quietest bar, the difference between two renders, and the trim that reaches the target RMS of 0.065; and `renderCheck`, the render check itself.
- `src/check-data.ts`: the data check, which needs no audio and runs in Node.
- `src/harmony.ts`: meters, modes (major, minor, dorian, mixolydian), keys, scale degrees and the triads roman numerals name.
- `src/melody.ts`: the melody generator: a melody for any progression, meter and lead range from a seed and a density (see "Generated melodies" below).
- `src/recipe.ts`: the `Recipe` type and `compile`, which turns a recipe into a score, and the recipe's link (`encodeRecipe`, `decodeRecipe`); see "Recipes" below.
- `src/blocks/`: the blocks recipes are made of: `styles.ts` (six), `progressions.ts` (sixteen) and `melodies.ts` (the six tunes' melodies), and in `index.ts` one reference recipe per style, which plays that style's lab tune. `trims.json` holds each style's trim, written by `pnpm run level`.
- `src/random.ts`: the seeded stream behind every bit of noise and every generated melody, so a score renders the same every time and a seed always gives the same tune.
- `src/library/`: the tunes as scores, one file each, listed in `index.ts`. `bars.ts` holds the helpers that spell accompaniments out from chord names. `trims.json` holds each tune's trim, written by `pnpm run level`.
- `tools/`: `check-data.mjs` (the data check, in Node), and the scripts that drive the built page in Playwright: `check-renders.mjs` (`pnpm run test:render`), `level-tunes.mjs` (`pnpm run level`) and `page.mjs`, which opens the page offline.
- `src/main.ts`, `index.html`, `style.css`: the page, with its two views: the library and the workshop (see below).
- `src/workshop.ts`: the workshop's rules: the parts of a recipe, the written melodies that fit a style and a progression, rolling some parts while keeping the others, and a rolled tune written out as a library file. `src/workshop-view.ts` holds its controls, dice and locks.
- `src/ratings.ts`: the listener's verdicts (keep, maybe or drop, with a remark): stored in `localStorage`, and written to and read from the export text.
- `src/roll.ts`: draws a tune's notes as a roll on a canvas, for the page's rows and its panel.
- `docs/music-lab/`: the audition page with the first six tunes, kept as the reference for how they sound.

## The library page

Open `dist/index.html` (after `pnpm run build`) with a double-click. Every tune is a row with its key, tempo, meter, the length of one pass and a small roll of its notes, grouped under its style. The buttons above the list show one style; the box beside them finds tunes by name, style or key.

One click on a row plays it, a second stops it, and a click on another row switches: only one tune plays at a time. The panel at the top keeps the tune in view with its roll, the bar now sounding and the volume, which the page remembers where the browser allows. The tune is in the URL as `#tune=<id>`, so a link opens the page on that tune; browsers only start sound after a click or a key, so it waits for Play (or Space).

Keys: `↑` `↓` (or `j` `k`) choose a tune, `Enter` plays it, `Space` plays or stops, `n` `p` play the next or previous tune, `0` to `9` pick a style (0 for all), `/` finds, `Escape` stops (or clears the search), `-` and `+` set the volume, `y` `m` `d` give a verdict, `r` writes a remark, `u` lists unrated tunes first, `e` opens the verdicts to export or import and `w` switches to the workshop.

### Verdicts

The ear is the only judge, so the page collects verdicts cheaply. While a tune is in the panel, playing or not, mark it **Keep**, **Maybe** or **Drop** with the buttons under its name or with `y`, `m` and `d`; the same key again takes the verdict back. Once a tune has a verdict, `r` (or a click) opens a one-line remark ("wanders", "too busy", "ends nowhere"); `Enter` or `Escape` leaves it. The list shows each tune's verdict, with a pencil when it has a remark. **Unrated first** (`u`) lists the tunes without a verdict at the top, in one list instead of by style.

The page keeps verdicts in `localStorage` where the browser allows it; when it doesn't, they last the visit and the export says so. **Verdicts** (`e`) shows them as text and **Copy** copies it, one line per tune:

```text
# Larksong verdicts, 2026-12-06: 1 keep, 1 maybe, 1 drop; 3 of 6 library tunes unrated.
# One line per tune: the verdict (keep, maybe or drop), the tune's id or recipe link, then the listener's remark, if any.
keep  mothlight     the bells, lovely
maybe the-aqueduct  a bit long
drop  walled-town
```

A tune is named by its library id (a rolled recipe, once there are any, by its link, which holds no spaces). Paste text in this format into the same box and **Import** it to bring verdicts back, in another browser for instance: each line replaces that tune's verdict and the rest stay; `#` lines are skipped, and a line that isn't a verdict, a tune and a remark is reported and skipped.

A score's `style`, `key`, `tempo` and `meter` are what the page shows and groups by.

## The workshop

**Workshop** at the top of the page (or `w`) switches from the library to the workshop, where a tune is put together from the parts of a recipe (see "Recipes" below), by hand or by dice. Each part has a row: the **style**, the **progression** (with its mode, length and mood), the **key** (the tonic; the mode is the progression's), the **tempo** (within the style's range) and the **melody**: a written one where one fits the style's meter and the progression, or one rolled from a seed, with the seed (in base 36) and the density to edit.

Every row has a die that rolls that part (`1` to `5`), and **Roll the tune** (`x`) rolls every part at once. A lock keeps its part when the tune is rolled, so "this style, anything else" is a lock and a roll. Whatever changes, the rest is mended to fit: a tempo outside a new style's range moves to its nearest end, and a written melody that no longer fits gives way to a rolled one. The first visit rolls a tune.

The recipe is in the URL as `#recipe=<link>` and shown under the parts; **Copy link** (`c`) copies a link that opens the workshop on that tune, which, like a library link, waits for Play. A rolled tune is rated like a library tune (`y` `m` `d`, `r`), under its recipe link, and its verdict goes into the same export. Once a tune is kept, **Library entry** writes it out as a library file, its notes as written so a later change to the generator leaves it as it was heard: save it under `src/library/`, add it to `src/library/index.ts` and run `pnpm run level`.

A rolled tune is not trusted to its style's trim: before it plays, the page renders it offline once and sets its trim so it plays at RMS 0.065, or lower where its peak would pass 0.48. That render takes a second or two; the tune playing before goes on until it is done, and a tune is levelled ahead as soon as it is rolled. The reason is in "Generated melodies" below.

## Recipes

A recipe is a tune named by its parts: a style, a progression, a key, a tempo and a melody. `compile` turns it into a score, so the player, the checks and the page never see where a tune came from.

```ts
{ style: "music-box-waltz", progression: "mothlight", key: { tonic: "e", mode: "minor" }, tempo: 84, melody: { written: "mothlight" } }
```

- A **progression** is roman numerals in a mode, one per bar or two joined by `-` (half a bar each), 8 or 16 bars, with its A and B sections and a mood. Upper case is major, lower case minor, `°` diminished; a numeral whose case doesn't match its degree in the mode throws, except `V`, which is always the major dominant (with the raised leading tone, as in harmonic minor). A figure inverts a chord: `V6` has its third in the bass, `I64` its fifth. `i VII i v` in dorian plays in any key.
- A **style** is a meter, a tempo range, the room and echo, the lead (its instrument and range) and the other tracks. A track's pattern is one bar in the notation with chord terms for notes: `R` the root, `B` the bass note (the root unless the chord is inverted), `3` and `5` the third and fifth above the root, `C` the whole chord with each tone in the octave from the track's lowest note (which keeps a pad's voicing close from chord to chord), `C1` to `C3` the first to third note of that chord counting up (for arpeggios that start from the same floor whatever the chord), `_` a rest, and terms in brackets sound together (`[R 5]:12`, a drone's open fifth); each `'` lifts a term an octave and each `,` lowers it. A root is the lowest note of its pitch class in the track's register; a track may list several patterns, and each bar takes the first whose notes stay in the register. A track may also have `split` patterns for a bar that changes chord halfway, and `ends` patterns for the last bar of an A or a B section (the 16-bit town's harp run). A drum track is played as written.
- A **written melody** is bars of scale degrees (`1` to `7`, `#` or `b` in front for a note outside the mode, `'` and `,` for octaves) over a named progression and meter. It follows the key, and the style's lead plays it in the octave that fits the lead's range, nearest the middle of it.
- A melody can also be **generated**: a seed (0 to 2³² − 1) and a density (`sparse`, `medium` or `busy`), `melody: { seed: 100, density: "medium" }`. See "Generated melodies" below.

A recipe packs into a short link fragment, `1.smusic-box-waltz.pmothlight.kem.t84.wmothlight`, and back. As in BeepBox's song links, it starts with a version, so old links keep decoding when the format changes, and each field starts with a one-letter tag: `s` style, `p` progression, `k` key (tonic with `s` for sharp, then `M` major, `m` minor, `d` dorian or `x` mixolydian), `t` tempo, then `w` and a written melody's id, or `r` and a seed in base 36 followed by `d` and the density's first letter (`1.smusic-box-waltz.pmothlight.kam.t84.r2s.dm`). Unlike BeepBox, blocks are named by id rather than by their position in a list, so adding or reordering blocks breaks no link.

The first blocks are the styles of the six tunes, each of which plays its tune again from a recipe, their six progressions and melodies, and ten more progressions:

| Style | Plays again | Tempo range |
| --- | --- | --- |
| `chiptune` | Cloak & Lantern | 112 to 144 |
| `medieval-folk` | Over the Log Bridge | 60 to 84 |
| `music-box-waltz` | Mothlight | 72 to 96 |
| `16-bit-town` | Walled Town, but for four bars (below) | 96 to 120 |
| `ambient` | The Aqueduct | 64 to 88 |
| `cosy-guitar` | Evening Walk | 88 to 112 |

The progressions are the six tunes' (each with the tune's id) and `four-chords`, `doo-wop` and `canon` in major, `lament`, `falling-leaves` and `night-road` in minor, `dorian-vamp` and `reel` in dorian, `open-road` and `sea-breeze` in mixolydian, in 8 and 16 bars.

The 16-bit town voices every chord by one rule, so it plays Walled Town with two differences: the pizzicato's G minor is g3 bb3 d4 rather than bb3 d4 g4 (bars 11 and 15), and over C/E the bass alternates e2 with g2 rather than c3 (bars 2 and 6). The reference recipe declares these bars, and the check holds it to exactly them.

### Generated melodies

`generateMelody` in `src/melody.ts` writes a melody for a progression's chords, a meter and the lead's range from a seed. It works by rules, not by chance alone, and the same inputs give the same notes on every machine:

- **Form.** Four-bar phrases: A A′ B A″ over sixteen bars, A A″ over eight. In each phrase the first bar states a motif, the second repeats it, the third is a contrast that holds the phrase's one highest note, and the fourth is a cadence. A′ and A″ start as A did; B has its own rhythm and climbs to the tune's top.
- **Rhythm.** A one-bar rhythm cell per meter, picked by the density (sparse cells have long notes, busy ones running notes), carries the phrase; the third bar may change it a little (a long note split, two notes joined, a weak note left out). The cadence bar ends on a long note, and the last bar leaves room and has a pickup into bar 1.
- **Pitch.** Every note sounding on a strong beat (the downbeat, the middle of a bar of four beats or two, a chord change) is a tone of the chord there. Weak notes are reached and left by step (or repeat a note), as passing or neighbour notes. No move is wider than a sixth, and a leap of a fourth or more turns back by step. A cadence lands on the chord's root or third (the tune's end on the root where it can) within a fourth of the tune's first note, so the next phrase can start there. The melody stays within a twelfth, in the middle of the lead's range.
- **Variation.** A bar that repeats another follows the chord under it (moved by the chord's root), and its tail changes.

Pitches are found phrase by phrase: a pass back from the cadence marks which notes can still lead to a phrase that keeps every rule, and a pass forward takes, note by note, the one nearest its target (the bar it repeats, or an arch up to the peak and down to the cadence) in an order the seed shuffles. At least 60 % of each phrase's moves must be steps (a repeated note is no move); a phrase that misses that or fits nothing is rolled again. As a last resort a weak note may leave by a third (an escape tone), and a melody begins again from the seed's next numbers.

The data check generates a melody with 1,000 seeds for every style and progression (96,000 melodies) and holds every one to the rules: each strong beat a chord tone, at least 60 % of moves steps, no leap over an octave, a range within a twelfth, bar 1's rhythm back at least three times in bars 2 to 8, and the same notes from two runs. These numbers say the rules hold, not that the tunes are good: that is for the ear.

At its style's trim, levelled on the style's written melody, a generated tune can come out louder or softer than that: over 200 recipes rolled whole, ambient lands at RMS 0.069 to 0.093 and the music-box waltz at 0.060 to 0.081 (busy melodies are the loudest), the other styles within 0.061 to 0.070, and 13 of the 200 leave the window of 0.05 to 0.08; the 16-bit town, chiptune and ambient peak up to 0.55. So the workshop levels each rolled tune with a render of its own before it plays (see "The workshop").

In the console of the built page:

```js
const score = larksong.compile(larksong.decodeRecipe("1.smusic-box-waltz.pmothlight.kam.t84.wmothlight"), larksong.blocks)
await larksong.measure(score)  // Mothlight in A minor
const rolled = larksong.compile(larksong.decodeRecipe("1.smusic-box-waltz.pmothlight.kam.t84.r2s.dm"), larksong.blocks)
larksong.player.play(rolled)   // a medium melody from seed 100 over the same chords
```

## Checking and levelling tunes

`pnpm run test` (part of `ok` and `qa`) is the data check: it runs in Node, with no browser and no audio, in about half a minute. Every library tune must compile with each note inside its instrument's range, and `src/library/trims.json` and `src/blocks/trims.json` must name exactly the tunes and styles there are. Every style needs a reference recipe (in `src/blocks/index.ts`), checked in its own key and in two others of its mode, a fourth and a sixth up: it must compile in range and its link must decode back to the same recipe, and one written from a library tune must reproduce that tune note for note (instruments, mix, timing and every note), or differ in exactly the bars it declares. Every pairing of a style and a progression, in three keys (the style's own tonic, a fourth and a sixth up, in the progression's mode), must compile in range with a stand-in melody of each chord's root, third and fifth a beat each, and with a generated melody in each density, whose link must survive too. The melody generator's rules are checked over 1,000 seeds per style and progression (see "Generated melodies"). The workshop's dice roll 2,000 times, each time a random set of parts: every recipe must compile in range and survive its link, every part not rolled must stay as it was (but for the mending above), and a part rolled alone must change. The verdict export must read back as written.

Levels need a render, and rendering is heavy, so the render check is run by hand: when a change touches sound, instruments, the mix or trims, or to validate a change by ear. Open the built `dist/index.html` in a Chromium browser and, in the console, run `await larksong.renderCheck()` (add `{ pairings: true }` for every pairing too, which takes some minutes, and `{ rolled: 200 }` for 200 recipes rolled whole, about ten minutes); or run `pnpm run test:render` (`-- --pairings`, `-- --rolled`), which does the same in headless Chromium. It renders one tune at a time and logs a line per tune. A library tune or reference recipe fails when a bar is silent (RMS under 0.005), its RMS after the limiter is outside 0.05 to 0.08, its peak is above 0.5, its trim is stale (its RMS is more than 1 % off 0.065, checked in a reference's own key only), or two renders differ by more than 1e-6. A pairing with the stand-in melody must keep every bar audible and land in the RMS window at the style's trim, with its peak at most 0.52 (the stand-in's notes meet the accompaniment's by chance, and the limiter lets the odd transient past 0.5). A rolled recipe is rendered at the trim the workshop measures for it and must keep every bar audible, land in the RMS window and peak at most 0.5; the check also reports where the same recipes would land at their style's trim. Chromium's oscillators are not bit-exact from one render to the next, so two renders of a tune differ by a few float32 steps (about 1e-7); the check allows that and nothing more.

Each tune plays at a trim that brings it to RMS 0.065. Nobody sets one by hand: after adding or changing a tune or a style, run

```sh
pnpm run level   # builds, renders every tune and writes src/library/trims.json and src/blocks/trims.json
```

A style's trim is levelled on its reference recipe; any recipe in that style plays at it.

and commit the file. To measure one tune by hand, open the built `dist/index.html` and, in the console:

```js
await larksong.measure(larksong.library[0])  // => { seconds, peak, rms, jump }
await larksong.inspect(larksong.library[0])  // => everything the render check looks at
```

## License

[FSL-1.1-ALv2](LICENSE).
