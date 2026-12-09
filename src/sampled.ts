// The sampled acoustic voices: recordings from the optional sample pack (samples.ts), each with the
// modelled voice of the same instrument as its fallback, so a page without the pack still plays
// every tune. Each declares the role it is made for and the range it plays well, inside its pack's
// and its fallback's, and has an audition.

import type { ModelledVoice } from "./modelled.ts";
import { modelled } from "./modelled.ts";

/** The sampled voices by name. */
export const sampled = {
    piano: {
        name: "Grand piano · recorded",
        role: "harmony",
        range: [28, 96], // e1 to c7, as the modelled piano
        // The damper falls at the note's end, as on the modelled piano without its pedal.
        instrument: { kind: "sampled", level: 0.4, pack: "piano", fallback: modelled.piano.instrument, damp: true, release: 0.2 },
    },
    harp: {
        name: "Harp · recorded",
        role: "arp",
        range: [36, 93], // c2 to a6
        instrument: { kind: "sampled", level: 0.4, pack: "harp", fallback: modelled.harp.instrument },
    },
    marimba: {
        name: "Marimba · recorded",
        role: "arp",
        range: [45, 96], // a2 to c7
        instrument: { kind: "sampled", level: 0.35, pack: "marimba", fallback: modelled.marimba.instrument },
    },
    vibraphone: {
        name: "Vibraphone · recorded",
        role: "lead",
        range: [53, 89], // f3 to f6
        instrument: { kind: "sampled", level: 0.3, pack: "vibraphone", fallback: modelled.vibraphone.instrument },
    },
    kalimba: {
        name: "Kalimba · recorded",
        role: "arp",
        range: [55, 88], // g3 to e6
        instrument: { kind: "sampled", level: 0.35, pack: "kalimba", fallback: modelled.kalimba.instrument },
    },
} as const satisfies Readonly<Record<string, ModelledVoice>>;
