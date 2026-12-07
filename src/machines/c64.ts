// The Commodore 64's voices: its SID chip's pulse with width sweeps, ring modulation, hard sync,
// the resonant filter, chords as fast arpeggios, and drums from noise and falling pitch.

import type { Machine } from "../machine.ts";
import type { Instrument } from "../score.ts";

/** The C64's voices by name. */
export const c64 = {
    // A pulse whose width sweeps slowly, with a late vibrato.
    lead: { kind: "sid", level: 0.16, wave: "pulse", duty: 0.35, pwm: { depth: 0.2, rate: 0.4 }, vibrato: 18, attack: 0.004, decay: 0.3, sustain: 0.7, release: 0.1 },
    // A narrow pulse through the resonant lowpass, which closes fast on every note.
    bass: {
        kind: "sid",
        level: 0.22,
        wave: "pulse",
        duty: 0.3,
        filter: { type: "lowpass", cutoff: 300, resonance: 8, amount: 2.5, decay: 0.12, sustain: 0, track: 0.3 },
        attack: 0.002,
        decay: 0.25,
        sustain: 0.6,
        release: 0.05,
    },
    // Chords as arpeggios, a new note every other PAL frame.
    arp: { kind: "sid", level: 0.13, wave: "pulse", duty: 0.25, arpeggio: 25, attack: 0.002, decay: 0.4, sustain: 0.6, release: 0.08 },
    // A triangle ring-modulated at an inharmonic ratio: a bell.
    bell: { kind: "sid", level: 0.22, wave: "triangle", ring: 1.41, attack: 0.002, decay: 0.6, sustain: 0, release: 0.4 },
    // A sawtooth hard-synced at 2.7 times the note: a hollow, nasal lead.
    sync: { kind: "sid", level: 0.14, wave: "saw", sync: 2.7, vibrato: 12, attack: 0.005, decay: 0.3, sustain: 0.8, release: 0.1 },
    // A triangle falling two octaves with a click of noise on the front.
    kick: { kind: "sid", level: 0.5, wave: "triangle", note: 36, sweep: { semitones: 24, seconds: 0.06 }, click: 0.008, attack: 0.001, decay: 0.1, sustain: 0, release: 0.05 },
    // Noise falling an octave.
    snare: { kind: "sid", level: 0.3, wave: "noise", note: 84, sweep: { semitones: 12, seconds: 0.05 }, attack: 0.001, decay: 0.08, sustain: 0, release: 0.05 },
    // High, short noise.
    hat: { kind: "sid", level: 0.15, wave: "noise", note: 96, attack: 0.001, decay: 0.02, sustain: 0, release: 0.02 },
} satisfies Readonly<Record<string, Instrument>>;

/** The C64 as a machine: the swept pulse lead, every chord as a fast arpeggio, the filtered bass and the noise drums, played nearly dry. */
export const c64Machine: Machine = {
    id: "c64",
    name: "Commodore 64",
    blurb: "the SID chip: a pulse lead with its width sweeping, every chord as a fast arpeggio, a filtered bass and noise drums, nearly dry.",
    roomSeconds: 0.8,
    wet: 0.3,
    parts: {
        lead: { instrument: c64.lead },
        harmony: { instrument: c64.arp, gain: 0.8 },
        arp: { instrument: c64.arp, gain: 0.75 },
        pad: { instrument: c64.arp, gain: 0.6 },
        bass: { instrument: c64.bass },
        kick: { instrument: c64.kick },
        snare: { instrument: c64.snare },
        hat: { instrument: c64.hat },
        perc: { instrument: c64.hat, gain: 0.8 },
    },
};
