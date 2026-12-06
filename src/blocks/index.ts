import type { Blocks, Recipe } from "../recipe.ts";
import { melodies } from "./melodies.ts";
import { progressions } from "./progressions.ts";
import { styles } from "./styles.ts";
import trimData from "./trims.json";

// Written by `pnpm run level` from each style's reference recipe, never by hand.
const trims: Readonly<Partial<Record<string, number>>> = trimData;

/** Every block a recipe can name, and each style's trim. */
export const blocks: Blocks = { styles, progressions, melodies, trims };

/** A recipe the tune check plays, and the library tune it must reproduce note for note, if any. */
export interface Reference {
    recipe: Recipe;
    reproduces?: string;
}

/** One recipe per style: its trim is levelled on it, and the tune check plays it in its own key and two others. */
export const references: readonly Reference[] = [
    {
        recipe: { style: "music-box-waltz", progression: "mothlight", key: { tonic: "e", mode: "minor" }, tempo: 84, melody: { written: "mothlight" } },
        reproduces: "mothlight",
    },
];
