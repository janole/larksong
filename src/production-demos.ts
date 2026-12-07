// Short scores that put each production effect against what was there before, so it can be heard
// from the console with `larksong.demo(id)`: bars 1 and 2 play the old way, bars 3 and 4 the new,
// switched by send lanes. None is a tune: they are not levelled and play at trim 1.

import type { Instrument, Lane, Score, Track } from "./score.ts";

const kick: Instrument = { kind: "thump", level: 0.5, from: 130, to: 45, decay: 0.09 };
const snare: Instrument = { kind: "hit", level: 0.32, filter: "bandpass", frequency: 1900, q: 0.8, decay: 0.07 };
const hat: Instrument = { kind: "hit", level: 0.08, decay: 0.015 };

// A send that is `before` for bars 1 and 2 and `after` from bar 3 on.
const switched = (param: Lane["param"], before: number, after: number): Lane => ({ param, points: [[0, before], [1.99, before], [2, after]] });

function demo(id: string, name: string, blurb: string, tracks: readonly Track[], production: Score["production"]): Score
{
    return {
        id,
        name,
        style: "production demo",
        key: "C major",
        tempo: 100,
        meter: "4/4",
        blurb,
        bars: 4,
        stepsPerBar: 16,
        stepSeconds: 0.15,
        roomSeconds: 1.6,
        echo: { steps: 3, feedback: 0.3 },
        ...production ? { production } : {},
        trim: 1,
        tracks,
    };
}

/** One demo per effect: the gated snare against the room, the ping-pong delay against the echo, the plate against the hall, and a groove with every bus and saturation on. */
export const demos: readonly Score[] = [
    demo("gated-snare", "Gated snare", "Bars 1-2: the snare in the room. Bars 3-4: the same snare into the gated reverb, cut off after 0.25 s.", [
        { name: "kick", role: "kick", instrument: kick, drum: ["9.......9.6....."] },
        { name: "snare", role: "snare", instrument: snare, lanes: [switched("room", 0.35, 0), switched("gated", 0, 0.7)], drum: ["....9.......9..."] },
        { name: "hat", role: "hat", instrument: hat, pan: 0.25, drum: ["6.4.6.4.6.4.6.4."] },
    ], { gated: {} }),
    demo("ping-pong", "Ping-pong delay", "Bars 1-2: the lead into the old echo, a dotted eighth in the middle. Bars 3-4: the same lead into the ping-pong delay, dotted eighths bouncing left and right through its filter.", [
        {
            name: "lead", role: "lead", instrument: { kind: "analog", level: 0.16, saw: 1, filter: { type: "lowpass", cutoff: 2400, resonance: 2 }, release: 0.1 },
            gate: 0.6, lanes: [switched("echo", 0.4, 0), switched("delay", 0, 0.4)],
            line: "e5:2 g5:2 a5:4 _:8 | g5:2 e5:2 d5:4 _:8",
        },
    ], { delay: { left: 3, right: 3, feedback: 0.4, pingPong: true } }),
    demo("plate-hall", "Plate and hall", "Bars 1-2: plucked chords into the plate, bright and close. Bars 3-4: the same into the hall, later, longer and darker.", [
        {
            name: "chords", role: "harmony", instrument: { kind: "pluck", level: 0.22, bright: 0.6, ring: 1.2, damp: true },
            lanes: [switched("plate", 0.5, 0), switched("hall", 0, 0.5)],
            line: "[c4 e4 g4]:2 _:14 | [a3 c4 e4]:2 _:6 [f3 a3 c4]:2 _:6",
        },
    ], {}),
    demo("bus-groove", "Bus groove", "Every bus on: the drums compressed (the snare also into the gated reverb), the pad glued, the bass saturated, the lead into the plate and the delay, and the master compressor over it all.", [
        { name: "kick", role: "kick", instrument: kick, drum: ["9.......9.6.....", "9.......9...9..."] },
        { name: "snare", role: "snare", instrument: snare, gated: 0.5, drum: ["....9.......9...", "....9.......9..6"] },
        { name: "hat", role: "hat", instrument: hat, pan: 0.25, drum: ["6.4.6.4.6.4.6.4."] },
        { name: "pad", role: "pad", instrument: { kind: "pad", level: 0.09, cutoff: 1100 }, hall: 0.3, gate: 0.98, line: "[c4 e4 g4]:16 | [a3 c4 e4]:16 | [f3 a3 c4]:16 | [g3 b3 d4]:16" },
        { name: "bass", role: "bass", instrument: { kind: "sub", level: 0.2 }, drive: 0.5, gate: 0.8, line: "c2:2 c3:2 c2:2 c3:2 c2:2 c3:2 c2:2 c3:2 | a1:2 a2:2 a1:2 a2:2 a1:2 a2:2 a1:2 a2:2 | f1:2 f2:2 f1:2 f2:2 f1:2 f2:2 f1:2 f2:2 | g1:2 g2:2 g1:2 g2:2 g1:2 g2:2 g1:2 g2:2" },
        {
            name: "lead", role: "lead", instrument: { kind: "analog", level: 0.13, saw: 1, filter: { type: "lowpass", cutoff: 2400, resonance: 2 } },
            plate: 0.25, delay: 0.25, pan: -0.1,
            line: "e5:2 g5:2 a5:4 g5:2 e5:2 d5:4 | c5:2 d5:2 e5:2 g5:2 a5:6 _:2 | g5:2 e5:2 d5:2 c5:2 d5:4 e5:4 | d5:4 b4:4 c5:6 _:2",
        },
    ], { bus: { drums: {}, pads: {}, master: {} } }),
];
