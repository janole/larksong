import type { Mode } from "../harmony.ts";
import type { Blocks, Recipe } from "../recipe.ts";
import { currentGenerator } from "../recipe.ts";
import { melodies } from "./melodies.ts";
import { motifs } from "./motifs.ts";
import { progressions } from "./progressions.ts";
import { styles } from "./styles.ts";
import trimData from "./trims.json" with { type: "json" };

// As `larksong.level()` measures them in the page, on each style's reference recipe; never set by hand.
const trims: Readonly<Partial<Record<string, number>>> = trimData;

/** Every block a recipe can name, and each style's trim. */
export const blocks: Blocks = { styles, progressions, melodies, motifs, trims };

/** A recipe the checks play, and the library tune it must reproduce note for note, if any. */
export interface Reference {
    recipe: Recipe;
    reproduces?: string;
    /** The bars, by track name, where the recipe knowingly plays other notes than the tune it reproduces. */
    differs?: Readonly<Partial<Record<string, readonly number[]>>>;
}

// Where the 16-bit town plays Walled Town otherwise, both from voicing every chord by one rule:
// the pizzicato's G minor is voiced g3 bb3 d4 from its floor, not bb3 d4 g4 as written (bars 11
// and 15), and over C/E the bass alternates e2 with g2, the fifth, not with c3 (bars 2 and 6).
const walledTownDifferences = { pizzicato: [11, 15], bass: [2, 6] };

// Each style's lab tune, which its reference recipe plays: style, tune, tonic, mode and tempo.
const labTunes: readonly (readonly [string, string, string, Mode, number])[] = [
    ["chiptune", "cloak-and-lantern", "a", "minor", 126],
    ["medieval-folk", "over-the-log-bridge", "d", "dorian", 72],
    ["music-box-waltz", "mothlight", "e", "minor", 84],
    ["16-bit-town", "walled-town", "f", "major", 108],
    ["ambient", "the-aqueduct", "b", "minor", 76],
    ["cosy-guitar", "evening-walk", "g", "major", 100],
];

// The second set's styles have no lab tune, so each plays a seeded melody over a progression that
// suits it: style, progression, tonic, mode, tempo and seed.
const seededTunes: readonly (readonly [string, string, string, Mode, number, number])[] = [
    ["lullaby", "rocking-chair", "f", "major", 66, 1],
    ["sea-shanty", "high-seas", "d", "mixolydian", 92, 1],
    ["harpsichord-dance", "round-the-fifths", "g", "major", 104, 1],
    ["marimba-island", "sunlit-road", "c", "mixolydian", 108, 1],
    ["winter-bells", "snowfall", "a", "major", 92, 1],
    ["desert", "sandstorm", "d", "minor", 92, 1],
    ["dungeon", "catacombs", "c", "minor", 70, 1],
    ["title-fanfare", "quest-begins", "d", "major", 108, 1],
    ["boss-fight", "the-chase", "e", "minor", 152, 1],
    ["synthwave", "moonlit-shore", "f", "minor", 96, 1],
    ["lo-fi", "golden-hour", "e", "major", 78, 1],
    ["campfire", "green-hills", "a", "dorian", 66, 1],
];

/** One recipe per style: its trim is levelled on it, and the checks play it in its own key and two others. A lab style's plays its lab tune again; the second set's play a seeded melody. */
export const references: readonly Reference[] = [
    ...labTunes.map(([style, tune, tonic, mode, tempo]) => ({
        recipe: { style, progression: tune, key: { tonic, mode }, tempo, melody: { written: tune } },
        reproduces: tune,
        ...tune === "walled-town" ? { differs: walledTownDifferences } : {},
    })),
    ...seededTunes.map(([style, progression, tonic, mode, tempo, seed]) => ({
        recipe: { style, progression, key: { tonic, mode }, tempo, melody: { seed, density: "medium" as const, generator: currentGenerator } },
    })),
];
