import type { WrittenScore } from "../score.ts";
import { cyc, each, seq } from "./bars.ts";

const progression = "Dm C Dm Am Dm C G Dm F C Dm Am F G Am Dm";
const lute = each({ Dm: "d3 a3 d4 f4 d4 a3", C: "c3 g3 c4 e4 c4 g3", Am: "a2 e3 a3 c4 a3 e3", G: "g2 d3 g3 b3 g3 d3", F: "f2 c3 f3 a3 f3 c3" }, notes => cyc(notes, 6, 2));
const drone = { Dm: "[d2 a2]:12", C: "[c2 g2]:12", Am: "[a2 e3]:12", G: "[g2 d3]:12", F: "[f2 c3]:12" };

/** Medieval folk in D dorian, 6/8 at 72 BPM (twelve sixteenths a bar): flute, lute, drone, frame drum and tambourine. */
export const overTheLogBridge: WrittenScore = {
    id: "over-the-log-bridge",
    name: "Over the Log Bridge",
    style: "medieval folk",
    key: "D dorian",
    tempo: 72,
    meter: "6/8",
    blurb: "A lilting jig feel: plucked lute, a wooden flute carrying the tune, a drone underneath, frame drum and tambourine. Leans into the castle, the aqueduct ruins and the walled town.",
    bars: 16,
    stepsPerBar: 12,
    stepSeconds: 60 / 72 / 6,
    roomSeconds: 2,
    echo: { steps: 3, feedback: 0.3 },
    tracks: [
        {
            name: "flute", role: "lead", instrument: { kind: "flute", level: 0.2 }, room: 0.35, pan: 0.1, gate: 0.92,
            line: [
                "d5:4 e5:2 f5:4 a5:2", "g5:6 e5:4 c5:2", "d5:4 f5:2 a5:4 g5:2", "e5:8 _:2 a4:2",
                "d5:4 e5:2 f5:4 a5:2", "c6:6 g5:4 e5:2", "d5:2 g5:2 b5:2 a5:4 g5:2", "f5:2 e5:2 d5:8",
                "a5:4 c6:2 a5:4 f5:2", "g5:4 e5:2 g5:6", "f5:4 a5:2 d6:4 c6:2", "a5:6 e5:6",
                "a5:4 c6:2 a5:4 f5:2", "b5:4 d6:2 b5:4 g5:2", "a5:2 g5:2 e5:2 c5:2 e5:2 g5:2", "d5:10 _:2",
            ].join("|"),
        },
        { name: "lute", role: "harmony", instrument: { kind: "pluck", level: 0.26, bright: 0.55, ring: 1.3 }, room: 0.18, pan: -0.25, line: seq(progression, lute) },
        { name: "drone", role: "pad", instrument: { kind: "pad", level: 0.035, cutoff: 600, attack: 0.3 }, room: 0.2, gate: 1, line: seq(progression, drone) },
        { name: "frame drum", role: "kick", instrument: { kind: "thump", level: 0.22, from: 110, to: 62, decay: 0.09, skin: 0.5 }, room: 0.12, drum: ["9.....6..4..", "9.....6.....", "9.....6..4..", "9.....6.4.5."] },
        { name: "tambourine", role: "perc", instrument: { kind: "hit", level: 0.08, frequency: 6000, decay: 0.03, attack: 0.004 }, pan: 0.3, room: 0.1, drum: ["..5.5...5.5."] },
    ],
};
