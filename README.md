# Larksong

Tunes for small games and pages, written and generated in code and synthesized in the browser, with no network. An optional sample pack beside the page adds a few recorded acoustic instruments (see "Sample pack" below); without it, everything still plays, synthesized.

The project starts from six tunes written for [Mosslight](https://github.com/janole/mosslight)'s soundtrack. They play today from one plain file: open [`docs/music-lab/music-lab.html`](docs/music-lab/music-lab.html) with a double-click. [`docs/music-lab/README.md`](docs/music-lab/README.md) says what they are and how the file works.

## Where it is going

The app plays the six tunes from TypeScript modules on a library page, and a recipe compiles a tune from blocks (eighteen styles, six of which play the six tunes again from recipes, and fifty-six progressions), with a written melody or one generated from a seed; the workshop beside the library picks or rolls each part of a recipe. The rest is to come. The plan, in steps:

1. **A library.** The lab's synth and sequencer as TypeScript modules, and the tunes as data, with a page to browse and play them. More hand-written tunes follow.
2. **Blocks.** A tune put together from parts: a style (instruments and rhythm patterns), a chord progression, a tempo and a key.
3. **A generator.** A seeded melody generator on plain rules (chord tones on strong beats, a form, a motif repeated and developed, rhythms in the style's character), so that a seed always gives the same tune and no language model is needed to play one.

## Working on it

The sources are strict TypeScript modules under `src/`, built with [Vite](https://vite.dev) into a self-contained `dist/index.html` that opens from a file with networking off, the optional sample pack beside it in `dist/samples/` (copied from `public/samples/`), and a copy of the music lab as `dist/music-lab.html`. Every push to `main` publishes `dist/` to GitHub Pages: [janole.github.io/larksong](https://janole.github.io/larksong/), with the music lab at [`music-lab.html`](https://janole.github.io/larksong/music-lab.html).

- Node 22.18 or newer (it runs the TypeScript checks directly) and [pnpm](https://pnpm.io) (the version is pinned in `package.json`; `corepack enable` picks it up). Run `pnpm install` once.
- `pnpm run dev` serves the page with reloading; `pnpm run build` writes `dist/index.html`.
- `pnpm run ok` runs everything a change must pass: the build, the type check (`tsc`, `strict` with `noUncheckedIndexedAccess`), lint with fixes (ESLint with typescript-eslint's strict type-checked rules and the house formatting rules) and the data check (below). `pnpm run qa` is the same without fixing lint; CI runs it on every push and pull request.
- There are no browser tests for now: nothing in `ok`, `qa` or CI opens a browser. The render check and the levelling (below) are manual steps in the console of the built page. Automatic browser checks may come back if the project goes beyond its one listener.
- `AGENTS.md` sums up the rules for changes.

## Where things live

[`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md) maps every module, the data flow from recipe to speakers, the invariants and the checks.

## The library page

Open `dist/index.html` (after `pnpm run build`) with a double-click. Every tune is a row with its key, tempo, meter, the length of one pass and a small roll of its notes, grouped under its style. The buttons above the list show one style; the box beside them finds tunes by name, style or key.

One click on a row plays it, a second stops it, and a click on another row switches: only one tune plays at a time. The panel at the top keeps the tune in view with its roll, the bar now sounding and the volume, which the page remembers where the browser allows. The tune is in the URL as `#tune=<id>`, so a link opens the page on that tune; browsers only start sound after a click or a key, so it waits for Play (or Space).

Keys: `↑` `↓` (or `j` `k`) choose a tune, `Enter` plays it, `Space` plays or stops, `n` `p` play the next or previous tune, `0` to `9` pick a style (0 for all), `/` finds, `Escape` stops (or clears the search), `-` and `+` set the volume, `[` and `]` (or `,` and `.`) step the machine (see "Machines" below), `y` `m` `d` give a verdict, `r` writes a remark, `u` lists unrated tunes first, `f` opens the mixer (see "Mixer" below), `e` opens the verdicts to export or import, `l` switches songs between playing once and looping (see "Songs" below) and `w` switches to the workshop.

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

### Mixer

**Mixer** (`f`), beside **Verdicts** in the Library and on the console in the Workshop, opens the tune in hand (a library tune, a rolled tune or a song), as the chosen machine plays it, with a row per track: its name and role, **Mute**, a fader from −24 to +6 dB against the tune's own level (a double click puts it back at 0), and the sound it plays. Above the rows, **Drum machine** puts a LinnDrum or a CR-78 on every drum track: a track that plays a piece of a kit takes the same piece of the other (the night drive's cross-stick counts as a rimshot), any other drum the piece for its role (kick, snare, closed hat, and a shaker for other percussion). A drum track's sound may be any piece of either kit or the cross-stick; a pitched track's may be any modelled or recorded voice made for its role (see "Modelled voices" and "Sample pack" below), moved by whole octaves, two at most, to put the most of its notes in the voice's range. A track's own sound wins over the drum machine. **Reset** takes the whole mix back.

Faders and mutes are heard at once; a new sound or drum machine comes in at the next bar, the way a machine does. The mix belongs to the tune: it is kept by the tune's id (a library id, a recipe or song link) in `localStorage` where the browser allows it, holds on every machine (a sound or drum machine chosen there takes the place of the machine's voice too), and plays at the tune's own trim, so it changes how loud the tune is and is never levelled. It isn't in links, the verdicts or a library entry. `src/mix.ts` holds the mix as data and `applyMix`, which turns a score into the score with the mix (a fader is a track's `gain`, after its level lane and before its pan and sends); `src/mixer-view.ts` is the dialog.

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
- A **style** is a meter, a tempo range, the rhythm cells its generated melodies are made of, the room and echo, the lead (its instrument and range) and the other tracks. A track's pattern is one bar in the notation with chord terms for notes: `R` the root, `B` the bass note (the root unless the chord is inverted), `3` and `5` the third and fifth above the root, `C` the whole chord with each tone in the octave from the track's lowest note (which keeps a pad's voicing close from chord to chord), `C1` to `C5` the first to fifth note of that chord counting up (for arpeggios that start from the same floor whatever the chord; `C` includes a seventh and tensions), `V` the whole chord voice-led: each voice moves to the nearest tone of the next chord within the track's register, none by more than a fifth, in the shape the track's `voicing` names (`close` within an octave, the default, `drop2`, or `spread` over an octave), `A` a passing note into the next chord's bass (the tone of this chord nearest it but not on it, placed next to where `B` plays it; on a tie the one that moves off this chord's bass, then the one below: `B:12 A:4` walks C to A minor through G, F to G through A; in a two-chord bar's first half it leads to the second chord, and with no chord after it, to its own), `_` a rest, and terms in brackets sound together (`[R 5]:12`, a drone's open fifth); each `'` lifts a term an octave and each `,` lowers it. A term may carry the note marks of "Expression" after its length (`R:2!`, `5:4/1*` in a melody), and they pass into the score; where a term is split at a two-chord bar's middle, both halves keep its velocity, the second its fall and the first the rest. A root is the lowest note of its pitch class in the track's register; a track may list several patterns, and each bar takes the first whose notes stay in the register. A track may also have `split` patterns for a bar that changes chord halfway, and `ends` patterns for the last bar of an A or a B section (the 16-bit town's harp run). A drum track is played as written.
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

The second set adds twelve styles, written for themselves rather than from a lab tune, so each reference recipe plays a seeded melody (the current generator, seed 1, medium density) over a progression that suits it. Every instrument is one of the kinds in `src/voices.ts` with its own settings, so the kinds' declared ranges hold for them; each has variants for its accompaniment as the lab styles have:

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

A **song** is the second kind of tune: two to four minutes in sections, in place of a loop of 8 or 16 bars. A song recipe names a song style, a form, a key, a tempo and, for a form that writes no melody, a seed, and compiles (`compileSong` in `src/song.ts`) to one ordinary score over the whole song, so the player, the machines, the render and the ratings take it as they take any tune. The form and its chords are written; the melody is written too, or rolled by song generator 1 (see "Song generator" below). There are three synth-pop styles, each with its own forms and a reference song (see "Synth-pop styles" below).

- A **song style** is like a loop style (meter, tempo range, mix, a lead and accompanying pattern and drum tracks in the same notation, and rhythm cells by density for a rolled melody) plus the forms written for it (`forms`: a song takes one of them), its production, whether a rolled melody may put tensions on strong beats (`tensions`) and its solo bend (`bends`), and, per **feel**, the patterns some tracks play instead: a section with the `half` feel plays the style's half-time patterns (a half-time chorus); and its arrangement by energy (see "Arrangement" below).
- A **form** is its sections in order. Each section is an `intro`, `verse`, `pre`, `chorus`, `bridge`, `solo` or `outro`, and writes its chords (as a progression does, one or two per bar, any number of bars), its melody in scale degrees (a bar per chord bar; every section writes one, or none does and the seed rolls it), its energy from 1 (quiet) to 5 (full), its feel, and its key change, if any: `key: 2` moves the key up a whole step from that section on, e.g. for the last chorus. A key changes only at a section's start. The lead's octave is chosen once for the whole song, so it fits with every key change.
- The score marks its **sections** (name, first bar, length and energy). A score with sections plays once and stops after its outro's last notes; `l` switches to looping it for listening (and back; a song playing then stops at the end of the pass it is in). On the console's screen a song shows its section's name instead of the meter, tempo and key while it plays, the counter counts the bars within the section, and the roll shows twelve bars at a time and scrolls to keep the playhead a third of the way in.
- **Levelling**: a whole song takes far too long to render before every play, so the page levels only the first four bars of its loudest section (the last of those with the highest energy, normally the last chorus, whose first half holds its crash and hook), cut out as a score of its own and rendered offline to the tunes' target RMS of 0.065. Each render after the first corrects the trim the one before measured; it stops at a render within 1 % of the target, after three at most, and starts from the trim last levelled in the same style on that machine (0.35, a little under any tune's, before the first), so a second song in a style often needs one or two. Levellings run one at a time. A song never waits for its levelling: it starts at once, at its own trim on that machine if it has one, else at that same starting trim, and glides to the measured trim over two seconds when the levelling in the background is done. After a machine switch a song keeps the trim it plays at and glides the same way once it is levelled on the new machine. The workshop levels its song ahead, in the background, as soon as it is rolled, opened or edited while nothing plays, so it usually starts at its own trim. The console of the page logs the bars, the renders, the time and the trim. A song has no trim file.
- The **link** is `#song=<link>`, e.g. `#song=a.stest-pop.ftest-song.kcM.t112` (song style, form, key and tempo, then `r` and the seed in base 36 for a rolled melody, `….t112.r1`, and `h` and a hook seed in base 36 when the hook has a seed of its own, `….r1.h5k`), with the version letter `a`, so song links never read as loop recipe links and loop links stay as they were. Song links are not pinned yet: their rules may change until the first song listen.

### Arrangement

A song style's `arrangement` (in `src/song.ts`, all optional; a style without one plays every track as written in every section) makes the sections differ by their energy:

- **Entering**: `enters` gives a track the lowest energy it plays at; it rests in quieter sections (the intro without drums, the verse without hats). The lead always plays.
- **Patterns by energy**: `energies` gives tracks other patterns (or drum bars) from an energy on, in place of their own: a track plays those of the highest energy at or below its section's that names it, and its own below that. A section's feel wins over them.
- **Fills**: `fills` is a list of fills, each a bar by drum track name, played in turn. A section's last bar before another section, and every eighth bar of a section, takes the next fill (never the song's last bar). A drum track plays its part of the fill where it plays, or in a section's last bar where it plays in the next section, so drums that enter come in on a fill; a drum track the fill doesn't name plays its own bar.
- **Crash**: `crash` names a drum track that hits on the downbeat of every chorus, on top of its own bars.
- **Answers**: `answers` names pattern tracks (brass stabs, a second synth) that answer the lead: they sound only in the lead's rests and under a lead note held past its first beat, a note cut short where the lead's next one comes in.
- **Lanes by energy**: `lanes` sets a track's lane parameter per energy (five values); a pre-chorus moves from its own value to the next section's (a pad's filter opening into the chorus), and a change between other sections lands on the section's first bar.
- **Ending**: `ending: "fade"` fades every track's level to nothing across the last section; `"hold"` holds the last bar: each pattern track its first chord or note, each drum only its downbeat (with the crash).
- **Moving bass**: a bass pattern walks into the next chord with the `A` term (see "Recipes") and pulses in octaves with `B` and `B'`.

The test song (`src/songs/index.ts`) is a few bars per section in the 1980s voices: a soft square lead, a voice-led dark pad, a pulsing bass, brass stabs and LinnDrum kick, snare, hats, three toms and a crash. It runs intro 2, verse 4, pre-chorus 2, a half-time chorus 4, the chorus again a whole step up, outro 2. Its arrangement: the intro is the pad alone (its filter closed) and a fill brings the drums in; the verse adds a sparse bass walking into each chord, kick and snare; the pre-chorus adds hats, the octave bass and four on the floor while the pad opens; the chorus brings brass stabs in the lead's breaths and a crash on its downbeat; the last chorus adds sixteenth hats; the outro ends on a held chord. Fills alternate between a snare run and the gated toms. To hear it, open the built page with `#song=a.stest-pop.ftest-song.kcM.t112`, or run `larksong.song()` in its console, then press Play. Neither the song nor its arrangement has been heard. In the console, `await larksong.levelSong(score)` levels any song score and returns its trim, section and seconds.

The data check (`src/check-song.ts`) compiles the test song in range and soundly on every machine, the same twice, with its sections covering every bar in order; reads its link and a rolled song's back and refuses eleven bad links; checks that its last chorus is its first a whole step up (the lead note for note, the other parts by pitch class but for the last bar, which leads into what follows), that its half-time choruses play the style's half-time drums outside their fill bars and no other section does; that its loudest section is the last chorus, and that every section cut out on its own compiles in range to the song's own notes in those bars (dropping a glide into its first note); and refuses eighteen unfit songs (an energy outside 1 to 5, a key change inside a section or of 0, a melody a bar or a step short, an unknown section, a key in the wrong mode, a tempo outside the style's, an unknown form, a form its style doesn't list, a feel naming no track or giving drum bars patterns, a seed or a hook for a written melody, a form writing only some melodies, a rolled melody with no seed, a rolled chorus of three bars, a hook off the chorus's chords). No library tune has sections.

The arrangement check (`src/check-arrangement.ts`) compiles every song style over each of its forms (a rolled form over three seeds, each in another key: C, F# and A of the form's mode) in range and soundly, on every machine too, and checks in each song that a track with an entry energy is silent below it outside fill bars and sounds from it on, that every fill bar plays its fill in each drum track it names (where the track plays, or enters next), that the crash hits every chorus downbeat, that no answer plays over a lead note's first beat, and that a held ending holds; that the test song arranges every two sections of different energy or feel differently (some accompanying track's rhythm outside the fills differs); that `B:12 A:4` walks into four chords by the step it should; that the test song arranged to fade fades every track across its outro; and refuses eleven unfit arrangements (a track that isn't there, an energy outside 1 to 5 for an entry or for patterns, patterns for a drum track, a fill a step short or for a pattern track, a crash on a pattern track, a drum track answering, a lane its track can't move, of four values, or on no track).

### Song generator

Song generator 1 (`src/song-melody.ts`) rolls the melody of a form that writes none, from the recipe's seed, by the loop generator's rules: strong beats on chord tones (or on a chord's tensions, an add9 or a 9th in the mode, where the style sets `tensions`), every note in the scale over its chord (a chord tone outside the mode in place of the mode's note), a weak note outside the chord reached and left by step, a leap of a fourth or more turned back by step, and no cross relation. On top of those:

- **Section profiles**: the verse low, narrow and talky (busy cells, repeated notes), the pre-chorus climbing, the chorus high with longer notes, the bridge freer, the solo freest (bending into notes, gliding and holding with vibrato where the style sets `bends`). The intro leaves the lead silent; the outro winds down, and the song's last note is its chord's root.
- **Hook**: a one- or two-bar figure stated at the start of every chorus and again at its middle (so a chorus wants an even number of bars, four or more; a two-bar hook needs eight). It is the form's written `hook`, or half the time one from `src/songs/hooks.ts` that fits every chorus's chords, or else rolled from the seed. A recipe with a hook seed (`hook`, `h` in the link) draws the hook from it instead of from the melody seed, so the melody seed can change around the same hook and the hook can change under the same melody seed (the notes around it change too); without one the hook comes from the melody seed, as before. Its first note is accented. A chorus after a key change is the same chorus, so the last chorus sings the hook a step higher.
- **Repeats**: sections with the same name and chords play the same notes, except a later verse, which keeps the first verse's opening bar and changes one or two bars after it.
- **Smooth joins**: no move wider than an octave, or wider than a fifth across a bar line or into a section, unless a rest comes between.

Song generator 1 has no version field in the link yet: its rules may change until the first song listen. The data check (`src/check-song-melody.ts`) rolls 200 seeds per song style, shared out among its rolled forms (40 per form for a synth-pop style, 100 for the test style), in a key that moves with the seed, and checks that every song compiles in range to the same notes twice, every chorus states the hook at its start and middle, every later verse keeps verse 1's opening and changes a bar, the first chorus sits higher on average than the first verse, no join is wider than a fifth without a rest, no note clashes with its chord, and no cross relation; and that a form's written hook is stated as written.

To hear a rolled song, open the built page with `#song=a.stest-pop.ftest-roll.kcM.t112.r1` (any seed after `r`; `ftest-roll-minor.kam` for the minor form), or run `larksong.song("a.stest-pop.ftest-roll.kcM.t112.r1")` in its console, then press Play. No rolled song has been heard.

### Synth-pop styles

Three song styles in the manner of 1980s synth-pop and AOR, each in a file of its own under `src/songs/` with its kit, voices, rhythm cells, arrangement, fills, production, five sets of progressions and a reference song. A style's progressions are verse, pre-chorus, chorus, bridge or solo (`middle`), intro and outro chords written to belong together; each set poured into the style's section shape is one form, its melody rolled from the seed, so every form of a style is arranged alike and only the chords differ.

- **AOR shuffle** (`aor-shuffle`, 82 to 96 BPM, swung sixteenths): a LinnDrum half-time shuffle with ghost notes, a shaker in the last chorus, an FM slap bass, a mallet ostinato from the first bar, a bright synth piano on the off-beats, CS-80 brass swelling in from the pre-chorus and held through the choruses, and a bending lead with a solo. Plate, stereo delay, drum and master bus. Intro 4 · verse 8 · pre 4 · chorus 8 · verse 8 · pre 4 · chorus 8 · solo 8 · chorus 8 (+2) · outro 4, fading out. Progressions in major (`harbour-lights`, `coastline`, `second-wind`) and mixolydian (`pacific-drive`, `sunset-strip`), with add9, maj7, sus and slash chords (`IV/V`, `V/vii`) and a borrowed `bVII`.
- **Night drive ballad** (`night-drive`, 88 to 104 BPM): a CR-78 kick, rimshot and hats under a dark Prophet pad and a held pulsing bass; at the second verse a gated LinnDrum kick and snare come in on the gated tom fill (fills alternate between a CR-78 fill and the gated toms); wide strings and horn stabs answering the lead in the choruses; the pad's filter opens with the energy. A soft square lead. Hall, gated reverb, delay, drum, pad and master bus. Intro 4 · verse 8 · verse 8 · pre 4 · chorus 8 · verse 8 · pre 4 · chorus 8 · bridge 8 · chorus 8 · outro 4, ending on a held chord. Progressions in minor (`midnight-road`, `rain-on-glass`, `empty-station`) and major (`coast-at-dawn`, `last-light`).
- **TV thriller** (`tv-thriller`, 112 to 128 BPM): a pulsing bass in octave eighths from the first bar, LinnDrum eighth hats turning to straight sixteenths from the pre-chorus with claps, wide strings under a long hall opening with the energy, horn stabs answering in the choruses, snare rolls and tom runs into each section, and a bending saw lead into a dotted-eighth ping-pong delay with a solo. Hall, plate, delay, drum and master bus. Intro 4 · verse 8 · pre 4 · chorus 8 · verse 8 · pre 4 · chorus 8 · solo 8 · chorus 8 · outro 4, ending on a held chord. Progressions in minor (`neon-pursuit`, `harbour-stakeout`, `night-shift`) and dorian (`undercover`, `ocean-drive`).

The **reference songs** (`referenceSongs` in `src/songs/index.ts`) are the first songs to hear, one per style, each a written form and progressions with its melody from seed 1:

- `#song=a.saor-shuffle.fharbour-lights.keM.t88.r1` (2:55)
- `#song=a.snight-drive.fmidnight-road.kdm.t96.r1` (3:00)
- `#song=a.stv-thriller.fneon-pursuit.kem.t120.r1` (2:08)

Open the built page with one of them, or run `larksong.song("a.saor-shuffle.fharbour-lights.keM.t88.r1")` in its console, then press Play; any other form of a style and any seed play the same way. None of them has been heard, and every mix setting is a first guess.

The data check (`src/check-styles.ts`) checks that song styles and forms have ids of their own, that each synth-pop style lists four to six forms, each there with its melody rolled, and that each reference song compiles in range and soundly, on every machine too, the same from its link, lasts two to four minutes and is levelled on its last chorus. The arrangement and song generator checks above cover every form of each style.

### Song workshop

The workshop's **Tune** and **Song** tabs on the screen, beside Workshop and Library (or `s`), switch it between tunes and songs; each keeps its own tune or song, and the first visit to songs rolls one. A song link opens the workshop on songs. In songs the deck's Edit panel holds a key and a lock for each part of a song recipe: the **style**, the **form**, the **key**, the **tempo**, the **hook** and the **melody** (`1` to `6`), and **Roll all** (`x`) rolls every part that isn't locked, as for tunes. A style's forms are its sets of progressions poured into its one section shape, so the form chooses the progressions too. Below the keys: the melody seed and the hook seed (base 36, typed or rolled with the dice beside each), the form from a list of the style's or one step at a time, and sliders for the tempo (within the style's range) and the key's tonic (the mode is the form's). The Style panel holds the three synth-pop styles' keys; a test style's link still opens, with no style key lit. Whatever changes, the rest is mended: a form the new style doesn't list gives way to one it does, a tempo outside its range moves to its nearest end, and a seed comes or goes with what the form rolls (a written form has no seeds; a song without a hook seed, from an older link, keeps none until its hook is rolled). Rolling the hook keeps the melody seed and rolling the melody keeps the hook seed (see "Song generator" above).

The song is in the URL as `#song=<link>` and in the recipe glass; **Copy link** (`c`) copies it. Play levels it first (see "Songs" above), and a song rolled or edited while one plays is levelled and played in its place. A song is rated like a tune (`y` `m` `d`, a remark with `r`) under its link and machine, as `<link>` on the original and `<link>@<machine>` on another, in the same verdict export. Once kept, **Library entry** writes it out as a library file with its sections, its notes as written, so a later change to the song generator leaves it as it was heard; added to `src/library/index.ts`, it plays in the library levelled on its loudest section like any song, and `larksong.level()` and the render check leave it out, since it needs no trim.

The data check (`src/check-song-workshop.ts`) rolls 150 songs, each time a random set of parts: every song must compile in range and read back from its link, every part not rolled must stay as it was (but for the mending above), a part rolled alone must change, and a rolled style must be one the workshop offers. On each reference song one hook seed must state the same hook under six melody seeds; links with a hook seed must read back and four bad ones be refused; song verdicts per link and machine must export and import as written; and a kept song's library entry must read back as its score.

## Checking and levelling tunes

`pnpm run test` (part of `ok` and `qa`) is the data check: it runs in Node, with no browser and no audio, in about a minute. Every library tune and machine-voice audition, and every library tune on every machine, must compile with each note inside its instrument's range and its instruments set up soundly (FM operators modulate only carriers listed before them, with a carrier among them; a pitched drum has a fixed note in range; a pulse width and its sweep stay inside the period), and `src/library/trims.json`, `src/blocks/trims.json`, `src/machines/trims.json` and `src/machines/tune-trims.json` must name no tune, style, voice or machine that isn't there; one without a trim plays at trim 1 and is listed as not levelled. Every style needs a reference recipe (in `src/blocks/index.ts`), checked in its own key and in two others of its mode, a fourth and a sixth up: it must compile in range and its link must decode back to the same recipe, and one written from a library tune must reproduce that tune note for note (instruments, mix, timing and every note), or differ in exactly the bars it declares. Every pairing of a style and a progression, in three keys (the style's own tonic, a fourth and a sixth up, in the progression's mode), must compile in range with a stand-in melody of each chord's root, third and fifth a beat each, once per accompaniment needed to play every variant of every group in the A and in the B section (and so must the reference recipes, on every machine too), and with a generated melody in each density, whose link must survive too. The melody generator's rules are checked over 40 seeds per style and progression, and its variety reported (see "Generated melodies"). Every pairing also compiles with a melody by each generator version, and with one on a motif in the style's meter; every motif must parse in its meter, there must be at least thirty, and each motif's first bar must come out as written for at least 80 % of its notes (see "Motifs"). The workshop's dice roll 2,000 times, each time a random set of parts: every recipe must compile in range and survive its link, every part not rolled must stay as it was (but for the mending above), and a part rolled alone must change. Over 500 seeds per style, every variant must be picked in each section, and the same seed must pick the same twice; a written melody and generator 1 must play the tracks as written. The verdict export must read back as written. The chord checks (`src/check-chords.ts`) parse every chord symbol of the notation to the tones, tensions and bass it names and refuse wrong ones, voice-lead 1,000 random progressions of the richer chords (some with a key change) in three registers and shapes with every tone sounding and no voice moving more than a fifth, compile a tune whose progression changes key up a whole step and whose voice-led pad follows it, and hash every library tune, reference recipe and pairing (with a stand-in and a seeded melody) to prove their events are as they were before the richer chords came. The expression checks (`src/check-expression.ts`) round-trip every note mark of the notation alone and in company and refuse wrong ones, compile a two-bar score with every mark, glide (across a bar line and round the loop), lane and human timing to the events it says and refuse ten unsound ones, evaluate lanes to fixed values (across a loop's end too), hold human offsets within their bound and the same from run to run, play the score on a machine whose voice drops the lanes it can't move, and compile a recipe whose bass pattern and written melody carry marks into the score. The production checks (`src/check-production.ts`) hold the plate and the hall silent through their predelay, 45 dB or more down by their end and darker late than early (the plate brighter than the hall), and the gated reverb loud until its gate and silent after a fade under 10 ms, each the same on every call; compile a one-bar score with every reverb, the delay, every bus and saturation, which turns each on, and refuse fourteen unsound ones; check that a machine scales the new sends and keeps the production; compile the four demos in range, each turning on what it shows; and check that every library tune, machine-voice audition and reference recipe (in three keys) on every machine turns no effect on. The 1980s voice checks (`src/check-voices.ts`) hold each pitched voice's declared range inside its kind's and its audition (on the voice's own role) inside that range, check that each drum machine's audition plays every piece on its role and ends on a tom fill of at least six hits sent to the gated reverb, and play every library tune with each voice alone on its role (moved by octaves towards its range, as a machine would) and with each kit on the drum roles, in range and soundly set up. They hold the modelled voices to the same: a declared range inside the kind's, an audition on the voice's role within it, every library tune with the voice on its role; and each modelled kind (`string`, `mallet`, `piano`, `choir`) must have a voice and be offered by the Parlour. Its settings are checked too: a pluck position of 0.02 to 0.5 and a body of 40 to 2000 Hz, a mallet with modes and a tremolo depth of 0 to 1, a choir of 1 to 4 voices. The sampled voices are held to the same as the modelled ones, with the range of a sampled instrument where its pack and its fallback both play well; every pack must have a voice whose fallback is the modelled voice of its role, the Recital must offer one, a fallback must be synthesized and set up soundly, and a damper's release positive. The sample checks (`src/check-samples.ts`) hold `public/samples/SOURCES.json` to the packs the code declares: a CC0 licence at a pinned commit, a SHA-256 for every recording, rising notes, tuning offsets under a semitone, and no note in a pack's range more than 4 semitones from a recording; `tools/check-data.mjs` also holds each pack's script to the hash the manifest records. The mix checks (`src/check-mix.ts`) play every library tune, reference recipe and reference song on every machine with each drum machine on its drums and each track with each sound it may take: each must compile in range and soundly set up, with the same timing and notes (up to octaves), and the empty mix must leave a score as it is; the night drive on the LinnDrum must play a LinnDrum piece on every drum track and the rimshot for its cross-stick, a mute must silence only its track, and a stored mix must read back, with unknown drum machines and sounds dropped and levels kept within the fader.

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

A machine plays any tune in the voices of an iconic synth or console. Each track has a role, and a machine gives each role one of its voices, an octave shift where the voice's range needs one, a level against the machine's other voices and its chorus, and sets its own room (the consoles play nearly dry, as they had no reverb). A role a machine has no voice for keeps the tune's instrument: the DX7 and the Juno had no drums, so they play the tune's own, and neither do the Parlour, which is not a synth but a room of modelled acoustic instruments, and the Recital, the Parlour with recordings from the sample pack. "Original" plays the tune as written and is the default.

| Machine | Lead | Chords (`harmony`) and figures (`arp`) | Pad | Bass | Drums |
| --- | --- | --- | --- | --- | --- |
| `dx7` DX7 | FM lead | FM electric piano | FM brass, soft | FM bass | the tune's |
| `juno` Juno-106 | analog lead, an octave down, chorus I | analog brass (figures an octave down), chorus I | analog pad, chorus II | analog bass | the tune's |
| `genesis` Genesis | FM lead | FM piano | the FM lead, soft | FM bass | FM kick, noise snare and hats |
| `c64` C64 | swept pulse | chords as fast arpeggios | the same, softer | filtered pulse | SID drums |
| `parlour` Parlour | vibraphone | piano (figures on a harp) | choir, "ah" | plucked upright bass | the tune's |
| `recital` Recital | recorded marimba | recorded grand piano (figures on a recorded harp) | the Parlour's choir | the Parlour's upright bass | the tune's |

**Switching machines.** The Workshop's **Machine** dial, beside Play, has a detent per machine, Original first, and names the machine it points at beside it. Drag round it (mouse, pen or touch) to turn it a detent at a time, tap it to step one on (round to Original after the last), or, with it focused, step it with the arrow keys, `Page Up`/`Page Down`, `Home` and `End`; it stops at either end. The Library has the same choice as a **Machine** list in its panel, and `[` and `]` (or `,` and `.`, for a keyboard whose brackets need Alt) step the machine back and on in both views. Switching while stopped is silent: the next Play uses it. While a tune plays, the latest choice takes over at the next bar: the old machine falls silent just before it and the new one starts on it, from that bar, so nothing restarts, gaps or doubles; the name dims until then, and turning again before that bar replaces the waiting choice. The tune and its recipe stay as they were.

The machine goes into the link after the tune, `#tune=mothlight&machine=c64` or `#recipe=<link>&machine=dx7`; on Original nothing is added, so a link without `machine` (every link made before) opens on Original, as does one naming a machine that doesn't exist. Verdicts are kept per tune and machine: on Original under the tune's id or recipe link as before, on another machine under `<id>@<machine>` (`mothlight@c64`), the id the tune has there. The list's verdicts, **Unrated first** and a rolled tune's **Library entry** follow the machine chosen; the export lists every tune and machine pair, and import takes them back.

From the console of the built page:

```js
larksong.machines.map(machine => machine.id)  // original, dx7, juno, genesis, c64, parlour, recital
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

The voices the synth-pop song styles play, in `src/eighties.ts`, built from the `fm`, `analog` and `sid` kinds (and noise hits for hats, shakers and cymbals). Each has an audition, a role and a declared range:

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
| `linn-drums` | LinnDrum-style kit: kick, snare, clap, closed and open hat, three toms, cowbell, rimshot, shaker, crash | drums | |
| `cr78-drums` | CR-78-style kit: the same pieces, softer and thinner | drums | |

Each kit's audition plays three bars of a groove, then the **gated tom fill** (`gatedTomFill`): sixteenths falling from the high tom to the low, the toms sent to the gated reverb. A kit's pieces play on the drum roles: kick on `kick`, snare, clap and rimshot on `snare`, the hats and the crash on `hat`, toms, cowbell and shaker on `perc`. The crash plays on the groove's downbeat.

```js
larksong.audition("eighties-bend-lead")
larksong.audition("linn-drums")
```

None of them has been heard yet, and none is levelled: they play at trim 1 until `larksong.level()` is run.

## Sample pack

A few recorded acoustic instruments, optional and beside the page rather than in it: `dist/samples/<pack>.js`, one script per instrument, copied from `public/samples/` by the build. Each is a plain script that registers its notes (mono Ogg Opus, 48 kbit/s, as base64) on `globalThis.larksongSamples`, so a page opened with a double-click can load it: Chrome lets a page from a file load a neighbouring script, but not `fetch` a neighbouring file. A pack loads the first time a tune plays it, or when the levelling renders it. Until it has loaded, and always when it isn't there, each sampled voice plays its modelled voice instead, so `dist/index.html` on its own still plays every tune; the first notes of a tune's first play may come from the fallback while the pack decodes.

| Pack | Recordings | Range | Sampled voice (audition) |
| --- | --- | --- | --- |
| `piano` | Kawai grand, mezzo-forte, 31 notes, 4 s each | c1 to c7 | `sampled-piano`, harmony, damper at the note's end |
| `harp` | concert harp, mezzo-forte, 19 notes, 3 s | c2 to a6 | `sampled-harp`, arp |
| `marimba` | marimba, medium mallets, 10 notes, 1.6 s | f2 to c7 | `sampled-marimba`, arp (the Recital's lead) |
| `vibraphone` | vibraphone, soft mallets, motor off, 11 notes, 3 s | f3 to f6 | `sampled-vibraphone`, lead |
| `kalimba` | Tanzanian mbira, 18 notes, 2 s, each retuned to equal temperament by its measured offset | e♭3 to g♯6 | `sampled-kalimba`, arp |

All five come from the [Versilian Community Sample Library](https://github.com/sgossner/VCSL) (CC0), one velocity each. `public/samples/SOURCES.json` pins the commit, every source file with its SHA-256 and the note it sounds (measured: VCSL names the piano, marimba, vibraphone and kalimba notes an octave below where they sound), and the hash of each pack's script. `node tools/fetch-samples.mjs` (needs ffmpeg with libopus and the network) downloads and checks the sources and rebuilds the scripts: each note is cut from its onset, faded out, and its instrument levelled to one peak. A sampled voice plays the nearest recording, pitched by its playback rate, at most 4 semitones away; velocity sets only its level.

```js
larksong.audition("sampled-piano")       // also -harp, -marimba, -vibraphone, -kalimba; compare with modelled-piano and the rest
larksong.playOn("mothlight", "recital")
await larksong.loadSamples()             // loads every pack now; { piano: true, ... }, false where a pack is missing
```

None of them has been heard yet, and none is levelled.

### Modelled voices

Acoustic instruments built in code from how they make their sound, with no recordings: plucked strings from a string's loop (Karplus-Strong), mallets from a bar's tuned modes, a piano from stretched partials, choir vowels from formant filters, and a breathier flute. They are in `src/modelled.ts`; the Parlour machine plays a vibraphone, the piano, the harp, the choir's "ah" and the upright bass. Each has an audition, a role and a declared range:

| Audition | Voice | Kind | Role | Range |
| --- | --- | --- | --- | --- |
| `modelled-harp` | plucked near the middle: round, a long ring | `string` | arp | c2 to a6 |
| `modelled-nylon` | nylon guitar with a body | `string` | harmony | e2 to a5 |
| `modelled-steel` | steel guitar, brighter, plucked nearer the bridge | `string` | harmony | e2 to c6 |
| `modelled-koto` | koto | `string` | lead | d3 to e6 |
| `modelled-harpsichord` | plucked right by the bridge: thin and bright | `string` | harmony | c2 to f6 |
| `modelled-upright` | upright bass, damped at the note's end | `string` | bass | e1 to g3 |
| `modelled-marimba` | tuned bar (1 : 4 : 9.85), soft mallets | `mallet` | arp | a2 to c7 |
| `modelled-vibraphone` | the same bar ringing long, with the motor's tremolo | `mallet` | lead | f3 to f6 |
| `modelled-kalimba` | a tine: overtones far above, gone at once | `mallet` | arp | g3 to e6 |
| `modelled-glockenspiel` | a free steel bar, brass mallets | `mallet` | lead | g4 to e7 |
| `modelled-tubular-bells` | a tube's near-harmonic upper modes over a weak first | `mallet` | lead | c4 to c6 |
| `modelled-music-box` | a comb's tine, plucked hard | `mallet` | lead | c4 to c7 |
| `modelled-piano` | piano, damper at the note's end | `piano` | harmony | e1 to c7 |
| `modelled-choir-ah`, `-oh`, `-oo` | three singers a note through a vowel's formants | `choir` | pad | c3 to g5 |
| `modelled-breathy-flute` | the flute with air through the note and a slow wobble | `flute` | lead | c4 to a6 |

```js
larksong.audition("modelled-piano")
larksong.playOn("mothlight", "parlour")
```

None of them has been heard yet, and none is levelled: they play at trim 1 until `larksong.level()` is run.

## License

[FSL-1.1-ALv2](LICENSE).

The optional sample pack in `public/samples/` is cut from the [Versilian Community Sample Library](https://github.com/sgossner/VCSL) by Versilian Studios, released under CC0 1.0.
