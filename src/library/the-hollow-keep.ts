import type { WrittenScore } from "../score.ts";
import { cyc, each, seq } from "./bars.ts";

const progression = "Em C Am B Em C Am B C D Em G Am C B Em";
const arpeggios = each({ Em: "b3 g3 e4 g3", C: "c4 g3 e4 g3", Am: "c4 a3 e4 a3", B: "b3 f#3 d#4 f#3", D: "d4 a3 f#4 a3", G: "d4 g3 b3 g3" },
    notes => `_:2 ${notes} _:4 ${notes} ${cyc(notes, 2, 1)}`);
const bass = each({ Em: "e2 b2", C: "c2 g2", Am: "a2 e3", B: "b2 f#2", D: "d2 a2", G: "g2 d3" }, notes =>
{
    const [root = "", fifth = ""] = notes.split(" ");
    return `${root}:4 _:2 ${root}:4 _:2 ${fifth}:4`;
});

/** An E minor dungeon crawl at 112 BPM over a 3 + 3 + 2 tread. */
export const theHollowKeep: WrittenScore = {
    id: "the-hollow-keep",
    name: "The Hollow Keep",
    style: "chiptune",
    key: "E minor",
    tempo: 112,
    meter: "4/4",
    blurb: "Three knocks from the other side of a locked door. A thin pulse answers in the gaps, then the whole staircase starts to climb.",
    bars: 16,
    stepsPerBar: 16,
    stepSeconds: 60 / 112 / 4,
    roomSeconds: 1.5,
    echo: { steps: 4, feedback: 0.3 },
    tracks: [
        {
            name: "lead", role: "lead", instrument: { kind: "pulse", duty: 0.25, level: 0.26, vibrato: 10 }, echo: 0.22, room: 0.06, gate: 0.79,
            line: [
                "b4:2 b4:2 b4:2 _:2 e5:4 d5:2 b4:2",
                "c5:6 _:2 g4:4 a4:2 b4:2",
                "c5:2 c5:2 c5:2 _:2 e5:4 d5:2 c5:2",
                "b4:6 a4:2 f#4:4 _:4",

                "b4:2 b4:2 b4:2 _:2 e5:4 f#5:2 g5:2",
                "g5:6 e5:2 c5:4 b4:2 c5:2",
                "e5:4 d5:2 c5:2 a4:4 b4:2 c5:2",
                "b4:4 a4:2 b4:2 d#5:6 _:2",

                "e5:6 d5:2 e5:2 f#5:2 g5:4",
                "f#5:6 e5:2 f#5:2 g5:2 a5:4",
                "g5:6 f#5:2 g5:2 a5:2 b5:4",
                "b5:4 a5:2 b5:2 d6:4 c6:2 b5:2",

                "a5:2 a5:2 a5:2 _:2 e5:4 f#5:2 g5:2",
                "g5:4 e5:2 d5:2 c5:4 b4:2 c5:2",
                "b4:2 b4:2 b4:2 _:2 b4:2 c#5:2 d#5:4",
                "e5:10 _:6",
            ].join("|"),
        },
        { name: "arp", role: "arp", instrument: { kind: "pulse", duty: 0.125, level: 0.09 }, pan: 0.35, echo: 0.15, gate: 0.7, line: seq(progression, arpeggios) },
        { name: "bass", role: "bass", instrument: { kind: "triangle", level: 0.12 }, gate: 0.9, line: seq(progression, bass) },
        { name: "kick", role: "kick", instrument: { kind: "thump", level: 0.34, from: 160, to: 50, decay: 0.04, wave: "triangle" }, drum: ["9.....8.....6..."] },
        { name: "snare", role: "snare", instrument: { kind: "hit", level: 0.28, filter: "bandpass", frequency: 2200, q: 0.5, decay: 0.035 }, drum: ["........8.......", "........8.....4.", "........8.......", "........8...5.6."] },
        { name: "hat", role: "hat", instrument: { kind: "hit", level: 0.08, frequency: 8000, decay: 0.012 }, pan: -0.2, drum: ["5..3..5...3.5...", "5..3..5...3.5.33"] },
    ],
};
