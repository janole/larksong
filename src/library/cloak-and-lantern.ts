import type { WrittenScore } from "../score.ts";
import { cyc, each, seq } from "./bars.ts";

const progression = "Am F C G Am F G E F G Em Am Dm G C E";
const arpeggios = each({ Am: "a3 c4 e4 a4 e4 c4", F: "f3 a3 c4 f4 c4 a3", C: "g3 c4 e4 g4 e4 c4", G: "g3 b3 d4 g4 d4 b3", E: "g#3 b3 e4 g#4 e4 b3", Em: "g3 b3 e4 g4 e4 b3", Dm: "f3 a3 d4 f4 d4 a3" }, notes => cyc(notes, 16, 1));
const bass = each({ Am: "a2 a3", F: "f2 f3", C: "c3 c4", G: "g2 g3", E: "e2 e3", Em: "e2 e3", Dm: "d3 d4" }, notes =>
{
    const [low = "", high = ""] = notes.split(" ");
    return cyc(`${low} ${low} ${high} ${low} ${low} ${high} ${low} ${high}`, 8, 2);
});

/** Chiptune in A minor at 126 BPM: two pulse waves, a triangle bass and noise drums. */
export const cloakAndLantern: WrittenScore = {
    id: "cloak-and-lantern",
    name: "Cloak & Lantern",
    style: "chiptune",
    key: "A minor",
    tempo: 126,
    meter: "4/4",
    blurb: "The classic platformer sound: two pulse waves, a triangle bass and noise drums, as on an 8-bit console. Brisk and adventurous; the most \"video game\" of the six.",
    bars: 16,
    stepsPerBar: 16,
    stepSeconds: 60 / 126 / 4,
    roomSeconds: 1.2,
    echo: { steps: 3, feedback: 0.3 },
    tracks: [
        {
            name: "lead", role: "lead", instrument: { kind: "pulse", duty: 0.25, level: 0.26, vibrato: 10 }, echo: 0.22, room: 0.06, gate: 0.85,
            line: [
                "a4:2 c5:2 e5:2 a5:4 g5:2 e5:2 _:2", "f5:2 e5:2 c5:2 a4:4 c5:2 d5:2 _:2", "e5:3 d5:1 c5:2 g4:4 c5:2 e5:2 g5:2", "d5:6 b4:2 d5:2 g5:2 f5:2 d5:2",
                "a4:2 c5:2 e5:2 a5:4 b5:2 c6:2 _:2", "a5:2 f5:2 c5:2 f5:4 a5:2 g5:2 f5:2", "g5:3 f5:1 d5:2 b4:2 d5:2 g5:2 b5:4", "g#5:6 e5:2 b4:2 e5:2 g#5:2 b5:2",
                "c6:4 a5:2 f5:2 a5:4 c6:2 a5:2", "b5:4 g5:2 d5:2 g5:4 b5:2 d6:2", "e6:3 d6:1 b5:2 g5:2 e5:4 g5:2 b5:2", "a5:6 e5:2 a5:2 c6:2 e6:4",
                "d6:2 a5:2 f5:2 d5:2 f5:2 a5:2 d6:2 f6:2", "d6:2 b5:2 g5:2 d5:2 g5:2 b5:2 d6:4", "e6:4 c6:2 g5:2 c6:2 e6:2 g6:4", "e6:2 b5:2 g#5:2 e5:2 g#5:2 b5:2 e6:2 _:2",
            ].join("|"),
        },
        { name: "arp", role: "arp", instrument: { kind: "pulse", duty: 0.125, level: 0.09 }, pan: 0.35, echo: 0.15, gate: 0.7, line: seq(progression, arpeggios) },
        { name: "bass", role: "bass", instrument: { kind: "triangle", level: 0.12 }, gate: 0.8, line: seq(progression, bass) },
        { name: "kick", role: "kick", instrument: { kind: "thump", level: 0.34, from: 160, to: 50, decay: 0.04, wave: "triangle" }, drum: ["9.......9.5....."] },
        { name: "snare", role: "snare", instrument: { kind: "hit", level: 0.28, filter: "bandpass", frequency: 2200, q: 0.5, decay: 0.035 }, drum: ["....9.......9...", "....9.......9...", "....9.......9...", "....9.......9.69"] },
        { name: "hat", role: "hat", instrument: { kind: "hit", level: 0.08, frequency: 8000, decay: 0.012 }, pan: -0.2, drum: ["6.3.6.3.6.3.6.3."] },
    ],
};
