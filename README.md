# Larksong

Tunes for small games and pages, written and generated in code and synthesized in the browser, with no network. An optional sample pack beside the page adds a few recorded acoustic instruments (see [`docs/SOUND.md`](docs/SOUND.md#sample-pack)); without it, everything still plays, synthesized.

The project starts from six tunes written for [Mosslight](https://github.com/janole/mosslight)'s soundtrack. They play today from one plain file: open [`docs/music-lab/music-lab.html`](docs/music-lab/music-lab.html) with a double-click. [`docs/music-lab/README.md`](docs/music-lab/README.md) says what they are and how the file works.

## Where it is going

The app plays the six tunes from TypeScript modules on a library page, and a recipe compiles a tune from blocks (eighteen styles, six of which play the six tunes again from recipes, and fifty-six progressions), with a written melody or one generated from a seed; the workshop beside the library picks or rolls each part of a recipe. The rest is to come. The plan, in steps:

1. **A library.** The lab's synth and sequencer as TypeScript modules, and the tunes as data, with a page to browse and play them. More hand-written tunes follow.
2. **Blocks.** A tune put together from parts: a style (instruments and rhythm patterns), a chord progression, a tempo and a key.
3. **A generator.** A seeded melody generator on plain rules (chord tones on strong beats, a form, a motif repeated and developed, rhythms in the style's character), so that a seed always gives the same tune and no language model is needed to play one.

## Working on it

The sources are strict TypeScript modules under `src/`, built with [Vite](https://vite.dev) into a self-contained `dist/index.html` that opens from a file with networking off, the optional sample pack beside it in `dist/samples/`, and a copy of the music lab as `dist/music-lab.html`. Every push to `main` publishes `dist/` to GitHub Pages: [janole.github.io/larksong](https://janole.github.io/larksong/), with the music lab at [`music-lab.html`](https://janole.github.io/larksong/music-lab.html). [`CONTRIBUTING.md`](CONTRIBUTING.md) has the setup, the scripts, the quality gate, checking a change by hand, levelling and the pull request flow.

## Where things live

[`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md) maps every module, the data flow from recipe to speakers, the invariants and the checks.

## The library page

Open `dist/index.html` (after `pnpm run build`) with a double-click. Every tune is a row with its key, tempo, meter, the length of one pass and a small roll of its notes, grouped under its style. The buttons above the list show one style; the box beside them finds tunes by name, style or key.

One click on a row plays it, a second stops it, and a click on another row switches: only one tune plays at a time. The panel at the top keeps the tune in view with its roll, the bar now sounding and the volume, which the page remembers where the browser allows. The tune is in the URL as `#tune=<id>`, so a link opens the page on that tune; browsers only start sound after a click or a key, so it waits for Play (or Space).

Keys: `↑` `↓` (or `j` `k`) choose a tune, `Enter` plays it, `Space` plays or stops, `n` `p` play the next or previous tune, `0` to `9` pick a style (0 for all), `/` finds, `Escape` stops (or clears the search), `-` and `+` set the volume, `[` and `]` (or `,` and `.`) step the machine (see [`docs/SOUND.md`](docs/SOUND.md#machines)), `y` `m` `d` give a verdict, `r` writes a remark, `u` lists unrated tunes first, `f` opens the mixer (see [`docs/SOUND.md`](docs/SOUND.md#mixer)), `e` opens the verdicts to export or import, `l` switches songs between playing once and looping (see [`docs/RECIPES.md`](docs/RECIPES.md#songs)) and `w` switches to the workshop.

### Verdicts

The ear is the only judge, so the page collects verdicts: while a tune is in the panel, mark it **Keep**, **Maybe** or **Drop** with the buttons under its name or with `y`, `m` and `d`, and add a remark with `r`. **Verdicts** (`e`) exports them as text and imports them back; the format and how they're used are in [`CONTRIBUTING.md`](CONTRIBUTING.md#verdicts-and-the-listening-loop).

A score's `style`, `key`, `tempo` and `meter` are what the page shows and groups by.

## The workshop

**Workshop** at the top of the page (or `w`) switches from the library to the workshop, where a tune is put together from the parts of a recipe (see [`docs/RECIPES.md`](docs/RECIPES.md)), by hand or by dice. The workshop is drawn as one beige 1980s desktop unit, the LS-80, with an amber dot-matrix screen; its **Library** tab (or `w`) leads back. The screen shows the tune's name, a roll of its notes like the library's (a colour per part, the melody amber and on top, a faint line per bar and the drums as ticks along the bottom) with the bar now sounding lit and a playhead, and in dot-matrix lettering its meter, tempo and key, its length and the bar now sounding. Below the screen, the Play key stays pressed and lit amber during playback, like a selected style key. Press it again or use Space to stop. Beside it are the output meters (the left and right peaks after the volume), the volume, and the recipe link.

On a laptop or desktop window (wider than 62.5em and at least 44em tall, so 1000 × 704 CSS pixels at the default text size) the console fills the window without page scrolling, and the screen's roll takes whatever height is left. The lower deck holds two panels: **Edit** (the part keys and locks, the melody and seed, the chords and the sliders) and **Style** (the style keys). With room for both (at least 80em wide and 60em tall, so 1280 × 960 pixels at the default text size) they show together; on a shorter or narrower window the deck's **Style** and **Edit** keys (or the arrow keys once one is focused) switch it in place, and the panel shown scrolls if it still doesn't fit. Play, Roll all and the verdicts stay on the console above the deck throughout. The sizes are in em, so a larger text size in the browser moves a window to a roomier arrangement.

A narrower or shorter window (a phone, or a laptop with enlarged text) gets the compact Workshop, which fits the window too: the screen, then a listening strip with Play, the machine dial, Roll all and the verdicts, then the deck's **Style**, **Edit** and **More** keys over one panel that scrolls. **More** holds the recipe link with Copy link and Library entry, the output meters and the volume, the remark, the verdict export and the list of shortcuts. A short, wide window (a phone on its side) puts the screen on the left and the strip and the deck on the right. Below 42em of height (20em on a wide window) the page scrolls instead. On a touch screen every key is at least 44 CSS pixels.

Each part of a recipe has a key: the **style**, the **chords** (the progression), the **key**, the **tempo** and the **melody**. Pressing one (or `1` to `5`) rolls that part, and a lock key under each keeps its part when the tune is rolled, so "this style, anything else" is a lock and a roll. The orange **Roll all** key (`x`) rolls every part that isn't locked; its lamp is lit while one is free, and with every part locked the locks blink instead. Below them, a part is set by hand: a key for each style, the chords from a list or one step at a time, sliders for the tempo (within the style's range), the key's tonic (the mode is the progression's), and, for a melody rolled from a seed, its density and motif (a hand-written motif in the style's meter the melody begins with and develops, or none; see [`docs/RECIPES.md`](docs/RECIPES.md#motifs)). The melody field picks a written melody where one fits the style's meter and the progression, or one rolled from a seed; the seed (in base 36) can be typed, and the dice beside it roll a new one, keeping the density and the motif. A rolled melody takes one of the style's motifs half the time. Whatever changes, the rest is mended to fit: a tempo outside a new style's range moves to its nearest end, and a written melody that no longer fits, or a motif not in the new style's meter, gives way to a rolled one. The first visit rolls a tune.

The recipe is in the URL as `#recipe=<link>` and shown on the console; **Copy link** (`c`) copies a link that opens the workshop on that tune, which, like a library link, waits for Play. A rolled tune is rated like a library tune with the **Keep**, **Maybe** and **Drop** keys (`y` `m` `d`) and a remark (`r`), and its verdict goes into the same export (**Verdicts**, `e`). Once a tune is kept, **Library entry** writes it out as a library file, its notes as written so a later change to the generator leaves it as it was heard: save it under `src/library/`, add it to `src/library/index.ts` and level it with `larksong.level()` in the page (it plays at trim 1 until then).

A rolled tune plays at its style's trim, so some come out louder or softer than the library (see [`docs/RECIPES.md`](docs/RECIPES.md#generated-melodies)); the volume and the limiter take care of the rest.

## Recipes, songs and sound

[`docs/RECIPES.md`](docs/RECIPES.md) is the reference for writing tunes: recipes, progressions, styles, written and generated melodies, motifs, songs, arrangement and the song workshop. [`docs/SOUND.md`](docs/SOUND.md) covers machines and their voices, the sample pack, expression, production and the mixer.

## Checking and levelling tunes

The data check, the render check and the levelling are in [`CONTRIBUTING.md`](CONTRIBUTING.md#the-quality-gate).

## License

[FSL-1.1-ALv2](LICENSE).

The optional sample pack in `public/samples/` is cut from the [Versilian Community Sample Library](https://github.com/sgossner/VCSL) by Versilian Studios, released under CC0 1.0.
