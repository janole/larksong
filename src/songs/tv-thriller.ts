// The TV thriller: a pulsing analog bass in octave eighths from the first bar, LinnDrum straight
// sixteenths, wide strings under a long hall, horn stabs answering in the choruses, snare rolls into
// each section, and a bending saw lead into a dotted-eighth ping-pong delay that bends, glides and
// sings in the solo. Five sets of progressions in minor and dorian, one shape, and a reference song.

import { eighties, linnDrum } from "../eighties.ts";
import type { RhythmCells } from "../melody.ts";
import type { SongArrangement, SongForm, SongRecipe, SongStyle } from "../song.ts";
import type { ShapeSection, SongProgressions } from "./shape.ts";
import { shapeForm } from "./shape.ts";

const silent = ".".repeat(16);

/** Rhythm cells for a lead that plays like a guitar: held, bent notes and quick pickups. */
const cells: RhythmCells = {
    sparse: ["12 4", "8 8", "6 10", "-4 12", "4 12", "8 -4 4", "-2 6 8", "6 6 4"],
    medium: ["6 2 8", "-2 2 4 8", "4 2 2 8", "2 4 2 8", "6 6 4", "3 3 2 8", "4 4 6 2", "-4 2 2 8"],
    busy: ["2 2 2 2 4 4", "-2 2 2 2 4 4", "3 3 2 2 2 4", "2 2 4 2 2 4", "4 2 2 2 2 4", "2 =2 2 2 4 4", "-2 2 =2 2 2 2 4", "2 2 2 2 2 2 4"],
};

/** Intro 4 · verse 8 · pre 4 · chorus 8 · verse 8 · pre 4 · chorus 8 · solo 8 · chorus 8 · outro 4: 64 bars, about two minutes ten at 120. */
const shape: readonly ShapeSection[] = [
    { name: "intro", energy: 1 },
    { name: "verse", energy: 2 },
    { name: "pre", energy: 3 },
    { name: "chorus", energy: 4 },
    { name: "verse", energy: 2 },
    { name: "pre", energy: 3 },
    { name: "chorus", energy: 4 },
    { name: "solo", energy: 4 },
    { name: "chorus", energy: 5 },
    { name: "outro", energy: 2 },
];

/** The TV thriller's progressions: three in minor, two in dorian. */
const progressions: readonly SongProgressions[] = [
    {
        id: "neon-pursuit",
        name: "Neon pursuit",
        mode: "minor",
        intro: "i VI i VII",
        verse: "i i VI VII i i VI V",
        pre: "iv7 VI VII Vsus4",
        chorus: "i VII VI VII i VII VI V",
        middle: "i VI III VII i VI iv V",
        outro: "VI VII i i",
    },
    {
        id: "harbour-stakeout",
        name: "Harbour stakeout",
        mode: "minor",
        intro: "i iv7 i iv7",
        verse: "i iv7 i iv7 VI VII i Vsus4",
        pre: "VImaj7 VII VImaj7 V",
        chorus: "i VI III VII i VI iv V",
        middle: "iv7 i VI VII iv7 i VI V",
        outro: "VI V i i",
    },
    {
        id: "night-shift",
        name: "Night shift",
        mode: "minor",
        intro: "i VIadd9 i VIadd9",
        verse: "i VIadd9 i VIadd9 iv i VIadd9 Vsus4",
        pre: "VII VI VII Vsus4",
        chorus: "VI VII i i VI VII i V",
        middle: "i VII VI V i VII VI V",
        outro: "VI VII i i",
    },
    {
        id: "undercover",
        name: "Undercover",
        mode: "dorian",
        intro: "i7 IV7 i7 IV7",
        verse: "i7 IV7 i7 IV7 i7 IV7 VII IV",
        pre: "III VII IV IV",
        chorus: "i9 VII IV i9 i9 VII IV v7",
        middle: "i IV i IV III VII IV IV",
        outro: "i7 IV7 i7 i7",
    },
    {
        id: "ocean-drive",
        name: "Ocean drive",
        mode: "dorian",
        intro: "i VII i VII",
        verse: "i VII i VII i VII IV IV",
        pre: "III IV v7 IV",
        chorus: "IV i VII i IV i VII VII",
        middle: "i IV7 i IV7 III VII IV v7",
        outro: "IV i IV i",
    },
];

/** The TV thriller's arrangement: the intro the pulsing bass and the strings alone, closed; the verse kick, snare and eighth hats; the pre-chorus sixteenth hats and claps while the strings open; the chorus horn stabs in the lead's breaths and an open hat; fills turn between a snare roll and a tom run; the song ends on a held chord. */
const arrangement: SongArrangement = {
    enters: { kick: 2, snare: 2, hat: 2, clap: 3, stabs: 4, openHat: 4 },
    energies: {
        3: { hat: { drum: ["7575757575757575"] } },
    },
    fills: [
        { snare: "....9...9.9.9999", hat: "7575757575......" },
        { snare: "....9...........", highTom: "........9.9.....", midTom: "............9.9.", lowTom: "..............99", hat: "7575757575757..." },
    ],
    crash: "crash",
    answers: ["stabs"],
    lanes: [{ track: "strings", param: "cutoff", values: [-1.2, -0.8, -0.5, 0, 0] }],
    ending: "hold",
};

/** The TV thriller: a bending saw lead into a ping-pong delay over wide strings, a pulsing bass, horn stabs and LinnDrum sixteenths, with a hall, a plate on the snare, the delay and bus compression. */
export const tvThriller: SongStyle = {
    id: "tv-thriller",
    name: "TV thriller",
    meter: "4/4",
    tempo: [112, 128],
    roomSeconds: 1.6,
    echo: { steps: 3, feedback: 0.3 },
    production: {
        hall: { seconds: 3 },
        plate: { seconds: 1.4 },
        delay: { left: 3, right: 3, feedback: 0.4, pingPong: true },
        bus: { drums: {}, master: {} },
    },
    lead: { name: "lead", role: "lead", instrument: eighties.bendLead.instrument, glide: eighties.bendLead.glide, delay: 0.35, hall: 0.15, range: eighties.bendLead.range },
    cells,
    tensions: true,
    bends: true,
    forms: progressions.map(entry => entry.id),
    tracks: [
        { name: "strings", role: "pad", instrument: eighties.strings.instrument, chorus: eighties.strings.chorus, hall: 0.4, gate: 1, register: [50, 74], voicing: "close", patterns: ["V:16"], split: ["V:8 V:8"] },
        { name: "stabs", role: "harmony", instrument: eighties.stabs.instrument, plate: 0.15, delay: 0.15, pan: 0.25, gate: 0.6, register: [55, 79], voicing: "close", patterns: ["_:8 V:2 _:2 V:2 _:2", "_:16"], split: ["_:8 V:2 _:2 V:2 _:2", "_:16"] },
        { name: "bass", role: "bass", instrument: eighties.pulseBass.instrument, gate: 0.6, register: [28, 52], patterns: ["B:2 B':2 B:2 B':2 B:2 B':2 B:2 B':2", "B:2 B:2 B:2 B:2 B:2 B:2 B:2 B:2"], split: ["B:2 B':2 B:2 B':2 B:2 B':2 B:2 B':2", "B:2 B:2 B:2 B:2 B:2 B:2 B:2 B:2"] },
        { name: "kick", role: "kick", instrument: linnDrum.kick.instrument, drum: ["9.......9.9....."] },
        { name: "snare", role: "snare", instrument: linnDrum.snare.instrument, plate: 0.3, pan: 0.05, drum: ["....9.......9..."] },
        { name: "clap", role: "snare", instrument: linnDrum.clap.instrument, plate: 0.2, pan: -0.1, drum: ["....9.......9..."] },
        { name: "hat", role: "hat", instrument: linnDrum.closedHat.instrument, pan: 0.25, drum: ["7.5.7.5.7.5.7.5."] },
        { name: "openHat", role: "hat", instrument: linnDrum.openHat.instrument, pan: 0.25, drum: ["......6.......6."] },
        { name: "highTom", role: "perc", instrument: linnDrum.highTom.instrument, pan: 0.4, plate: 0.2, drum: [silent] },
        { name: "midTom", role: "perc", instrument: linnDrum.midTom.instrument, plate: 0.2, drum: [silent] },
        { name: "lowTom", role: "perc", instrument: linnDrum.lowTom.instrument, pan: -0.4, plate: 0.2, drum: [silent] },
        { name: "crash", role: "hat", instrument: linnDrum.crash.instrument, hall: 0.2, pan: -0.2, drum: [silent] },
    ],
    arrangement,
};

/** The TV thriller's forms. */
export const thrillerForms: readonly SongForm[] = progressions.map(entry => shapeForm(entry, shape));

/** The TV thriller's reference song: Neon pursuit in E minor at 120, its melody from seed 1. */
export const thrillerReference: SongRecipe = { style: "tv-thriller", form: "neon-pursuit", key: { tonic: "e", mode: "minor" }, tempo: 120, seed: 1 };
