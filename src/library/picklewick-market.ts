import type { WrittenScore } from "../score.ts";
import { each, seq } from "./bars.ts";

const progression = "G F C G G F C G Am Dm G C Am Dm F Dm G F C G Am F C G";
const arpeggios = each({
    G: "b3 d4 g4 d4",
    F: "a3 c4 f4 c4",
    C: "g3 c4 e4 c4",
    Am: "a3 c4 e4 c4",
    Dm: "a3 d4 f4 d4",
}, notes => `_:4 ${notes} ${notes}`);
const bass = each({ G: "g2 d3", F: "f2 c3", C: "c3 g2", Am: "a2 e3", Dm: "d3 a2" }, notes =>
{
    const [root = "", fifth = ""] = notes.split(" ");
    return `${root}:4 _:4 ${fifth}:2 _:2`;
});

/** A market waltz in G mixolydian at 150 BPM with two offbeat pulse flourishes. */
export const picklewickMarket: WrittenScore = {
    id: "picklewick-market",
    name: "Picklewick Market",
    style: "chiptune",
    key: "G mixolydian",
    tempo: 150,
    meter: "3/4",
    blurb: "The stalls are opening in Picklewick. A skipping waltz with a little whistle from the fruit seller and a very good imitation from the parrot next door.",
    bars: 24,
    stepsPerBar: 12,
    stepSeconds: 60 / 150 / 4,
    roomSeconds: 1.2,
    echo: { steps: 3, feedback: 0.3 },
    tracks: [
        {
            name: "lead", role: "lead", instrument: { kind: "pulse", duty: 0.5, level: 0.24, vibrato: 7 }, echo: 0.18, room: 0.06, gate: 0.76,
            line: [
                "b4:2 _:2 d5:3 c5 b4:2 a4:2",
                "a4:2 _:2 c5:3 b4 a4:2 g4:2",
                "g4:2 a4:2 c5:2 b4:2 c5:2 e5:2",
                "d5:6 b4:2 d5:2 _:2",

                "b5:2 _:2 d6:3 c6 b5:2 a5:2",
                "a5:2 _:2 c6:3 b5 a5:2 g5:2",
                "e5:2 f5:2 g5:2 a5:2 g5:2 e5:2",
                "g5:8 _:4",

                "e5:4 a5:4 g5:2 e5:2",
                "f5:4 d5:4 e5:2 f5:2",
                "g5:4 b5:4 a5:2 b5:2",
                "c6:6 b5:2 g5:4",

                "a5:4 c6:4 b5:2 c6:2",
                "d6:4 f6:2 e6:2 d6:2 c6:2",
                "c6:4 a5:4 g5:2 f5:2",
                "d5:8 _:4",

                "b4:2 _:2 d5:3 c5 b4:2 a4:2",
                "a4:2 _:2 c5:3 b4 a4:2 g4:2",
                "g4:2 a4:2 c5:2 b4:2 c5:2 e5:2",
                "d5:4 b4:2 d5:2 g5:2 f5:2",

                "a5:2 _:2 c6:3 b5 a5:2 g5:2",
                "f5:2 _:2 a5:3 g5 f5:2 e5:2",
                "e5:2 d5:2 c5:4 b4:2 a4:2",
                "g4:8 _:4",
            ].join("|"),
        },
        { name: "arp", role: "arp", instrument: { kind: "pulse", duty: 0.125, level: 0.09 }, pan: 0.35, echo: 0.15, gate: 0.65, line: seq(progression, arpeggios) },
        { name: "bass", role: "bass", instrument: { kind: "triangle", level: 0.12 }, gate: 0.75, line: seq(progression, bass) },
        { name: "kick", role: "kick", instrument: { kind: "thump", level: 0.34, from: 160, to: 50, decay: 0.04, wave: "triangle" }, drum: ["9...........", "9.......5..."] },
        { name: "snare", role: "snare", instrument: { kind: "hit", level: 0.28, filter: "bandpass", frequency: 2200, q: 0.5, decay: 0.035 }, drum: ["....6...5...", "....6...5...", "....6...5...", "....6...5.46"] },
        { name: "hat", role: "hat", instrument: { kind: "hit", level: 0.08, frequency: 8000, decay: 0.012 }, pan: -0.2, drum: ["..5...4...4."] },
    ],
};
