import type { Style } from "../recipe.ts";
import type { Overtone } from "../score.ts";

const comb: readonly Overtone[] = [[1, 1, 0.38], [2, 0.3, 0.16], [5.43, 0.16, 0.04]];

/** The music-box waltz: a music box over its low comb's broken chords, a soft pad and a round bass, no drums. Mothlight's style. */
const musicBoxWaltz: Style = {
    id: "music-box-waltz",
    name: "music-box waltz",
    meter: "3/4",
    tempo: [72, 96],
    roomSeconds: 2.6,
    echo: { steps: 4, feedback: 0.25 },
    lead: { name: "box", instrument: { kind: "struck", level: 0.2, partials: comb }, room: 0.45, echo: 0.12, pan: 0.15, range: [67, 93] },
    tracks: [
        // Root, fifth, octave, tenth; when the tenth would climb past g#4, the closer root, third, fifth, octave.
        { name: "box low", instrument: { kind: "struck", level: 0.075, partials: comb }, room: 0.35, pan: -0.2, register: [45, 68], patterns: ["R:2 5:2 R':2 3':2 R':2 5:2", "R:2 3:2 5:2 R':2 5:2 3:2"] },
        { name: "pad", instrument: { kind: "pad", level: 0.035, cutoff: 800, attack: 0.8, release: 0.6 }, room: 0.4, gate: 1, register: [50, 61], patterns: ["C:12"] },
        { name: "bass", instrument: { kind: "sub", level: 0.07 }, gate: 0.95, register: [36, 47], patterns: ["R:12"] },
    ],
};

/** Every style, by id. */
export const styles: readonly Style[] = [musicBoxWaltz];
