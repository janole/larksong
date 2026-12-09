// The Parlour: not a synth but a room of modelled acoustic instruments (modelled.ts), so any tune can
// be heard on a vibraphone, a piano, a harp, a choir and an upright bass. Drums stay the tune's own.

import type { Machine } from "../machine.ts";
import { modelled } from "../modelled.ts";

/** The Parlour: every melodic role on a modelled acoustic voice. */
export const parlourMachine: Machine = {
    id: "parlour",
    name: "Parlour",
    blurb: "modelled acoustic instruments, no recordings: a vibraphone lead, a piano for the chords, a harp for the figures, a choir singing \"ah\" for the pads and a plucked upright bass.",
    roomSeconds: 1.8,
    parts: {
        lead: { instrument: modelled.vibraphone.instrument },
        harmony: { instrument: modelled.piano.instrument, gain: 0.8 },
        arp: { instrument: modelled.harp.instrument, gain: 0.8 },
        pad: { instrument: modelled.choirAh.instrument, gain: 0.7 },
        bass: { instrument: modelled.upright.instrument },
    },
};
