# Recipes and songs

How a tune is written: a **recipe** names a loop of 8 or 16 bars by its parts, and a **song** names two to four minutes in sections. Both compile to an ordinary score, so the player, the machines, the levelling and the verdicts never see where a tune came from. For how a note sounds (machines, voices, note marks, production), see [SOUND.md](SOUND.md); for the modules, see [ARCHITECTURE.md](ARCHITECTURE.md).

## A recipe

A recipe is a style, a progression, a key, a tempo and a melody. `compile` (in `src/recipe.ts`) turns it into a score:

```ts
{ style: "music-box-waltz", progression: "mothlight", key: { tonic: "e", mode: "minor" }, tempo: 84, melody: { written: "mothlight" } }
```

The melody is either written (`{ written: "mothlight" }`) or generated from a seed: `{ seed: 100, density: "medium", generator: 3 }`, optionally with a motif it begins with, `motif: "fanfare"`.

### The link

A recipe packs into a short link fragment and back. As in BeepBox's song links, it starts with a version, so old links keep decoding when the format changes, and each field starts with a one-letter tag:

| Tag | Field | Example |
| --- | --- | --- |
| `s` | style | `smusic-box-waltz` |
| `p` | progression | `pmothlight` |
| `k` | key: tonic (`s` after it for sharp), then `M` major, `m` minor, `d` dorian, `x` mixolydian | `kem`, `kfsM` |
| `t` | tempo | `t84` |
| `w` | a written melody | `wmothlight` |
| `r` `d` `g` `m` | a seed in base 36, the density's first letter, the generator, the motif (if any) | `r2s.dm.g2.mlilt-up` |

So `1.smusic-box-waltz.pmothlight.kem.t84.wmothlight` is Mothlight as written, and `1.smusic-box-waltz.pmothlight.kam.t84.r2s.dm.g2` a medium melody from seed 100 over its chords in A minor. A seeded link without `g` was rolled before generators had versions and plays by generator 1, so it keeps its notes. Blocks are named by id, not by position in a list, so adding or reordering blocks breaks no link. On the page a recipe is `#recipe=<link>`.

From the console of the built page:

```js
const score = larksong.compile(larksong.decodeRecipe("1.smusic-box-waltz.pmothlight.kam.t84.wmothlight"), larksong.blocks)
await larksong.measure(score)  // Mothlight in A minor
const rolled = larksong.compile(larksong.decodeRecipe("1.smusic-box-waltz.pmothlight.kam.t84.r2s.dm.g2"), larksong.blocks)
larksong.player.play(rolled)   // a medium melody from seed 100 over the same chords, by generator 2
```

## Progressions

A progression is roman numerals in a mode, one per bar or two joined by `-` (half a bar each), 8 or 16 bars, with its A and B sections and a mood (`src/blocks/progressions.ts`). `i VII i v` in dorian plays in any key.

| Write | Means |
| --- | --- |
| `I`, `ii`, `vii°` | upper case major, lower case minor, `°` diminished; a case that doesn't match the degree in the mode throws, except `V`, always the major dominant (harmonic minor's raised leading tone) |
| `V6`, `I64` | inversions: third or fifth in the bass |
| `V7`, `ii7`, `Imaj7`, `ii9` | a minor seventh (the dominant seventh on `V`), a major seventh, a seventh and a ninth |
| `IVadd9`, `Iadd6` | an added ninth or sixth (`add6`, since `6` inverts) |
| `viim7b5` | the half-diminished seventh, on a lower-case numeral |
| `Vsus4`, `Isus2`, `V7sus4` | the 4th or 2nd in place of the third (upper case) |
| `IV/V`, `I/iii`, `I/bVII` | any degree in the bass |
| `iv` in major, `IV` in minor | borrowed from the parallel mode on the same root |
| `bVI`, `bVII`, `bIII`, `bII` | a root a semitone below the major scale's degree, quality by case; anything else still throws (`III` in major: write `bIII`) |
| `+2`, `-1` | a key change between bars: every chord after it up a whole step, or down a semitone, counted from the start; each chord carries the shift as its `key` |

`I vi IVadd9 V7sus4 +2 I vi IVadd9 V7sus4` uses most of them. A chord knows its tones (root, third, fifth, seventh) apart from its tensions (ninth, added sixth) and its bass, so a melody rule or a clash check can tell them apart. The loop progressions don't use the richer chords; the songs do.

There are 56 progressions:

- **The six lab tunes'** (each under the tune's id), plus `four-chords`, `doo-wop` and `canon` in major, `lament`, `falling-leaves` and `night-road` in minor, `dorian-vamp` and `reel` in dorian, `open-road` and `sea-breeze` in mixolydian, in 8 and 16 bars. `four-chords` and `dorian-vamp` keep their loop in A and move away from it in B, since tunes over the plain loop were dull.
- **Forty of 16 bars**, A and B halves of eight, the second moving away from the first. Major: `homecoming`, `village-fair`, `lantern-parade`, `golden-hour`, `snowfall`, `quest-begins`, `rocking-chair`, `meadow`, `the-ascent`, `round-the-fifths`. Minor: `catacombs`, `sandstorm`, `last-stand`, `iron-gate`, `moonlit-shore`, `the-chase`, `old-tower`, `ghost-ship`, `winter-road`, `the-vault`, `ember`, `lighthouse`. Dorian: `green-hills`, `foggy-moor`, `smugglers-cove`, `harvest-dance`, `market-day`, `stone-circle`. Mixolydian: `high-seas`, `tavern-song`, `sunlit-road`, `bonfire`, `trade-winds`, `mountain-pass`, `the-voyage`, `rolling-hills`, `wanderer`, `jubilee`, `northern-lights`, `dockside`.

Any style plays over any progression; a style's mood is not tied to a mode. **To add one**, write it in `src/blocks/progressions.ts`; the data check then pairs it with every style.

## Styles

A style is a meter, a tempo range, the rhythm cells its generated melodies are made of, the room and echo, the lead (instrument and range) and the other tracks (`src/blocks/styles.ts`, `styles-2.ts`). Every instrument is one of the kinds in `src/voices.ts`, so the kinds' ranges hold.

### Track patterns

A track's pattern is one bar of the notation with chord terms for notes. A term takes a length in sixteenths after `:`.

| Term | Plays |
| --- | --- |
| `R`, `B` | the root; the bass note (the root unless inverted) |
| `3`, `5` | the third and fifth above the root |
| `C` | the whole chord (with seventh and tensions), each tone in the octave from the track's lowest note, which keeps a pad close from chord to chord |
| `C1` … `C5` | the first to fifth chord note counting up, for arpeggios that start from the same floor whatever the chord |
| `V` | the whole chord voice-led: each voice to the nearest tone of the next chord, none by more than a fifth, in the track's `voicing` shape: `close` (within an octave, the default), `drop2` or `spread` (over an octave) |
| `A` | a passing note into the next chord's bass (see below) |
| `_` | a rest |
| `[R 5]:12` | terms that sound together (a drone's open fifth) |
| `R'`, `R,` | an octave up, an octave down (each mark one octave) |

`A` is the tone of this chord nearest the next chord's bass but not on it, placed next to where `B` plays it; on a tie the one that moves off this chord's bass, then the one below. So `B:12 A:4` walks C to A minor through G, and F to G through A. In a two-chord bar's first half it leads to the second chord; with no chord after it, to its own.

A term may carry the note marks of [SOUND.md → Expression](SOUND.md#expression) after its length (`R:2!`, `5:4/1*`). Where a term is split at a two-chord bar's middle, both halves keep its velocity, the second its fall and the first the rest. A root is the lowest note of its pitch class in the track's register. A track may list several patterns, and each bar takes the first whose notes stay in the register; `split` patterns serve a bar that changes chord halfway, and `ends` patterns the last bar of an A or B section (the 16-bit town's harp run). A drum track plays as written.

### Groups

A style's **groups** give some tracks other ways to play: each group is tracks that change together (the chiptune's arp and bass, or its drums), with two or three variants besides the tracks as written. A melody by generator 2 or later picks one per group from its seed (from a stream of its own, so the melody doesn't change), and the B section takes another half the time; the score's blurb names the picks. A written melody and generator 1 play the tracks as written, so the reference recipes still reproduce the lab tunes note for note. The link stays the same: the choice comes from the seed.

### The eighteen styles

Six play the lab tunes again from recipes:

| Style | Plays again | Tempo range |
| --- | --- | --- |
| `chiptune` | Cloak & Lantern | 112 to 144 |
| `medieval-folk` | Over the Log Bridge | 60 to 84 |
| `music-box-waltz` | Mothlight | 72 to 96 |
| `16-bit-town` | Walled Town, but for four bars (below) | 96 to 120 |
| `ambient` | The Aqueduct | 64 to 88 |
| `cosy-guitar` | Evening Walk | 88 to 112 |

The 16-bit town voices every chord by one rule, so its Walled Town differs in two places: the pizzicato's G minor is g3 bb3 d4 rather than bb3 d4 g4 (bars 11 and 15), and over C/E the bass alternates e2 with g2 rather than c3 (bars 2 and 6). Its reference recipe declares these bars, and the check holds it to exactly them.

Twelve were written for themselves; each one's reference recipe plays a seeded melody (the current generator, seed 1, medium) over a progression that suits it:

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

**To add a style**, write it beside these, give it eight rhythm cells per density (`src/blocks/rhythms.ts`), variants for its accompaniment, and a reference recipe in `src/blocks/index.ts`; then level it (see `CONTRIBUTING.md`). Until levelled it plays at trim 1.

## Written melodies

A written melody (`src/blocks/melodies.ts`) is bars of scale degrees over a named progression and meter: `1` to `7`, `#` or `b` in front for a note outside the mode, `'` and `,` for octaves, a length in sixteenths after `:` (`5:4`, `#4:2`, `1':2`, `_:2` a rest). It follows the key, and the style's lead plays it in the octave that fits its range, nearest the middle.

## Generated melodies

`generateMelody` in `src/melody.ts` writes a melody for a progression's chords, a meter, the lead's range and the style's rhythm cells from a seed, by rules: the same inputs give the same notes on every machine. A recipe names its generator, and every generator keeps making the notes it made, so a rated seed always sounds as it did: generator 1 lives on in `src/melody-1.ts`; generator 3, which new rolls use, is generator 2 plus the cross-relation rule.

- **Form.** Four-bar phrases in a form the seed picks: A A′ B A″, AABA, ABAC or call and response over sixteen bars; A A″, AA, AB or call and response over eight. Each bar gets a role: the phrase's motif stated, the statement repeated or developed, a free bar, a half close, or a cadence. A returning A starts as A did; B and C have their own rhythm and climb to the tune's top.
- **Development.** A bar from the statement is the statement over its own chord (moved by the chord's root, a changed tail), or developed: a sequence (a step or a third up or down), an inversion around its first note, or a fragmentation (its first half, or first beat in 3/4, repeated a step on each time). A call's answer is most often a development.
- **Rhythm.** Each style has at least eight one-bar cells per density, written for its character (`src/blocks/rhythms.ts`): the jig's lilt for medieval folk, the waltz's long first beat, running sixteenths and off-beat pushes for chiptune, laid-back entries for cosy guitar, long tones for ambient. Cells may have rests, dotted and syncopated notes and repeated notes (`=`). A free bar varies the statement's cell (a long note split, two joined, a weak note left out) or takes another. A close lands on a long note; the last bar leaves room and has a pickup into bar 1.
- **Pitch.** Every note on a strong beat (the downbeat, the middle of a bar of four or two beats, a chord change) is a chord tone. A weak non-chord note is reached and left by step (or repeats a note). Over a chord with a tone outside the mode, such as `V` in minor, weak notes take the chord's tone (the raised seventh), and the sixth below it is raised too, as in melodic minor. From generator 3, no two neighbouring notes step between a degree's natural and altered forms (a cross relation, like B♭ over F then B♮ over A in D minor); generator 2 allowed it in about one tune in nine outside major and keeps its notes. No move is wider than an octave; a leap of a fourth or more turns back by step. A cadence lands on the root or third, the root where it can, and a phrase ends within a fourth of the tune's first note.
- **Character.** The seed picks the span (a ninth to a twelfth) and where it sits in the lead's range, how readily it leaps, how often it repeats a note, and a contour per statement (a turn, a leap and back, an arpeggio, rising repeated notes, an octave leap, or the plain arch). Each phrase has one highest note, in one of its first three bars.

Pitches are found phrase by phrase: a pass back from the cadence marks which notes can still lead to a phrase that keeps every rule, and a pass forward takes, note by note, the one nearest its target (what the repeated or developed bar has there, the contour, or an arch to the peak and down) in an order the seed shuffles. A phrase too seldom moving by step for its character, or that fits nothing, is planned again; as a last resort a weak note may leave by a third (an escape tone), and the melody begins again from the seed's next numbers.

At its style's trim (levelled on the style's written melody), a generated tune can come out louder or softer: over 200 rolled recipes, ambient lands at RMS 0.069 to 0.093 and the music-box waltz at 0.060 to 0.081 (busy melodies loudest), the others within 0.061 to 0.070, and 13 of 200 leave the window of 0.05 to 0.08; the 16-bit town, chiptune and ambient peak up to 0.55 before the limiter. The volume and limiter take care of the rest.

The data check rolls 40 seeds for every style and progression (40,320 melodies) and holds each to the rules, reports variety per style (different first bars, bar rhythms, how often each form and development comes up), and replays a few rated links note for note. Those numbers say the rules hold, not that the tunes are good: that is for the ear.

## Motifs

`src/blocks/motifs.ts` holds thirty hand-written motifs (fourteen in 4/4, eight in 3/4, eight in 6/8), one or two bars each in scale degrees with a name, a mood and what makes it itself (a repeated note and a leap, a turn, a rest on the downbeat, a dotted figure). Write one as over the tonic chord: strong beats on `1`, `3` or `5`, other notes reached and left by step, a leap of a fourth or more turned back by step, so the rules keep it as written.

A seeded recipe (generator 2 on) that names a motif begins with it: the motif is the first phrase's statement, in its own rhythm, moved to the first bar's chord, and its notes are the targets the generator aims at most. The rules still come first, so a note that would break one bends to the nearest that doesn't. The bars after it repeat and develop it, the free bars vary its rhythm, and every returning A starts with it again. A two-bar motif takes a form whose second bar may hold it, and that bar bends to whatever chord is there. The tune's range moves as little as it can so the motif fits with room for the peak above it, outside the motif's bars. In the workshop a rolled melody takes one of the style's motifs half the time.

A motif's id is in every link that names it, so a motif, once rolled, stays as it is: a new idea is a new motif. The data check fails a motif whose first bar keeps fewer than 80 % of its notes as written, since its writing fights the rules.

## Songs

A song recipe names a song style, a form, a key, a tempo and, for a form that writes no melody, a seed. `compileSong` (in `src/song.ts`) compiles it to one score over the whole song.

- A **song style** is a loop style (meter, tempo range, mix, lead, pattern and drum tracks in the same notation, rhythm cells) plus its `forms`, its production, whether a rolled melody may put tensions on strong beats (`tensions`), its solo bend (`bends`), the patterns tracks play in a **feel** (`half`: a half-time chorus), and its arrangement by energy (below).
- A **form** is its sections in order, each an `intro`, `verse`, `pre`, `chorus`, `bridge`, `solo` or `outro` with its chords (as a progression writes them, any number of bars), its melody in scale degrees (a bar per chord bar; every section writes one, or none does and the seed rolls it), its energy from 1 (quiet) to 5 (full), its feel, and a key change: `key: 2` moves up a whole step from that section on, for a last chorus. The lead's octave is chosen once, so it fits every key change.
- The score marks its **sections** (name, first bar, length, energy). A song plays once and stops after its outro; `l` on the page loops it for listening. On the console's screen it shows the section's name, counts bars within the section, and scrolls a twelve-bar roll.
- The **link** is `#song=<link>`, with the version letter `a` so it never reads as a recipe link: `a.stest-pop.ftest-song.kcM.t112` (style, form, key, tempo), then `r` and the melody seed in base 36 (`….t112.r1`), and `h` and a hook seed (`….r1.h5k`) when the hook has its own. Song generator 1 has no version field yet: its rules may change, so song links are not pinned.
- **Levelling**: the page levels only the first four bars of the loudest section (the last of the highest energy, normally the last chorus), rendered offline to RMS 0.065, correcting the trim up to three times until within 1 %, starting from the trim last levelled in that style on that machine (0.35 before the first). A song never waits: it starts at once and glides to the measured trim over two seconds; after a machine switch it glides the same way. The workshop levels a song ahead, in the background. A song has no trim file. In the console, `await larksong.levelSong(score)` returns its trim, section and seconds.

### Arrangement

A song style's `arrangement` (all optional; without one every track plays as written in every section) makes sections differ by energy:

- `enters`: the lowest energy a track plays at (the intro without drums, the verse without hats). The lead always plays.
- `energies`: other patterns or drum bars from an energy on; a track plays those of the highest energy at or below its section's. A section's feel wins.
- `fills`: drum bars by track name, played in turn on a section's last bar before another and every eighth bar (never the song's last). Drums that enter in the next section come in on the fill.
- `crash`: a drum track hitting every chorus downbeat.
- `answers`: pattern tracks (brass stabs) sounding only in the lead's rests and under a lead note held past its first beat.
- `lanes`: a track's lane value per energy (five values); a pre-chorus moves to the next section's value (a pad's filter opening into the chorus).
- `ending`: `"fade"` fades every track across the last section; `"hold"` holds the last bar: each pattern track its first chord or note, each drum only its downbeat (with the crash).
- A bass walks into the next chord with `A` and pulses in octaves with `B` and `B'`.

The **test song** (`src/songs/index.ts`, `#song=a.stest-pop.ftest-song.kcM.t112`, or `larksong.song()` in the console) shows all of it in a few bars per section: intro 2 (the pad alone, filter closed, a fill bringing in drums), verse 4 (sparse walking bass, kick and snare), pre 2 (hats, octave bass, four on the floor, the pad opening), a half-time chorus 4 (brass stabs in the lead's breaths, a crash), the chorus again a whole step up (sixteenth hats), outro 2 on a held chord, fills alternating between a snare run and gated toms.

### Song generator

Song generator 1 (`src/song-melody.ts`) rolls a form's melody by the loop generator's rules (tensions on strong beats where the style sets `tensions`), plus:

- **Section profiles**: the verse low, narrow and talky; the pre-chorus climbing; the chorus high with longer notes; the bridge freer; the solo freest, bending, gliding and holding with vibrato where the style sets `bends`. The intro leaves the lead silent; the outro winds down to the root.
- **Hook**: a one- or two-bar figure at the start and middle of every chorus (so a chorus wants an even number of bars, four or more; eight for a two-bar hook), its first note accented. It is the form's written `hook`, or half the time one from `src/songs/hooks.ts` that fits every chorus, or rolled. A hook seed (`h`) draws it independently, so melody and hook can change apart. A chorus after a key change sings it a step higher.
- **Repeats**: sections with the same name and chords play the same notes, except a later verse, which keeps verse 1's opening bar and changes one or two after it.
- **Smooth joins**: no move wider than an octave, or than a fifth across a bar line or into a section, unless a rest comes between.

A rolled test song: `#song=a.stest-pop.ftest-roll.kcM.t112.r1` (any seed; `ftest-roll-minor.kam` for minor), or `larksong.song("…")` in the console.

### Synth-pop styles

Three song styles in the manner of 1980s synth-pop and AOR, each in its own file under `src/songs/` with kit, voices, cells, arrangement, fills, production, five sets of progressions and a reference song. Each set (verse, pre-chorus, chorus, `middle` for bridge or solo, intro, outro) poured into the style's section shape (`shape.ts`) is one form, its melody rolled, so a style's forms differ only in chords.

- **AOR shuffle** (`aor-shuffle`, 82 to 96 BPM, swung sixteenths): LinnDrum half-time shuffle with ghost notes, a shaker in the last chorus, FM slap bass, a mallet ostinato, synth piano on the off-beats, CS-80 brass from the pre-chorus, a bending lead with a solo; plate, delay, drum and master bus. Intro 4 · verse 8 · pre 4 · chorus 8 · verse 8 · pre 4 · chorus 8 · solo 8 · chorus 8 (+2) · outro 4, fading. Major (`harbour-lights`, `coastline`, `second-wind`) and mixolydian (`pacific-drive`, `sunset-strip`), with add9, maj7, sus and slash chords and a borrowed `bVII`.
- **Night drive ballad** (`night-drive`, 88 to 104 BPM): CR-78 kick, rimshot and hats under a dark Prophet pad and a pulsing bass; a gated LinnDrum kick and snare from the second verse, on the gated tom fill; strings and horn stabs in the choruses; the pad opening with the energy; a soft square lead; hall, gated reverb, delay, drum, pad and master bus. Intro 4 · verse 8 · verse 8 · pre 4 · chorus 8 · verse 8 · pre 4 · chorus 8 · bridge 8 · chorus 8 · outro 4, held. Minor (`midnight-road`, `rain-on-glass`, `empty-station`) and major (`coast-at-dawn`, `last-light`).
- **TV thriller** (`tv-thriller`, 112 to 128 BPM): octave-eighth bass, LinnDrum eighth hats turning to sixteenths with claps from the pre-chorus, strings under a long hall, horn stabs in the choruses, snare rolls and tom runs, a bending saw lead into a ping-pong delay with a solo; hall, plate, delay, drum and master bus. Intro 4 · verse 8 · pre 4 · chorus 8 · verse 8 · pre 4 · chorus 8 · solo 8 · chorus 8 · outro 4, held. Minor (`neon-pursuit`, `harbour-stakeout`, `night-shift`) and dorian (`undercover`, `ocean-drive`).

The **reference songs** (`referenceSongs` in `src/songs/index.ts`), one per style, seed 1:

- `#song=a.saor-shuffle.fharbour-lights.keM.t88.r1` (2:55)
- `#song=a.snight-drive.fmidnight-road.kdm.t96.r1` (3:00)
- `#song=a.stv-thriller.fneon-pursuit.kem.t120.r1` (2:08)

## Tune workshop

The page's **Workshop** (`w`) puts a recipe together by hand or by dice, on the LS-80 console. Each part has a key that rolls it, **style**, **chords** (the progression), **key**, **tempo** and **melody** (`1` to `5`), and a lock under it that keeps it when the tune is rolled, so "this style, anything else" is a lock and a roll. **Roll all** (`x`) rolls every unlocked part; its lamp is lit while one is free, and with every part locked the locks blink instead.

Below them a part is set by hand: a key per style, the chords from a list or one step at a time, sliders for the tempo (within the style's range) and the key's tonic (the mode is the progression's), and for a rolled melody its density and motif. The melody field picks a written melody where one fits the style's meter and the progression, or a seed (base 36, typed or rolled with the dice, which keep the density and motif).

Whatever changes, the rest is mended to fit: a tempo outside a new style's range moves to its nearest end, and a written melody that no longer fits, or a motif not in the new style's meter, gives way to a rolled one. The first visit rolls a tune. A rolled tune plays at its style's trim (see [Generated melodies](#generated-melodies)).

The recipe is in the URL as `#recipe=<link>`; **Copy link** (`c`) copies it, and like any link it waits for Play. A rolled tune takes verdicts like a library tune, and **Library entry** writes a kept one out as a library file with its notes as written, so later generator changes leave it as heard ([`CONTRIBUTING.md`](../CONTRIBUTING.md#verdicts-and-the-listening-loop) says how to add it).

## Song workshop

The workshop's **Song** tab (or `s`) puts a song together as the tune workshop does a recipe: a key and a lock for the **style**, **form**, **key**, **tempo**, **hook** and **melody** (`1` to `6`), and **Roll all** (`x`) for every unlocked part. Below them: the melody and hook seeds (typed, or rolled with the dice), the form from the style's list, and sliders for the tempo and the tonic (the mode is the form's). The Style panel holds the three synth-pop styles; a test style's link still opens, with no style key lit.

Whatever changes, the rest is mended: a form the new style doesn't list gives way to one it does, a tempo outside its range moves to its nearest end, and a seed comes or goes with what the form rolls (an older link without a hook seed keeps none until the hook is rolled). Rolling the hook keeps the melody seed, and the other way round.

**Copy link** (`c`) copies the `#song=` link. Play levels the song first. A song is rated like a tune (`y` `m` `d`, `r`), as `<link>` on the original and `<link>@<machine>` on another. Once kept, **Library entry** writes it as a library file with its sections and its notes as written, so later generator changes leave it as heard; added to `src/library/index.ts`, it plays levelled on its loudest section, and `larksong.level()` and the render check leave it out.

## What the checks hold

`pnpm run test` holds all of the above; each check module's header comment says exactly what it covers. In short: every reference recipe survives its link and reproduces its lab tune (`check-data.ts`); every style and progression pair compiles in three keys with a stand-in and generated melodies on every motif; chord symbols parse and voice-lead (`check-chords.ts`); songs, their links and key changes (`check-song.ts`); arrangements (`check-arrangement.ts`); the song generator over 200 seeds per style (`check-song-melody.ts`); the synth-pop styles and reference songs (`check-styles.ts`); and the song workshop's dice (`check-song-workshop.ts`).
