import type { SongHook } from "../song-melody.ts";

// Hand-written hooks a rolled song may state at every chorus: one or two bars each in scale
// degrees, written as over the tonic chord ("'" an octave up). A hook is taken only where its
// notes fit the chords under every statement of it, so most suit some choruses and not others.

/** Every hook, by meter. */
export const hooks: readonly SongHook[] = [
    { id: "high-call", meter: "4/4", line: "5:6 5:2 6:4 5:4" },
    { id: "sigh", meter: "4/4", line: "1':6 7:2 5:8" },
    { id: "three-up", meter: "4/4", line: "3:4 5:4 1':8" },
    { id: "answer", meter: "4/4", line: "5:2 5:2 3:4 5:4 6:2 5:2" },
    { id: "long-third", meter: "4/4", line: "3:12 2:2 1:2" },
    { id: "push", meter: "4/4", line: "_:2 5:2 5:4 6:4 5:4" },
    { id: "climb-and-fall", meter: "4/4", line: "1:4 3:4 5:6 6:2 | 5:8 3:8" },
    { id: "echo", meter: "4/4", line: "5:4 3:4 5:8 | 6:4 5:4 3:8" },
    { id: "waltz-turn", meter: "3/4", line: "5:4 6:4 5:4" },
    { id: "waltz-hold", meter: "3/4", line: "3:8 5:4" },
    { id: "waltz-sigh", meter: "3/4", line: "1':6 7:2 5:4" },
    { id: "lilt-down", meter: "6/8", line: "5:6 3:6" },
    { id: "lilt-up", meter: "6/8", line: "3:4 5:2 1':6" },
    { id: "lilt-turn", meter: "6/8", line: "5:2 6:2 5:2 3:6" },
];
