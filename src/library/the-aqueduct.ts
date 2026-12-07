import type { WrittenScore } from "../score.ts";
import { cyc, each, seq } from "./bars.ts";

const progression = "Bm G D A Bm G Em F#m G A Bm D G A Bm Bm";
const harp = each({ "Bm": "b2 f#3 b3 d4 f#4 d4 b3 f#3", "G": "g2 d3 g3 b3 d4 b3 g3 d3", "D": "d3 a3 d4 f#4 a4 f#4 d4 a3", "A": "a2 e3 a3 c#4 e4 c#4 a3 e3", "Em": "e2 b2 e3 g3 b3 g3 e3 b2", "F#m": "f#2 c#3 f#3 a3 c#4 a3 f#3 c#3" }, notes => cyc(notes, 8, 2));
const pad = { "Bm": "[d3 f#3 b3]:16", "G": "[d3 g3 b3]:16", "D": "[d3 f#3 a3]:16", "A": "[c#3 e3 a3]:16", "Em": "[e3 g3 b3]:16", "F#m": "[c#3 f#3 a3]:16" };
const bass = { "Bm": "b2:16", "G": "g2:16", "D": "d2:16", "A": "a2:16", "Em": "e2:16", "F#m": "f#2:16" };

/** Ambient in B minor at 76 BPM: a bell, a harp with an echo, a deep pad and a bass. */
export const theAqueduct: WrittenScore = {
    id: "the-aqueduct",
    name: "The Aqueduct",
    style: "ambient",
    key: "B minor",
    tempo: 76,
    meter: "4/4",
    blurb: "Slow and spacious: a harp with an echo, a deep pad and a few bell notes, no drums at all. Mysterious and old, more atmosphere than tune; it stays out of the way.",
    bars: 16,
    stepsPerBar: 16,
    stepSeconds: 60 / 76 / 4,
    roomSeconds: 3,
    echo: { steps: 3, feedback: 0.45 },
    tracks: [
        {
            name: "bell", role: "lead", instrument: { kind: "struck", level: 0.16, partials: [[1, 1, 0.6], [2.76, 0.35, 0.22], [5.4, 0.15, 0.07]] }, room: 0.5, echo: 0.3, pan: 0.2,
            line: [
                "_:4 f#5:6 d5:6", "b5:10 a5:6", "f#5:8 a5:8", "e5:12 _:4",
                "_:4 f#5:6 b5:6", "d6:10 b5:6", "g5:8 e5:8", "f#5:12 _:4",
                "_:4 b5:4 d6:8", "c#6:8 e6:8", "d6:12 b5:4", "a5:12 _:4",
                "_:4 b5:4 g5:8", "a5:8 e5:8", "f#5:16", "_:16",
            ].join("|"),
        },
        { name: "harp", role: "arp", instrument: { kind: "pluck", level: 0.32, bright: 0.7, ring: 2 }, room: 0.35, echo: 0.3, pan: -0.2, line: seq(progression, harp) },
        { name: "pad", role: "pad", instrument: { kind: "pad", level: 0.04, cutoff: 700, attack: 1.2, release: 0.9 }, room: 0.4, gate: 1, line: seq(progression, pad) },
        { name: "bass", role: "bass", instrument: { kind: "sub", level: 0.08 }, gate: 0.97, line: seq(progression, bass) },
    ],
};
