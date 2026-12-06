import type { Progression } from "../recipe.ts";

/** Every progression, by id. */
export const progressions: readonly Progression[] = [
    {
        id: "mothlight",
        name: "Mothlight",
        mode: "minor",
        chords: "i VI III VII i VI VII v iv VII III i VI VII i i",
        sections: [{ name: "A", bars: 8 }, { name: "B", bars: 8 }],
        mood: "wistful",
    },
];
