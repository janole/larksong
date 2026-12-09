// The Recital: the Parlour with recordings where the sample pack has them (sampled.ts), a marimba
// lead, grand piano chords and harp figures; the choir and the upright bass stay modelled. The
// recorded vibraphone stops at f6, below where the library's leads go, so it isn't the lead here.
// Without the pack, each recorded voice plays its modelled one.

import type { Machine } from "../machine.ts";
import { modelled } from "../modelled.ts";
import { sampled } from "../sampled.ts";

/** The Recital: recorded acoustic instruments from the optional sample pack where it has them. */
export const recitalMachine: Machine = {
    id: "recital",
    name: "Recital",
    blurb: "recorded acoustic instruments from the optional sample pack: a marimba lead, a grand piano for the chords and a harp for the figures, with the Parlour's choir and upright bass. Without the pack it plays the Parlour's modelled voices.",
    roomSeconds: 1.8,
    parts: {
        lead: { instrument: sampled.marimba.instrument },
        harmony: { instrument: sampled.piano.instrument, gain: 0.8 },
        arp: { instrument: sampled.harp.instrument, gain: 0.8 },
        pad: { instrument: modelled.choirAh.instrument, gain: 0.7 },
        bass: { instrument: modelled.upright.instrument },
    },
};
