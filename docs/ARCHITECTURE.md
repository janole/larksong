# Architecture

A map of the code. The detail lives in each module's header comment and the one-line JSDoc on its exports.

## Bird's eye

Larksong is a small Web Audio synth and a look-ahead sequencer. Tunes are data: either written out as scores, or compiled from a recipe of blocks (a style, a progression, a key and a tempo) with a written melody or one rolled by a seeded generator. Songs add sections, an arrangement and production. A machine (a set of voices) can play any tune in its own sound, and an optional pack of recordings sits beside the page. Vite builds it all into one self-contained `dist/index.html`.

Three layers stay apart: instruments (how a note sounds), tunes (which notes, as data) and the scheduler (when they sound, on the audio clock).

## Module map

Everything is under `src/`.

**Notation and recipes**

- `score.ts`: the `Score` type: a tune as plain data, with tracks, instruments by kind, sends, lanes and sections.
- `notation.ts`: note names, the bar notation and its marks, and `compileScore`, which turns a score into timed events.
- `recipe.ts`: the `Recipe` type, `compile` (recipe → score) and the recipe link.
- `blocks/`: what recipes are made of: `styles.ts` and `styles-2.ts`, `progressions.ts`, `melodies.ts`, `rhythms.ts` and `motifs.ts`; `index.ts` adds a reference recipe per style; `trims.json` holds the style trims.
- `library/`: the hand-written tunes, one file each, listed in `index.ts`; `bars.ts` spells out accompaniments; `trims.json` holds the tune trims.
- `random.ts`: the seeded stream behind every bit of noise and every rolled melody.

**Harmony and melody**

- `harmony.ts`: meters, modes, keys, scale degrees and chord symbols.
- `voicing.ts`: voice-leads each chord from the one before.
- `melody.ts`: melody generators 2 and 3: a melody from a seed by rules.
- `melody-1.ts`: generator 1, frozen for old links.

**Songs**

- `song.ts`: the song recipe, `compileSong`, the song link, and sections cut out for levelling.
- `song-melody.ts`: song generator 1: a song's melody and hooks from a seed.
- `songs/`: the song blocks: the three synth-pop styles (`aor-shuffle.ts`, `night-drive.ts`, `tv-thriller.ts`), `shape.ts` (progressions poured into a style's shape), `hooks.ts`, and the test style in `index.ts`.

**Sound**

- `voices.ts`: the instruments: one function per kind from its settings to a voice, and each kind's range.
- `eighties.ts`: the 1980s voices and the two drum machines the song styles play.
- `modelled.ts`: the modelled acoustic voices (strings, mallets, piano, choir).
- `samples.ts`: the optional sample pack: ranges, loading from `samples/<pack>.js`, the nearest recording.
- `sampled.ts`: the sampled voices, each with a modelled fallback.
- `machine.ts`: the `Machine` type and `playOn`: each track takes the machine's voice for its role.
- `machines/`: one file per machine (`dx7.ts`, `juno.ts`, `genesis.ts`, `c64.ts`, `parlour.ts`, `recital.ts`), `index.ts` (the list, "Original" first), `auditions.ts` (a short score per voice) and their trim files.
- `machine-switch.ts`: the machine choice as data: the dial's detents, the link field, verdict keys.
- `expression.ts`: automation lanes and seeded human timing.
- `production.ts`: plate, hall and gated reverbs, the stereo delay, bus compressors and saturation.
- `production-demos.ts`: a short score per production effect.
- `mix.ts`: the listener's mix per tune (levels, mutes, swapped drums and sounds) and `applyMix`.
- `player.ts`: the scheduler: plays a score's events 1.5 s ahead through the room, echo, production and limiter.
- `render.ts`: renders a score offline and measures peak, RMS and the largest step.

**Page and views**

- `main.ts` (with `index.html` and `style.css`): the library page, the URL hash, and the `window.larksong` handle for the console checks.
- `workshop.ts` / `workshop-view.ts`: a recipe's parts, rolling some while keeping others, and their console controls.
- `song-workshop.ts` / `song-workshop-view.ts`: the same for songs.
- `mixer-view.ts`: the mixer dialog.
- `ratings.ts`: the listener's verdicts, kept in `localStorage` and exported as text.
- `console-screen.ts`: the console's screen: the roll and its lettering.
- `roll.ts`: a tune's notes drawn as a roll on a canvas.
- `dots.ts`: the dot-matrix display.
- `machine-dial.ts`: the machine dial.
- `deck.ts`: the Style, Edit and More keys that switch the lower deck.
- `compact.ts`: the compact workshop for small or enlarged screens.
- `style-icons.ts`: an SVG icon per style.
- `specimen.ts`: the LS-80 specimen page (`#specimen`), for checking the design system by eye.
- `faceplate.css` (repo root): the LS-80 design system: tokens, skins, key states and parts.

**Checks**

- `check-data.ts`: the data check, run in Node by `tools/check-data.mjs`; it calls all the checks below.
- `check.ts`: shared measurements, plus `renderCheck` and the levelling, which run by hand in the page console.

## Data flow

```mermaid
flowchart LR
    recipe["recipe<br/>(style, progression, key, tempo)"] --> compile
    seed["seed"] --> gen["melody.ts /<br/>song-melody.ts"] --> compile
    written["written melody"] --> compile
    compile["compile /<br/>compileSong"] --> score
    library["library/ score"] --> score
    score["Score (data)"] --> machine["playOn<br/>(machine voices)"]
    machine --> mix["applyMix<br/>(listener's mix)"]
    mix --> events["compileScore<br/>(timed events)"]
    events --> player["player.ts<br/>look-ahead scheduler"]
    player --> voices["voices<br/>(synth, modelled, sampled)"]
    voices --> sends["chorus and sends"]
    sends --> buses["room, echo,<br/>production buses"]
    buses --> limiter["limiter"] --> out["speakers"]
```

The same chain renders offline (`render.ts`) for the render check and the levelling.

## Invariants

- **Same seed, same tune.** Every random choice comes from `random.ts`, so a link or seed always gives the same notes and a score renders the same every time.
- **No network at run time.** `dist/index.html` plays every tune from a file with networking off. The sample pack loads as plain scripts from `file://` too.
- **Everything plays without the sample pack.** Each sampled voice falls back to a modelled one.
- **Scores are plain data.** No functions in a score, so it can go into a link, an export or a check.
- **No globals but two.** `window.larksong` exists for the console checks, and the sample pack's scripts register on `globalThis.larksongSamples`.
- **Trims are measured, never set by hand.** A tune or style without a trim plays at trim 1.

## Checks

`pnpm run test` runs these in Node, with no browser or audio:

- `check-data.ts`: library tunes, auditions, reference recipes and every style × progression pairing compile in range, on every machine, with sound instruments. Links round-trip, trim files name nothing missing, and the generator's rules hold over many seeds.
- `check-chords.ts`: chord symbols parse, voice leading keeps every voice within a fifth, and every loop compiles to the same events as before.
- `check-expression.ts`: note marks round-trip, lanes and human timing are bounded and repeatable, and machines keep only the lanes their voices can move.
- `check-production.ts`: reverb impulses are shaped and repeatable, unsound settings throw, and no loop turns an effect on.
- `check-voices.ts`: the 1980s, modelled and sampled voices keep their declared ranges and play every library tune in range.
- `check-samples.ts`: `public/samples/SOURCES.json` pins every pack (CC0, commit, SHA-256) and covers each pack's range.
- `check-song.ts`: the written test song compiles, its link round-trips, and its sections, key change and half-time hold.
- `check-song-melody.ts`: song generator 1's rules hold over 200 seeds per song style.
- `check-arrangement.ts`: every song style holds its arrangement over each of its forms in three keys.
- `check-styles.ts`: each synth-pop style's forms and reference song compile, round-trip and last two to four minutes.
- `check-song-workshop.ts`: the song workshop's dice keep their locks and make songs that compile.
- `check-mix.ts`: every tune plays in range with each drum machine and each sound the mixer offers, and stored mixes read back.

The render check and the levelling need audio, so they stay manual steps in the console of the built page (`check.ts`).
