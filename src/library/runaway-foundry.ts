import type { WrittenScore } from "../score.ts";
import { cyc, each, seq } from "./bars.ts";

const progression = "Bm G Em F# Bm G A F# G A Bm F# Bm Em F# Bm";
const arpeggios = each({
    Bm: "f#4 b3 d4 b3",
    G: "g4 b3 d4 b3",
    Em: "g4 b3 e4 b3",
    "F#": "f#4 a#3 c#4 a#3",
    A: "e4 a3 c#4 a3",
}, notes => cyc(notes, 16, 1));
const bass = each({ Bm: "b2 f#3", G: "g2 d3", Em: "e2 b2", "F#": "f#2 c#3", A: "a2 e3" }, notes =>
{
    const [root = "", fifth = ""] = notes.split(" ");
    return `${root}:2 ${root} ${root} _:2 ${fifth}:2 ${root}:2 _:2 ${fifth}:2 ${root}:2`;
});
const backbeat = "....9.......9...";
const halfTime = "........9.......";

/** A B minor chase at 158 BPM with a sixteenth-note pedal and a half-time break. */
export const runawayFoundry: WrittenScore = {
    id: "runaway-foundry",
    name: "Runaway Foundry",
    style: "chiptune",
    key: "B minor",
    tempo: 158,
    meter: "4/4",
    blurb: "The conveyor belt has a second speed. A rattling pulse keeps going even when the snare drops to half time and the tune climbs above the machinery.",
    bars: 16,
    stepsPerBar: 16,
    stepSeconds: 60 / 158 / 4,
    roomSeconds: 1.2,
    echo: { steps: 3, feedback: 0.3 },
    tracks: [
        {
            name: "lead", role: "lead", instrument: { kind: "pulse", duty: 0.25, level: 0.26, vibrato: 8 }, echo: 0.16, room: 0.06, gate: 0.81,
            line: [
                "f#5:2 f#5 _ f#5 e5 d5 c#5 b4:4 d5:2 e5:2",
                "g5:2 g5 _ g5 f#5 e5 d5 b4:4 d5:2 b4:2",
                "e5:3 d5 e5:2 f#5:2 g5:2 f#5:2 e5:2 d5:2",
                "c#5:4 a#4:2 b4:2 c#5:6 _:2",

                "b4:2 c#5:2 d5:2 e5:2 f#5:3 g5 f#5:2 d5:2",
                "d5:2 e5:2 f#5:2 g5:2 b5:3 a5 g5:2 f#5:2",
                "e5:2 f#5:2 g5:2 a5:2 c#6:3 b5 a5:2 g5:2",
                "f#5:2 e5:2 c#5:2 b4:2 a#4:4 _:4",

                "b4:6 a4:2 b4:4 d5:4",
                "c#5:6 b4:2 c#5:4 e5:4",
                "d5:6 e5:2 f#5:4 b5:4",
                "a#5:4 c#6:2 e6 d6 c#6:4 a#5:4",

                "b5:2 b5 _ b5 a5 g5 f#5 d5:4 f#5:2 g5:2",
                "g5:2 g5 _ g5 f#5 e5 d5 e5:4 d5:2 b4:2",
                "c#5:3 e5 c#5:2 a#4:2 f#4:2 g#4:2 a#4:4",
                "b4:4 b4:2 _:2 b4:4 _:4",
            ].join("|"),
        },
        { name: "arp", role: "arp", instrument: { kind: "pulse", duty: 0.125, level: 0.09 }, pan: 0.35, echo: 0.15, gate: 0.65, line: seq(progression, arpeggios) },
        { name: "bass", role: "bass", instrument: { kind: "triangle", level: 0.12 }, gate: 0.8, line: seq(progression, bass) },
        { name: "kick", role: "kick", instrument: { kind: "thump", level: 0.34, from: 160, to: 50, decay: 0.04, wave: "triangle" }, drum: ["9..6..8.9.....6.", "9.....8.9..6..8."] },
        { name: "snare", role: "snare", instrument: { kind: "hit", level: 0.28, filter: "bandpass", frequency: 2200, q: 0.5, decay: 0.035 }, drum: [backbeat, backbeat, backbeat, "....9.......9.56", backbeat, backbeat, backbeat, "....9.....6.9.69", halfTime, halfTime, halfTime, "........9...5678", backbeat, backbeat, backbeat, "....9.......6.79"] },
        { name: "hat", role: "hat", instrument: { kind: "hit", level: 0.08, frequency: 8000, decay: 0.012 }, pan: -0.2, drum: ["6.436.436.436.43", "6.436.436.436.56"] },
    ],
};
