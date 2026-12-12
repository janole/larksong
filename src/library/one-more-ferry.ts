import type { WrittenScore } from "../score.ts";
import { cyc, each, seq } from "./bars.ts";

const progression = "F C Dm Am Bb F Gm C F C Dm Am Bb Gm C F Dm Bb F C Bb Gm C F";
const arpeggios = each({
    F: "a3 c4 f4 a4 f4 c4",
    C: "g3 c4 e4 g4 e4 c4",
    Dm: "a3 d4 f4 a4 f4 d4",
    Am: "a3 c4 e4 a4 e4 c4",
    Bb: "bb3 d4 f4 bb4 f4 d4",
    Gm: "g3 bb3 d4 g4 d4 bb3",
}, notes => cyc(notes, 6, 2));
const bass = each({ F: "f2 c3", C: "c3 g2", Dm: "d3 a2", Am: "a2 e3", Bb: "bb2 f3", Gm: "g2 d3" }, notes =>
{
    const [root = "", fifth = ""] = notes.split(" ");
    return `${root}:6 ${fifth}:4 ${root}:2`;
});

/** A closing theme in F major, 6/8 at 100 BPM, with a rocking triangle bass. */
export const oneMoreFerry: WrittenScore = {
    id: "one-more-ferry",
    name: "One More Ferry",
    style: "chiptune",
    key: "F major",
    tempo: 100,
    meter: "6/8",
    blurb: "The last ferry is halfway across when the lights come on in town. Two long notes over a rocking bass, with the second pulse rippling out behind them.",
    bars: 24,
    stepsPerBar: 12,
    stepSeconds: 60 / 100 / 6,
    roomSeconds: 1.6,
    echo: { steps: 4, feedback: 0.3 },
    tracks: [
        {
            name: "lead", role: "lead", instrument: { kind: "pulse", duty: 0.25, level: 0.25, vibrato: 10 }, echo: 0.25, room: 0.06, gate: 0.93,
            line: [
                "a5:6 f5:4 g5:2",
                "g5:6 e5:4 c5:2",
                "f5:4 e5:2 d5:4 e5:2",
                "e5:10 _:2",

                "d5:4 e5:2 f5:4 g5:2",
                "a5:6 c6:4 a5:2",
                "bb5:4 a5:2 g5:4 f5:2",
                "e5:8 _:2 g5:2",

                "a5:6 f5:4 g5:2",
                "g5:6 e5:4 c5:2",
                "d5:4 e5:2 f5:4 g5:2",
                "a5:10 _:2",

                "bb5:6 f5:4 g5:2",
                "g5:4 a5:2 bb5:4 a5:2",
                "g5:6 e5:6",
                "f5:10 _:2",

                "f5:2 g5:2 a5:2 a5:4 c6:2",
                "bb5:2 a5:2 bb5:2 d6:4 c6:2",
                "c6:2 bb5:2 a5:2 c6:4 d6:2",
                "e6:4 d6:2 c6:4 a5:2",

                "bb5:6 f5:4 g5:2",
                "g5:6 d5:4 e5:2",
                "e5:4 d5:2 c5:2 d5:2 e5:2",
                "f5:10 _:2",
            ].join("|"),
        },
        { name: "arp", role: "arp", instrument: { kind: "pulse", duty: 0.125, level: 0.09 }, pan: 0.35, echo: 0.15, gate: 0.78, line: seq(progression, arpeggios) },
        { name: "bass", role: "bass", instrument: { kind: "triangle", level: 0.12 }, gate: 0.9, line: seq(progression, bass) },
        { name: "kick", role: "kick", instrument: { kind: "thump", level: 0.34, from: 160, to: 50, decay: 0.04, wave: "triangle" }, drum: ["8...........", "8.........4."] },
        { name: "snare", role: "snare", instrument: { kind: "hit", level: 0.28, filter: "bandpass", frequency: 2200, q: 0.5, decay: 0.035 }, drum: ["......6.....", "......6.....", "......6.....", "......6...34"] },
        { name: "hat", role: "hat", instrument: { kind: "hit", level: 0.08, frequency: 8000, decay: 0.012 }, pan: -0.2, drum: ["5...3.4...3.", "5...3.4.3.3."] },
    ],
};
