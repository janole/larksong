import type { WrittenScore } from "../score.ts";
import { cyc, each, seq } from "./bars.ts";

const progression = "G Em C D G Em CD G Em C G D Em C AmD G";
const guitar = each({ G: "g2 d3 g3 b3 d4 b3 g3 b3", Em: "e2 b2 e3 g3 b3 g3 e3 g3", C: "c3 g3 c4 e4 g4 e4 c4 e4", D: "d3 a3 d4 f#4 a4 f#4 d4 f#4", CD: "c3 g3 c4 e4 d3 a3 d4 f#4", AmD: "a2 e3 a3 c4 d3 a3 d4 f#4" }, notes => cyc(notes, 8, 2));
const bass = { G: "g2:6 g2:2 d3:4 g2:4", Em: "e2:6 e2:2 b2:4 e2:4", C: "c3:6 c3:2 g2:4 c3:4", D: "d3:6 d3:2 a2:4 d3:4", CD: "c3:6 c3:2 d3:6 d3:2", AmD: "a2:6 a2:2 d3:6 d3:2" };

/** Cosy guitar and a soft chip lead in G major at 100 BPM, swung: square lead, finger-picked guitar, bass and light drums. */
export const eveningWalk: WrittenScore = {
    id: "evening-walk",
    name: "Evening Walk",
    style: "cosy guitar",
    key: "G major",
    tempo: 100,
    meter: "4/4",
    blurb: "Warm and easy-going, in the vein of farming and cosy games: finger-picked guitar, a round bass, a soft square-wave lead and light brushes. Keeps a little of the current groove, without the jazz.",
    bars: 16,
    stepsPerBar: 16,
    stepSeconds: 60 / 100 / 4,
    swing: 0.56,
    roomSeconds: 1.6,
    echo: { steps: 3, feedback: 0.25 },
    tracks: [
        {
            name: "lead", role: "lead", instrument: { kind: "pulse", duty: 0.5, level: 0.3, vibrato: 8, cutoff: 2200, attack: 0.02, release: 0.05, sustain: 0.8 }, room: 0.3, echo: 0.15, gate: 0.9,
            line: [
                "d5:4 b4:2 d5:2 g5:4 e5:2 d5:2", "e5:6 g5:2 e5:4 b4:4", "c5:2 e5:2 g5:4 e5:2 c5:2 e5:4", "d5:8 _:2 a4:2 b4:2 d5:2",
                "d5:4 b4:2 d5:2 g5:4 a5:2 b5:2", "b5:6 g5:2 e5:4 g5:4", "e5:2 g5:2 c6:4 a5:2 f#5:2 d5:4", "g5:10 _:6",
                "b5:4 g5:2 e5:2 g5:4 b5:4", "c6:6 g5:2 e5:4 g5:4", "d6:4 b5:2 g5:2 d5:4 g5:4", "a5:8 f#5:4 d5:4",
                "e5:2 g5:2 b5:4 e6:4 d6:2 b5:2", "c6:4 e6:4 c6:2 g5:2 e5:4", "a5:2 c6:2 e6:4 d6:2 a5:2 f#5:4", "g5:12 _:4",
            ].join("|"),
        },
        { name: "guitar", role: "harmony", instrument: { kind: "pluck", level: 0.36, bright: 0.6, ring: 1.5 }, room: 0.2, pan: -0.25, line: seq(progression, guitar) },
        { name: "bass", role: "bass", instrument: { kind: "sub", level: 0.1 }, gate: 0.85, line: seq(progression, bass) },
        { name: "kick", role: "kick", instrument: { kind: "thump", level: 0.3, from: 105, to: 46, decay: 0.06 }, drum: ["9.......7.5.....", "9.......7......4"] },
        { name: "brush", role: "snare", instrument: { kind: "hit", level: 0.14, filter: "bandpass", frequency: 2600, q: 0.6, decay: 0.05, attack: 0.006 }, pan: -0.1, room: 0.15, drum: ["....7.......7..."] },
        { name: "shaker", role: "hat", instrument: { kind: "hit", level: 0.06, filter: "bandpass", frequency: 5200, q: 1, decay: 0.025, attack: 0.008 }, pan: 0.3, drum: ["5.2.5.2.5.2.5.2."] },
    ],
};
