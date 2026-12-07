import type { WrittenScore } from "../score.ts";
import { cyc, each, seq } from "./bars.ts";

const progression = "F CE Dm BbC F CE BbC F Bb FA Gm C Bb FA GmC F";
const bass = each({ F: "f2 c3 f2 c3", CE: "e2 c3 e2 c3", Dm: "d2 a2 d2 a2", BbC: "bb2 bb2 c3 c3", Bb: "bb2 f2 bb2 f2", FA: "a2 c3 a2 c3", Gm: "g2 d3 g2 d3", C: "c3 g2 c3 g2", GmC: "g2 g2 c3 c3" }, notes => cyc(notes, 4, 4));
const F = "[a3 c4 f4]", C = "[g3 c4 e4]", Dm = "[a3 d4 f4]", Bb = "[bb3 d4 f4]", Gm = "[bb3 d4 g4]";
// Chords on the off-beats, the first two on `a` and the last two on `b`.
const off = (a: string, b = a): string => `_:2 ${a}:2 _:2 ${a}:2 _:2 ${b}:2 _:2 ${b}:2`;
const pizzicato = { F: off(F), CE: off(C), Dm: off(Dm), BbC: off(Bb, C), Bb: off(Bb), FA: off(F), Gm: off(Gm), C: off(C), GmC: off(Gm, C) };
const rest = Array.from({ length: 7 }, () => "_:16");

/** A 16-bit town theme in F major at 108 BPM: ocarina, pizzicato strings, plucked bass, harp runs and a tambourine. */
export const walledTown: WrittenScore = {
    id: "walled-town",
    name: "Walled Town",
    style: "16-bit town",
    key: "F major",
    tempo: 108,
    meter: "4/4",
    blurb: "Sunny and bouncy, like a console RPG's village: an ocarina tune over pizzicato strings and a plucked bass, with a tambourine and the odd harp run. The friendliest candidate.",
    bars: 16,
    stepsPerBar: 16,
    stepSeconds: 60 / 108 / 4,
    roomSeconds: 1.6,
    echo: { steps: 3, feedback: 0.3 },
    tracks: [
        {
            name: "ocarina", role: "lead", instrument: { kind: "flute", level: 0.15, harmonics: [1, 0.08, 0.14, 0.02], breath: 0.03, vibrato: 7 }, room: 0.3, gate: 0.9,
            line: [
                "c5:2 f5:2 a5:4 g5:2 f5:2 a5:4", "g5:6 e5:2 c5:4 e5:2 g5:2", "f5:2 a5:2 d6:4 c6:2 a5:2 f5:4", "d5:2 f5:2 bb5:4 g5:2 e5:2 c5:4",
                "c5:2 f5:2 a5:4 g5:2 f5:2 c6:4", "c6:3 bb5:1 g5:4 e5:2 g5:2 c6:4", "d6:4 bb5:2 f5:2 e5:2 g5:2 bb5:2 g5:2", "f5:8 _:4 c5:2 f5:2",
                "d5:2 f5:2 bb5:4 a5:2 bb5:2 d6:4", "c6:6 a5:2 f5:4 a5:4", "bb5:2 a5:2 g5:4 d5:2 g5:2 bb5:4", "g5:2 e5:2 c5:4 e5:2 g5:2 c6:4",
                "d6:4 bb5:2 f5:2 d6:4 f6:4", "c6:2 a5:2 f5:2 c5:2 f5:2 a5:2 c6:4", "bb5:2 g5:2 d5:2 g5:2 e5:2 g5:2 bb5:2 g5:2", "f5:10 _:6",
            ].join("|"),
        },
        { name: "pizzicato", role: "harmony", instrument: { kind: "pluck", level: 0.28, bright: 0.45, ring: 0.5, damp: true }, room: 0.25, pan: -0.25, gate: 1, line: seq(progression, pizzicato) },
        { name: "bass", role: "bass", instrument: { kind: "pluck", level: 0.42, bright: 0.25, ring: 0.9, damp: true }, room: 0.08, gate: 0.8, line: seq(progression, bass) },
        {
            name: "harp", role: "arp", instrument: { kind: "pluck", level: 0.2, bright: 0.8, ring: 1.6 }, room: 0.4, pan: 0.3,
            line: [...rest, "_:8 c4:1 f4:1 a4:1 c5:1 f5:1 a5:1 c6:2", ...rest, "_:8 f4:1 a4:1 c5:1 f5:1 a5:1 c6:1 f6:2"].join("|"),
        },
        { name: "tambourine", role: "perc", instrument: { kind: "hit", level: 0.08, frequency: 6500, decay: 0.03, attack: 0.003 }, pan: 0.25, room: 0.1, drum: ["..3.7.3...3.7.3."] },
    ],
};
