import type { Style } from "../recipe.ts";
import type { Overtone } from "../score.ts";
import { ambientCells, chiptuneCells, cosyCells, folkCells, townCells, waltzCells } from "./rhythms.ts";
import { moreStyles } from "./styles-2.ts";

// Each style is the instruments, mix and accompaniment of one lab tune, so its reference recipe
// plays that tune again; a register's top sometimes sits where it does to make a bar fall back to
// the pattern the lab tune plays there. Its groups hold other patterns, written in the same terms,
// for seeded tunes to pick from, so tunes of one style don't all sit on the same accompaniment.

const comb: readonly Overtone[] = [[1, 1, 0.38], [2, 0.3, 0.16], [5.43, 0.16, 0.04]];

/** Chiptune: two pulse waves, a triangle bass and noise drums. Cloak & Lantern's style. */
const chiptune: Style = {
    id: "chiptune",
    name: "chiptune",
    meter: "4/4",
    tempo: [112, 144],
    roomSeconds: 1.2,
    echo: { steps: 3, feedback: 0.3 },
    cells: chiptuneCells,
    lead: { name: "lead", role: "lead", instrument: { kind: "pulse", duty: 0.25, level: 0.26, vibrato: 10 }, echo: 0.22, room: 0.06, gate: 0.85, range: [61, 96] },
    tracks: [
        // Up and down the chord from the lowest of its tones at or above f3.
        { name: "arp", role: "arp", instrument: { kind: "pulse", duty: 0.125, level: 0.09 }, pan: 0.35, echo: 0.15, gate: 0.7, register: [53, 76], patterns: ["C1 C2 C3 C1' C3 C2 C1 C2 C3 C1' C3 C2 C1 C2 C3 C1'"] },
        { name: "bass", role: "bass", instrument: { kind: "triangle", level: 0.12 }, gate: 0.8, register: [40, 63], patterns: ["R:2 R:2 R':2 R:2 R:2 R':2 R:2 R':2"] },
        { name: "kick", role: "kick", instrument: { kind: "thump", level: 0.34, from: 160, to: 50, decay: 0.04, wave: "triangle" }, drum: ["9.......9.5....."] },
        { name: "snare", role: "snare", instrument: { kind: "hit", level: 0.28, filter: "bandpass", frequency: 2200, q: 0.5, decay: 0.035 }, drum: ["....9.......9...", "....9.......9...", "....9.......9...", "....9.......9.69"] },
        { name: "hat", role: "hat", instrument: { kind: "hit", level: 0.08, frequency: 8000, decay: 0.012 }, pan: -0.2, drum: ["6.3.6.3.6.3.6.3."] },
    ],
    groups: [
        {
            name: "arp and bass",
            variants: [
                { name: "rolling", parts: { arp: { patterns: ["C1 C2 C3 C2 C1 C2 C3 C2 C1 C2 C3 C2 C1 C2 C3 C2"] }, bass: { patterns: ["R:2 R':2 R:2 R':2 R:2 R':2 R:2 R':2"] } } },
                { name: "broken eighths", parts: { arp: { patterns: ["C1:2 C3:2 C2:2 C3:2 C1':2 C3:2 C2:2 C3:2"] }, bass: { patterns: ["R:4 5:4 R':4 5:4"] } } },
            ],
        },
        {
            name: "drums",
            variants: [
                { name: "four on the floor", parts: { kick: { drum: ["9...9...9...9..."] }, snare: { drum: ["....9.......9...", "....9.......9...", "....9.......9...", "....9.......9969"] }, hat: { drum: ["..6...6...6...6."] } } },
                { name: "half-time", parts: { kick: { drum: ["9.........5....."] }, snare: { drum: ["........9.......", "........9.......", "........9.......", "........9...9.69"] }, hat: { drum: ["6.3.6.3.6.3.6.3."] } } },
            ],
        },
    ],
};

/** Medieval folk in 6/8: a wooden flute over a plucked lute, a drone, frame drum and tambourine. Over the Log Bridge's style. */
const medievalFolk: Style = {
    id: "medieval-folk",
    name: "medieval folk",
    meter: "6/8",
    tempo: [60, 84],
    roomSeconds: 2,
    echo: { steps: 3, feedback: 0.3 },
    cells: folkCells,
    lead: { name: "flute", role: "lead", instrument: { kind: "flute", level: 0.2 }, room: 0.35, pan: 0.1, gate: 0.92, range: [63, 92] },
    tracks: [
        { name: "lute", role: "harmony", instrument: { kind: "pluck", level: 0.26, bright: 0.55, ring: 1.3 }, room: 0.18, pan: -0.25, register: [41, 68], patterns: ["R:2 5:2 R':2 3':2 R':2 5:2"] },
        { name: "drone", role: "pad", instrument: { kind: "pad", level: 0.035, cutoff: 600, attack: 0.3 }, room: 0.2, gate: 1, register: [36, 54], patterns: ["[R 5]:12"] },
        { name: "frame drum", role: "kick", instrument: { kind: "thump", level: 0.22, from: 110, to: 62, decay: 0.09, skin: 0.5 }, room: 0.12, drum: ["9.....6..4..", "9.....6.....", "9.....6..4..", "9.....6.4.5."] },
        { name: "tambourine", role: "perc", instrument: { kind: "hit", level: 0.08, frequency: 6000, decay: 0.03, attack: 0.004 }, pan: 0.3, room: 0.1, drum: ["..5.5...5.5."] },
    ],
    groups: [
        {
            name: "lute and drone",
            variants: [
                { name: "strummed", parts: { lute: { patterns: ["C':4 C':2 C':4 C':2"] }, drone: { patterns: ["R:12"] } } },
                { name: "jig", parts: { lute: { patterns: ["R:2 3:2 5:2 R':2 5:2 3:2"] } } },
            ],
        },
        {
            name: "drums",
            variants: [
                { name: "march", parts: { "frame drum": { drum: ["9.....9.....", "9.....9..6..", "9.....9.....", "9..6..9.6.5."] }, tambourine: { drum: ["...5.....5.."] } } },
                { name: "sparse", parts: { "frame drum": { drum: ["9...........", "9.....6....."] }, tambourine: { drum: ["......5....."] } } },
            ],
        },
    ],
};

/** The music-box waltz: a music box over its low comb's broken chords, a soft pad and a round bass, no drums. Mothlight's style. */
const musicBoxWaltz: Style = {
    id: "music-box-waltz",
    name: "music-box waltz",
    meter: "3/4",
    tempo: [72, 96],
    roomSeconds: 2.6,
    echo: { steps: 4, feedback: 0.25 },
    cells: waltzCells,
    lead: { name: "box", role: "lead", instrument: { kind: "struck", level: 0.2, partials: comb }, room: 0.45, echo: 0.12, pan: 0.15, range: [67, 93] },
    tracks: [
        // Root, fifth, octave, tenth; when the tenth would climb past g#4, the closer root, third, fifth, octave.
        { name: "box low", role: "harmony", instrument: { kind: "struck", level: 0.075, partials: comb }, room: 0.35, pan: -0.2, register: [45, 68], patterns: ["R:2 5:2 R':2 3':2 R':2 5:2", "R:2 3:2 5:2 R':2 5:2 3:2"] },
        { name: "pad", role: "pad", instrument: { kind: "pad", level: 0.035, cutoff: 800, attack: 0.8, release: 0.6 }, room: 0.4, gate: 1, register: [50, 61], patterns: ["C:12"] },
        { name: "bass", role: "bass", instrument: { kind: "sub", level: 0.07 }, gate: 0.95, register: [36, 47], patterns: ["R:12"] },
    ],
    groups: [
        {
            name: "accompaniment",
            variants: [
                { name: "oom-pah-pah", parts: { "box low": { patterns: ["_:4 C:4 C:4"] }, bass: { patterns: ["R:4 _:8"] } } },
                { name: "rising", parts: { "box low": { patterns: ["R:4 3:4 5:4"] } } },
                { name: "pad alone", parts: { "box low": { patterns: ["_:12"] }, pad: { patterns: ["C:6 C:6"] } } },
            ],
        },
    ],
};

/** A 16-bit town: an ocarina over pizzicato strings and a plucked bass, a harp run at each section's end and a tambourine. Walled Town's style. */
const town: Style = {
    id: "16-bit-town",
    name: "16-bit town",
    meter: "4/4",
    tempo: [96, 120],
    roomSeconds: 1.6,
    echo: { steps: 3, feedback: 0.3 },
    cells: townCells,
    lead: { name: "ocarina", role: "lead", instrument: { kind: "flute", level: 0.15, harmonics: [1, 0.08, 0.14, 0.02], breath: 0.03, vibrato: 7 }, room: 0.3, gate: 0.9, range: [66, 95] },
    tracks: [
        { name: "pizzicato", role: "harmony", instrument: { kind: "pluck", level: 0.28, bright: 0.45, ring: 0.5, damp: true }, room: 0.25, pan: -0.25, gate: 1, register: [55, 66], patterns: ["_:2 C:2 _:2 C:2 _:2 C:2 _:2 C:2"] },
        // Bass and fifth, the fifth below when the one above would pass d3.
        { name: "bass", role: "bass", instrument: { kind: "pluck", level: 0.42, bright: 0.25, ring: 0.9, damp: true }, room: 0.08, gate: 0.8, register: [38, 50], patterns: ["B:4 5:4 B:4 5:4", "B:4 5,:4 B:4 5,:4"], split: ["B:4 B:4 B:4 B:4"] },
        // Silent but for a run up the chord into the next section: to its fifth after A, to its root after B.
        {
            name: "harp", role: "arp", instrument: { kind: "pluck", level: 0.2, bright: 0.8, ring: 1.6 }, room: 0.4, pan: 0.3, register: [60, 93], patterns: ["_:16"],
            ends: { A: ["_:8 C1 C2 C3 C1' C2' C3' C1'':2", "_:8 C1, C2, C3, C1 C2 C3 C1':2"], B: ["_:8 C2 C3 C1' C2' C3' C1'' C2'':2", "_:8 C2, C3, C1 C2 C3 C1' C2':2"] },
        },
        { name: "tambourine", role: "perc", instrument: { kind: "hit", level: 0.08, frequency: 6500, decay: 0.03, attack: 0.003 }, pan: 0.25, room: 0.1, drum: ["..3.7.3...3.7.3."] },
    ],
    groups: [
        {
            name: "strings",
            variants: [
                { name: "skipping", parts: { pizzicato: { patterns: ["C:2 _:2 C:2 C:2 _:2 C:2 _:4"] }, bass: { patterns: ["B:6 B:2 5:4 B:4", "B:6 B:2 5,:4 B:4"], split: ["B:6 B:2 B:6 B:2"] } } },
                { name: "on the beat", parts: { pizzicato: { patterns: ["C:4 C:4 C:4 C:4"] }, bass: { patterns: ["B:8 5:8", "B:8 5,:8"], split: ["B:8 B:8"] } } },
            ],
        },
        {
            name: "tambourine",
            variants: [
                { name: "eighths", parts: { tambourine: { drum: ["5.3.5.3.5.3.5.3."] } } },
                { name: "backbeat", parts: { tambourine: { drum: ["....7.......7..."] } } },
            ],
        },
    ],
};

/** Ambient: a bell, a harp with an echo, a deep pad and a bass, no drums. The Aqueduct's style. */
const ambient: Style = {
    id: "ambient",
    name: "ambient",
    meter: "4/4",
    tempo: [64, 88],
    roomSeconds: 3,
    echo: { steps: 3, feedback: 0.45 },
    cells: ambientCells,
    lead: { name: "bell", role: "lead", instrument: { kind: "struck", level: 0.16, partials: [[1, 1, 0.6], [2.76, 0.35, 0.22], [5.4, 0.15, 0.07]] }, room: 0.5, echo: 0.3, pan: 0.2, range: [68, 94] },
    tracks: [
        { name: "harp", role: "arp", instrument: { kind: "pluck", level: 0.32, bright: 0.7, ring: 2 }, room: 0.35, echo: 0.3, pan: -0.2, register: [40, 70], patterns: ["R:2 5:2 R':2 3':2 5':2 3':2 R':2 5:2"] },
        { name: "pad", role: "pad", instrument: { kind: "pad", level: 0.04, cutoff: 700, attack: 1.2, release: 0.9 }, room: 0.4, gate: 1, register: [49, 60], patterns: ["C:16"] },
        { name: "bass", role: "bass", instrument: { kind: "sub", level: 0.08 }, gate: 0.97, register: [38, 49], patterns: ["R:16"] },
    ],
    groups: [
        {
            name: "harp",
            variants: [
                { name: "slow", parts: { harp: { patterns: ["R:4 5:4 3':4 5:4"] } } },
                { name: "chimes", parts: { harp: { patterns: ["R:4 _:2 C':2 _:4 C':4"] }, bass: { patterns: ["R:12 R:4"] } } },
            ],
        },
    ],
};

/** Cosy guitar, swung: a soft square lead over finger-picked guitar, a round bass and light drums. Evening Walk's style. */
const cosyGuitar: Style = {
    id: "cosy-guitar",
    name: "cosy guitar",
    meter: "4/4",
    tempo: [88, 112],
    swing: 0.56,
    roomSeconds: 1.6,
    echo: { steps: 3, feedback: 0.25 },
    cells: cosyCells,
    lead: { name: "lead", role: "lead", instrument: { kind: "pulse", duty: 0.5, level: 0.3, vibrato: 8, cutoff: 2200, attack: 0.02, release: 0.05, sustain: 0.8 }, room: 0.3, echo: 0.15, gate: 0.9, range: [63, 94] },
    tracks: [
        { name: "guitar", role: "harmony", instrument: { kind: "pluck", level: 0.36, bright: 0.6, ring: 1.5 }, room: 0.2, pan: -0.25, register: [40, 70], patterns: ["R:2 5:2 R':2 3':2 5':2 3':2 R':2 3':2"], split: ["R:2 5:2 R':2 3':2 R:2 5:2 R':2 3':2"] },
        // Root and fifth, the fifth below when the one above would pass d#3.
        { name: "bass", role: "bass", instrument: { kind: "sub", level: 0.1 }, gate: 0.85, register: [40, 51], patterns: ["R:6 R:2 5:4 R:4", "R:6 R:2 5,:4 R:4"], split: ["R:6 R:2 R:6 R:2"] },
        { name: "kick", role: "kick", instrument: { kind: "thump", level: 0.3, from: 105, to: 46, decay: 0.06 }, drum: ["9.......7.5.....", "9.......7......4"] },
        { name: "brush", role: "snare", instrument: { kind: "hit", level: 0.14, filter: "bandpass", frequency: 2600, q: 0.6, decay: 0.05, attack: 0.006 }, pan: -0.1, room: 0.15, drum: ["....7.......7..."] },
        { name: "shaker", role: "hat", instrument: { kind: "hit", level: 0.06, filter: "bandpass", frequency: 5200, q: 1, decay: 0.025, attack: 0.008 }, pan: 0.3, drum: ["5.2.5.2.5.2.5.2."] },
    ],
    groups: [
        {
            name: "guitar and bass",
            variants: [
                { name: "alternating bass", parts: { guitar: { patterns: ["R:2 3':2 5:2 3':2 R:2 3':2 5:2 3':2"] }, bass: { patterns: ["R:4 5:4 R:4 5:4", "R:4 5,:4 R:4 5,:4"], split: ["R:4 R:4 R:4 R:4"] } } },
                { name: "strummed", parts: { guitar: { patterns: ["C':4 C':2 C':2 _:2 C':2 C':4"] }, bass: { patterns: ["R:6 R:2 R:8"] } } },
            ],
        },
        {
            name: "drums",
            variants: [
                { name: "brushes", parts: { kick: { drum: ["9.......9......."] }, brush: { drum: ["..5...7...5...7."] }, shaker: { drum: ["................"] } } },
                { name: "busy", parts: { kick: { drum: ["9.....7.9.......", "9.....7.9.....4."] }, brush: { drum: ["....7.......7..5"] }, shaker: { drum: ["5.3.5.3.5.3.5.3."] } } },
            ],
        },
    ],
};

/** Every style, by id: the six lab styles in the music lab's order, then the second set (styles-2.ts). */
export const styles: readonly Style[] = [chiptune, medievalFolk, musicBoxWaltz, town, ambient, cosyGuitar, ...moreStyles];
