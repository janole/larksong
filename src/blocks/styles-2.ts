import type { Style } from "../recipe.ts";
import type { AnalogInstrument, Chorus, FmInstrument, Overtone } from "../score.ts";
import { bellsCells, bossCells, campfireCells, desertCells, dungeonCells, fanfareCells, harpsichordCells, lofiCells, lullabyCells, marimbaCells, shantyCells, synthwaveCells } from "./rhythms.ts";

// The second set of styles: none plays a lab tune, so each writes its tracks for itself, and its
// reference recipe (in index.ts) plays a seeded melody. Every instrument is one of voices.ts's
// kinds with its own settings; the accompaniment stays under the lead, since a harp louder than
// the bell is what the second listen disliked in the ambient style.

const celesta: readonly Overtone[] = [[1, 1, 0.9], [2, 0.25, 0.4], [4, 0.12, 0.12]];
const glockenspiel: readonly Overtone[] = [[1, 1, 1.1], [2.76, 0.3, 0.3], [5.4, 0.12, 0.1]];
const marimbaBar: readonly Overtone[] = [[1, 1, 0.3], [4, 0.22, 0.06], [10, 0.06, 0.02]];
const steelPan: readonly Overtone[] = [[1, 1, 0.7], [2, 0.45, 0.4], [3, 0.18, 0.2], [4.2, 0.06, 0.08]];
const tollingBell: readonly Overtone[] = [[1, 1, 1.5], [2.4, 0.4, 0.7], [5.95, 0.15, 0.2]];

const accordion = (level: number): AnalogInstrument => ({ kind: "analog", level, saw: 0.5, pulse: 0.5, duty: 0.3, detune: 9, filter: { type: "lowpass", cutoff: 2200, resonance: 1, track: 0.5 }, attack: 0.03, decay: 0.3, sustain: 0.9, release: 0.08 });
const brass = (level: number, cutoff: number): AnalogInstrument => ({ kind: "analog", level, saw: 1, detune: 6, filter: { type: "lowpass", cutoff, resonance: 2, amount: 1.6, attack: 0.04, decay: 0.3, sustain: 0.5, track: 0.5 }, attack: 0.03, decay: 0.4, sustain: 0.85, release: 0.1 });
const widen: Chorus = { rate: 0.6, delay: 0.0035, depth: 0.0016, mix: 0.6 };

// A soft electric piano: a body pair and a detuned tine with a short metallic knock.
const electricPiano: FmInstrument = {
    kind: "fm",
    level: 0.09,
    touch: 0.5,
    operators: [
        { ratio: 1, level: 0.6, decay: 1.4, sustain: 0, release: 0.3 },
        { ratio: 1, level: 1, to: [0], decay: 0.8, sustain: 0.1, release: 0.3 },
        { ratio: 1, detune: 6, level: 0.3, decay: 1.1, sustain: 0, release: 0.3 },
        { ratio: 14, level: 0.2, to: [2], decay: 0.08, sustain: 0, release: 0.1 },
    ],
};

/** Lullaby in 3/4: a celesta over a soft harp, a triangle pad and a round bass, no drums. */
const lullaby: Style = {
    id: "lullaby",
    name: "lullaby",
    meter: "3/4",
    tempo: [60, 76],
    roomSeconds: 2.4,
    echo: { steps: 6, feedback: 0.2 },
    cells: lullabyCells,
    lead: { name: "celesta", role: "lead", instrument: { kind: "struck", level: 0.2, partials: celesta }, room: 0.4, echo: 0.1, pan: 0.1, range: [65, 94] },
    tracks: [
        { name: "harp", role: "arp", instrument: { kind: "pluck", level: 0.13, bright: 0.35, ring: 2.2 }, room: 0.35, pan: -0.25, register: [43, 72], patterns: ["R:2 5:2 3':2 5:2 R':2 5:2"] },
        { name: "pad", role: "pad", instrument: { kind: "pad", level: 0.03, cutoff: 600, attack: 1, release: 0.8, wave: "triangle" }, room: 0.4, gate: 1, register: [50, 61], patterns: ["C:12"] },
        { name: "bass", role: "bass", instrument: { kind: "sub", level: 0.06 }, gate: 0.95, register: [36, 47], patterns: ["R:12"] },
    ],
    groups: [
        {
            name: "harp and pad",
            variants: [
                { name: "rocking", parts: { harp: { patterns: ["R:4 5:4 3':4"] } } },
                { name: "cradle", parts: { harp: { patterns: ["R:6 C':6"] } } },
                { name: "hum", parts: { harp: { patterns: ["_:12"] }, pad: { patterns: ["C:6 C:6"] } } },
            ],
        },
    ],
};

/** Sea shanty in 6/8: an accordion over its own off-beat chords, a plucked bass, stamps and claps. */
const seaShanty: Style = {
    id: "sea-shanty",
    name: "sea shanty",
    meter: "6/8",
    tempo: [80, 104],
    roomSeconds: 1.4,
    echo: { steps: 3, feedback: 0.2 },
    cells: shantyCells,
    lead: { name: "accordion", role: "lead", instrument: accordion(0.12), room: 0.2, pan: 0.1, gate: 0.9, range: [58, 88] },
    tracks: [
        { name: "chords", role: "harmony", instrument: accordion(0.05), room: 0.2, pan: -0.2, gate: 0.8, register: [53, 66], patterns: ["_:2 C:2 C:2 _:2 C:2 C:2"] },
        { name: "bass", role: "bass", instrument: { kind: "pluck", level: 0.32, bright: 0.3, ring: 0.9, damp: true }, gate: 0.8, register: [36, 55], patterns: ["R:6 5:6"] },
        { name: "stomp", role: "kick", instrument: { kind: "thump", level: 0.3, from: 100, to: 50, decay: 0.08, skin: 0.4 }, room: 0.15, drum: ["9.....9....."] },
        { name: "clap", role: "snare", instrument: { kind: "hit", level: 0.12, filter: "bandpass", frequency: 1400, q: 0.8, decay: 0.05 }, room: 0.2, pan: 0.2, drum: ["......7....."] },
    ],
    groups: [
        {
            name: "chords and bass",
            variants: [
                { name: "drone", parts: { chords: { patterns: ["C:12"] }, bass: { patterns: ["R:12"] } } },
                { name: "rolling", parts: { chords: { patterns: ["C:4 C:2 C:4 C:2"] }, bass: { patterns: ["R:4 R:2 5:4 R:2"] } } },
            ],
        },
        {
            name: "drums",
            variants: [
                { name: "heave", parts: { stomp: { drum: ["9.....9.....", "9.....9..9.."] }, clap: { drum: ["...6.....6.."] } } },
                { name: "quiet", parts: { stomp: { drum: ["9..........."] }, clap: { drum: ["............"] } } },
            ],
        },
    ],
};

/** Harpsichord dance in 3/4, a minuet: a bright plucked lead over a left hand and a plucked bass, no drums. */
const harpsichordDance: Style = {
    id: "harpsichord-dance",
    name: "harpsichord dance",
    meter: "3/4",
    tempo: [92, 120],
    roomSeconds: 1.8,
    echo: { steps: 4, feedback: 0.15 },
    cells: harpsichordCells,
    lead: { name: "harpsichord", role: "lead", instrument: { kind: "pluck", level: 0.22, bright: 0.95, ring: 1.1 }, room: 0.3, pan: 0.1, range: [60, 91] },
    tracks: [
        { name: "left hand", role: "harmony", instrument: { kind: "pluck", level: 0.14, bright: 0.9, ring: 0.9 }, room: 0.3, pan: -0.2, register: [43, 70], patterns: ["R:4 C':4 C':4"] },
        { name: "bass", role: "bass", instrument: { kind: "pluck", level: 0.22, bright: 0.5, ring: 1, damp: true }, room: 0.2, register: [31, 50], patterns: ["R:8 5:4"] },
    ],
    groups: [
        {
            name: "hands",
            variants: [
                { name: "alberti", parts: { "left hand": { patterns: ["R:2 5:2 3':2 5:2 R':2 5:2"] } } },
                { name: "walking", parts: { "left hand": { patterns: ["_:4 C':4 C':4"] }, bass: { patterns: ["R:4 3:4 5:4"] } } },
                { name: "chords", parts: { "left hand": { patterns: ["C':12"] }, bass: { patterns: ["R:4 5:4 R:4"] } } },
            ],
        },
    ],
};

/** Marimba island, lightly swung: a steel pan over a marimba, a plucked bass in three-three-two, congas and a shaker. */
const marimbaIsland: Style = {
    id: "marimba-island",
    name: "marimba island",
    meter: "4/4",
    tempo: [96, 120],
    swing: 0.54,
    roomSeconds: 1.4,
    echo: { steps: 3, feedback: 0.25 },
    cells: marimbaCells,
    lead: { name: "steel pan", role: "lead", instrument: { kind: "struck", level: 0.18, partials: steelPan }, room: 0.25, echo: 0.12, pan: 0.15, range: [62, 93] },
    tracks: [
        { name: "marimba", role: "harmony", instrument: { kind: "struck", level: 0.12, partials: marimbaBar }, room: 0.2, pan: -0.2, register: [48, 77], patterns: ["R:2 5:2 R':2 5:2 3':2 5:2 R':2 5:2"] },
        { name: "bass", role: "bass", instrument: { kind: "pluck", level: 0.34, bright: 0.3, ring: 0.8, damp: true }, gate: 0.85, register: [36, 55], patterns: ["R:6 R:6 5:4"] },
        { name: "conga", role: "perc", instrument: { kind: "thump", level: 0.16, from: 240, to: 190, decay: 0.07, skin: 0.3 }, pan: 0.2, room: 0.1, drum: ["......9...9..7.."] },
        { name: "shaker", role: "hat", instrument: { kind: "hit", level: 0.06, filter: "bandpass", frequency: 5500, q: 1, decay: 0.02, attack: 0.006 }, pan: 0.3, drum: ["5.3.5.3.5.3.5.3."] },
    ],
    groups: [
        {
            name: "marimba and bass",
            variants: [
                { name: "calypso", parts: { marimba: { patterns: ["C:2 _:2 C:2 C:2 _:2 C:2 C:2 _:2"] }, bass: { patterns: ["R:6 R:6 R:4"] } } },
                { name: "rolling", parts: { marimba: { patterns: ["R:2 3:2 5:2 R':2 3':2 R':2 5:2 3:2"] } } },
            ],
        },
        {
            name: "percussion",
            variants: [
                { name: "busy", parts: { conga: { drum: ["..9...9..7.9.7.."] }, shaker: { drum: ["5353535353535353"] } } },
                { name: "light", parts: { conga: { drum: ["........9......."] }, shaker: { drum: ["5...5...5...5..."] } } },
            ],
        },
    ],
};

/** Winter bells in 3/4: a glockenspiel over a celesta, soft strings, a round bass and sleigh bells. */
const winterBells: Style = {
    id: "winter-bells",
    name: "winter bells",
    meter: "3/4",
    tempo: [80, 104],
    roomSeconds: 2.6,
    echo: { steps: 4, feedback: 0.25 },
    cells: bellsCells,
    lead: { name: "glockenspiel", role: "lead", instrument: { kind: "struck", level: 0.14, partials: glockenspiel }, room: 0.45, echo: 0.15, pan: 0.1, range: [67, 96] },
    tracks: [
        { name: "celesta", role: "harmony", instrument: { kind: "struck", level: 0.07, partials: celesta }, room: 0.4, pan: -0.2, register: [55, 82], patterns: ["_:4 C:4 C:4"] },
        { name: "strings", role: "pad", instrument: { kind: "pad", level: 0.035, cutoff: 1400, attack: 0.5, release: 0.8 }, room: 0.4, gate: 1, register: [48, 60], patterns: ["C:12"] },
        { name: "bass", role: "bass", instrument: { kind: "sub", level: 0.07 }, gate: 0.95, register: [36, 47], patterns: ["R:12"] },
        { name: "sleigh bells", role: "perc", instrument: { kind: "hit", level: 0.05, frequency: 9000, decay: 0.05, attack: 0.002 }, pan: 0.3, room: 0.2, drum: ["5.3.5.3.5.3."] },
    ],
    groups: [
        {
            name: "chimes",
            variants: [
                { name: "waltz", parts: { celesta: { patterns: ["R:4 C':4 C':4"] }, bass: { patterns: ["R:4 _:8"] } } },
                { name: "carol", parts: { celesta: { patterns: ["C:4 C:4 C:4"] } } },
                { name: "music box", parts: { celesta: { patterns: ["R:2 5:2 R':2 5:2 3':2 5:2"] } } },
            ],
        },
        {
            name: "sleigh bells",
            variants: [
                { name: "shaking", parts: { "sleigh bells": { drum: ["535353535353"] } } },
                { name: "silent", parts: { "sleigh bells": { drum: ["............"] } } },
            ],
        },
    ],
};

/** Desert: a breathy reed flute over an oud, a drone and a darbuka's dum and tek. Best in minor, where V brings the raised seventh. */
const desert: Style = {
    id: "desert",
    name: "desert",
    meter: "4/4",
    tempo: [80, 104],
    roomSeconds: 2.2,
    echo: { steps: 3, feedback: 0.3 },
    cells: desertCells,
    lead: { name: "ney", role: "lead", instrument: { kind: "flute", level: 0.2, harmonics: [1, 0.3, 0.12, 0.05], breath: 0.12, vibrato: 14 }, room: 0.35, echo: 0.15, pan: 0.1, range: [60, 91] },
    tracks: [
        { name: "oud", role: "harmony", instrument: { kind: "pluck", level: 0.2, bright: 0.65, ring: 0.9 }, room: 0.2, pan: -0.25, register: [45, 74], patterns: ["R:2 R:2 5:2 R:2 3':2 R:2 5:2 R:2"] },
        { name: "drone", role: "pad", instrument: { kind: "pad", level: 0.03, cutoff: 500, attack: 0.6 }, room: 0.3, gate: 1, register: [38, 56], patterns: ["[R 5]:16"] },
        { name: "dum", role: "kick", instrument: { kind: "thump", level: 0.26, from: 140, to: 70, decay: 0.09, skin: 0.3 }, room: 0.15, drum: ["9.......7......."] },
        { name: "tek", role: "snare", instrument: { kind: "hit", level: 0.12, filter: "bandpass", frequency: 3200, q: 1.2, decay: 0.03 }, pan: 0.2, room: 0.15, drum: ["..7...7.....7..."] },
    ],
    groups: [
        {
            name: "oud and drone",
            variants: [
                { name: "plucked", parts: { oud: { patterns: ["R:4 5:4 R':4 5:4"] } } },
                { name: "tremolo", parts: { oud: { patterns: ["R:2 R:2 R:2 R:2 5:2 5:2 5:2 5:2"] } } },
            ],
        },
        {
            name: "drums",
            variants: [
                { name: "baladi", parts: { dum: { drum: ["9..9....9......."] }, tek: { drum: ["....7.7.....7..."] } } },
                { name: "slow", parts: { dum: { drum: ["9..............."] }, tek: { drum: ["........7......."] } } },
            ],
        },
    ],
};

/** Dungeon: a hollow reed over a tolling bell, a dark drone, a deep bass and a slow heartbeat. */
const dungeon: Style = {
    id: "dungeon",
    name: "dungeon",
    meter: "4/4",
    tempo: [60, 84],
    roomSeconds: 3.2,
    echo: { steps: 4, feedback: 0.4 },
    cells: dungeonCells,
    lead: { name: "reed", role: "lead", instrument: { kind: "flute", level: 0.2, harmonics: [1, 0.02, 0.35, 0.02, 0.15], breath: 0.03, vibrato: 5 }, room: 0.5, echo: 0.2, range: [60, 90] },
    tracks: [
        { name: "bell", role: "harmony", instrument: { kind: "struck", level: 0.08, partials: tollingBell }, room: 0.5, pan: -0.2, register: [43, 67], patterns: ["R:16"] },
        { name: "drone", role: "pad", instrument: { kind: "pad", level: 0.045, cutoff: 450, attack: 1.5, release: 1 }, room: 0.4, gate: 1, register: [38, 52], patterns: ["C:16"] },
        { name: "bass", role: "bass", instrument: { kind: "sub", level: 0.08 }, gate: 0.97, register: [31, 47], patterns: ["R:16"] },
        { name: "heartbeat", role: "kick", instrument: { kind: "thump", level: 0.2, from: 80, to: 45, decay: 0.1 }, room: 0.2, drum: ["9..6............"] },
        { name: "drip", role: "perc", instrument: { kind: "hit", level: 0.04, filter: "bandpass", frequency: 4000, q: 8, decay: 0.06 }, pan: 0.4, room: 0.5, echo: 0.4, drum: ["..........5....."] },
    ],
    groups: [
        {
            name: "toll",
            variants: [
                { name: "steps", parts: { bell: { patterns: ["R:4 _:4 5:4 _:4"] } } },
                { name: "open fifth", parts: { bell: { patterns: ["[R 5]:8 _:8"] } } },
                { name: "silent", parts: { bell: { patterns: ["_:16"] } } },
            ],
        },
        {
            name: "heartbeat",
            variants: [
                { name: "faster", parts: { heartbeat: { drum: ["9..6....9..6...."] } } },
                { name: "none", parts: { heartbeat: { drum: ["................"] }, drip: { drum: ["................"] } } },
            ],
        },
    ],
};

/** Title fanfare: a brass lead over horn chords and strings, a bass, timpani, a snare and a cymbal every four bars. */
const titleFanfare: Style = {
    id: "title-fanfare",
    name: "title fanfare",
    meter: "4/4",
    tempo: [96, 120],
    roomSeconds: 2.4,
    echo: { steps: 3, feedback: 0.2 },
    cells: fanfareCells,
    lead: { name: "trumpet", role: "lead", instrument: brass(0.13, 900), room: 0.3, echo: 0.1, pan: 0.1, range: [58, 88] },
    tracks: [
        { name: "horns", role: "harmony", instrument: brass(0.05, 700), room: 0.35, pan: -0.2, register: [50, 65], patterns: ["C:6 C:2 C:8"] },
        { name: "strings", role: "pad", instrument: { kind: "pad", level: 0.03, cutoff: 1600, attack: 0.3 }, room: 0.4, pan: 0.2, gate: 1, register: [55, 67], patterns: ["C:16"] },
        { name: "bass", role: "bass", instrument: { kind: "sub", level: 0.08 }, gate: 0.9, register: [36, 55], patterns: ["R:8 5:8"] },
        { name: "timpani", role: "kick", instrument: { kind: "thump", level: 0.28, from: 120, to: 85, decay: 0.18, skin: 0.15 }, room: 0.3, drum: ["9.......9...7.7."] },
        { name: "snare", role: "snare", instrument: { kind: "hit", level: 0.14, filter: "bandpass", frequency: 2000, q: 0.6, decay: 0.04 }, room: 0.2, pan: -0.1, drum: ["....9.......9.66"] },
        { name: "cymbal", role: "hat", instrument: { kind: "hit", level: 0.06, frequency: 6000, decay: 0.35, attack: 0.002 }, room: 0.3, pan: 0.25, drum: ["9...............", "................", "................", "................"] },
    ],
    groups: [
        {
            name: "horns and strings",
            variants: [
                { name: "march", parts: { horns: { patterns: ["C:4 C:4 C:4 C:4"] } } },
                { name: "call", parts: { horns: { patterns: ["C:3 C:1 C:12"] } } },
                { name: "held", parts: { horns: { patterns: ["C:16"] }, strings: { patterns: ["C:8 C:8"] } } },
            ],
        },
        {
            name: "drums",
            variants: [
                { name: "rolling", parts: { snare: { drum: ["9.5.9.5.9.5.9.55"] }, timpani: { drum: ["9...............", "9.......9......."] } } },
                { name: "triumph", parts: { timpani: { drum: ["9...9...9...9..."] }, snare: { drum: ["................", "................", "................", "........9.9.9999"] } } },
            ],
        },
    ],
};

/** Boss fight, fast: a filtered SID sawtooth lead over pulse power chords, a pumping triangle bass and hard drums. */
const bossFight: Style = {
    id: "boss-fight",
    name: "boss fight",
    meter: "4/4",
    tempo: [140, 168],
    roomSeconds: 1,
    echo: { steps: 3, feedback: 0.25 },
    cells: bossCells,
    lead: { name: "lead", role: "lead", instrument: { kind: "sid", level: 0.14, wave: "saw", filter: { type: "lowpass", cutoff: 2600, resonance: 4, track: 0.5 }, vibrato: 14, attack: 0.003, decay: 0.3, sustain: 0.75, release: 0.05 }, echo: 0.15, room: 0.08, gate: 0.85, range: [60, 90] },
    tracks: [
        { name: "power chords", role: "harmony", instrument: { kind: "pulse", duty: 0.25, level: 0.07 }, pan: -0.3, gate: 0.6, register: [48, 72], patterns: ["[R 5]:2 [R 5]:2 _:2 [R 5]:2 [R 5]:2 _:2 [R 5]:4"] },
        { name: "bass", role: "bass", instrument: { kind: "triangle", level: 0.13 }, gate: 0.7, register: [36, 59], patterns: ["R R R' R R R R' R R R R' R R R R' R"] },
        { name: "kick", role: "kick", instrument: { kind: "thump", level: 0.34, from: 170, to: 50, decay: 0.04, wave: "triangle" }, drum: ["9...9...9...9.9."] },
        { name: "snare", role: "snare", instrument: { kind: "hit", level: 0.26, filter: "bandpass", frequency: 2400, q: 0.5, decay: 0.04 }, drum: ["....9.......9...", "....9.......9..9"] },
        { name: "hat", role: "hat", instrument: { kind: "hit", level: 0.07, frequency: 8500, decay: 0.01 }, pan: -0.2, drum: ["6.6.6.6.6.6.6.6."] },
    ],
    groups: [
        {
            name: "chords and bass",
            variants: [
                { name: "gallop", parts: { "power chords": { patterns: ["[R 5]:3 [R 5]:3 [R 5]:2 [R 5]:3 [R 5]:3 [R 5]:2"] }, bass: { patterns: ["R:2 R:1 R:1 R:2 R:1 R:1 R':2 R:1 R:1 R:2 R:1 R:1"] } } },
                { name: "arpeggio", parts: { "power chords": { patterns: ["C1 C2 C3 C1' C3 C2 C1 C2 C3 C1' C3 C2 C1 C2 C3 C1'"] } } },
            ],
        },
        {
            name: "drums",
            variants: [
                { name: "double time", parts: { kick: { drum: ["9..9..9.9..9..9."] } } },
                { name: "breakdown", parts: { kick: { drum: ["9.......9......."] }, snare: { drum: ["........9......."] }, hat: { drum: ["9.6.9.6.9.6.9.6."] } } },
            ],
        },
    ],
};

/** Synthwave: a detuned analog lead through a chorus over a swelling pad, a sixteenth arpeggio, an eighth-note bass and a big snare. */
const synthwave: Style = {
    id: "synthwave",
    name: "synthwave",
    meter: "4/4",
    tempo: [84, 108],
    roomSeconds: 2.2,
    echo: { steps: 3, feedback: 0.35 },
    cells: synthwaveCells,
    lead: { name: "lead", role: "lead", instrument: { kind: "analog", level: 0.12, saw: 0.7, pulse: 0.4, duty: 0.35, detune: 10, filter: { type: "lowpass", cutoff: 1600, resonance: 3, amount: 1, decay: 0.3, sustain: 0.5, track: 0.6 }, attack: 0.01, sustain: 0.9, release: 0.15 }, chorus: widen, echo: 0.25, room: 0.25, range: [58, 88] },
    tracks: [
        { name: "pad", role: "pad", instrument: { kind: "analog", level: 0.06, saw: 0.6, pulse: 0.5, pwm: { depth: 0.2, rate: 0.6 }, filter: { type: "lowpass", cutoff: 1000, resonance: 2, track: 0.4 }, steep: true, attack: 0.5, sustain: 1, release: 0.8 }, chorus: widen, room: 0.4, gate: 1, register: [50, 62], patterns: ["C:16"] },
        { name: "arp", role: "arp", instrument: { kind: "analog", level: 0.05, pulse: 0.8, duty: 0.25, filter: { type: "lowpass", cutoff: 900, resonance: 6, amount: 2, decay: 0.12, sustain: 0, track: 0.5 }, attack: 0.002, decay: 0.2, sustain: 0.3, release: 0.08 }, echo: 0.3, pan: 0.3, register: [55, 79], patterns: ["C1 C2 C3 C2 C1 C2 C3 C2 C1 C2 C3 C2 C1 C2 C3 C2"] },
        { name: "bass", role: "bass", instrument: { kind: "analog", level: 0.16, pulse: 0.6, sub: 0.6, filter: { type: "lowpass", cutoff: 300, resonance: 6, amount: 2, decay: 0.15, sustain: 0.15, track: 0.3 }, steep: true, attack: 0.003, decay: 0.3, sustain: 0.6, release: 0.05 }, gate: 0.7, register: [33, 57], patterns: ["R:2 R:2 R:2 R:2 R:2 R:2 R:2 R:2"] },
        { name: "kick", role: "kick", instrument: { kind: "thump", level: 0.34, from: 150, to: 45, decay: 0.06 }, drum: ["9...9...9...9..."] },
        { name: "snare", role: "snare", instrument: { kind: "hit", level: 0.2, filter: "bandpass", frequency: 1800, q: 0.5, decay: 0.12 }, room: 0.4, drum: ["....9.......9..."] },
        { name: "hat", role: "hat", instrument: { kind: "hit", level: 0.06, frequency: 9000, decay: 0.015 }, pan: -0.2, drum: ["..5...5...5...5."] },
    ],
    groups: [
        {
            name: "arp and bass",
            variants: [
                { name: "octaves", parts: { arp: { patterns: ["C1:2 C3:2 C2:2 C3:2 C1':2 C3:2 C2:2 C3:2"] }, bass: { patterns: ["R:2 R':2 R:2 R':2 R:2 R':2 R:2 R':2"] } } },
                { name: "pulse", parts: { arp: { patterns: ["_:16"] }, bass: { patterns: ["R:3 R:3 R:2 R:3 R:3 R:2"] } } },
            ],
        },
        {
            name: "drums",
            variants: [
                { name: "half-time", parts: { kick: { drum: ["9.........9....."] }, snare: { drum: ["........9......."] } } },
                { name: "busy", parts: { kick: { drum: ["9...9...9...9.9."] }, hat: { drum: ["5.5.5.5.5.5.5.5."] } } },
            ],
        },
    ],
};

/** Lo-fi, swung and slow: a soft FM lead over electric-piano chords, a round bass and dusty drums. */
const lofi: Style = {
    id: "lo-fi",
    name: "lo-fi",
    meter: "4/4",
    tempo: [70, 88],
    swing: 0.6,
    roomSeconds: 1.8,
    echo: { steps: 3, feedback: 0.3 },
    cells: lofiCells,
    lead: { name: "keys lead", role: "lead", instrument: { kind: "fm", level: 0.2, touch: 0.4, operators: [{ ratio: 1, level: 0.8, attack: 0.01, decay: 0.8, sustain: 0.6, release: 0.2 }, { ratio: 2, level: 0.6, to: [0], decay: 0.4, sustain: 0.2, release: 0.2 }] }, room: 0.3, echo: 0.15, gate: 0.85, range: [60, 91] },
    tracks: [
        { name: "keys", role: "harmony", instrument: electricPiano, room: 0.3, pan: -0.2, register: [50, 67], patterns: ["_:2 C:6 _:4 C:4"] },
        { name: "bass", role: "bass", instrument: { kind: "sub", level: 0.1 }, gate: 0.8, register: [36, 55], patterns: ["R:6 R:2 _:4 5:4"] },
        { name: "kick", role: "kick", instrument: { kind: "thump", level: 0.28, from: 100, to: 45, decay: 0.08 }, drum: ["9......9..9....."] },
        { name: "snare", role: "snare", instrument: { kind: "hit", level: 0.14, filter: "bandpass", frequency: 1600, q: 0.7, decay: 0.07, attack: 0.004 }, room: 0.2, drum: ["....9.......9..."] },
        { name: "hat", role: "hat", instrument: { kind: "hit", level: 0.04, frequency: 7000, decay: 0.02 }, pan: 0.25, drum: ["5.3.5.3.5.3.5.3."] },
    ],
    groups: [
        {
            name: "keys and bass",
            variants: [
                { name: "held", parts: { keys: { patterns: ["C:16"] }, bass: { patterns: ["R:8 5:8"] } } },
                { name: "stabs", parts: { keys: { patterns: ["_:2 C:2 _:6 C:2 C:4"] }, bass: { patterns: ["R:4 _:2 R:2 5:6 R:2"] } } },
            ],
        },
        {
            name: "drums",
            variants: [
                { name: "sparse", parts: { kick: { drum: ["9.........9....."] }, hat: { drum: ["..3...3...3...3."] } } },
                { name: "shuffle", parts: { kick: { drum: ["9.....9...9....."] }, snare: { drum: ["....9..3....9..."] } } },
            ],
        },
    ],
};

/** Campfire in 6/8: a reedy harmonica over a picked guitar, a log drum and a shaker. */
const campfire: Style = {
    id: "campfire",
    name: "campfire",
    meter: "6/8",
    tempo: [56, 76],
    roomSeconds: 1.6,
    echo: { steps: 3, feedback: 0.2 },
    cells: campfireCells,
    lead: { name: "harmonica", role: "lead", instrument: { kind: "flute", level: 0.16, harmonics: [1, 0.5, 0.3, 0.15, 0.08], breath: 0.06, vibrato: 10 }, room: 0.25, pan: 0.1, gate: 0.92, range: [62, 93] },
    tracks: [
        { name: "guitar", role: "harmony", instrument: { kind: "pluck", level: 0.26, bright: 0.5, ring: 1.6 }, room: 0.2, pan: -0.25, register: [40, 66], patterns: ["R:2 C':2 C':2 5:2 C':2 C':2"] },
        { name: "log drum", role: "kick", instrument: { kind: "thump", level: 0.14, from: 110, to: 70, decay: 0.08, skin: 0.3 }, room: 0.15, drum: ["9.....6....."] },
        { name: "shaker", role: "hat", instrument: { kind: "hit", level: 0.05, filter: "bandpass", frequency: 5000, q: 1, decay: 0.025, attack: 0.008 }, pan: 0.3, drum: ["5.3.3.5.3.3."] },
    ],
    groups: [
        {
            name: "guitar",
            variants: [
                { name: "strummed", parts: { guitar: { patterns: ["C':4 C':2 C':4 C':2"] } } },
                { name: "picked", parts: { guitar: { patterns: ["R:2 3:2 5:2 R':2 5:2 3:2"] } } },
            ],
        },
        {
            name: "percussion",
            variants: [
                { name: "none", parts: { "log drum": { drum: ["............"] }, shaker: { drum: ["............"] } } },
                { name: "shuffle", parts: { shaker: { drum: ["5.35.35.35.3"] } } },
            ],
        },
    ],
};

/** The second set of twelve styles. */
export const moreStyles: readonly Style[] = [lullaby, seaShanty, harpsichordDance, marimbaIsland, winterBells, desert, dungeon, titleFanfare, bossFight, synthwave, lofi, campfire];
