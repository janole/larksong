# Larksong

Tunes for small games and pages, written and generated in code and synthesized in the browser: no audio files, no samples, no network.

The project starts from six tunes written for [Mosslight](https://github.com/janole/mosslight)'s soundtrack. They play today from one plain file: open [`docs/music-lab/music-lab.html`](docs/music-lab/music-lab.html) with a double-click. [`docs/music-lab/README.md`](docs/music-lab/README.md) says what they are and how the file works.

## Where it is going

The app plays the six tunes from TypeScript modules on a library page; the rest is to come. The plan, in steps:

1. **A library.** The lab's synth and sequencer as TypeScript modules, and the tunes as data, with a page to browse and play them. More hand-written tunes follow.
2. **Blocks.** A tune put together from parts: a style (instruments and rhythm patterns), a chord progression, a tempo and a key.
3. **A generator.** A seeded melody generator on plain rules (chord tones on strong beats, mostly steps, a motif repeated and varied), so that a seed always gives the same tune and no language model is needed to play one.

## Working on it

The sources are strict TypeScript modules under `src/`, built with [Vite](https://vite.dev) into one self-contained `dist/index.html` that opens from a file with networking off.

- Node 22 or newer and [pnpm](https://pnpm.io) (the version is pinned in `package.json`; `corepack enable` picks it up). Run `pnpm install` once.
- `pnpm run dev` serves the page with reloading; `pnpm run build` writes `dist/index.html`.
- `pnpm run ok` runs everything a change must pass: the build, the type check (`tsc`, `strict` with `noUncheckedIndexedAccess`), lint with fixes (ESLint with typescript-eslint's strict type-checked rules and the house formatting rules) and the tune check (below). `pnpm run qa` is the same without fixing lint. CI runs `pnpm run qa:ci` on every push and pull request: the build, type check and lint, without the tune check.
- The tune check needs Playwright's Chromium once: `pnpm exec playwright install chromium`.
- `AGENTS.md` sums up the rules for changes.

## Where things live

The three layers stay apart: instruments (how a note sounds), tunes (which notes, as data) and the scheduler (when they sound, on the audio clock).

- `src/score.ts`: the `Score` type. A score is plain data: name, style, key, tempo, meter, bars, steps per bar, step time, swing, room, echo, trim and tracks. A track names its instrument by kind with its settings (`{ kind: "pluck", level: 0.26, bright: 0.55, ring: 1.3 }`), and holds its notes as a line in the notation (or drum bars), its pan, its room and echo sends and its gate.
- `src/notation.ts`: note names to MIDI and the bar parser. A bar is `<note>:<steps>`, `[<note> <note>]:<steps>` for a chord and `_:<steps>` for a rest; a drum bar is one character per step, a digit for a hit and `.` for none. A bar that doesn't add up to the score's steps per bar throws.
- `src/voices.ts`: the nine instruments (pulse, triangle, flute, struck metal, plucked string, pad, round bass, thump, noise hit), one function per kind from its settings to a voice that plays one note, and each pitched kind's note range (`ranges`).
- `src/player.ts`: plays a score on an `AudioContext` through its room, its echo and the master limiter, with a look-ahead scheduler 1.5 s ahead so a background tab keeps playing. Stopping fades the notes and lets the room and echo ring out.
- `src/render.ts`: renders a score with an `OfflineAudioContext` and measures it: peak, RMS and the largest sample-to-sample step, after the limiter.
- `src/check.ts`: what the tune check and the levelling measure in the page: notes against each instrument's range, level, the quietest bar, the difference between two renders, and the trim that reaches the target RMS of 0.065.
- `src/random.ts`: the seeded stream behind every bit of noise, so a score renders the same every time.
- `src/library/`: the tunes as scores, one file each, listed in `index.ts`. `bars.ts` holds the helpers that spell accompaniments out from chord names. `trims.json` holds each tune's trim, written by `pnpm run level`.
- `tools/`: the Node scripts that drive the built page in Playwright: `check-tunes.mjs` (the tune check), `level-tunes.mjs` (`pnpm run level`) and `page.mjs`, which opens the page offline.
- `src/main.ts`, `index.html`, `style.css`: the library page (see below).
- `src/ratings.ts`: the listener's verdicts (keep, maybe or drop, with a remark): stored in `localStorage`, and written to and read from the export text.
- `src/roll.ts`: draws a tune's notes as a roll on a canvas, for the page's rows and its panel.
- `docs/music-lab/`: the audition page with the first six tunes, kept as the reference for how they sound.

## The library page

Open `dist/index.html` (after `pnpm run build`) with a double-click. Every tune is a row with its key, tempo, meter, the length of one pass and a small roll of its notes, grouped under its style. The buttons above the list show one style; the box beside them finds tunes by name, style or key.

One click on a row plays it, a second stops it, and a click on another row switches: only one tune plays at a time. The panel at the top keeps the tune in view with its roll, the bar now sounding and the volume, which the page remembers where the browser allows. The tune is in the URL as `#tune=<id>`, so a link opens the page on that tune; browsers only start sound after a click or a key, so it waits for Play (or Space).

Keys: `↑` `↓` (or `j` `k`) choose a tune, `Enter` plays it, `Space` plays or stops, `n` `p` play the next or previous tune, `0` to `9` pick a style (0 for all), `/` finds, `Escape` stops (or clears the search), `-` and `+` set the volume, `y` `m` `d` give a verdict, `r` writes a remark, `u` lists unrated tunes first and `e` opens the verdicts to export or import.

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

## Checking and levelling tunes

`pnpm run test` (part of `ok` and `qa`) checks every library tune in the built `dist/index.html`, offline. A tune fails when it doesn't compile, a note is outside its instrument's range, the page reports an error, a bar is silent (RMS under 0.005), its RMS after the limiter is outside 0.05 to 0.08, its peak is above 0.5, its trim is stale (its RMS is more than 1 % off 0.065), or two renders differ by more than 1e-6. It also checks that the verdict export reads back as written. Chromium's oscillators are not bit-exact from one render to the next, so two renders of a tune differ by a few float32 steps (about 1e-7); the check allows that and nothing more.

Each tune plays at a trim that brings it to RMS 0.065. Nobody sets one by hand: after adding or changing a tune, run

```sh
pnpm run level   # builds, renders every tune and writes src/library/trims.json
```

and commit the file. To measure one tune by hand, open the built `dist/index.html` and, in the console:

```js
await larksong.measure(larksong.library[0])  // => { seconds, peak, rms, jump }
await larksong.inspect(larksong.library[0])  // => everything the tune check looks at
```

## License

[FSL-1.1-ALv2](LICENSE).
