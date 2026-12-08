// The AOR shuffle: a half-time shuffle on a LinnDrum with ghost notes and a shaker, a slap bass,
// a mallet ostinato running through the whole song, a bright synth piano on the off-beats, CS-80
// brass swelling in from the pre-chorus, a bending lead, rich chords (add9, sus and slash chords
// over the next bass note) and the last chorus a whole step up. Five sets of progressions in major
// and mixolydian, one shape, and a reference song.

import { eighties, gatedTomFill, linnDrum, tomGatedSend } from "../eighties.ts";
import type { RhythmCells } from "../melody.ts";
import type { SongArrangement, SongForm, SongRecipe, SongStyle } from "../song.ts";
import type { ShapeSection, SongProgressions } from "./shape.ts";
import { shapeForm } from "./shape.ts";

const silent = ".".repeat(16);

/** Rhythm cells for a lead that phrases across the shuffle: pushed notes and held ends. */
const cells: RhythmCells = {
    sparse: ["6 10", "4 12", "8 8", "-4 4 8", "6 6 4", "12 4", "-2 6 8", "4 4 8"],
    medium: ["4 2 2 8", "6 2 4 4", "-2 2 4 8", "3 3 2 8", "2 4 2 8", "4 4 6 2", "-4 2 2 8", "6 6 4"],
    busy: ["2 2 2 2 4 4", "-2 2 2 2 4 4", "2 2 =2 2 4 4", "3 3 2 2 2 4", "2 2 4 2 2 4", "-2 2 =2 2 2 2 4", "4 2 2 2 2 4", "2 =2 2 2 4 -4"],
};

/** Intro 4 · verse 8 · pre 4 · chorus 8 · verse 8 · pre 4 · chorus 8 · solo 8 · chorus 8 (+2) · outro 4: 64 bars, about three minutes at 88. */
const shape: readonly ShapeSection[] = [
    { name: "intro", energy: 1 },
    { name: "verse", energy: 2 },
    { name: "pre", energy: 3 },
    { name: "chorus", energy: 4 },
    { name: "verse", energy: 2 },
    { name: "pre", energy: 3 },
    { name: "chorus", energy: 4 },
    { name: "solo", energy: 3 },
    { name: "chorus", energy: 5, key: 2 },
    { name: "outro", energy: 2 },
];

/** The AOR shuffle's progressions: three in major, two in mixolydian. */
const progressions: readonly SongProgressions[] = [
    {
        id: "harbour-lights",
        name: "Harbour lights",
        mode: "major",
        intro: "Iadd9 IV/V Iadd9 IV/V",
        verse: "I V/vii vi IVadd9 I V/vii IVmaj7 V7sus4",
        pre: "ii7 iii7 IVmaj7 V7sus4",
        chorus: "I IV/V vi IV I IV/V IVmaj7 V7sus4",
        middle: "vi IV I V vi IV bVII V7sus4",
        outro: "IVmaj7 Iadd9 IVmaj7 Iadd9",
    },
    {
        id: "coastline",
        name: "Coastline",
        mode: "major",
        intro: "Iadd9 iii7 IVmaj7 IV/V",
        verse: "Iadd9 iii7 IVmaj7 IV/V Iadd9 iii7 IVmaj7 IV/V",
        pre: "vi7 V/vii IVadd9 Vsus4",
        chorus: "IV I/iii ii7 Vsus4 IV I/iii ii7 V",
        middle: "vi7 iii7 IVmaj7 I/iii ii7 I/iii IV/V V",
        outro: "IVmaj7 IV/V IVmaj7 Iadd9",
    },
    {
        id: "second-wind",
        name: "Second wind",
        mode: "major",
        intro: "vi IV I Vsus4",
        verse: "vi IV I Vsus4 vi IV I V",
        pre: "IVmaj7 V/IV iii7 vi7",
        chorus: "I V/vii vi I/iii IV I/iii ii7 Vsus4",
        middle: "IV V iii vi bVI bVII Vsus4 V",
        outro: "IVadd9 I IVadd9 I",
    },
    {
        id: "pacific-drive",
        name: "Pacific drive",
        mode: "mixolydian",
        intro: "Iadd9 VII IV Iadd9",
        verse: "I VII IV I I VII IV Vsus4",
        pre: "v7 IV VII Vsus4",
        chorus: "Iadd9 VII IV I Iadd9 VII IV Vsus4",
        middle: "IV v7 VII I IV v7 VII Vsus4",
        outro: "VII IV VII Iadd9",
    },
    {
        id: "sunset-strip",
        name: "Sunset strip",
        mode: "mixolydian",
        intro: "I IV/I I IV/I",
        verse: "I IV/I VII IV I IV/I VII Vsus4",
        pre: "ii7 IV v7 Vsus4",
        chorus: "IV I VII I IV I VII Vsus4",
        middle: "vi7 VII I IV vi7 VII IV Vsus4",
        outro: "IV VII IV I",
    },
];

/** The AOR shuffle's arrangement: the intro the mallet ostinato and the piano alone, the verse adding the shuffle, the slap bass and piano off-beats, the pre-chorus brass swelling in, the chorus brass held, open hats and a driving bass, the last chorus the shaker; fills turn between a shuffle snare fill and the gated toms; the song fades. */
const arrangement: SongArrangement = {
    enters: { bass: 2, kick: 2, snare: 2, hat: 2, brass: 3, openHat: 4, shaker: 5 },
    energies: {
        3: { brass: { patterns: ["_:8 V:8"], split: ["_:8 V:8"] } },
        4: {
            brass: { patterns: ["V:16"], split: ["V:8 V:8"] },
            keys: { patterns: ["V:3 V:3 V:2 _:2 V:2 _:2 V:2", "V:16"], split: ["V:3 V:3 V:2 V:3 V:3 V:2", "V:8 V:8"] },
            bass: { patterns: ["B:3 B:1 B':2 B:2 B:3 B:1 B':2 A:2", "B:4 B':4 B:4 A:4", "B:16"], split: ["B:3 B:1 B':2 B:2 B:3 B:1 B':2 B:2", "B:8 B:8"] },
        },
    },
    fills: [
        { kick: "9.........9.....", snare: "..3.....9..39.99", hat: "7.5.7.5.7.5....." },
        { kick: gatedTomFill.kick ?? silent, snare: silent, hat: silent, highTom: gatedTomFill.highTom ?? silent, midTom: gatedTomFill.midTom ?? silent, lowTom: gatedTomFill.lowTom ?? silent },
    ],
    crash: "crash",
    lanes: [{ track: "brass", param: "cutoff", values: [-1, -1, -0.6, 0, 0.2] }],
    ending: "fade",
};

/** The AOR shuffle: a bending saw lead over a mallet ostinato, a bright synth piano, CS-80 brass, an FM slap bass and a LinnDrum half-time shuffle, with a plate, a stereo delay and bus compression. */
export const aorShuffle: SongStyle = {
    id: "aor-shuffle",
    name: "AOR shuffle",
    meter: "4/4",
    tempo: [82, 96],
    swing: 0.62,
    roomSeconds: 1.4,
    echo: { steps: 3, feedback: 0.25 },
    production: {
        plate: { seconds: 2 },
        delay: { left: 3, right: 4, feedback: 0.3 },
        bus: { drums: {}, master: {} },
    },
    lead: { name: "lead", role: "lead", instrument: eighties.bendLead.instrument, glide: eighties.bendLead.glide, plate: 0.2, delay: 0.2, range: eighties.bendLead.range },
    cells,
    tensions: true,
    bends: true,
    forms: progressions.map(entry => entry.id),
    tracks: [
        { name: "mallet", role: "arp", instrument: eighties.mallet.instrument, pan: 0.3, plate: 0.15, delay: 0.15, gate: 0.6, register: [62, 90], patterns: ["R:2 5:2 R':2 5:2 3':2 5:2 R':2 5:2", "R:2 5:2 R':2 5:2 R:2 5:2 R':2 5:2"], split: ["R:2 5:2 R':2 5:2 R:2 5:2 R':2 5:2"] },
        { name: "keys", role: "harmony", instrument: eighties.synthPiano.instrument, pan: -0.25, plate: 0.15, gate: 0.7, register: [52, 74], voicing: "close", patterns: ["_:2 V:2 _:2 V:2 _:2 V:2 _:2 V:2", "V:16"], split: ["_:2 V:2 _:2 V:2 _:2 V:2 _:2 V:2", "V:8 V:8"] },
        { name: "brass", role: "harmony", instrument: eighties.brass.instrument, pan: 0.15, plate: 0.25, gate: 1, register: [55, 79], voicing: "close", patterns: ["V:16"], split: ["V:8 V:8"] },
        { name: "bass", role: "bass", instrument: eighties.slapBass.instrument, gate: 0.7, register: [28, 52], patterns: ["B:4 B':2 B:2 _:2 B:2 B:2 A:2", "B:8 B:4 A:4", "B:16"], split: ["B:4 B':2 B:2 B:4 B':2 B:2", "B:8 B:8"] },
        { name: "kick", role: "kick", instrument: linnDrum.kick.instrument, drum: ["9.........9....."] },
        { name: "snare", role: "snare", instrument: linnDrum.snare.instrument, plate: 0.3, pan: 0.05, drum: ["..3.....9..3..3."] },
        { name: "hat", role: "hat", instrument: linnDrum.closedHat.instrument, pan: 0.25, drum: ["7.5.7.5.7.5.7.5."] },
        { name: "openHat", role: "hat", instrument: linnDrum.openHat.instrument, pan: 0.25, drum: ["..............6."] },
        { name: "shaker", role: "perc", instrument: linnDrum.shaker.instrument, pan: -0.3, drum: ["6464646464646464"] },
        { name: "highTom", role: "perc", instrument: linnDrum.highTom.instrument, pan: 0.4, gated: tomGatedSend, drum: [silent] },
        { name: "midTom", role: "perc", instrument: linnDrum.midTom.instrument, gated: tomGatedSend, drum: [silent] },
        { name: "lowTom", role: "perc", instrument: linnDrum.lowTom.instrument, pan: -0.4, gated: tomGatedSend, drum: [silent] },
        { name: "crash", role: "hat", instrument: linnDrum.crash.instrument, plate: 0.2, pan: -0.2, drum: [silent] },
    ],
    arrangement,
};

/** The AOR shuffle's forms. */
export const aorForms: readonly SongForm[] = progressions.map(entry => shapeForm(entry, shape));

/** The AOR shuffle's reference song: Harbour lights in E major at 88, its melody from seed 1. */
export const aorReference: SongRecipe = { style: "aor-shuffle", form: "harbour-lights", key: { tonic: "e", mode: "major" }, tempo: 88, seed: 1 };
