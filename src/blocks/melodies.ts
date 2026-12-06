import type { WrittenMelody } from "../recipe.ts";

/** Every written melody, by id. */
export const melodies: readonly WrittenMelody[] = [
    {
        id: "mothlight",
        name: "Mothlight",
        progression: "mothlight",
        meter: "3/4",
        line: [
            "5:4 1':4 7:4", "6:8 3:4", "5:4 7:4 5:4", "4:8 2:4",
            "3:4 5:4 1':4", "3':8 1':4", "2':4 7:4 4:4", "5:12",
            "6:4 1':4 6:4", "7:4 2':4 7:4", "5:8 7:4", "1':8 5:4",
            "6:4 1':4 3':4", "2':8 7:4", "1':12", "_:4 1:4 3:4",
        ].join(" | "),
    },
];
