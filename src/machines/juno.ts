// The Roland Juno-106's voices: one oscillator's sawtooth, pulse and sub octave into a resonant
// 24 dB lowpass, and its chorus. The Juno had no drums.

import type { Chorus, Instrument } from "../score.ts";

/** The Juno's chorus modes I and II: one delay swung slowly, opposite on each side. */
export const junoChorus = {
    one: { rate: 0.51, delay: 0.0035, depth: 0.0016, mix: 0.8 },
    two: { rate: 0.86, delay: 0.0035, depth: 0.0018, mix: 0.8 },
} satisfies Readonly<Record<string, Chorus>>;

/** The Juno's voices by name; pads and strings are meant to play through its chorus. */
export const juno = {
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
