// The Sega Genesis's voices: four-operator FM from its YM2612, and drums from FM and from the noise
// channel of its SN76489. Operators are listed carriers first; a modulator names what it drives.

import type { Machine } from "../machine.ts";
import type { Instrument } from "../score.ts";

/** The Genesis's voices by name. */
export const genesis = {
    // Two pairs: a feedback modulator that snaps shut, and an octave pair for the twang.
    bass: {
        kind: "fm",
        level: 0.32,
        touch: 0.5,
        operators: [
            { ratio: 1, level: 0.65, decay: 0.5, sustain: 0.5, release: 0.06 },
            { ratio: 1, level: 3, to: [0], feedback: 0.9, decay: 0.12, sustain: 0.3, release: 0.06 },
            { ratio: 1, level: 0.35, decay: 0.3, sustain: 0.3, release: 0.06 },
            { ratio: 2, level: 1.5, to: [2], decay: 0.06, sustain: 0.1, release: 0.06 },
        ],
    },
    // Two pairs, as the YM2612's fourth algorithm wires them: a brassy pair whose feedback
    // modulator settles after the front, and a reedy pair an octave up. No modulator drives another.
    lead: {
        kind: "fm",
        level: 0.22,
        operators: [
            { ratio: 1, level: 0.8, attack: 0.005, decay: 0.4, sustain: 0.8, release: 0.08 },
            { ratio: 1, level: 1.5, to: [0], feedback: 0.5, decay: 0.3, sustain: 0.5, release: 0.08 },
            { ratio: 2, level: 0.25, attack: 0.005, decay: 0.3, sustain: 0.6, release: 0.08 },
            { ratio: 1, level: 0.9, to: [2], decay: 0.2, sustain: 0.4, release: 0.08 },
        ],
    },
    // A struck electric piano with a bell on top.
    piano: {
        kind: "fm",
        level: 0.28,
        touch: 0.6,
        operators: [
            { ratio: 1, level: 0.6, decay: 1, sustain: 0, release: 0.2 },
            { ratio: 1, level: 1, to: [0], decay: 0.6, sustain: 0.1, release: 0.2 },
            { ratio: 2, level: 0.4, decay: 0.8, sustain: 0, release: 0.2 },
            { ratio: 7, level: 0.6, to: [2], decay: 0.1, sustain: 0, release: 0.1 },
        ],
    },
    // An FM kick: a sine falling two octaves in 50 ms, with a short modulated thud.
    kick: {
        kind: "fm",
        level: 0.6,
        note: 36,
        sweep: { semitones: 24, seconds: 0.05 },
        operators: [
            { ratio: 1, level: 1, decay: 0.12, sustain: 0, release: 0.05 },
            { ratio: 1, level: 1.5, to: [0], decay: 0.02, sustain: 0, release: 0.02 },
        ],
    },
    // An FM snare: an inharmonic modulator with heavy feedback, close to noise.
    snare: {
        kind: "fm",
        level: 0.35,
        note: 52,
        sweep: { semitones: 5, seconds: 0.03 },
        operators: [
            { ratio: 1, level: 0.7, decay: 0.08, sustain: 0, release: 0.05 },
            { ratio: 2.37, level: 8, to: [0], feedback: 1.2, decay: 0.1, sustain: 0, release: 0.05 },
        ],
    },
    // The noise channel: a short burst of bright noise.
    hat: { kind: "hit", level: 0.18, filter: "highpass", frequency: 7500, q: 0.7, decay: 0.025 },
} satisfies Readonly<Record<string, Instrument>>;

/** The Genesis as a machine: the FM lead, the FM piano on chords and figures, the lead held soft for pads, the twangy bass and its FM and noise drums, played nearly dry, as the console had no reverb. */
export const genesisMachine: Machine = {
    id: "genesis",
    name: "Sega Genesis",
    blurb: "four-operator FM: a reedy lead, a struck piano on the chords, a twangy slap bass and FM drums, nearly dry.",
    roomSeconds: 0.9,
    wet: 0.4,
    parts: {
        lead: { instrument: genesis.lead },
        harmony: { instrument: genesis.piano, gain: 0.75 },
        arp: { instrument: genesis.piano, gain: 0.65 },
        pad: { instrument: genesis.lead, gain: 0.35 },
        bass: { instrument: genesis.bass },
        kick: { instrument: genesis.kick },
        snare: { instrument: genesis.snare },
        hat: { instrument: genesis.hat },
        perc: { instrument: genesis.hat, gain: 0.8 },
    },
};
