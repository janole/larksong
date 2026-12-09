// The 1980s voices the song styles play: two drum machines, synth brass, pads, keys, basses and
// leads, built from the existing kinds and the notation's expression marks. After the instruments
// of the time (a LinnDrum, a CR-78, a CS-80, a Prophet-5), written from how they worked, not copied.
// Each pitched voice declares the role it is made for and the range it plays well, inside its kind's.

import { dx7 } from "./machines/dx7.ts";
import type { Chorus, Instrument, Role } from "./score.ts";
import type { NoteRange } from "./voices.ts";

/** A pitched 1980s voice: its instrument, the role it is made for, the range it plays well (inside its kind's) and the track settings it wants. */
export interface EightiesVoice {
    name: string;
    role: Role;
    range: NoteRange;
    instrument: Instrument;
    /** A chorus on its track; none by default. */
    chorus?: Chorus;
    /** Seconds a note marked "~" glides for on its track; the track's default when left out. */
    glide?: number;
}

/** A wide, slow chorus for the string pad, deeper than the Juno's. */
export const wideChorus: Chorus = { rate: 0.6, delay: 0.005, depth: 0.0025, mix: 0.9 };

/** The pitched 1980s voices by name. */
export const eighties = {
    // Detuned sawtooths into a lowpass that swells open over a third of a second: CS-80 brass.
    brass: {
        name: "CS-80 brass",
        role: "harmony",
        range: [43, 84], // g2 to c6
        instrument: {
            kind: "analog",
            level: 0.12,
            saw: 1,
            detune: 8,
            filter: { type: "lowpass", cutoff: 600, resonance: 2, amount: 2.2, attack: 0.35, decay: 0.8, sustain: 0.6, track: 0.5 },
            attack: 0.12,
            decay: 0.6,
            sustain: 0.9,
            release: 0.35,
        },
    },
    // The same brass with the filter snapping open and shut: horn stabs.
    stabs: {
        name: "Brass stabs",
        role: "harmony",
        range: [43, 84], // g2 to c6
        instrument: {
            kind: "analog",
            level: 0.13,
            saw: 1,
            detune: 8,
            filter: { type: "lowpass", cutoff: 700, resonance: 3, amount: 2.5, attack: 0.03, decay: 0.18, sustain: 0.25, track: 0.5 },
            attack: 0.01,
            decay: 0.2,
            sustain: 0.5,
            release: 0.12,
        },
    },
    // Sawtooth and a slowly swept pulse, detuned, into a closed 24 dB lowpass that opens slowly: a dark Prophet pad.
    darkPad: {
        name: "Prophet dark pad",
        role: "pad",
        range: [36, 79], // c2 to g5
        instrument: {
            kind: "analog",
            level: 0.11,
            saw: 0.7,
            pulse: 0.5,
            duty: 0.35,
            pwm: { depth: 0.1, rate: 0.4 },
            detune: 6,
            filter: { type: "lowpass", cutoff: 650, resonance: 3, amount: 0.7, attack: 1.2, decay: 2, sustain: 0.5, track: 0.3 },
            steep: true,
            attack: 0.8,
            decay: 1,
            sustain: 1,
            release: 1.2,
        },
    },
    // Widely detuned sawtooths, filter open, through a deep chorus: a wide string pad.
    strings: {
        name: "Wide strings",
        role: "pad",
        range: [40, 84], // e2 to c6
        instrument: {
            kind: "analog",
            level: 0.1,
            saw: 1,
            detune: 12,
            filter: { type: "lowpass", cutoff: 3200, track: 0.4 },
            steep: true,
            attack: 0.4,
            decay: 0.5,
            sustain: 1,
            release: 0.9,
        },
        chorus: wideChorus,
    },
    // The DX7's electric piano as it is.
    epiano: {
        name: "DX7 E. Piano",
        role: "harmony",
        range: [40, 88], // e2 to e6
        instrument: dx7.epiano,
    },
    // A short, round body with a fourth harmonic on top and an inharmonic knock that dies in 40 ms: a mallet or kalimba for ostinatos.
    mallet: {
        name: "FM mallet",
        role: "arp",
        range: [55, 91], // g3 to g6
        instrument: {
            kind: "fm",
            level: 0.3,
            touch: 0.6,
            operators: [
                { ratio: 1, level: 0.75, decay: 0.45, sustain: 0, release: 0.3 },
                { ratio: 3.5, level: 1.2, to: [0], decay: 0.04, sustain: 0, release: 0.05 },
                { ratio: 4, level: 0.15, decay: 0.12, sustain: 0, release: 0.1 },
                { ratio: 1, level: 0.5, to: [0], decay: 0.15, sustain: 0, release: 0.1 },
            ],
        },
    },
    // Two bright pairs that die like a struck string, the second a little detuned: a synth piano.
    synthPiano: {
        name: "Bright synth piano",
        role: "harmony",
        range: [36, 88], // c2 to e6
        instrument: {
            kind: "fm",
            level: 0.26,
            touch: 0.6,
            operators: [
                { ratio: 1, level: 0.55, decay: 1.2, sustain: 0, release: 0.25 },
                { ratio: 1, level: 1.8, to: [0], decay: 0.4, sustain: 0.1, release: 0.25 },
                { ratio: 2, detune: 4, level: 0.35, decay: 0.9, sustain: 0, release: 0.25 },
                { ratio: 3, level: 0.9, to: [2], decay: 0.2, sustain: 0, release: 0.15 },
            ],
        },
    },
    // Sawtooth and sub octave through a resonant lowpass that snaps shut on every note: a pulsing bass for octave eighths.
    pulseBass: {
        name: "Pulsing bass",
        role: "bass",
        range: [28, 60], // e1 to c4
        instrument: {
            kind: "analog",
            level: 0.2,
            saw: 0.8,
            sub: 0.5,
            filter: { type: "lowpass", cutoff: 300, resonance: 6, amount: 2.2, decay: 0.12, sustain: 0.1, track: 0.3 },
            steep: true,
            attack: 0.003,
            decay: 0.2,
            sustain: 0.6,
            release: 0.06,
        },
    },
    // A feedback modulator that snaps shut for the thumb, and a high modulator that dies in 20 ms for the pop: an FM slap bass.
    slapBass: {
        name: "FM slap bass",
        role: "bass",
        range: [28, 60], // e1 to c4
        instrument: {
            kind: "fm",
            level: 0.32,
            touch: 0.7,
            operators: [
                { ratio: 1, level: 0.7, decay: 0.5, sustain: 0.35, release: 0.06 },
                { ratio: 1, level: 2.8, to: [0], feedback: 0.6, decay: 0.07, sustain: 0.15, release: 0.06 },
                { ratio: 2, level: 0.25, decay: 0.15, sustain: 0, release: 0.06 },
                { ratio: 5, level: 1.5, to: [2], decay: 0.02, sustain: 0, release: 0.03 },
            ],
        },
    },
    // Two detuned sawtooths, a resonant filter that follows the pitch and a little drive, gliding between legato notes: a lead that bends like a guitar.
    bendLead: {
        name: "Bending saw lead",
        role: "lead",
        range: [52, 88], // e3 to e6
        instrument: {
            kind: "analog",
            level: 0.12,
            saw: 1,
            detune: 5,
            filter: { type: "lowpass", cutoff: 1800, resonance: 5, amount: 1.2, decay: 0.4, sustain: 0.5, track: 0.7 },
            drive: 0.3,
            attack: 0.008,
            decay: 0.5,
            sustain: 0.9,
            release: 0.15,
        },
        glide: 0.09,
    },
    // A square wave rounded off and eased in: a soft lead for verses.
    squareLead: {
        name: "Soft square lead",
        role: "lead",
        range: [55, 84], // g3 to c6
        instrument: {
            kind: "analog",
            level: 0.11,
            pulse: 1,
            filter: { type: "lowpass", cutoff: 1600, resonance: 1, track: 0.5 },
            attack: 0.03,
            decay: 0.4,
            sustain: 0.85,
            release: 0.2,
        },
    },
} satisfies Readonly<Record<string, EightiesVoice>>;

/** The pieces of a drum machine. */
export type KitPiece = "kick" | "snare" | "clap" | "closedHat" | "openHat" | "lowTom" | "midTom" | "highTom" | "cowbell" | "rimshot" | "shaker" | "crash";

/** A drum machine: each piece's instrument and the role it plays. */
export type Kit = Readonly<Record<KitPiece, { role: Role; instrument: Instrument }>>;

// A tom: a sine falling `semitones` into its fixed note, with a low modulator for the skin.
const tom = (note: number, semitones: number, decay: number, level: number): Instrument => ({
    kind: "fm",
    level,
    note,
    sweep: { semitones, seconds: 0.12 },
    operators: [
        { ratio: 1, level: 1, decay, sustain: 0, release: 0.1 },
        { ratio: 1, level: 0.6, to: [0], decay: 0.03, sustain: 0, release: 0.03 },
    ],
});

/** A LinnDrum-style kit: a punchy kick, a bright snare and clap, crisp hats, deep toms, the little percussion and a crash. */
export const linnDrum: Kit = {
    kick: {
        role: "kick",
        instrument: {
            kind: "fm",
            level: 0.6,
            note: 36,
            sweep: { semitones: 12, seconds: 0.04 },
            operators: [
                { ratio: 1, level: 1, decay: 0.2, sustain: 0, release: 0.08 },
                { ratio: 1, level: 1.2, to: [0], decay: 0.015, sustain: 0, release: 0.02 },
            ],
        },
    },
    snare: {
        role: "snare",
        instrument: { kind: "sid", level: 0.32, wave: "noise", note: 80, sweep: { semitones: 12, seconds: 0.03 }, filter: { type: "bandpass", cutoff: 1800, resonance: 0.9 }, attack: 0.001, decay: 0.1, sustain: 0, release: 0.05 },
    },
    clap: {
        role: "snare",
        instrument: { kind: "sid", level: 0.28, wave: "noise", note: 84, filter: { type: "bandpass", cutoff: 1200, resonance: 1.2 }, attack: 0.008, decay: 0.08, sustain: 0, release: 0.05 },
    },
    closedHat: { role: "hat", instrument: { kind: "hit", level: 0.16, filter: "highpass", frequency: 8000, q: 0.7, decay: 0.02 } },
    openHat: { role: "hat", instrument: { kind: "hit", level: 0.12, filter: "highpass", frequency: 7500, q: 0.7, decay: 0.18 } },
    lowTom: { role: "perc", instrument: tom(43, 7, 0.3, 0.5) },
    midTom: { role: "perc", instrument: tom(48, 7, 0.27, 0.48) },
    highTom: { role: "perc", instrument: tom(53, 7, 0.24, 0.45) },
    // Two square-ish partials a fifth and a bit apart, as the analog cowbells had.
    cowbell: {
        role: "perc",
        instrument: {
            kind: "fm",
            level: 0.18,
            note: 73,
            operators: [
                { ratio: 1, level: 0.6, feedback: 0.8, decay: 0.09, sustain: 0, release: 0.05 },
                { ratio: 1.48, level: 0.4, feedback: 0.8, decay: 0.07, sustain: 0, release: 0.05 },
            ],
        },
    },
    rimshot: {
        role: "snare",
        instrument: {
            kind: "fm",
            level: 0.25,
            note: 79,
            operators: [
                { ratio: 1, level: 1, decay: 0.025, sustain: 0, release: 0.02 },
                { ratio: 3.3, level: 2, to: [0], decay: 0.01, sustain: 0, release: 0.01 },
            ],
        },
    },
    shaker: { role: "perc", instrument: { kind: "hit", level: 0.1, filter: "highpass", frequency: 5000, q: 0.7, attack: 0.01, decay: 0.04 } },
    // A long wash of bright noise for a section's downbeat.
    crash: { role: "hat", instrument: { kind: "hit", level: 0.13, filter: "highpass", frequency: 5000, q: 0.5, attack: 0.002, decay: 0.5 } },
};

/** A CR-78-style kit: a soft round kick, a short snare, thin metallic hats, bongo-like toms, a high cowbell, a rimshot and a short cymbal. */
export const cr78: Kit = {
    kick: {
        role: "kick",
        instrument: {
            kind: "fm",
            level: 0.55,
            note: 35,
            sweep: { semitones: 5, seconds: 0.02 },
            operators: [
                { ratio: 1, level: 1, decay: 0.15, sustain: 0, release: 0.06 },
                { ratio: 1, level: 0.3, to: [0], decay: 0.01, sustain: 0, release: 0.01 },
            ],
        },
    },
    snare: {
        role: "snare",
        instrument: { kind: "sid", level: 0.28, wave: "noise", note: 76, filter: { type: "bandpass", cutoff: 1400, resonance: 1.5 }, attack: 0.001, decay: 0.07, sustain: 0, release: 0.04 },
    },
    clap: {
        role: "snare",
        instrument: { kind: "sid", level: 0.24, wave: "noise", note: 80, filter: { type: "bandpass", cutoff: 1000, resonance: 1.5 }, attack: 0.01, decay: 0.06, sustain: 0, release: 0.04 },
    },
    closedHat: { role: "hat", instrument: { kind: "hit", level: 0.12, filter: "highpass", frequency: 9000, q: 1.5, decay: 0.015 } },
    openHat: { role: "hat", instrument: { kind: "hit", level: 0.09, filter: "highpass", frequency: 8500, q: 1.5, decay: 0.12 } },
    lowTom: { role: "perc", instrument: tom(52, 3, 0.15, 0.4) },
    midTom: { role: "perc", instrument: tom(57, 3, 0.13, 0.38) },
    highTom: { role: "perc", instrument: tom(62, 3, 0.11, 0.36) },
    cowbell: {
        role: "perc",
        instrument: {
            kind: "fm",
            level: 0.15,
            note: 77,
            operators: [
                { ratio: 1, level: 0.6, feedback: 0.6, decay: 0.06, sustain: 0, release: 0.04 },
                { ratio: 1.48, level: 0.4, feedback: 0.6, decay: 0.05, sustain: 0, release: 0.04 },
            ],
        },
    },
    rimshot: {
        role: "snare",
        instrument: {
            kind: "fm",
            level: 0.22,
            note: 81,
            operators: [
                { ratio: 1, level: 1, decay: 0.018, sustain: 0, release: 0.015 },
                { ratio: 3.3, level: 1.6, to: [0], decay: 0.008, sustain: 0, release: 0.01 },
            ],
        },
    },
    shaker: { role: "perc", instrument: { kind: "hit", level: 0.08, filter: "highpass", frequency: 6000, q: 0.7, attack: 0.008, decay: 0.03 } },
    crash: { role: "hat", instrument: { kind: "hit", level: 0.1, filter: "highpass", frequency: 6500, q: 1, attack: 0.002, decay: 0.3 } },
};

/**
 * A soft cross-stick, first for the night drive's CR-78 verses: the kit's rimshot rings at a pitch
 * with an inharmonic modulator, which on 2 and 4 through a whole song reads as a cowbell, so this is
 * a woody click a little lower and quieter, its modulator on the harmonic and dying in a few milliseconds.
 */
export const crossStick: Instrument = {
    kind: "fm",
    level: 0.13,
    note: 74,
    operators: [
        { ratio: 1, level: 1, decay: 0.022, sustain: 0, release: 0.015 },
        { ratio: 1, level: 0.9, to: [0], decay: 0.006, sustain: 0, release: 0.006 },
    ],
};

/** The gated tom fill: one bar of sixteenths falling from the high tom to the low, under a kick on the one, for tracks that send the toms to the gated reverb. */
export const gatedTomFill: Readonly<Partial<Record<KitPiece, string>>> = {
    kick: "9...............",
    highTom: "9.8.8.7.........",
    midTom: "........9.8.8...",
    lowTom: "..............99",
};

/** How much a kit's toms send to the gated reverb. */
export const tomGatedSend = 0.6;
