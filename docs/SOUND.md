# Sound

How a note sounds: machines and their voices, the 1980s, modelled and sampled voices, the sample pack, expression, production and the mixer. For how a tune is written, see [RECIPES.md](RECIPES.md); for the modules, see [ARCHITECTURE.md](ARCHITECTURE.md).

Every voice and audition below plays at trim 1 until `larksong.level()` is run and the trims are pasted in (see `CONTRIBUTING.md`).

## Machines

A machine plays any tune in the voices of an iconic synth or console. Each track has a role, and a machine gives each role one of its voices, an octave shift where the voice's range needs one, a level against its other voices, its chorus, and its own room (the consoles play nearly dry, as they had no reverb). A role a machine has no voice for keeps the tune's instrument. **Original** plays the tune as written and is the default.

| Machine | Lead | Chords (`harmony`) and figures (`arp`) | Pad | Bass | Drums |
| --- | --- | --- | --- | --- | --- |
| `dx7` DX7 | FM lead | FM electric piano | FM brass, soft | FM bass | the tune's |
| `juno` Juno-106 | analog lead, an octave down, chorus I | analog brass (figures an octave down), chorus I | analog pad, chorus II | analog bass | the tune's |
| `genesis` Genesis | FM lead | FM piano | the FM lead, soft | FM bass | FM kick, noise snare and hats |
| `c64` C64 | swept pulse | chords as fast arpeggios | the same, softer | filtered pulse | SID drums |
| `parlour` Parlour | vibraphone | piano (figures on a harp) | choir, "ah" | plucked upright bass | the tune's |
| `recital` Recital | recorded marimba | recorded grand piano (figures on a recorded harp) | the Parlour's choir | the Parlour's upright bass | the tune's |

The Parlour is not a synth but a room of modelled acoustic instruments; the Recital is the Parlour with recordings from the sample pack.

**Switching.** The Workshop's **Machine** dial, beside Play, has a detent per machine, Original first. Drag round it, tap it to step on (round to Original after the last), or focus it and use the arrow keys, `Page Up`/`Page Down`, `Home` and `End`. The Library has a **Machine** list, and `[` and `]` (or `,` and `.`) step the machine in both views. While stopped, the next Play uses it. While playing, the choice takes over at the next bar: the old machine falls silent just before it and the new one starts on it, so nothing restarts, gaps or doubles; the name dims until then, and turning again replaces the waiting choice.

**Links and verdicts.** The machine follows the tune in the link, `#tune=mothlight&machine=c64` or `#recipe=<link>&machine=dx7`; Original adds nothing, so a link without `machine` (or naming one that doesn't exist) opens on Original. Verdicts are kept per tune and machine: under the tune's id or link on Original, under `<id>@<machine>` (`mothlight@c64`) on another. The list's verdicts, **Unrated first** and **Library entry** follow the chosen machine; the export lists every pair.

**Levels.** Each tune on each machine plays at its own trim from `src/machines/tune-trims.json`, at trim 1 until levelled (the render check fails it as stale). A rolled tune has no trim on a machine and plays there at trim 1.

```js
larksong.machines.map(machine => machine.id)  // original, dx7, juno, genesis, c64, parlour, recital
larksong.playOn("mothlight", "c64")            // plays without touching the dial; Space or Play stops it
larksong.onMachine(larksong.library[0], "dx7") // the score itself, to measure or inspect
```

## Auditions

Every voice can be heard alone on a short audition, played on its own role. The render check covers each like a library tune, so it fails as stale until levelled (`src/machines/trims.json`).

```js
larksong.auditions.map(score => score.id)  // dx7-lead, dx7-epiano, juno-lead, juno-pad, genesis-drums, c64-arp, ...
larksong.audition("juno-pad")              // Space or Play stops it
```

## 1980s voices

The voices the synth-pop song styles play, in `src/eighties.ts`, from the `fm`, `analog` and `sid` kinds (and noise hits for hats, shakers and cymbals):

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

A kit's pieces play on the drum roles: kick on `kick`; snare, clap and rimshot on `snare`; hats and crash on `hat`; toms, cowbell and shaker on `perc`. Its audition plays three bars of a groove (the crash on its downbeat), then the **gated tom fill** (`gatedTomFill`): sixteenths falling from the high tom to the low, sent to the gated reverb.

## Modelled voices

Acoustic instruments built in code from how they make their sound, with no recordings (`src/modelled.ts`): plucked strings from a string's loop (Karplus-Strong), mallets from a bar's tuned modes, a piano from stretched partials, choir vowels from formant filters, and a breathier flute. The Parlour plays the vibraphone, piano, harp, choir "ah" and upright bass.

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

Sound settings: a pluck position of 0.02 to 0.5 and a body of 40 to 2000 Hz, a mallet's modes and a tremolo depth of 0 to 1, a choir of 1 to 4 voices.

```js
larksong.audition("modelled-piano")
larksong.playOn("mothlight", "parlour")
```

## Sample pack

A few recorded acoustic instruments, optional and beside the page rather than in it: `dist/samples/<pack>.js`, one script per instrument, copied from `public/samples/` by the build. Each is a plain script that registers its notes (mono Ogg Opus, 48 kbit/s, as base64) on `globalThis.larksongSamples`, because Chrome lets a page opened from a file load a neighbouring script but not `fetch` a neighbouring file.

A pack loads the first time a tune plays it, or when the levelling renders it. Until then, and always when it isn't there, each sampled voice plays its modelled voice instead, so `dist/index.html` alone still plays every tune; the first notes of a first play may come from the fallback while the pack decodes. A sampled voice plays the nearest recording, pitched by its playback rate, at most 4 semitones away; velocity sets only its level.

| Pack | Recordings | Range | Sampled voice (audition) |
| --- | --- | --- | --- |
| `piano` | Kawai grand, mezzo-forte, 31 notes, 4 s each | c1 to c7 | `sampled-piano`, harmony, damper at the note's end |
| `harp` | concert harp, mezzo-forte, 19 notes, 3 s | c2 to a6 | `sampled-harp`, arp |
| `marimba` | marimba, medium mallets, 10 notes, 1.6 s | f2 to c7 | `sampled-marimba`, arp (the Recital's lead) |
| `vibraphone` | vibraphone, soft mallets, motor off, 11 notes, 3 s | f3 to f6 | `sampled-vibraphone`, lead |
| `kalimba` | Tanzanian mbira, 18 notes, 2 s, each retuned to equal temperament by its measured offset | e♭3 to g♯6 | `sampled-kalimba`, arp |

All five come from the [Versilian Community Sample Library](https://github.com/sgossner/VCSL) by Versilian Studios, released under CC0 1.0 (no credit needed; credited anyway), one velocity each. `public/samples/SOURCES.json` pins the commit and lists every source file with its SHA-256 and the note it sounds (measured: VCSL names the piano, marimba, vibraphone and kalimba notes an octave below where they sound), and the hash of each pack's script.

`node tools/fetch-samples.mjs` (needs ffmpeg with libopus and the network) downloads and checks the sources and rebuilds the scripts: each note is cut from its onset, faded out, and its instrument levelled to one peak. `src/check-samples.ts` and `tools/check-data.mjs` hold the manifest and the scripts to what the code declares.

```js
larksong.audition("sampled-piano")  // also -harp, -marimba, -vibraphone, -kalimba; compare with modelled-piano
larksong.playOn("mothlight", "recital")
await larksong.loadSamples()        // loads every pack now; { piano: true, ... }, false where a pack is missing
```

## Expression

What turns a played note into a performed one. All of it is off unless a score asks for it. The marks go after a note's length, in a score, a style's pattern or a written melody: `e5:4/1*`, `g5:4-3`, `a5:8~`, `a4:2^7`.

| Mark | Does |
| --- | --- |
| `!`, `?` | an accent (velocity 1.25 against 1) or a ghost note (0.4) |
| `^1` … `^9` | velocity in ninths; one velocity mark per note, the player's small spread on top |
| `~` | glides from the note before (a single note ending where this starts; a line's first note glides from its last) over the track's `glide` (0.08 s default, at most 80 % of the note) |
| `/`, `/1` … `/9` | bends up into the note from a whole step, or that many semitones, below, in 0.12 s (at most half the note) |
| `-`, `-1` … `-9` | falls a whole step, or that many semitones, over the note's last 0.2 s into the release |
| `*` | vibrato from 0.3 s, deepening to 30 cents over 0.8 s |

A note glides or bends in, not both, and a chord doesn't glide. Every pitched kind but the drums bends; all of a note's oscillators move together through their detune, so an FM voice keeps its ratios.

**Automation lanes.** A track's `lanes` move one parameter each: `{ param: "cutoff", points: [[0, 0], [4, 2]] }` is a curve of points (a bar position from 0 to the loop's end, and a value), straight between them, held outside them, and played again every loop. A voice lane follows the curve through each note, so a held pad opens across its bar.

- On the track: `level` (a gain on top of the mix, 1 as written, up to 2), `room`, `echo`, `plate`, `hall`, `gated` and `delay` (the send, 0 to 1, in place of the track's), and `chorus` (the chorus's mix, for a track with one).
- In the voice, for kinds that declare it: `cutoff` (octaves from the filter as written, ±4: `analog`, `pad`, `sid` with a filter, `pulse` with a cutoff) and `width` (added to the duty: `analog` with a pulse, an unsynced `sid` pulse; duty and sweep stay at least 0.05 inside the period).

**Human timing.** A track's `human` (seconds, up to 0.05) lands each note early or late by up to that much, from a stream seeded by the track's place in the score, so every play is the same. A drum track wants a few milliseconds, a pad more.

A score asking for what a track can't do (a lane its voice doesn't declare, two lanes on one parameter, points out of order or past the loop, a value out of bounds, a glide with nothing to start from) fails to compile. A machine keeps only the lanes its voice for the track can move, and scales the send lanes by its wetness.

## Production

The 1980s mix as code-made effects, beside each score's room and echo (`src/production.ts`). Every effect is off unless a score asks for it: a score with no `production` and no track sending to one plays through the same nodes as before. A worked example:

```ts
production: { gated: { seconds: 0.3 }, hall: { seconds: 2.4 }, delay: { left: 3, right: 4, feedback: 0.35, pingPong: true }, bus: { drums: {}, master: { threshold: -14 } } }
// and on a track: { ..., gated: 0.6, drive: 0.3 }
```

- **Reverbs.** A track's `plate`, `hall` and `gated` sends (0 to 1, with lanes of the same names) feed three reverbs from seeded, shaped noise. The **plate** is dense and bright from the start (1.8 s default, 5 ms before it speaks, a few close reflections); the **hall** waits 25 ms, speaks in six early reflections and darkens as it dies (2.8 s default). `production.plate` and `production.hall` may set `seconds` (0.3 to 6, to 60 dB down), `predelay` (0 to 0.2 s) and `damping` (0 bright to 1 dark). The **gated** reverb is a big room that hardly decays and stops dead after `production.gated.seconds` (0.25 s default, 0.05 to 0.6): send a snare or toms to it.
- **Stereo delay.** A track's `delay` send feeds a delay whose sides repeat after their own number of steps (`left` and `right`, whole steps up to 2 s: 3 is a dotted eighth, 4 a quarter), each repeat at `feedback` (up to 0.85) through a highpass and lowpass in the loop (250 and 3000 Hz default). `pingPong: true` bounces repeats left, right, left. Without `production.delay`: a dotted eighth left and a quarter right at feedback 0.3.
- **Bus compression.** `production.bus` may set a compressor on the drums (every kick, snare, hat and perc track), on the pads, and on the whole score before the master limiter, each `{}` for its defaults or with `threshold` (dB, −60 to 0), `ratio` (1 to 20), `knee`, `attack`, `release` and a make-up `gain` (0 to 4). Defaults: drums −16 dB at 3:1, 10 and 150 ms, gain 1.2; pads −20 dB at 2:1, 20 and 80 ms, gain 1.1; master −12 dB at 2:1, 30 and 250 ms. The score's trim comes after the master compressor, so levelling doesn't change what it squeezes.
- **Saturation.** A track's `drive` (0 to 1) soft-clips it before its level and pan, the analog voice's drive for any track.

A machine scales every send by its wetness, as it does the room and echo, and keeps the score's production and its tracks' drive. Settings out of bounds fail to compile. The loop library uses none of it; the song styles do.

Four demos (`src/production-demos.ts`, trim 1, not levelled) play it from the console; in the first three, bars 1 and 2 play the old way and bars 3 and 4 the new:

```js
larksong.demo("gated-snare")  // the snare in the room, then into the gated reverb
larksong.demo("ping-pong")    // a lead into the old echo, then into the ping-pong delay
larksong.demo("plate-hall")   // plucked chords into the plate, then into the hall
larksong.demo("bus-groove")   // drums, pad, saturated bass and lead with every bus and send on
```

## Mixer

**Mixer** (`f`), beside Verdicts in the Library and on the console in the Workshop, opens the tune in hand (a library tune, a rolled tune or a song) as the chosen machine plays it, with a row per track: its name and role, **Mute**, a fader from −24 to +6 dB against the tune's level (double-click for 0), and the sound it plays. **Reset** takes the whole mix back.

- **Drum machine** puts a LinnDrum or a CR-78 on every drum track: a track playing a kit piece takes the same piece of the other (the night drive's cross-stick counts as a rimshot), any other drum the piece for its role (kick, snare, closed hat, a shaker for other percussion).
- **A track's sound**: on a drum track any piece of either kit or the cross-stick; on a pitched track any modelled or recorded voice made for its role, moved by whole octaves (two at most) to put most of its notes in the voice's range. A track's own sound wins over the drum machine.

Faders and mutes are heard at once; a new sound or drum machine comes in at the next bar. The mix belongs to the tune: kept by its id (a library id, recipe or song link) in `localStorage` where the browser allows, it holds on every machine (a sound chosen there replaces the machine's voice too) and plays at the tune's own trim, so it changes how loud the tune is and is never levelled. It isn't in links, the verdicts or a library entry. `src/mix.ts` holds the mix as data and `applyMix` (a fader is a track's `gain`, after its level lane and before its pan and sends); `src/mixer-view.ts` is the dialog.

## What the checks hold

`pnpm run test` holds all of the above; each check module's header says exactly what it covers: note marks, lanes and human timing (`check-expression.ts`), the reverbs, delay, buses and saturation (`check-production.ts`), the 1980s, modelled and sampled voices and the kits (`check-voices.ts`), the sample pack's manifest (`check-samples.ts`), and every mix on every machine (`check-mix.ts`).
