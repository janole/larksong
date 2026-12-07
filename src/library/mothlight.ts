import type { Overtone, WrittenScore } from "../score.ts";
import { cyc, each, seq } from "./bars.ts";

const progression = "Em C G D Em C D Bm Am D G Em C D Em Em";
const low = each({ Em: "e3 b3 e4 g4 e4 b3", C: "c3 g3 c4 e4 c4 g3", G: "g3 b3 d4 g4 d4 b3", D: "d3 a3 d4 f#4 d4 a3", Bm: "b2 f#3 b3 d4 b3 f#3", Am: "a2 e3 a3 c4 a3 e3" }, notes => cyc(notes, 6, 2));
const pad = { Em: "[e3 g3 b3]:12", C: "[e3 g3 c4]:12", G: "[d3 g3 b3]:12", D: "[d3 f#3 a3]:12", Bm: "[d3 f#3 b3]:12", Am: "[e3 a3 c4]:12" };
const bass = { Em: "e2:12", C: "c2:12", G: "g2:12", D: "d2:12", Bm: "b2:12", Am: "a2:12" };
const comb: readonly Overtone[] = [[1, 1, 0.38], [2, 0.3, 0.16], [5.43, 0.16, 0.04]];

/** A music-box waltz in E minor, 3/4 at 84 BPM: a music box and its low comb, a soft pad and a round bass. */
export const mothlight: WrittenScore = {
    id: "mothlight",
    name: "Mothlight",
    style: "music-box waltz",
    key: "E minor",
    tempo: 84,
    meter: "3/4",
    blurb: "Quiet and a little wistful: a music box over a soft pad, no drums. Made for dusk and catching moths rather than for running; the calmest candidate.",
    bars: 16,
    stepsPerBar: 12,
    stepSeconds: 60 / 84 / 4,
    roomSeconds: 2.6,
    echo: { steps: 4, feedback: 0.25 },
    tracks: [
        {
            name: "box", role: "lead", instrument: { kind: "struck", level: 0.2, partials: comb }, room: 0.45, echo: 0.12, pan: 0.15,
            line: [
                "b5:4 e6:4 d6:4", "c6:8 g5:4", "b5:4 d6:4 b5:4", "a5:8 f#5:4",
                "g5:4 b5:4 e6:4", "g6:8 e6:4", "f#6:4 d6:4 a5:4", "b5:12",
                "c6:4 e6:4 c6:4", "d6:4 f#6:4 d6:4", "b5:8 d6:4", "e6:8 b5:4",
                "c6:4 e6:4 g6:4", "f#6:8 d6:4", "e6:12", "_:4 e5:4 g5:4",
            ].join("|"),
        },
        { name: "box low", role: "harmony", instrument: { kind: "struck", level: 0.075, partials: comb }, room: 0.35, pan: -0.2, line: seq(progression, low) },
        { name: "pad", role: "pad", instrument: { kind: "pad", level: 0.035, cutoff: 800, attack: 0.8, release: 0.6 }, room: 0.4, gate: 1, line: seq(progression, pad) },
        { name: "bass", role: "bass", instrument: { kind: "sub", level: 0.07 }, gate: 0.95, line: seq(progression, bass) },
    ],
};
