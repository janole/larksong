// The Roland Juno-106's voices: one oscillator's sawtooth, pulse and sub octave into a resonant
// 24 dB lowpass, and its chorus. The Juno had no drums.

import type { Machine } from "../machine.ts";
import type { Chorus, Instrument } from "../score.ts";

/** The Juno's chorus modes I and II: one delay swung slowly, opposite on each side. */
export const junoChorus = {
    one: { rate: 0.51, delay: 0.0035, depth: 0.0016, mix: 0.8 },
    two: { rate: 0.86, delay: 0.0035, depth: 0.0018, mix: 0.8 },
} satisfies Readonly<Record<string, Chorus>>;

/** The Juno's voices by name; pads and strings are meant to play through its chorus. */
export const juno = {
    // Sawtooth and pulse into a lowpass that opens on each note and follows the pitch: a lead.
    lead: {
        kind: "analog",
        level: 0.14,
        saw: 0.7,
        pulse: 0.4,
        duty: 0.4,
        filter: { type: "lowpass", cutoff: 1400, resonance: 4, amount: 1.5, decay: 0.3, sustain: 0.3, track: 0.6 },
        attack: 0.01,
        decay: 0.4,
        sustain: 0.85,
        release: 0.12,
    },
    // Sawtooth and a slowly swept pulse, swelling in, the filter opening a little as it does.
    pad: {
        kind: "analog",
        level: 0.12,
        saw: 0.6,
        pulse: 0.5,
        sub: 0.3,
        pwm: { depth: 0.2, rate: 0.7 },
        filter: { type: "lowpass", cutoff: 1100, resonance: 3, amount: 0.8, attack: 0.6, decay: 1.2, sustain: 0.4, track: 0.4 },
        steep: true,
        attack: 0.45,
        decay: 0.5,
        sustain: 1,
        release: 0.7,
    },
    // A plain sawtooth, filter fairly open: string machine.
    strings: {
        kind: "analog",
        level: 0.12,
        saw: 1,
        filter: { type: "lowpass", cutoff: 2600, track: 0.5 },
        steep: true,
        attack: 0.25,
        decay: 0.5,
        sustain: 1,
        release: 0.6,
    },
    // Square and sub octave through a resonant filter that snaps shut, a little driven.
    bass: {
        kind: "analog",
        level: 0.22,
        pulse: 0.6,
        sub: 0.8,
        filter: { type: "lowpass", cutoff: 220, resonance: 9, amount: 2.6, decay: 0.18, sustain: 0.1, track: 0.3 },
        steep: true,
        drive: 0.3,
        attack: 0.003,
        decay: 0.4,
        sustain: 0.8,
        release: 0.06,
    },
    // A sawtooth whose filter opens with each note and settles halfway: synth brass.
    brass: {
        kind: "analog",
        level: 0.15,
        saw: 1,
        sub: 0.2,
        filter: { type: "lowpass", cutoff: 500, resonance: 5, amount: 2.4, attack: 0.06, decay: 0.4, sustain: 0.45, track: 0.5 },
        steep: true,
        attack: 0.03,
        decay: 0.4,
        sustain: 0.85,
        release: 0.2,
    },
} satisfies Readonly<Record<string, Instrument>>;

// The brass for figures: less resonance and a smaller filter sweep, so each short note of an ostinato swells rather than knocks like a cowbell.
const figureBrass: Instrument = { ...juno.brass, filter: { ...juno.brass.filter, resonance: 2, amount: 1.4 } };

/** The Juno as a machine: a filtered lead an octave down (its filter thins out above e6), brass stabs on chords and figures, the pad through chorus II, the snapping bass; it had no drums, so the tune keeps its own. */
export const junoMachine: Machine = {
    id: "juno",
    name: "Juno-106",
    blurb: "warm analog through its chorus: a filtered lead, brass stabs on the chords, a swelling pad and a squelchy bass.",
    roomSeconds: 2,
    parts: {
        lead: { instrument: juno.lead, octave: -1, chorus: junoChorus.one },
        harmony: { instrument: juno.brass, gain: 0.7, chorus: junoChorus.one },
        arp: { instrument: figureBrass, octave: -1, gain: 0.45, chorus: junoChorus.one },
        pad: { instrument: juno.pad, chorus: junoChorus.two },
        bass: { instrument: juno.bass },
    },
};
