# Larksong

Tunes for small games and pages, written and generated in code and synthesized in the browser: no audio files, no samples, no network.

The project starts from six tunes written for [Mosslight](https://github.com/janole/mosslight)'s soundtrack. They play today from one plain file: open [`docs/music-lab/music-lab.html`](docs/music-lab/music-lab.html) with a double-click. [`docs/music-lab/README.md`](docs/music-lab/README.md) says what they are and how the file works.

## Where it is going

The app plays the six tunes from TypeScript modules on a library page, and a recipe compiles a tune from blocks (eighteen styles, six of which play the six tunes again from recipes, and fifty-six progressions), with a written melody or one generated from a seed; the workshop beside the library picks or rolls each part of a recipe. The rest is to come. The plan, in steps:

1. **A library.** The lab's synth and sequencer as TypeScript modules, and the tunes as data, with a page to browse and play them. More hand-written tunes follow.
2. **Blocks.** A tune put together from parts: a style (instruments and rhythm patterns), a chord progression, a tempo and a key.
3. **A generator.** A seeded melody generator on plain rules (chord tones on strong beats, a form, a motif repeated and developed, rhythms in the style's character), so that a seed always gives the same tune and no language model is needed to play one.

## Working on it

The sources are strict TypeScript modules under `src/`, built with [Vite](https://vite.dev) into one self-contained `dist/index.html` that opens from a file with networking off.

- Node 22.18 or newer (it runs the TypeScript checks directly) and [pnpm](https://pnpm.io) (the version is pinned in `package.json`; `corepack enable` picks it up). Run `pnpm install` once.
- `pnpm run dev` serves the page with reloading; `pnpm run build` writes `dist/index.html`.
- `pnpm run ok` runs everything a change must pass: the build, the type check (`tsc`, `strict` with `noUncheckedIndexedAccess`), lint with fixes (ESLint with typescript-eslint's strict type-checked rules and the house formatting rules) and the data check (below). `pnpm run qa` is the same without fixing lint; CI runs it on every push and pull request.
- There are no browser tests for now: nothing in `ok`, `qa` or CI opens a browser. The render check and the levelling (below) are manual steps in the console of the built page. Automatic browser checks may come back if the project goes beyond its one listener.
- `AGENTS.md` sums up the rules for changes.

## Where things live

The three layers stay apart: instruments (how a note sounds), tunes (which notes, as data) and the scheduler (when they sound, on the audio clock).

- `src/score.ts`: the `Score` type. A score is plain data: name, style, key, tempo, meter, bars, steps per bar, step time, swing, room, echo, optional production, a song's sections (see "Songs" below), trim and tracks. A track names its instrument by kind with its settings (`{ kind: "pluck", level: 0.26, bright: 0.55, ring: 1.3 }`), and its role (`lead`, `harmony`, `bass`, `pad`, `arp`, `kick`, `snare`, `hat` or `perc`, so a machine knows which of its voices plays it), and holds its notes as a line in the notation (or drum bars), its pan, its room and echo sends, its gate and an optional chorus. A track may also set its `glide` time, seeded `human` timing and automation `lanes` (see "Expression" below), and its sends to the plate, hall, gated reverb and stereo delay and its `drive` (see "Production" below); left out, it plays as before.
- `src/notation.ts`: note names to MIDI and the bar parser. A bar is `<note>:<steps>`, `[<note> <note>]:<steps>` for a chord and `_:<steps>` for a rest; a drum bar is one character per step, a digit for a hit and `.` for none. A bar that doesn't add up to the score's steps per bar throws. A note or chord may carry marks after its length (see "Expression" below).
- `src/expression.ts`: automation lanes and human timing as data: which parameters a track's lanes may move, a lane's value at any bar, and the seeded early and late offsets.
- `src/production.ts` (and `src/production-demos.ts`, a demo per effect): the plate, hall and gated reverbs' impulse responses (shaped noise, the same samples on every run), the stereo delay, the bus compressors and track saturation as Web Audio nodes, which effects a score turns on, and the bounds its settings must keep (see "Production" below).
- `src/voices.ts`: the twelve instruments, one function per kind from its settings to a voice that plays one event, and each pitched kind's note range (`ranges`). The lab's nine: pulse, triangle, flute, struck metal, plucked string, pad, round bass, thump, noise hit. The machines' three: `fm` (two to six operators, each a sine at a ratio of the note with its own envelope, wired by the operators it modulates, one or more with self-feedback; a modulator drives carriers only, since it modulates frequency rather than phase as the chips did, and a chain of modulators warbled), `analog` (sawtooth, pulse with a width sweep and a sub octave into a resonant lowpass, steeper with two stages, an envelope on the cutoff and optional drive) and `sid` (the C64's triangle, sawtooth, pulse with a width sweep and pitched noise, ring modulation, hard sync, the multimode filter, and chords as fast arpeggios). `fm` and `sid` play drums with a fixed `note` and a pitch `sweep`.
- `src/eighties.ts`: the 1980s voices the song styles will play (see "1980s voices" below): each pitched voice with its instrument, its role, the range it plays well (inside its kind's) and the chorus or glide its track wants; a LinnDrum-style and a CR-78-style kit, each piece with its role; and the gated tom fill.
- `src/machine.ts`: the `Machine` type and `playOn`, which plays a score on a machine: each track takes the machine's voice for its role (see "Machines" below).
- `src/machines/`: the first four machines, one file each with its voices and the machine that plays tunes with them (`dx7.ts`, `juno.ts` with the Juno's chorus modes, `genesis.ts`, `c64.ts`); `index.ts`, the list of machines with "Original" first, and `onMachine`; and `auditions.ts`, one short score per machine voice and per 1980s voice (a kit counts as one) so each can be heard, levelled and render-checked on its own. `trims.json` holds each audition's trim and `tune-trims.json` each library tune's trim on each machine, as `larksong.level()` measures them in the page.
- `src/player.ts`: plays a score on an `AudioContext` through its tracks' choruses, its room, its echo, its production and the master limiter, with a look-ahead scheduler 1.5 s ahead so a background tab keeps playing. A loop plays round and round; a song plays once and stops 1.5 s after its last bar, unless the song loop is on. Stopping fades the notes and lets the room and echo ring out. `switchTo` puts the same tune on another machine in place of the one playing from the next bar on.
- `src/machine-switch.ts`: the machine choice as data: the default (Original), stepping the dial, the dial's detent angles, the `machine` field in links and the reference a verdict is kept under per tune and machine. `src/machine-dial.ts` is the Workshop's dial on the page.
- `src/render.ts`: renders a score with an `OfflineAudioContext` and measures it: peak, RMS and the largest sample-to-sample step, after the limiter.
- `src/check.ts`: what the render check and the levelling measure in the page: notes against each instrument's range, level, the quietest bar, the difference between two renders, and the trim that reaches the target RMS of 0.065; and `renderCheck`, the render check itself.
- `src/check-data.ts`: the data check, which needs no audio and runs in Node, with the checks of `src/check-chords.ts`, `src/check-expression.ts`, `src/check-production.ts`, `src/check-voices.ts`, `src/check-song.ts` and `src/check-song-melody.ts`.
- `src/harmony.ts`: meters, modes (major, minor, dorian, mixolydian), keys, scale degrees and the chords roman numerals name (triads, sevenths, ninths, sus, slash and borrowed chords, each knowing its tones, tensions and bass). `src/voicing.ts` voice-leads a chord from the one before.
- `src/melody.ts`: the melody generator (generators 2 and 3): a melody for any progression, meter, lead range and style's rhythm cells from a seed and a density (see "Generated melodies" below). `src/melody-1.ts` is generator 1, frozen, for links rolled before generator versions.
- `src/recipe.ts`: the `Recipe` type and `compile`, which turns a recipe into a score, and the recipe's link (`encodeRecipe`, `decodeRecipe`); see "Recipes" below.
- `src/song.ts`: the song recipe and its compiler (`compileSong`), the song style, section and form types, the song link (`encodeSong`, `decodeSong`), and for the levelling a song's loudest section and a section cut out as a score of its own; see "Songs" below. `src/song-melody.ts` is song generator 1, which rolls a song's melody from a seed. `src/songs/index.ts` holds the song blocks: for now a test style, the written test song and two forms whose melody is rolled; `src/songs/hooks.ts` the hand-written hooks a rolled song may take.
- `src/blocks/`: the blocks recipes are made of: `styles.ts` (the six lab styles, each with its accompaniment variants) and `styles-2.ts` (the second set of twelve), `progressions.ts` (fifty-six), `melodies.ts` (the six tunes' melodies), `rhythms.ts` (each style's rhythm cells for generated melodies) and `motifs.ts` (thirty hand-written motifs a generated melody may begin with), and in `index.ts` one reference recipe per style, which plays that style's lab tune, or a seeded melody for a style of the second set. `trims.json` holds each style's trim, as `larksong.level()` measures it in the page.
- `src/random.ts`: the seeded stream behind every bit of noise and every generated melody, so a score renders the same every time and a seed always gives the same tune.
- `src/library/`: the tunes as scores, one file each, listed in `index.ts`. `bars.ts` holds the helpers that spell accompaniments out from chord names. `trims.json` holds each tune's trim, as `larksong.level()` measures it in the page.
- `tools/check-data.mjs`: the data check, in Node.
- `faceplate.css`: the LS-80 system: tokens (spacing, type, keycap, radius, rim and shadow, in rem so they follow the browser's text size, and colours named by role: surface, screen, accent, key, lamp, fader), skins that give those roles their values (`.ls80` wears the LS-80 skin; `.cs-skin-dark` is a second skin, used only in the specimen), one rule per key state (resting, held down, latched, selected, disabled, focused) shared by every key family, and the chassis, glass, keys, lamps and faders. A part placed in a `.cs-slot` sizes itself from the slot's width with container queries; touch screens get caps of at least 44 CSS pixels. The Workshop's machine dial sits in the dial mount beside Play.
- `src/specimen.ts`: the specimen, a page not linked from the app (open the built page with `#specimen`): every key family in every state, the lamps, faders, fields and glass, the screen's roll for one tune with its playhead part-way, the parts in slots of 12, 21 and 34 rem, and a panel that overrides only `--cs-accent` and its glows, with keys for the skin and the text size. Check the system there by eye.
- `src/main.ts`, `index.html`, `style.css`: the page, with its two views: the library and the workshop (see below). `src/console-screen.ts` draws the workshop console's screen: the roll with `src/roll.ts` in the skin's screen colours, and its lettering with `src/dots.ts`, a dot-matrix display on a canvas (for a song, its section and the bar within it, and a roll that scrolls with the playhead), and `src/style-icons.ts` holds an icon per style for its keys.
- `src/workshop.ts`: the workshop's rules: the parts of a recipe, the written melodies that fit a style and a progression, rolling some parts while keeping the others, and a rolled tune written out as a library file. `src/workshop-view.ts` holds its controls on the console: the part keys and locks, the style keys, the sliders and the melody fields. `src/deck.ts` wires the Style, Edit and More keys that switch the console's lower deck, and `src/compact.ts` moves Roll all, the verdicts, the recipe and the shortcuts to their places in the compact Workshop.
- `src/ratings.ts`: the listener's verdicts (keep, maybe or drop, with a remark): stored in `localStorage`, and written to and read from the export text.
- `src/roll.ts`: draws a tune's notes as a roll on a canvas, for the page's rows and its panel and, in the skin's colours, the workshop's screen.
- `docs/music-lab/`: the audition page with the first six tunes, kept as the reference for how they sound.

## The library page

Open `dist/index.html` (after `pnpm run build`) with a double-click. Every tune is a row with its key, tempo, meter, the length of one pass and a small roll of its notes, grouped under its style. The buttons above the list show one style; the box beside them finds tunes by name, style or key.

One click on a row plays it, a second stops it, and a click on another row switches: only one tune plays at a time. The panel at the top keeps the tune in view with its roll, the bar now sounding and the volume, which the page remembers where the browser allows. The tune is in the URL as `#tune=<id>`, so a link opens the page on that tune; browsers only start sound after a click or a key, so it waits for Play (or Space).

Keys: `↑` `↓` (or `j` `k`) choose a tune, `Enter` plays it, `Space` plays or stops, `n` `p` play the next or previous tune, `0` to `9` pick a style (0 for all), `/` finds, `Escape` stops (or clears the search), `-` and `+` set the volume, `[` and `]` (or `,` and `.`) step the machine (see "Machines" below), `y` `m` `d` give a verdict, `r` writes a remark, `u` lists unrated tunes first, `e` opens the verdicts to export or import, `l` switches songs between playing once and looping (see "Songs" below) and `w` switches to the workshop.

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

**Workshop** at the top of the page (or `w`) switches from the library to the workshop, where a tune is put together from the parts of a recipe (see "Recipes" below), by hand or by dice. The workshop is drawn as one beige 1980s desktop unit, the LS-80, with an amber dot-matrix screen; its **Library** tab (or `w`) leads back. The screen shows the tune's name, a roll of its notes like the library's (a colour per part, the melody amber and on top, a faint line per bar and the drums as ticks along the bottom) with the bar now sounding lit and a playhead, and in dot-matrix lettering its meter, tempo and key, its length and the bar now sounding. Below the screen, the Play key stays pressed and lit amber during playback, like a selected style key. Press it again or use Space to stop. Beside it are the output meters (the left and right peaks after the volume), the volume, and the recipe link.

On a laptop or desktop window (wider than 62.5em and at least 44em tall, so 1000 × 704 CSS pixels at the default text size) the console fills the window without page scrolling, and the screen's roll takes whatever height is left. The lower deck holds two panels: **Edit** (the part keys and locks, the melody and seed, the chords and the sliders) and **Style** (the style keys). With room for both (at least 80em wide and 60em tall, so 1280 × 960 pixels at the default text size) they show together; on a shorter or narrower window the deck's **Style** and **Edit** keys (or the arrow keys once one is focused) switch it in place, and the panel shown scrolls if it still doesn't fit. Play, Roll all and the verdicts stay on the console above the deck throughout. The sizes are in em, so a larger text size in the browser moves a window to a roomier arrangement.

A narrower or shorter window (a phone, or a laptop with enlarged text) gets the compact Workshop, which fits the window too: the screen, then a listening strip with Play, the machine dial, Roll all and the verdicts, then the deck's **Style**, **Edit** and **More** keys over one panel that scrolls. **More** holds the recipe link with Copy link and Library entry, the output meters and the volume, the remark, the verdict export and the list of shortcuts. A short, wide window (a phone on its side) puts the screen on the left and the strip and the deck on the right. Below 42em of height (20em on a wide window) the page scrolls instead. On a touch screen every key is at least 44 CSS pixels.

Each part of a recipe has a key: the **style**, the **chords** (the progression), the **key**, the **tempo** and the **melody**. Pressing one (or `1` to `5`) rolls that part, and a lock key under each keeps its part when the tune is rolled, so "this style, anything else" is a lock and a roll. The orange **Roll all** key (`x`) rolls every part that isn't locked; its lamp is lit while one is free, and with every part locked the locks blink instead. Below them, a part is set by hand: a key for each style, the chords from a list or one step at a time, sliders for the tempo (within the style's range), the key's tonic (the mode is the progression's), and, for a melody rolled from a seed, its density and motif (a hand-written motif in the style's meter the melody begins with and develops, or none; see "Motifs" below). The melody field picks a written melody where one fits the style's meter and the progression, or one rolled from a seed; the seed (in base 36) can be typed, and the dice beside it roll a new one, keeping the density and the motif. A rolled melody takes one of the style's motifs half the time. Whatever changes, the rest is mended to fit: a tempo outside a new style's range moves to its nearest end, and a written melody that no longer fits, or a motif not in the new style's meter, gives way to a rolled one. The first visit rolls a tune.

The recipe is in the URL as `#recipe=<link>` and shown on the console; **Copy link** (`c`) copies a link that opens the workshop on that tune, which, like a library link, waits for Play. A rolled tune is rated like a library tune with the **Keep**, **Maybe** and **Drop** keys (`y` `m` `d`) and a remark (`r`), and its verdict goes into the same export (**Verdicts**, `e`). Once a tune is kept, **Library entry** writes it out as a library file, its notes as written so a later change to the generator leaves it as it was heard: save it under `src/library/`, add it to `src/library/index.ts` and level it with `larksong.level()` in the page (it plays at trim 1 until then).

A rolled tune plays at its style's trim, so some come out louder or softer than the library (see "Generated melodies" below); the volume and the limiter take care of the rest.

## Recipes

A recipe is a tune named by its parts: a style, a progression, a key, a tempo and a melody. `compile` turns it into a score, so the player, the checks and the page never see where a tune came from.

```ts
{ style: "music-box-waltz", progression: "mothlight", key: { tonic: "e", mode: "minor" }, tempo: 84, melody: { written: "mothlight" } }
```

- A **progression** is roman numerals in a mode, one per bar or two joined by `-` (half a bar each), 8 or 16 bars, with its A and B sections and a mood. Upper case is major, lower case minor, `°` diminished; a numeral whose case doesn't match its degree in the mode throws, except `V`, which is always the major dominant (with the raised leading tone, as in harmonic minor). A figure inverts a chord: `V6` has its third in the bass, `I64` its fifth. `i VII i v` in dorian plays in any key.
  - Richer chords add a suffix: `7` a minor seventh (`V7` the dominant seventh, `ii7` a minor seventh), `maj7` a major seventh, `9` a minor seventh and a ninth, `add9` a ninth, `add6` a sixth (spelled so because `6` already inverts), `m7b5` the half-diminished seventh on a lower-case numeral (`viim7b5`), and `sus2` or `sus4` (upper case) the 2nd or 4th in place of the third (`V7sus4`). A slash puts any degree in the bass: `IV/V`, `I/iii`, `I/bVII`. A chord knows its tones (root, third, fifth, seventh) apart from its tensions (the ninth, the added sixth) and its bass, so a melody rule or a clash check can tell them apart.
  - A borrowed chord is written as it sounds: a numeral whose quality isn't its mode's is allowed when the parallel major or minor has it on the same root (`iv` in major, `IV` in minor), and an accidental puts the root a semitone off the major scale's degree (`bVI`, `bVII`, `bIII`, `bII`), with the quality its case says. Anything else still throws (`III` in major: write `bIII`).
  - A key change is a token between bars: `+2` moves every chord after it up a whole step, `-1` down a semitone, counted from the progression's start (`I vi IVadd9 V7sus4 +2 I vi IVadd9 V7sus4`). Each chord carries the shift as its `key`.
  - None of the library's progressions uses these yet: they are for the songs to come, and every loop compiles to the same notes as before.
- A **style** is a meter, a tempo range, the rhythm cells its generated melodies are made of, the room and echo, the lead (its instrument and range) and the other tracks. A track's pattern is one bar in the notation with chord terms for notes: `R` the root, `B` the bass note (the root unless the chord is inverted), `3` and `5` the third and fifth above the root, `C` the whole chord with each tone in the octave from the track's lowest note (which keeps a pad's voicing close from chord to chord), `C1` to `C5` the first to fifth note of that chord counting up (for arpeggios that start from the same floor whatever the chord; `C` includes a seventh and tensions), `V` the whole chord voice-led: each voice moves to the nearest tone of the next chord within the track's register, none by more than a fifth, in the shape the track's `voicing` names (`close` within an octave, the default, `drop2`, or `spread` over an octave), `_` a rest, and terms in brackets sound together (`[R 5]:12`, a drone's open fifth); each `'` lifts a term an octave and each `,` lowers it. A term may carry the note marks of "Expression" after its length (`R:2!`, `5:4/1*` in a melody), and they pass into the score; where a term is split at a two-chord bar's middle, both halves keep its velocity, the second its fall and the first the rest. A root is the lowest note of its pitch class in the track's register; a track may list several patterns, and each bar takes the first whose notes stay in the register. A track may also have `split` patterns for a bar that changes chord halfway, and `ends` patterns for the last bar of an A or a B section (the 16-bit town's harp run). A drum track is played as written.
- A style's **groups** give other ways for some of its tracks to play: each group is tracks that change together (the chiptune's arp and bass, or its drums), so they agree, with two or three variants of patterns or drum bars besides the tracks as written. A seeded melody by generator 2 picks one per group from its seed (from a stream of its own, so the melody's notes don't change), and the B section takes another one half the time; the score's blurb names the picks. A written melody, and generator 1 (whose links the first listen rated), plays the tracks as written, so the reference recipes still reproduce the lab tunes note for note. The link stays the same: the choice comes from the seed.
- A **written melody** is bars of scale degrees (`1` to `7`, `#` or `b` in front for a note outside the mode, `'` and `,` for octaves) over a named progression and meter. It follows the key, and the style's lead plays it in the octave that fits the lead's range, nearest the middle of it.
- A melody can also be **generated**: a seed (0 to 2³² − 1), a density (`sparse`, `medium` or `busy`) and the generator version, `melody: { seed: 100, density: "medium", generator: 2 }`, and from generator 2 on a motif the melody begins with, `motif: "fanfare"`, in the style's meter. See "Generated melodies" and "Motifs" below.

A recipe packs into a short link fragment, `1.smusic-box-waltz.pmothlight.kem.t84.wmothlight`, and back. As in BeepBox's song links, it starts with a version, so old links keep decoding when the format changes, and each field starts with a one-letter tag: `s` style, `p` progression, `k` key (tonic with `s` for sharp, then `M` major, `m` minor, `d` dorian or `x` mixolydian), `t` tempo, then `w` and a written melody's id, or `r` and a seed in base 36 followed by `d` and the density's first letter, `g` and the generator, and `m` and the motif if there is one (`1.smusic-box-waltz.pmothlight.kam.t84.r2s.dm.g2`, `….dm.g2.mlilt-up`). A seeded link without `g` was rolled before generators had versions and plays by generator 1, so it keeps its notes. Unlike BeepBox, blocks are named by id rather than by their position in a list, so adding or reordering blocks breaks no link.

The first blocks are the styles of the six tunes, each of which plays its tune again from a recipe, their six progressions and melodies, and ten more progressions:

| Style | Plays again | Tempo range |
| --- | --- | --- |
| `chiptune` | Cloak & Lantern | 112 to 144 |
| `medieval-folk` | Over the Log Bridge | 60 to 84 |
| `music-box-waltz` | Mothlight | 72 to 96 |
| `16-bit-town` | Walled Town, but for four bars (below) | 96 to 120 |
| `ambient` | The Aqueduct | 64 to 88 |
| `cosy-guitar` | Evening Walk | 88 to 112 |

The progressions are the six tunes' (each with the tune's id) and `four-chords`, `doo-wop` and `canon` in major, `lament`, `falling-leaves` and `night-road` in minor, `dorian-vamp` and `reel` in dorian, `open-road` and `sea-breeze` in mixolydian, in 8 and 16 bars. `four-chords` and `dorian-vamp` were 8-bar loops and are now 16 bars, keeping their loop in the A section and moving away from it in B, since tunes over them were dull.

The second set adds twelve styles, written for themselves rather than from a lab tune, so each reference recipe plays a seeded melody (the current generator, seed 1, medium density) over a progression that suits it. Every instrument is one of the twelve kinds in `src/voices.ts` with its own settings, so the kinds' declared ranges hold for them; each has variants for its accompaniment as the lab styles have:

| Style | Meter | Lead and accompaniment | Tempo range |
| --- | --- | --- | --- |
| `lullaby` | 3/4 | a celesta (`struck`) over a soft harp (`pluck`), a triangle pad and a round bass (`sub`), no drums | 60 to 76 |
| `sea-shanty` | 6/8 | an accordion (`analog`, detuned saw and pulse) over its own off-beat chords, a plucked bass, stamps and claps | 80 to 104 |
| `harpsichord-dance` | 3/4 | a minuet: a bright harpsichord (`pluck`) over a left hand and a plucked bass, no drums | 92 to 120 |
| `marimba-island` | 4/4, swung | a steel pan (`struck`) over a marimba (`struck`), a plucked bass in three-three-two, congas (`thump`) and a shaker | 96 to 120 |
| `winter-bells` | 3/4 | a glockenspiel (`struck`) over a celesta, soft strings (`pad`), a round bass and sleigh bells (`hit`) | 80 to 104 |
| `desert` | 4/4 | a breathy ney (`flute`) over an oud (`pluck`), an open-fifth drone and a darbuka's dum and tek | 80 to 104 |
| `dungeon` | 4/4 | a hollow reed (`flute`, odd harmonics) over a tolling bell (`struck`), a dark drone, a deep bass, a heartbeat and a drip | 60 to 84 |
| `title-fanfare` | 4/4 | a trumpet (`analog` brass) over horn chords and strings, a bass, timpani (`thump`), a snare and a cymbal every four bars | 96 to 120 |
| `boss-fight` | 4/4 | a filtered sawtooth (`sid`) over pulse power chords, a pumping triangle bass and hard drums | 140 to 168 |
| `synthwave` | 4/4 | a detuned analog lead with a chorus over a swelling pad, a sixteenth arpeggio, an eighth-note bass (all `analog`) and a big snare | 84 to 108 |
| `lo-fi` | 4/4, swung | a soft two-operator lead over electric-piano chords (both `fm`), a round bass and dusty drums | 70 to 88 |
| `campfire` | 6/8 | a reedy harmonica (`flute`) over a picked guitar (`pluck`), a log drum and a shaker | 56 to 76 |

It also adds forty progressions, all of 16 bars, with A and B halves of eight and a second half that moves away from the first: ten in major (`homecoming`, `village-fair`, `lantern-parade`, `golden-hour`, `snowfall`, `quest-begins`, `rocking-chair`, `meadow`, `the-ascent`, `round-the-fifths`), twelve in minor (`catacombs`, `sandstorm`, `last-stand`, `iron-gate`, `moonlit-shore`, `the-chase`, `old-tower`, `ghost-ship`, `winter-road`, `the-vault`, `ember`, `lighthouse`), six in dorian (`green-hills`, `foggy-moor`, `smugglers-cove`, `harvest-dance`, `market-day`, `stone-circle`) and twelve in mixolydian (`high-seas`, `tavern-song`, `sunlit-road`, `bonfire`, `trade-winds`, `mountain-pass`, `the-voyage`, `rolling-hills`, `wanderer`, `jubilee`, `northern-lights`, `dockside`). Any style plays over any of them; a style's mood is not tied to a mode.

The 16-bit town voices every chord by one rule, so it plays Walled Town with two differences: the pizzicato's G minor is g3 bb3 d4 rather than bb3 d4 g4 (bars 11 and 15), and over C/E the bass alternates e2 with g2 rather than c3 (bars 2 and 6). The reference recipe declares these bars, and the check holds it to exactly them.

### Generated melodies

`generateMelody` in `src/melody.ts` writes a melody for a progression's chords, a meter, the lead's range and the style's rhythm cells from a seed. It works by rules, not by chance alone, and the same inputs give the same notes on every machine. This is generators 2 and 3: generator 3, which new rolls use, is generator 2 with one more rule (no cross relation, under Pitch below). A seeded recipe names its generator, and every generator keeps making the notes it made, so a rated seed always sounds as it did (generator 1, the first, lives on in `src/melody-1.ts`).

- **Form.** Four-bar phrases, in a form the seed picks: A A′ B A″, AABA, ABAC or call and response over sixteen bars; A A″, AA, AB or call and response over eight. The form gives each bar a role: a statement of the phrase's motif, the statement repeated or developed, a free bar, a half close (where a phrase or a two-bar call stops on any chord tone), or a cadence. A returning A starts as A did; B and C have their own rhythm and climb to the tune's top.
- **Development.** A bar that comes from the statement is the statement again over its own chord (moved by the chord's root, with a changed tail), or the statement developed: moved a step or a third up or down the scale (a sequence), turned upside down around its first note (an inversion), or cut to its first half (its first beat in 3/4) and repeated, each time a step on (a fragmentation). A call's answer is most often a development.
- **Rhythm.** Each style has at least eight one-bar rhythm cells per density, written for its character (`src/blocks/rhythms.ts`): the jig and its lilt for medieval folk, the waltz's long first beat, running sixteenths and off-beat pushes for chiptune, laid-back entries after the beat for cosy guitar, long tones for ambient. A cell may have rests, dotted and syncopated notes, and repeated notes (`=`). A free bar takes the statement's cell, changes it a little (a long note split, two notes joined, a weak note left out) or takes another of the style's cells. A close lands on a long note, sometimes with notes that lead on; the last bar leaves room and has a pickup into bar 1.
- **Pitch.** Every note sounding on a strong beat (the downbeat, the middle of a bar of four beats or two, a chord change) is a tone of the chord there. A weak note that is not a chord tone is reached and left by step (or repeats a note), as a passing or neighbour note; over a chord with a tone outside the mode, such as `V` in minor, weak notes take the chord's tone (the raised seventh) rather than the mode's, and the sixth below it is raised too, as melodic minor does. From generator 3 on, two neighbouring notes never step by a semitone between a degree's natural and altered forms, a cross relation (the B♭ over F major followed by the B♮ over A major in D minor that sounded wrong going into `V`); generator 2, which allowed it in about one tune in nine outside major, keeps its notes. No move is wider than an octave, and a leap of a fourth or more turns back by step. A cadence lands on the chord's root or third, the root where it can, and a phrase's last note lands within a fourth of the tune's first, so the next phrase can start there.
- **Character.** The seed also picks how the tune moves: its span (from a ninth to a twelfth) and where it sits in the lead's range, how readily it leaps, how often it repeats a note unasked, and a contour for each statement (a turn, a leap up or down and back, an arpeggio, rising repeated notes, an octave leap, or the plain arch). Each phrase has one highest note, in any of its first three bars.

Pitches are found phrase by phrase: a pass back from the cadence marks which notes can still lead to a phrase that keeps every rule, and a pass forward takes, note by note, the one nearest its target (the note the bar it repeats or develops has there, the statement's contour, or an arch up to the peak and down to the cadence) in an order the seed shuffles. A phrase whose moves are too seldom steps for its character, or that fits nothing, is planned again. As a last resort a weak note may leave by a third (an escape tone), and a melody begins again from the seed's next numbers.

The data check generates a melody with 40 seeds for every style and progression (40,320 melodies over 18 styles and 56 progressions) and holds every one to the rules that guard against mistakes: each strong beat a chord tone, no note clashing with its chord (the mode's note where the chord has altered it, as B♭ under G major in C minor), no cross relation between neighbouring notes, no leap over an octave, every leap of a fourth or more turned back by step, a range within a twelfth, and the same notes from two runs. It doesn't require sameness: it reports variety per style instead (how many different first bars, how many different bar rhythms a tune has, and how often each form and development comes up), and fails only if a form never comes up. It also checks that every style has eight rhythm cells per density, and that a few links the listens rated still play their generator's notes exactly (generator 1's from the first listen, generator 2's from the second). These numbers say the rules hold, not that the tunes are good: that is for the ear.

At its style's trim, levelled on the style's written melody, a generated tune can come out louder or softer than that: over 200 recipes rolled whole, ambient lands at RMS 0.069 to 0.093 and the music-box waltz at 0.060 to 0.081 (busy melodies are the loudest), the other styles within 0.061 to 0.070, and 13 of the 200 leave the window of 0.05 to 0.08; the 16-bit town, chiptune and ambient peak up to 0.55 before the limiter catches them. The ear decides whether that matters.

In the console of the built page:

```js
const score = larksong.compile(larksong.decodeRecipe("1.smusic-box-waltz.pmothlight.kam.t84.wmothlight"), larksong.blocks)
await larksong.measure(score)  // Mothlight in A minor
const rolled = larksong.compile(larksong.decodeRecipe("1.smusic-box-waltz.pmothlight.kam.t84.r2s.dm.g2"), larksong.blocks)
larksong.player.play(rolled)   // a medium melody from seed 100 over the same chords, by generator 2
```

### Motifs

`src/blocks/motifs.ts` holds thirty hand-written motifs: fourteen in 4/4, eight in 3/4 and eight in 6/8, each one or two bars in scale degrees with a name, a mood and what makes it itself (a repeated note and a leap, a turn, a rest on the downbeat, an octave leap, a dotted figure). A note is a degree with its length in sixteenths, as in a written melody (`5:4`, `#4:2`, `1':2`, `_:2` for a rest), and a motif is written as over the tonic chord: strong beats on `1`, `3` or `5`, other notes reached and left by step, a leap of a fourth or more turned back by step, so the rules keep it as written.

A seeded recipe by generator 2 that names a motif begins with it: the motif is the first phrase's statement, in its own rhythm, moved by scale degrees to the first bar's chord, and its notes are the targets the generator aims at most of all. The rules still come first, so a note that would break one is bent to the nearest that doesn't. The bars after it repeat and develop it as they would a statement of the generator's own (a sequence, an inversion, a fragmentation, the tail changed), the free bars vary its rhythm, and every returning A starts with it again. A two-bar motif takes a form whose second bar may hold it; its second bar meets whatever chord the progression has there and bends to it. The tune's range is moved, as little as it can be, so the motif fits with room for the phrase's peak above it, and the peak falls outside the motif's bars. A recipe without a motif plays as before, note for note. A motif's id is in every link that names it, so a motif, once rolled, stays as it is: a new idea is a new motif.

The data check generates 2 melodies on every motif for every style in its meter and every progression (23,520), holds them to the same rules as the melodies above, and reports how many of each motif's first-bar notes come out as written; a motif that keeps fewer than 80 % fails, since its writing fights the rules. Every pairing also compiles with a motif, and its link survives.

## Expression

What turns a played note into a performed one. All of it is off unless a score asks for it, so every loop plays as before. None of it has been heard yet.

- **Velocity marks.** After a note's or chord's length: `!` an accent (velocity 1.25 against an unmarked note's 1), `?` a ghost note (0.4), or `^1` to `^9` that many ninths (`a4:2^7`). One per note. The player's small velocity spread still applies on top.
- **Glide and bends.** `~` glides into a note from the note before (portamento), which must be a single note ending where this one starts; the first note of a line glides from the line's last. The glide takes the track's `glide` time (0.08 s by default), at most 80 % of the note. `/` bends up into a note from a whole step below, `/1` to `/9` from that many semitones, in 0.12 s (at most half the note). `-` falls a whole step at the note's end, `-1` to `-9` semitones, over its last 0.2 s and into the release. `*` adds a vibrato that comes in after 0.3 s and deepens to 30 cents over 0.8 s. A note glides or bends in, not both, and a chord doesn't glide: `e5:4/1*`, `g5:4-3`, `a5:8~`. Every pitched kind but the drums bends (all oscillators of a note move together through their detune, so an FM voice keeps its ratios).
- **Automation lanes.** A track's `lanes` move one parameter each over the bars: `{ param: "cutoff", points: [[0, 0], [4, 2]] }` is a curve of points (a bar position, 0 to the loop's end, and a value), straight between them and held outside them; every loop plays it again. On the track: `level` (a gain on top of the mix, 1 as written, up to 2), `room`, `echo`, `plate`, `hall`, `gated` and `delay` (the send, 0 to 1, in place of the track's) and `chorus` (the chorus's mix, for a track with a chorus). In the voice, for kinds that declare it: `cutoff` (octaves above or below the filter as written, ±4: `analog`, `pad`, `sid` with a filter, `pulse` with a cutoff) and `width` (added to the duty: `analog` with a pulse, an unsynced `sid` pulse; the duty and its sweep stay at least 0.05 inside the period). A voice lane follows the curve through each note, so a held pad opens across its bar. A machine keeps only the lanes its voice for the track can move, and scales the send lanes by its wetness.
- **Human timing.** A track's `human` (seconds, up to 0.05) lands each note early or late by up to that much, from a stream seeded by the track's place in the score: the same on every play. A drum track wants a few milliseconds, a pad more.

A score with any of this that a track can't do (a lane its voice doesn't declare, two lanes on one parameter, points out of order or past the loop, a value out of bounds, a glide with no note to start from) fails to compile.

## Production

The 1980s mix as code-made effects, beside each score's room and echo. Every effect is off unless a score asks for it: a score with no `production` and no track sending to one plays through the same nodes as before, so every loop sounds as it did. None of it has been heard yet.

- **Reverbs.** A track's `plate`, `hall` and `gated` sends (0 to 1, and lanes of the same names) feed three reverbs made from seeded, shaped noise. The **plate** is dense and bright from the start (1.8 s by default, 5 ms before it speaks, a few close reflections); the **hall** waits 25 ms, speaks in six early reflections and darkens as it dies (2.8 s by default). The score's `production.plate` and `production.hall` may set `seconds` (0.3 to 6, to 60 dB down), `predelay` (0 to 0.2 s) and `damping` (0 bright to 1 dark). The **gated** reverb is a big room that hardly decays and stops dead after `production.gated.seconds` (0.25 s by default, 0.05 to 0.6), the drum sound of the 1980s: send a snare or toms to it.
- **Stereo delay.** A track's `delay` send feeds a delay whose left and right sides repeat after their own number of steps (`left` and `right`, whole steps up to 2 s: 3 is a dotted eighth and 4 a quarter in sixteenths), each repeat at `feedback` (up to 0.85) through a highpass and a lowpass in the loop (250 and 3000 Hz by default). With `pingPong: true` the repeats bounce left, right, left. Without `production.delay` it is a dotted eighth left and a quarter right at feedback 0.3.
- **Bus compression.** `production.bus` may set a compressor on the drums (every kick, snare, hat and perc track), one on the pads (a short glue) and one on the whole score before the master limiter, each as `{}` for its defaults or with `threshold` (dB, -60 to 0), `ratio` (1 to 20), `knee`, `attack`, `release` and a make-up `gain` (0 to 4). Defaults: drums -16 dB at 3:1, 10 ms and 150 ms, gain 1.2; pads -20 dB at 2:1, 20 ms and 80 ms, gain 1.1; master -12 dB at 2:1, 30 ms and 250 ms. The score's trim stays after the master compressor, so levelling doesn't change what it squeezes.
- **Saturation.** A track's `drive` (0 to 1) soft-clips it before its level and pan, the analog voice's drive for any track.

A machine scales every send by its wetness, as it does the room and the echo, and keeps the score's production and its tracks' drive. Settings out of bounds fail to compile.

No tune uses any of it yet. Four short demos (`src/production-demos.ts`) play it from the console, each at trim 1 and not levelled; in the first three, bars 1 and 2 play the old way and bars 3 and 4 the new:

```js
larksong.demo("gated-snare")  // the snare in the room, then into the gated reverb
larksong.demo("ping-pong")    // a lead into the old echo, then into the ping-pong delay
larksong.demo("plate-hall")   // plucked chords into the plate, then into the hall
larksong.demo("bus-groove")   // drums, pad, saturated bass and lead with every bus and send on
```

## Songs

A **song** is the second kind of tune: two to four minutes in sections, in place of a loop of 8 or 16 bars. A song recipe names a song style, a form, a key, a tempo and, for a form that writes no melody, a seed, and compiles (`compileSong` in `src/song.ts`) to one ordinary score over the whole song, so the player, the machines, the render and the ratings take it as they take any tune. The form and its chords are written; the melody is written too, or rolled by song generator 1 (see "Song generator" below). Rolled forms and the synth-pop styles come later.

- A **song style** is like a loop style (meter, tempo range, mix, a lead and accompanying pattern and drum tracks in the same notation, and rhythm cells by density for a rolled melody) plus its production, whether a rolled melody may put tensions on strong beats (`tensions`) and its solo bend (`bends`), and, per **feel**, the patterns some tracks play instead: a section with the `half` feel plays the style's half-time patterns (a half-time chorus).
- A **form** is its sections in order. Each section is an `intro`, `verse`, `pre`, `chorus`, `bridge`, `solo` or `outro`, and writes its chords (as a progression does, one or two per bar, any number of bars), its melody in scale degrees (a bar per chord bar; every section writes one, or none does and the seed rolls it), its energy from 1 (quiet) to 5 (full), its feel, and its key change, if any: `key: 2` moves the key up a whole step from that section on, e.g. for the last chorus. A key changes only at a section's start. The lead's octave is chosen once for the whole song, so it fits with every key change.
- The score marks its **sections** (name, first bar, length and energy). A score with sections plays once and stops after its outro's last notes; `l` switches to looping it for listening (and back; a song playing then stops at the end of the pass it is in). On the console's screen a song shows its section's name instead of the meter, tempo and key while it plays, the counter counts the bars within the section, and the roll shows twelve bars at a time and scrolls to keep the playhead a third of the way in.
- **Levelling**: a whole song takes far too long to render before every play, so the page levels only its loudest section (the last of those with the highest energy, normally the last chorus), cut out as a score of its own and rendered offline up to three times to the tunes' target RMS of 0.065, before the song first plays on each machine. Play waits for it ("Levelling the song's loudest section…" on the console) and the console of the page logs the section, the time it took and the trim. A song has no trim file. After a machine switch a song keeps the trim it had until its next play.
- The **link** is `#song=<link>`, e.g. `#song=a.stest-pop.ftest-song.kcM.t112` (song style, form, key and tempo, then `r` and the seed in base 36 for a rolled melody, `….t112.r1`), with the version letter `a`, so song links never read as loop recipe links and loop links stay as they were. Song links are not pinned yet: their rules may change until the first song listen.

The test song (`src/songs/index.ts`) is a few bars per section in the 1980s voices (a soft square lead, a voice-led dark pad, a pulsing bass, LinnDrum kick, snare and hats): intro 2, verse 4, pre-chorus 2, a half-time chorus 4, the chorus again a whole step up, outro 2. To hear it, open the built page with `#song=a.stest-pop.ftest-song.kcM.t112`, or run `larksong.song()` in its console, then press Play. It has not been heard. In the console, `await larksong.levelSong(score)` levels any song score and returns its trim, section and seconds.

The data check (`src/check-song.ts`) compiles the test song in range and soundly on every machine, the same twice, with its sections covering every bar in order; reads its link and a rolled song's back and refuses eleven bad links; checks that its last chorus is its first a whole step up (the lead note for note, the other parts by pitch class), that its half-time choruses play the style's half-time drums and every other section the style's own; that its loudest section is the last chorus, and that every section cut out on its own compiles in range to the song's own notes in those bars (dropping a glide into its first note); and refuses seventeen unfit songs (an energy outside 1 to 5, a key change inside a section or of 0, a melody a bar or a step short, an unknown section, a key in the wrong mode, a tempo outside the style's, an unknown form, a feel naming no track or giving drum bars patterns, a seed or a hook for a written melody, a form writing only some melodies, a rolled melody with no seed, a rolled chorus of three bars, a hook off the chorus's chords). No library tune has sections.

### Song generator

Song generator 1 (`src/song-melody.ts`) rolls the melody of a form that writes none, from the recipe's seed, by the loop generator's rules: strong beats on chord tones (or on a chord's tensions, an add9 or a 9th in the mode, where the style sets `tensions`), every note in the scale over its chord (a chord tone outside the mode in place of the mode's note), a weak note outside the chord reached and left by step, a leap of a fourth or more turned back by step, and no cross relation. On top of those:

- **Section profiles**: the verse low, narrow and talky (busy cells, repeated notes), the pre-chorus climbing, the chorus high with longer notes, the bridge freer, the solo freest (bending into notes, gliding and holding with vibrato where the style sets `bends`). The intro leaves the lead silent; the outro winds down, and the song's last note is its chord's root.
- **Hook**: a one- or two-bar figure stated at the start of every chorus and again at its middle (so a chorus wants an even number of bars, four or more; a two-bar hook needs eight). It is the form's written `hook`, or half the time one from `src/songs/hooks.ts` that fits every chorus's chords, or else rolled from the seed. Its first note is accented. A chorus after a key change is the same chorus, so the last chorus sings the hook a step higher.
- **Repeats**: sections with the same name and chords play the same notes, except a later verse, which keeps the first verse's opening bar and changes one or two bars after it.
- **Smooth joins**: no move wider than an octave, or wider than a fifth across a bar line or into a section, unless a rest comes between.

Song generator 1 has no version field in the link yet: its rules may change until the first song listen. The data check (`src/check-song-melody.ts`) rolls 200 seeds per song style and rolled form, in a key that moves with the seed, and checks that every song compiles in range to the same notes twice, every chorus states the hook at its start and middle, every later verse keeps verse 1's opening and changes a bar, the first chorus sits higher on average than the first verse, no join is wider than a fifth without a rest, no note clashes with its chord, and no cross relation; and that a form's written hook is stated as written.

To hear a rolled song, open the built page with `#song=a.stest-pop.ftest-roll.kcM.t112.r1` (any seed after `r`; `ftest-roll-minor.kam` for the minor form), or run `larksong.song("a.stest-pop.ftest-roll.kcM.t112.r1")` in its console, then press Play. No rolled song has been heard.

## Checking and levelling tunes

`pnpm run test` (part of `ok` and `qa`) is the data check: it runs in Node, with no browser and no audio, in about a minute. Every library tune and machine-voice audition, and every library tune on every machine, must compile with each note inside its instrument's range and its instruments set up soundly (FM operators modulate only carriers listed before them, with a carrier among them; a pitched drum has a fixed note in range; a pulse width and its sweep stay inside the period), and `src/library/trims.json`, `src/blocks/trims.json`, `src/machines/trims.json` and `src/machines/tune-trims.json` must name no tune, style, voice or machine that isn't there; one without a trim plays at trim 1 and is listed as not levelled. Every style needs a reference recipe (in `src/blocks/index.ts`), checked in its own key and in two others of its mode, a fourth and a sixth up: it must compile in range and its link must decode back to the same recipe, and one written from a library tune must reproduce that tune note for note (instruments, mix, timing and every note), or differ in exactly the bars it declares. Every pairing of a style and a progression, in three keys (the style's own tonic, a fourth and a sixth up, in the progression's mode), must compile in range with a stand-in melody of each chord's root, third and fifth a beat each, once per accompaniment needed to play every variant of every group in the A and in the B section (and so must the reference recipes, on every machine too), and with a generated melody in each density, whose link must survive too. The melody generator's rules are checked over 40 seeds per style and progression, and its variety reported (see "Generated melodies"). Every pairing also compiles with a melody by each generator version, and with one on a motif in the style's meter; every motif must parse in its meter, there must be at least thirty, and each motif's first bar must come out as written for at least 80 % of its notes (see "Motifs"). The workshop's dice roll 2,000 times, each time a random set of parts: every recipe must compile in range and survive its link, every part not rolled must stay as it was (but for the mending above), and a part rolled alone must change. Over 500 seeds per style, every variant must be picked in each section, and the same seed must pick the same twice; a written melody and generator 1 must play the tracks as written. The verdict export must read back as written. The chord checks (`src/check-chords.ts`) parse every chord symbol of the notation to the tones, tensions and bass it names and refuse wrong ones, voice-lead 1,000 random progressions of the richer chords (some with a key change) in three registers and shapes with every tone sounding and no voice moving more than a fifth, compile a tune whose progression changes key up a whole step and whose voice-led pad follows it, and hash every library tune, reference recipe and pairing (with a stand-in and a seeded melody) to prove their events are as they were before the richer chords came. The expression checks (`src/check-expression.ts`) round-trip every note mark of the notation alone and in company and refuse wrong ones, compile a two-bar score with every mark, glide (across a bar line and round the loop), lane and human timing to the events it says and refuse ten unsound ones, evaluate lanes to fixed values (across a loop's end too), hold human offsets within their bound and the same from run to run, play the score on a machine whose voice drops the lanes it can't move, and compile a recipe whose bass pattern and written melody carry marks into the score. The production checks (`src/check-production.ts`) hold the plate and the hall silent through their predelay, 45 dB or more down by their end and darker late than early (the plate brighter than the hall), and the gated reverb loud until its gate and silent after a fade under 10 ms, each the same on every call; compile a one-bar score with every reverb, the delay, every bus and saturation, which turns each on, and refuse fourteen unsound ones; check that a machine scales the new sends and keeps the production; compile the four demos in range, each turning on what it shows; and check that every library tune, machine-voice audition and reference recipe (in three keys) on every machine turns no effect on. The 1980s voice checks (`src/check-voices.ts`) hold each pitched voice's declared range inside its kind's and its audition (on the voice's own role) inside that range, check that each drum machine's audition plays every piece on its role and ends on a tom fill of at least six hits sent to the gated reverb, and play every library tune with each voice alone on its role (moved by octaves towards its range, as a machine would) and with each kit on the drum roles, in range and soundly set up.

Levels need a render, and rendering is heavy, so the render check is a manual step and part of no gate: run it when you want to, for instance after a change to an instrument or the mix. Open the built `dist/index.html` in Chrome and, in the console, run `await larksong.renderCheck()` (add `{ pairings: true }` for every pairing too, which takes some minutes). It renders one tune at a time and logs a line per tune. A library tune, reference recipe, machine-voice audition or library tune on a machine fails when a bar is silent (RMS under 0.005), its RMS after the limiter is outside 0.05 to 0.08, its peak is above 0.5, its trim is stale (its RMS is more than 1 % off 0.065, checked in a reference's own key only), or two renders differ by more than 1e-6. A pairing with the stand-in melody must keep every bar audible and land in the RMS window at the style's trim, with its peak at most 0.52 (the stand-in's notes meet the accompaniment's by chance, and the limiter lets the odd transient past 0.5). Chromium's oscillators are not bit-exact from one render to the next, so two renders of a tune differ by a few float32 steps (about 1e-7); the check allows that and nothing more.

Each tune plays at a trim that brings it to RMS 0.065, and a style's trim, levelled on its reference recipe, is what any recipe in that style plays at. Nobody sets one by hand: after adding or changing tunes or styles, open the built `dist/index.html` in Chrome and, in the console, run

```js
await larksong.level()  // renders every tune and prints src/library/trims.json, src/blocks/trims.json, src/machines/trims.json and src/machines/tune-trims.json
```

then paste the four files in and commit them. Until then a new tune, style or machine voice, or a tune on a machine, plays at trim 1. To measure one tune by hand, in the same console:

```js
await larksong.measure(larksong.library[0])  // => { seconds, peak, rms, jump }
await larksong.inspect(larksong.library[0])  // => everything the render check looks at
```

## Machines

A machine plays any tune in the voices of an iconic synth or console. Each track has a role, and a machine gives each role one of its voices, an octave shift where the voice's range needs one, a level against the machine's other voices and its chorus, and sets its own room (the consoles play nearly dry, as they had no reverb). A role a machine has no voice for keeps the tune's instrument: the DX7 and the Juno had no drums, so they play the tune's own. "Original" plays the tune as written and is the default.

| Machine | Lead | Chords (`harmony`) and figures (`arp`) | Pad | Bass | Drums |
| --- | --- | --- | --- | --- | --- |
| `dx7` DX7 | FM lead | FM electric piano | FM brass, soft | FM bass | the tune's |
| `juno` Juno-106 | analog lead, an octave down, chorus I | analog brass (figures an octave down), chorus I | analog pad, chorus II | analog bass | the tune's |
| `genesis` Sega Genesis | FM lead | FM piano | the FM lead, soft | FM bass | FM kick, noise snare and hats |
| `c64` Commodore 64 | swept pulse | chords as fast arpeggios | the same, softer | filtered pulse | SID drums |

**Switching machines.** The Workshop's **Machine** dial, beside Play, has a detent per machine, Original first, and names the machine it points at beside it. Drag round it (mouse, pen or touch) to turn it a detent at a time, tap it to step one on (round to Original after the last), or, with it focused, step it with the arrow keys, `Page Up`/`Page Down`, `Home` and `End`; it stops at either end. The Library has the same choice as a **Machine** list in its panel, and `[` and `]` (or `,` and `.`, for a keyboard whose brackets need Alt) step the machine back and on in both views. Switching while stopped is silent: the next Play uses it. While a tune plays, the latest choice takes over at the next bar: the old machine falls silent just before it and the new one starts on it, from that bar, so nothing restarts, gaps or doubles; the name dims until then, and turning again before that bar replaces the waiting choice. The tune and its recipe stay as they were.

The machine goes into the link after the tune, `#tune=mothlight&machine=c64` or `#recipe=<link>&machine=dx7`; on Original nothing is added, so a link without `machine` (every link made before) opens on Original, as does one naming a machine that doesn't exist. Verdicts are kept per tune and machine: on Original under the tune's id or recipe link as before, on another machine under `<id>@<machine>` (`mothlight@c64`), the id the tune has there. The list's verdicts, **Unrated first** and a rolled tune's **Library entry** follow the machine chosen; the export lists every tune and machine pair, and import takes them back.

From the console of the built page:

```js
larksong.machines.map(machine => machine.id)  // original, dx7, juno, genesis, c64
larksong.playOn("mothlight", "c64")            // plays Mothlight on the C64 without touching the dial; Space or Play stops it
larksong.onMachine(larksong.library[0], "dx7") // the score itself, to measure or inspect
```

Each tune on each machine plays at its own trim from `src/machines/tune-trims.json`, levelled like any tune; until then at trim 1, and the render check fails it as stale. A rolled tune has no trim on a machine and plays there at trim 1.

### Machine voices

Each voice can also be heard alone on a short audition:

```js
larksong.auditions.map(score => score.id)  // dx7-lead, dx7-epiano, juno-lead, juno-pad, genesis-drums, c64-arp, ...
larksong.audition("juno-pad")              // plays it; Space or Play stops it
```

The render check covers every audition like a library tune, so until `larksong.level()` has been run and `src/machines/trims.json` pasted in, each audition fails it as stale.

### 1980s voices

The voices the synth-pop song styles will play, in `src/eighties.ts`, built from the `fm`, `analog` and `sid` kinds (and noise hits for hats and shakers). No tune plays them yet; each has an audition, a role and a declared range:

| Audition | Voice | Role | Range |
| --- | --- | --- | --- |
| `eighties-brass` | CS-80-style brass: detuned sawtooths, the filter swelling open over a third of a second | harmony | g2 to c6 |
| `eighties-stabs` | the same brass with the filter snapping open and shut, for short stabs | harmony | g2 to c6 |
| `eighties-dark-pad` | Prophet-style dark pad: sawtooth and a swept pulse, detuned, into a closed 24 dB filter that opens slowly | pad | c2 to g5 |
| `eighties-strings` | wide string pad: widely detuned sawtooths through a deep chorus | pad | e2 to c6 |
| `eighties-epiano` | the DX7's E. Piano as it is | harmony | e2 to e6 |
| `eighties-mallet` | FM mallet or kalimba for ostinatos: a round body and a knock that dies in 40 ms | arp | g3 to g6 |
| `eighties-synth-piano` | bright FM synth piano | harmony | c2 to e6 |
| `eighties-pulse-bass` | pulsing analog bass for octave eighths: sawtooth and sub octave, the filter snapping shut | bass | e1 to c4 |
| `eighties-slap-bass` | FM slap bass: a thumb from a feedback modulator, a pop from a high one | bass | e1 to c4 |
| `eighties-bend-lead` | bending sawtooth lead with glide (0.09 s), a resonant filter and a little drive; its audition bends, glides, falls and adds vibrato | lead | e3 to e6 |
| `eighties-square-lead` | soft square lead for verses | lead | g3 to c6 |
| `linn-drums` | LinnDrum-style kit: kick, snare, clap, closed and open hat, three toms, cowbell, rimshot, shaker | drums | |
| `cr78-drums` | CR-78-style kit: the same pieces, softer and thinner | drums | |

Each kit's audition plays three bars of a groove, then the **gated tom fill** (`gatedTomFill`): sixteenths falling from the high tom to the low, the toms sent to the gated reverb. A kit's pieces play on the drum roles: kick on `kick`, snare, clap and rimshot on `snare`, the hats on `hat`, toms, cowbell and shaker on `perc`.

```js
larksong.audition("eighties-bend-lead")
larksong.audition("linn-drums")
```

None of them has been heard yet, and none is levelled: they play at trim 1 until `larksong.level()` is run.

## License

[FSL-1.1-ALv2](LICENSE).
