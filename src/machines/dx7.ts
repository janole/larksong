// The Yamaha DX7's voices: six-operator FM. Operators are listed carriers first; a modulator names
// the operators it drives. After the famous factory sounds, written from their wiring, not copied.

import type { Machine } from "../machine.ts";
import type { Instrument } from "../score.ts";

/** The DX7's voices by name. */
export const dx7 = {
    // Three pairs, after E.PIANO 1: a body, a detuned tine with a fast metallic knock, and a third pair with feedback.
    epiano: {
        kind: "fm",
        level: 0.3,
        touch: 0.6,
        operators: [
            { ratio: 1, level: 0.5, decay: 1.4, sustain: 0, release: 0.3 },
            { ratio: 1, level: 1.1, to: [0], decay: 0.9, sustain: 0.15, release: 0.3 },
            { ratio: 1, detune: 7, level: 0.3, decay: 1.1, sustain: 0, release: 0.3 },
            { ratio: 14, level: 0.25, to: [2], decay: 0.08, sustain: 0, release: 0.1 },
            { ratio: 1, detune: -7, level: 0.2, decay: 1.2, sustain: 0, release: 0.3 },
            { ratio: 1, level: 0.6, to: [4], feedback: 0.5, decay: 0.6, sustain: 0.1, release: 0.3 },
        ],
    },
    // Two harmonic pairs that hold: a reedy body whose brightness settles after the front, and a soft octave on top for the glass. No inharmonic partials, so a melody stays a melody.
    lead: {
        kind: "fm",
        level: 0.2,
        touch: 0.5,
        operators: [
            { ratio: 1, level: 0.75, attack: 0.008, decay: 0.6, sustain: 0.8, release: 0.15 },
            { ratio: 1, level: 1.3, to: [0], attack: 0.005, decay: 0.25, sustain: 0.45, release: 0.15 },
            { ratio: 2, level: 0.25, attack: 0.008, decay: 0.5, sustain: 0.6, release: 0.15 },
            { ratio: 1, level: 0.6, to: [2], decay: 0.15, sustain: 0.3, release: 0.15 },
        ],
    },
    // Two pairs with inharmonic modulators that die slowly: a tubular bell.
    bells: {
        kind: "fm",
        level: 0.3,
        operators: [
            { ratio: 1, level: 0.6, decay: 2.5, sustain: 0, release: 1.2 },
            { ratio: 3.5, level: 1.6, to: [0], decay: 1.6, sustain: 0, release: 1 },
            { ratio: 2, level: 0.4, decay: 1.8, sustain: 0, release: 1 },
            { ratio: 5.19, level: 1, to: [2], decay: 0.9, sustain: 0, release: 0.8 },
        ],
    },
    // Modulators that swell in behind the carriers, so each note brightens as it starts.
    brass: {
        kind: "fm",
        level: 0.28,
        touch: 0.5,
        operators: [
            { ratio: 1, level: 0.6, attack: 0.05, decay: 0.4, sustain: 0.8, release: 0.15 },
            { ratio: 1, level: 2.2, to: [0], feedback: 0.4, attack: 0.08, decay: 0.3, sustain: 0.6, release: 0.15 },
            { ratio: 1, detune: 6, level: 0.4, attack: 0.05, decay: 0.4, sustain: 0.8, release: 0.15 },
            { ratio: 1, level: 1.6, to: [2], attack: 0.1, decay: 0.3, sustain: 0.55, release: 0.15 },
        ],
    },
    // A plucky bass: a bright front from a feedback modulator, and a click from a third harmonic.
    bass: {
        kind: "fm",
        level: 0.35,
        touch: 0.5,
        operators: [
            { ratio: 1, level: 0.7, decay: 0.6, sustain: 0.4, release: 0.08 },
            { ratio: 1, level: 2.4, to: [0], feedback: 0.7, decay: 0.18, sustain: 0.25, release: 0.08 },
            { ratio: 1, level: 0.3, decay: 0.3, sustain: 0.5, release: 0.08 },
            { ratio: 3, level: 0.8, to: [2], decay: 0.05, sustain: 0, release: 0.05 },
        ],
    },
} satisfies Readonly<Record<string, Instrument>>;

// The electric piano for figures: the tine's metallic knock and the feedback pair's edge turned well down, so a repeated ostinato (a root and its fifth on the eighths) stops ringing like a cowbell.
const figurePiano: Instrument = {
    ...dx7.epiano,
    operators: dx7.epiano.operators.map((operator, index) => index === 3 ? { ...operator, level: 0.08 } : index === 5 ? { ...operator, feedback: 0.2 } : operator),
};

/** The DX7 as a machine: a glassy FM lead on the tune, the electric piano on chords and, softened, on figures, brass for pads and the plucky bass; it had no drums, so the tune keeps its own. */
export const dx7Machine: Machine = {
    id: "dx7",
    name: "DX7",
    blurb: "a glassy FM lead on the tune, the electric piano on the chords, brass pads and a plucky FM bass.",
    roomSeconds: 2.2,
    parts: {
        lead: { instrument: dx7.lead },
        harmony: { instrument: dx7.epiano, gain: 0.7 },
        arp: { instrument: figurePiano, gain: 0.45 },
        pad: { instrument: dx7.brass, gain: 0.45 },
        bass: { instrument: dx7.bass, gain: 0.85 },
    },
};
