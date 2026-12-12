import type { WrittenScore } from "../score.ts";
import { cyc, each, seq } from "./bars.ts";

const progression = "D G Em A D G A D Bm F#m G A D Em A D";
const arpeggios = each({
    D: "a3 d4 f#4 d4 a3 d4 f#4 a4",
    G: "g3 b3 d4 b3 g3 b3 d4 g4",
    Em: "g3 b3 e4 b3 g3 b3 e4 g4",
    A: "a3 c#4 e4 c#4 a3 c#4 e4 a4",
    Bm: "b3 d4 f#4 d4 b3 d4 f#4 b4",
    "F#m": "a3 c#4 f#4 c#4 a3 c#4 f#4 a4",
}, notes => cyc(notes, 16, 1));
const bass = each({ D: "d2 a2", G: "g2 d3", Em: "e2 b2", A: "a2 e3", Bm: "b2 f#3", "F#m": "f#2 c#3" }, notes =>
{
    const [root = "", fifth = ""] = notes.split(" ");
    return `${root}:4 ${fifth}:2 ${root}:2 ${fifth}:4 ${root}:2 ${fifth}:2`;
});

/** An overworld march in D major at 144 BPM with a dotted pulse fanfare. */
export const kitesAloft: WrittenScore = {
    id: "kites-aloft",
    name: "Kites Aloft",
    style: "chiptune",
    key: "D major",
    tempo: 144,
    meter: "4/4",
    blurb: "A double call on the pulse wave and the kites are up. The bass marches in fifths while the tune catches a second gust over the hill.",
    bars: 16,
    stepsPerBar: 16,
    stepSeconds: 60 / 144 / 4,
    roomSeconds: 1.2,
    echo: { steps: 3, feedback: 0.3 },
    tracks: [
        {
            name: "lead", role: "lead", instrument: { kind: "pulse", duty: 0.25, level: 0.26, vibrato: 10 }, echo: 0.22, room: 0.06, gate: 0.85,
            line: [
                "d5:3 d5 f#5:2 e5:2 d5:2 a5:4 g5:2",
                "g5:3 f#5 g5:2 a5:2 b5:4 a5:2 g5:2",
                "e5:3 e5 g5:2 f#5:2 e5:4 d5:2 e5:2",
                "e5:6 c#5:2 a4:6 _:2",

                "d5:3 d5 f#5:2 e5:2 d5:2 a5:4 g5:2",
                "g5:3 f#5 g5:2 a5:2 b5:4 d6:2 b5:2",
                "a5:4 g5:2 f#5:2 e5:4 c#5:4",
                "d5:8 _:4 a5:2 b5:2",

                "d6:6 c#6:2 b5:4 a5:2 b5:2",
                "c#6:6 b5:2 a5:4 g5:2 a5:2",
                "b5:4 a5:2 b5:2 d6:4 c#6:2 d6:2",
                "e6:6 d6:2 c#6:4 a5:2 _:2",

                "d6:3 d6 c#6:2 b5:2 a5:2 f#5:4 g5:2",
                "g5:3 g5 b5:2 a5:2 g5:4 f#5:2 e5:2",
                "e5:3 f#5 g5:2 f#5:2 e5:4 c#5:4",
                "d5:12 _:4",
            ].join("|"),
        },
        { name: "arp", role: "arp", instrument: { kind: "pulse", duty: 0.125, level: 0.09 }, pan: 0.35, echo: 0.15, gate: 0.7, line: seq(progression, arpeggios) },
        { name: "bass", role: "bass", instrument: { kind: "triangle", level: 0.12 }, gate: 0.8, line: seq(progression, bass) },
        { name: "kick", role: "kick", instrument: { kind: "thump", level: 0.34, from: 160, to: 50, decay: 0.04, wave: "triangle" }, drum: ["9.....5.8.......", "9.......8.....5."] },
        { name: "snare", role: "snare", instrument: { kind: "hit", level: 0.28, filter: "bandpass", frequency: 2200, q: 0.5, decay: 0.035 }, drum: ["....8.......8...", "....8.......8...", "....8.......8...", "....8.....5.8.56"] },
        { name: "hat", role: "hat", instrument: { kind: "hit", level: 0.08, frequency: 8000, decay: 0.012 }, pan: -0.2, drum: ["6.3.5.3.6.3.5.34"] },
    ],
};
