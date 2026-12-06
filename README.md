# Larksong

Tunes for small games and pages, written and generated in code and synthesized in the browser: no audio files, no samples, no network.

The project starts from six tunes written for [Mosslight](https://github.com/janole/mosslight)'s soundtrack. They play today from one plain file: open [`docs/music-lab/music-lab.html`](docs/music-lab/music-lab.html) with a double-click. [`docs/music-lab/README.md`](docs/music-lab/README.md) says what they are and how the file works.

## Where it is going

The app plays the six tunes from TypeScript modules on a bare page; the rest is to come. The plan, in steps:

1. **A library.** The lab's synth and sequencer as TypeScript modules, and the tunes as data, with a page to browse and play them. More hand-written tunes follow.
2. **Blocks.** A tune put together from parts: a style (instruments and rhythm patterns), a chord progression, a tempo and a key.
3. **A generator.** A seeded melody generator on plain rules (chord tones on strong beats, mostly steps, a motif repeated and varied), so that a seed always gives the same tune and no language model is needed to play one.

## Working on it

The sources are strict TypeScript modules under `src/`, built with [Vite](https://vite.dev) into one self-contained `dist/index.html` that opens from a file with networking off.

- Node 22 or newer and [pnpm](https://pnpm.io) (the version is pinned in `package.json`; `corepack enable` picks it up). Run `pnpm install` once.
- `pnpm run dev` serves the page with reloading; `pnpm run build` writes `dist/index.html`.
- `pnpm run ok` runs everything a change must pass: the build, the type check (`tsc`, `strict` with `noUncheckedIndexedAccess`) and lint with fixes (ESLint with typescript-eslint's strict type-checked rules and the house formatting rules). `pnpm run qa` is the same without fixing lint; CI runs it on every push and pull request.
- `AGENTS.md` sums up the rules for changes.

## Where things live

The three layers stay apart: instruments (how a note sounds), tunes (which notes, as data) and the scheduler (when they sound, on the audio clock).

- `src/score.ts`: the `Score` type. A score is plain data: name, bars, steps per bar, step time, swing, room, echo, trim and tracks. A track names its instrument by kind with its settings (`{ kind: "pluck", level: 0.26, bright: 0.55, ring: 1.3 }`), and holds its notes as a line in the notation (or drum bars), its pan, its room and echo sends and its gate.
- `src/notation.ts`: note names to MIDI and the bar parser. A bar is `<note>:<steps>`, `[<note> <note>]:<steps>` for a chord and `_:<steps>` for a rest; a drum bar is one character per step, a digit for a hit and `.` for none. A bar that doesn't add up to the score's steps per bar throws.
- `src/voices.ts`: the nine instruments (pulse, triangle, flute, struck metal, plucked string, pad, round bass, thump, noise hit), one function per kind from its settings to a voice that plays one note.
- `src/player.ts`: plays a score on an `AudioContext` through its room, its echo and the master limiter, with a look-ahead scheduler 1.5 s ahead so a background tab keeps playing. Stopping fades the notes and lets the room and echo ring out.
- `src/render.ts`: renders a score with an `OfflineAudioContext` and measures it: peak, RMS and the largest sample-to-sample step, after the limiter.
- `src/random.ts`: the seeded stream behind every bit of noise, so a score renders the same every time.
- `src/library/`: the tunes as scores, one file each, listed in `index.ts`. `bars.ts` holds the helpers that spell accompaniments out from chord names.
- `src/main.ts`, `index.html`, `style.css`: the page, for now a bare list that plays the library's tunes one at a time.
- `docs/music-lab/`: the audition page with the first six tunes, kept as the reference for how they sound.

## Checking a tune's level

Open the built `dist/index.html` and, in the console:

```js
await larksong.measure(larksong.library[0])  // => { seconds, peak, rms, jump }
```

Every tune's `trim` is set so it renders at RMS 0.056 to 0.065 with a peak of at most 0.49, as in the lab.

## License

[FSL-1.1-ALv2](LICENSE).
