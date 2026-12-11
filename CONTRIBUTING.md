# Contributing to Larksong

Larksong is a small browser app: strict TypeScript under `src/`, built with [Vite](https://vite.dev)
into one self-contained `dist/index.html`, with an optional sample pack beside it. Where the code
lives is in [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md); the rules for a change, written for the
coding agents that do most of the work, are in [`AGENTS.md`](AGENTS.md).

## Setup

You need Node 22.18 or newer (it runs the TypeScript checks directly) and [pnpm](https://pnpm.io),
whose version is pinned in `package.json`:

```bash
git clone https://github.com/janole/larksong.git
cd larksong
corepack enable          # picks up the pinned pnpm
pnpm install
pnpm run ok              # build, type check, lint, data check
```

Then open `dist/index.html` with a double-click. It plays from the file with networking off; the
sample pack loads from `dist/samples/` beside it, and without it every tune still plays,
synthesized. Browsers start sound only after a click or a key, so press Play (or Space).

## Scripts

| Command | What it does |
| --- | --- |
| `pnpm run dev` | Serves the page with reloading. |
| `pnpm run build` | Writes `dist/index.html`, `dist/samples/` (from `public/samples/`) and `dist/music-lab.html`. |
| `pnpm run preview` | Serves the built `dist/`. |
| `pnpm run typecheck` | `tsc`, `strict` with `noUncheckedIndexedAccess`. |
| `pnpm run lint` / `lint:fix` | ESLint with typescript-eslint's strict type-checked rules and the house formatting. |
| `pnpm run test` | The data check (`tools/check-data.mjs`), in Node. |
| `pnpm run ok` | Build, type check, lint with fixes, data check: what every change must pass. |
| `pnpm run qa` | The same without fixing lint; CI runs it on every push and pull request. |
| `pnpm run media` | Captures the README's screenshots and demo video (see [Documentation media](#documentation-media)). |
| `node tools/fetch-samples.mjs` | Rebuilds the sample pack (see [Sample pack](#sample-pack)). |

## The quality gate

`pnpm run ok` runs the build, the type check, lint with fixes and the data check. The data check
runs in Node, with no browser and no audio, in about a minute. It compiles every library tune,
reference recipe, style × progression pairing and reference song, on every machine and with every
sound the mixer offers, and checks that each note is in range and each instrument soundly set up;
that links round-trip; that the trim files name nothing that is gone; that the melody and song
generators keep their rules over many seeds; that chords, note marks and production effects parse
and compile as written; and that the sample pack matches its manifest. Each check module says what
it holds in its header; [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md#checks) has one line per
module.

For a change to docs only, the gate isn't needed.

## Checking a change by hand

There are no browser tests: nothing in `ok`, `qa` or CI opens a browser, and coding agents don't
start one. Larksong has one listener, and rendering audio is heavy. When a change shows in the page
or changes how something sounds, its pull request says what to look at or listen to, and a person
checks it in Chrome:

1. `pnpm run build`, then open `dist/index.html` from the file (and the published page, once merged).
2. Open the DevTools console: no errors, and the network tab shows only the page and `samples/*.js`.
3. Use the change with the keys and links a listener would, and listen to it. Nobody else can
   judge how a tune sounds.

### Render check

Levels need a render, so the render check is a manual step, run when you want to, for instance
after a change to an instrument or the mix. In the console of the built page in Chrome:

```js
await larksong.renderCheck()                   // every tune, one line each
await larksong.renderCheck({ pairings: true }) // plus every style × progression pairing (minutes)
```

A tune fails when a bar is silent (RMS under 0.005), its RMS after the limiter is outside 0.05 to
0.08, its peak is above 0.5, its trim is stale (RMS more than 1 % off 0.065), or two renders differ
by more than 1e-6. Chromium's oscillators differ by a few float32 steps from one render to the
next; the check allows that and nothing more. A pairing plays a stand-in melody, so it may peak up
to 0.52.

### Levelling

Each tune plays at a trim that brings it to RMS 0.065, and a style's trim, levelled on its
reference recipe, is what every recipe in that style plays at. Nobody sets a trim by hand. After
adding or changing tunes, styles, machine voices or machines, run in the same console

```js
await larksong.level()
```

It renders every tune and prints `src/library/trims.json`, `src/blocks/trims.json`,
`src/machines/trims.json` and `src/machines/tune-trims.json`; paste them in and commit them. Until
then a new tune, style or voice plays at trim 1, and the data check lists it as not levelled. Songs
have no trim file: the page levels them as they play. To measure one tune:

```js
await larksong.measure(larksong.library[0])  // => { seconds, peak, rms, jump }
await larksong.inspect(larksong.library[0])  // => everything the render check looks at
```

## Verdicts and the listening loop

The ear is the only judge of a tune, so the page collects verdicts cheaply, and they decide what
stays: tunes, styles and generator rules are kept or dropped by them. While a tune is in hand (in
the library, or rolled in the workshop), mark it **Keep**, **Maybe** or **Drop** with its buttons
or `y`, `m` and `d`; the same key again takes the verdict back. Once it has a verdict, `r` writes a
one-line remark ("wanders", "too busy"). **Unrated first** (`u`) lists the library tunes without a
verdict at the top.

The page keeps verdicts in `localStorage` where the browser allows it; otherwise they last the
visit and the export says so. **Verdicts** (`e`) shows them as text to copy, one line per tune:

```text
# Larksong verdicts, 2026-12-06: 1 keep, 1 maybe, 1 drop; 3 of 6 library tunes unrated.
# One line per tune: the verdict (keep, maybe or drop), the tune's id or recipe link, then the listener's remark, if any.
keep  mothlight     the bells, lovely
maybe the-aqueduct  a bit long
drop  walled-town
```

- A tune is named by its library id, a rolled recipe or song by its link (`#recipe=`/`#song=`
  without the prefix); neither holds spaces.
- On a machine other than the original, the name gets `@<machine>`, e.g. `mothlight@c64`.
- Pasting text in this format and pressing **Import** brings verdicts back, in another browser for
  instance: each line replaces that tune's verdict, the rest stay, `#` and blank lines are skipped,
  and a line that isn't a verdict, a name and an optional remark is reported and skipped.

The loop: listen in the page, export the verdicts, and hand them to whoever changes the code. A
kept rolled tune or song becomes a library file with **Library entry** in the workshop (save it
under `src/library/`, add it to `src/library/index.ts`, then level it).

## Sample pack

`public/samples/` holds the optional pack of recorded instruments, cut from the Versilian
Community Sample Library (CC0) and pinned in `SOURCES.json` by commit and SHA-256. Never edit the
pack scripts by hand: `node tools/fetch-samples.mjs [--pin] [pack ...]` (needs `ffmpeg` with
libopus and the network) downloads the sources, checks them and rebuilds the scripts, and the data
check holds the scripts to the manifest. `--pin` records the SHA-256 of sources that have none yet.
New recordings come only from sources with a clear free licence. How the pack plays is in
[`docs/SOUND.md`](docs/SOUND.md#sample-pack).

## Pull requests

- Branch from a fresh `origin/main` (`feat/…`, `fix/…`, `refactor/…`, `chore/…` or `docs/…`), one
  branch per change.
- Write the description from `.github/PULL_REQUEST_TEMPLATE.md`. Say what to check in Chrome, and
  for a change to how something sounds, that it has not been heard yet.
- `pnpm run ok` must pass. Keep mechanical reformatting in a pull request of its own.
- `main` takes squash merges only: the pull request's title becomes the commit subject and its
  description the message, so keep both accurate. If the branch falls behind, merge `main` into
  it; don't rebase or force-push a pushed branch.
- Update the docs the change touches, as listed in [`AGENTS.md`](AGENTS.md#documentation): keys in
  the README, commands, checks, levelling and the verdicts format here, modules in
  `docs/ARCHITECTURE.md`, notation in `docs/RECIPES.md`, sound in `docs/SOUND.md`.

Every push to `main` publishes `dist/` to GitHub Pages at
[janole.github.io/larksong](https://janole.github.io/larksong/).

## Documentation media

`pnpm run media` builds the page and captures the README media into `docs/media/`:

- `hero.png` - the LS-80 console with a song playing, at 2× device pixel ratio.
- `library.png`, `workshop.png`, `mixer.png` - the strip under Features, at 2×.
- `demo.mp4` - about 50 s with sound: three library tunes, then the workshop rolling new tunes
  and a song. Git ignores it; upload it to GitHub by hand (drag it into the README in the web
  editor and keep the link GitHub gives it).

Add `stills` or `demo` to capture one part. `pnpm run media tour` plays the demo's tour in a
visible window without recording, for a screen recorder of your own.

The stills run in a headless Chrome with the sound muted. The demo plays in real time in a
visible Chrome window that records its own tab, with the sound taken from the page's Web Audio
output, so no system audio driver is needed. Keep that window in front while it records, and
listen to the MP4 before you upload it.

It uses the installed Google Chrome (set `LARKSONG_CHROME=chromium` to use Playwright's own,
after `pnpm exec playwright install chromium`) and needs `ffmpeg` with `libx264` on the `PATH`.
It is run by hand and is not part of `pnpm run ok`.

After a change to the page's look, run it again. What each shot shows is a list of steps at the
top of `tools/capture-media.mjs`: open a link, press a key, wait, take the picture, with an
optional element to crop to (`#workshop` for the console). The steps use links and keys rather
than the page's markup, so a redesign usually only needs the crop selectors checked. `src/` never
imports from `docs/media/`, so it never reaches `dist/`.

## License

By contributing you agree that your contribution is licensed under the project's
[FSL-1.1-ALv2](LICENSE) licence. Recordings in the sample pack keep their own licence (CC0), as
recorded in `public/samples/SOURCES.json`.
