// The night drive ballad: a CR-78 pattern and a dark Prophet pad, a big gated LinnDrum kick and
// snare that come in with the gated toms at the second verse, wide strings and horn stabs
// answering the lead in the choruses, a long build from the pad alone to the last chorus and a
// held last chord. Five sets of progressions in minor and major, one shape, and a reference song.

import { cr78, eighties, gatedTomFill, linnDrum, tomGatedSend } from "../eighties.ts";
import type { RhythmCells } from "../melody.ts";
import type { Instrument } from "../score.ts";
import type { SongArrangement, SongForm, SongRecipe, SongStyle } from "../song.ts";
import type { ShapeSection, SongProgressions } from "./shape.ts";
import { shapeForm } from "./shape.ts";

const silent = ".".repeat(16);

// A soft cross-stick for the CR-78 verses: the kit's rimshot rings at a pitch with an inharmonic
// modulator, which on 2 and 4 through a whole song reads as a cowbell, so here a woody click a
// little lower and quieter, its modulator on the harmonic and dying in a few milliseconds.
const crossStick: Instrument = {
    kind: "fm",
    level: 0.13,
    note: 74,
    operators: [
        { ratio: 1, level: 1, decay: 0.022, sustain: 0, release: 0.015 },
        { ratio: 1, level: 0.9, to: [0], decay: 0.006, sustain: 0, release: 0.006 },
    ],
};

/** Rhythm cells for a slow lead: long notes, breaths and a few short runs into held ones. */
const cells: RhythmCells = {
    sparse: ["8 8", "12 4", "4 12", "-4 12", "6 10", "16", "-8 8", "8 -4 4"],
    medium: ["6 2 8", "4 4 8", "-4 4 8", "6 6 4", "4 2 2 8", "8 4 4", "-2 2 4 8", "3 3 2 8"],
    busy: ["2 2 4 8", "-2 2 2 2 8", "2 2 2 2 4 4", "4 2 2 8", "-4 2 2 4 4", "2 2 =2 2 8", "3 3 2 4 4", "4 =2 2 4 4"],
};

/** Intro 4 · verse 8 · verse 8 · pre 4 · chorus 8 · verse 8 · pre 4 · chorus 8 · bridge 8 · chorus 8 · outro 4: 72 bars, about three minutes at 96. */
const shape: readonly ShapeSection[] = [
    { name: "intro", energy: 1 },
    { name: "verse", energy: 2 },
    { name: "verse", energy: 3 },
    { name: "pre", energy: 3 },
    { name: "chorus", energy: 4 },
    { name: "verse", energy: 3 },
    { name: "pre", energy: 3 },
    { name: "chorus", energy: 4 },
    { name: "bridge", energy: 2 },
    { name: "chorus", energy: 5 },
    { name: "outro", energy: 2 },
];

/** The night drive ballad's progressions: three in minor, two in major. */
const progressions: readonly SongProgressions[] = [
    {
        id: "midnight-road",
        name: "Midnight road",
        mode: "minor",
        intro: "i VIadd9 i VIadd9",
        verse: "i VI III VII i VI iv7 V",
        pre: "VImaj7 VII iv7 Vsus4",
        chorus: "i VII VI VII i VII VI V",
        middle: "VI VII III VI iv7 VII Vsus4 V",
        outro: "VI i VI i",
    },
    {
        id: "rain-on-glass",
        name: "Rain on glass",
        mode: "minor",
        intro: "i i/vii VI VI",
        verse: "i i/vii VI iv i i/vii VI V",
        pre: "iv7 v7 VImaj7 Vsus4",
        chorus: "VI VII i i VI VII III V",
        middle: "iv VI III VII iv VI Vsus4 V",
        outro: "VI VII i i",
    },
    {
        id: "empty-station",
        name: "Empty station",
        mode: "minor",
        intro: "i9 VImaj7 i9 VImaj7",
        verse: "i9 VImaj7 i9 VImaj7 iv7 VImaj7 VII Vsus4",
        pre: "VI VII VI VII",
        chorus: "III VII i VI III VII iv V",
        middle: "VImaj7 VII i i/vii VImaj7 VII Vsus4 V",
        outro: "VImaj7 VII i i",
    },
    {
        id: "coast-at-dawn",
        name: "Coast at dawn",
        mode: "major",
        intro: "Imaj7 IVmaj7 Imaj7 IVmaj7",
        verse: "I iii7 IV I/iii ii7 I/iii IVmaj7 Vsus4",
        pre: "vi IV ii7 Vsus4",
        chorus: "I V/vii vi IV I V/vii IV Vsus4",
        middle: "IVmaj7 iv I/iii vi ii7 bVI bVII Vsus4",
        outro: "IVmaj7 I IVmaj7 I",
    },
    {
        id: "last-light",
        name: "Last light",
        mode: "major",
        intro: "I IV/I I IV/I",
        verse: "I IV/I I IV/I vi IV ii7 Vsus4",
        pre: "ii7 iii7 IVmaj7 V",
        chorus: "vi IV I V vi IV I V",
        middle: "IV V iii vi IV V bVII Vsus4",
        outro: "IV I IV I",
    },
];

/** The night drive ballad's arrangement: the intro the dark pad alone, closed; the verse the CR-78 and a held bass; the second verse the gated kick and snare, in on the gated tom fill; the pre-chorus the pad opening; the chorus wide strings and horn stabs in the lead's breaths; the bridge back to the CR-78; fills turn between a CR-78 fill and the gated toms; the song ends on a held chord. */
const arrangement: SongArrangement = {
    enters: { bass: 2, kick: 2, rim: 2, hat: 2, bigKick: 3, bigSnare: 3, strings: 4, stabs: 4 },
    energies: {
        3: { bass: { patterns: ["B:6 B:2 B:6 A:2", "B:8 B:8", "B:16"], split: ["B:6 B:2 B:8", "B:8 B:8"] } },
        5: { hat: { drum: ["7.5.7.5.7.5.7.5."] } },
    },
    fills: [
        { kick: "9.......9.9.....", rim: "....9.....9.9.99", hat: "7...7...7......." },
        { bigKick: gatedTomFill.kick ?? silent, bigSnare: silent, highTom: gatedTomFill.highTom ?? silent, midTom: gatedTomFill.midTom ?? silent, lowTom: gatedTomFill.lowTom ?? silent },
    ],
    crash: "crash",
    answers: ["stabs"],
    lanes: [
        { track: "pad", param: "cutoff", values: [-1.4, -1, -0.6, 0, 0.3] },
        { track: "pad", param: "level", values: [1, 1, 0.9, 0.75, 0.75] },
    ],
    ending: "hold",
};

/** The night drive ballad: a soft square lead over a dark pad, a CR-78, gated LinnDrum kick, snare and toms, a pulsing bass held long, wide strings and horn stabs, with a hall, a gated reverb, a delay and bus compression. */
export const nightDrive: SongStyle = {
    id: "night-drive",
    name: "night drive ballad",
    meter: "4/4",
    tempo: [88, 104],
    roomSeconds: 2,
    echo: { steps: 4, feedback: 0.3 },
    production: {
        hall: { seconds: 3.2 },
        gated: { seconds: 0.3 },
        delay: { left: 4, right: 6, feedback: 0.3 },
        bus: { drums: {}, pads: {}, master: {} },
    },
    lead: { name: "lead", role: "lead", instrument: eighties.squareLead.instrument, hall: 0.2, delay: 0.2, range: eighties.squareLead.range },
    cells,
    tensions: true,
    forms: progressions.map(entry => entry.id),
    tracks: [
        { name: "pad", role: "pad", instrument: eighties.darkPad.instrument, hall: 0.35, pan: -0.15, gate: 1, register: [48, 69], voicing: "close", patterns: ["V:16"], split: ["V:8 V:8"] },
        { name: "strings", role: "pad", instrument: eighties.strings.instrument, chorus: eighties.strings.chorus, hall: 0.3, pan: 0.15, gate: 1, register: [55, 79], voicing: "close", patterns: ["V:16"], split: ["V:8 V:8"] },
        { name: "stabs", role: "harmony", instrument: eighties.stabs.instrument, hall: 0.2, pan: 0.25, gate: 0.6, register: [55, 79], voicing: "close", patterns: ["_:8 _:4 V:2 V:2", "_:16"], split: ["_:8 _:4 V:2 V:2", "_:16"] },
        { name: "bass", role: "bass", instrument: eighties.pulseBass.instrument, gate: 0.95, register: [28, 52], patterns: ["B:16"], split: ["B:8 B:8"] },
        { name: "kick", role: "kick", instrument: cr78.kick.instrument, drum: ["9.......9.9....."] },
        { name: "rim", role: "snare", instrument: crossStick, pan: 0.1, hall: 0.15, drum: ["....9.......9..."] },
        { name: "hat", role: "hat", instrument: cr78.closedHat.instrument, pan: 0.3, drum: ["7.5.7.5.7.5.7.5."] },
        { name: "bigKick", role: "kick", instrument: linnDrum.kick.instrument, gated: 0.3, drum: ["9.......9......."] },
        { name: "bigSnare", role: "snare", instrument: linnDrum.snare.instrument, gated: 0.7, drum: ["....9.......9..."] },
        { name: "highTom", role: "perc", instrument: linnDrum.highTom.instrument, pan: 0.4, gated: tomGatedSend, drum: [silent] },
        { name: "midTom", role: "perc", instrument: linnDrum.midTom.instrument, gated: tomGatedSend, drum: [silent] },
        { name: "lowTom", role: "perc", instrument: linnDrum.lowTom.instrument, pan: -0.4, gated: tomGatedSend, drum: [silent] },
        { name: "crash", role: "hat", instrument: linnDrum.crash.instrument, hall: 0.25, pan: -0.2, drum: [silent] },
    ],
    arrangement,
};

/** The night drive ballad's forms. */
export const nightDriveForms: readonly SongForm[] = progressions.map(entry => shapeForm(entry, shape));

/** The night drive ballad's reference song: Midnight road in D minor at 96, its melody from seed 1. */
export const nightDriveReference: SongRecipe = { style: "night-drive", form: "midnight-road", key: { tonic: "d", mode: "minor" }, tempo: 96, seed: 1 };
