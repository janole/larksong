// The modelled acoustic voices: plucked strings, mallets, a piano, choir vowels and a breathier
// flute, built in code from how the instruments make their sound (a string's loop, a bar's tuned
// modes, a piano's stretched partials, a voice's formants), with no recordings. Each declares the
// role it is made for and the range it plays well, inside its kind's, and has an audition.

import type { Instrument, Overtone, Role } from "./score.ts";
import type { NoteRange } from "./voices.ts";

/** A modelled voice: its instrument, the role it is made for and the range it plays well (inside its kind's). */
export interface ModelledVoice {
    name: string;
    role: Role;
    range: NoteRange;
    instrument: Instrument;
}

// A tuned bar's modes (marimba, vibraphone): the first overtone tuned two octaves up, the next near three octaves and a third.
const tunedBar = (ring: number): readonly Overtone[] => [[1, 1, ring], [3.99, 0.3, ring * 0.25], [9.85, 0.08, ring * 0.08]];

/** The modelled voices by name. */
export const modelled = {
    harp: {
        name: "Harp",
        role: "arp",
        range: [36, 93], // c2 to a6
        // Plucked near the middle with the fingertip: round, few upper partials, a long ring.
        instrument: { kind: "string", level: 0.3, bright: 0.5, ring: 3, position: 0.3 },
    },
    nylon: {
        name: "Nylon guitar",
        role: "harmony",
        range: [40, 81], // e2 to a5
        instrument: { kind: "string", level: 0.32, bright: 0.45, ring: 2, position: 0.18, body: 110 },
    },
    steel: {
        name: "Steel guitar",
        role: "harmony",
        range: [40, 84], // e2 to c6
        instrument: { kind: "string", level: 0.3, bright: 0.8, ring: 2.4, position: 0.12, body: 100 },
    },
    koto: {
        name: "Koto",
        role: "lead",
        range: [50, 88], // d3 to e6
        instrument: { kind: "string", level: 0.3, bright: 0.75, ring: 1.6, position: 0.25, body: 180 },
    },
    harpsichord: {
        name: "Harpsichord",
        role: "harmony",
        range: [36, 89], // c2 to f6
        // A quill plucks right by the bridge: thin and bright.
        instrument: { kind: "string", level: 0.26, bright: 1, ring: 1.4, position: 0.06 },
    },
    upright: {
        name: "Upright bass",
        role: "bass",
        range: [28, 55], // e1 to g3
        instrument: { kind: "string", level: 0.42, bright: 0.3, ring: 1.2, position: 0.25, body: 90, damp: true },
    },
    marimba: {
        name: "Marimba",
        role: "arp",
        range: [45, 96], // a2 to c7
        instrument: { kind: "mallet", level: 0.2, modes: tunedBar(0.5), hardness: 0.35 },
    },
    vibraphone: {
        name: "Vibraphone",
        role: "lead",
        range: [53, 89], // f3 to f6
        instrument: { kind: "mallet", level: 0.18, modes: tunedBar(1.5), hardness: 0.45, tremolo: { rate: 5.5, depth: 0.4 } },
    },
    kalimba: {
        name: "Kalimba",
        role: "arp",
        range: [55, 88], // g3 to e6
        // A tine clamped at one end: overtones far above the note, gone almost at once.
        instrument: { kind: "mallet", level: 0.22, modes: [[1, 1, 0.6], [6.27, 0.22, 0.07], [17.55, 0.05, 0.02]], hardness: 0.7 },
    },
    glockenspiel: {
        name: "Glockenspiel",
        role: "lead",
        range: [67, 100], // g4 to e7
        // An untuned steel bar, struck with brass: its free bar's modes, bright and long.
        instrument: { kind: "mallet", level: 0.14, modes: [[1, 1, 1.1], [2.76, 0.35, 0.25], [5.4, 0.18, 0.09], [8.93, 0.07, 0.04]], hardness: 0.9 },
    },
    tubularBells: {
        name: "Tubular bells",
        role: "lead",
        range: [60, 84], // c4 to c6
        // The ear hears a tube's note from its fourth to sixth modes, which run close to 2, 3 and 4; the deep first mode is weak.
        instrument: { kind: "mallet", level: 0.12, modes: [[1, 0.5, 2], [2, 1, 1.8], [3, 0.6, 1.3], [4.2, 0.35, 0.9], [5.4, 0.2, 0.6], [6.8, 0.12, 0.4]], hardness: 0.8 },
    },
    musicBox: {
        name: "Music box",
        role: "lead",
        range: [60, 96], // c4 to c7
        instrument: { kind: "mallet", level: 0.18, modes: [[1, 1, 0.8], [3.01, 0.06, 0.2], [6.27, 0.14, 0.05]], hardness: 1 },
    },
    piano: {
        name: "Piano",
        role: "harmony",
        range: [28, 96], // e1 to c7
        instrument: { kind: "piano", level: 0.2 },
    },
    choirAh: {
        name: "Choir · ah",
        role: "pad",
        range: [48, 79], // c3 to g5
        instrument: { kind: "choir", level: 0.15, vowel: "ah" },
    },
    choirOh: {
        name: "Choir · oh",
        role: "pad",
        range: [48, 79], // c3 to g5
        instrument: { kind: "choir", level: 0.16, vowel: "oh" },
    },
    choirOo: {
        name: "Choir · oo",
        role: "pad",
        range: [48, 79], // c3 to g5
        instrument: { kind: "choir", level: 0.18, vowel: "oo" },
    },
    breathyFlute: {
        name: "Breathy flute",
        role: "lead",
        range: [60, 93], // c4 to a6
        // Air through the whole note and a slow, unsteady pitch, on top of the flute's front puff.
        instrument: { kind: "flute", level: 0.2, breath: 0.08, air: 0.25, wobble: 6 },
    },
} as const satisfies Readonly<Record<string, ModelledVoice>>;
