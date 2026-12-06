// The workshop's rules for putting a recipe together by hand or by dice: which parts there are,
// which written melodies fit a style and a progression, and rolling any set of parts while keeping
// the rest, so that what comes out always compiles.

import { pitchClass, tonicName } from "./harmony.ts";
import { densities } from "./melody.ts";
import { sequence } from "./random.ts";
import type { Blocks, Melody, Recipe, WrittenMelody } from "./recipe.ts";
import type { Score } from "./score.ts";

/** The parts of a recipe, each with its own control, die and lock in the workshop. */
export type Part = "style" | "progression" | "key" | "tempo" | "melody";

/** The parts in the order the workshop shows them. */
export const parts: readonly Part[] = ["style", "progression", "key", "tempo", "melody"];

const maxSeed = 0xFF_FF_FF_FF;

/** The written melodies a style and a progression can play: those over that progression in the style's meter. */
export function fittingMelodies(blocks: Blocks, style: string, progression: string): WrittenMelody[]
{
    const meter = blocks.styles.find(entry => entry.id === style)?.meter;
    return blocks.melodies.filter(melody => melody.progression === progression && melody.meter === meter);
}

function pick<T>(list: readonly T[], random: () => number, avoid?: T): T
{
    const choices = list.length > 1 && avoid !== undefined ? list.filter(item => item !== avoid) : list;
    const chosen = choices[Math.floor(random() * choices.length)];
    if (chosen === undefined) {throw new Error("nothing to pick from");}
    return chosen;
}

/** A melody rolled from a fresh seed with a density picked by the dice. */
export function rollMelody(random: () => number): Melody
{
    return { seed: Math.floor(random() * (maxSeed + 1)), density: pick(densities, random) };
}

/**
 * Rolls the parts in `roll` anew (a part rolled alone never comes back the same where there is a
 * choice) and keeps the others from `from`, then mends what no longer fits: the key takes the
 * progression's mode, a tempo outside the style's range moves to its nearest end, and a written
 * melody that doesn't fit the style and progression gives way to a rolled one. With no `from`,
 * every part is rolled.
 */
export function rollRecipe(from: Recipe | null, roll: ReadonlySet<Part>, blocks: Blocks, random: () => number): Recipe
{
    const rolls = (part: Part): boolean => from === null || roll.has(part);
    const style = choose(blocks.styles, from?.style, rolls("style"), random);
    const progression = choose(blocks.progressions, from?.progression, rolls("progression"), random);
    const tonic = from === null || roll.has("key") ? tonicName(pick(Array.from({ length: 12 }, (_, pc) => pc), random, from ? pitchClass(from.key.tonic) : undefined)) : from.key.tonic;
    const [slow, fast] = style.tempo;
    const tempo = from === null || roll.has("tempo") ? pick(Array.from({ length: fast - slow + 1 }, (_, i) => slow + i), random, from?.tempo) : Math.min(fast, Math.max(slow, from.tempo));
    const kept = from === null || roll.has("melody") ? null : from.melody;
    const fits = kept !== null && (!("written" in kept) || fittingMelodies(blocks, style.id, progression.id).some(entry => entry.id === kept.written));
    const melody = kept !== null && fits ? kept : rollMelody(random);
    return { style: style.id, progression: progression.id, key: { tonic, mode: progression.mode }, tempo, melody };
}

// The block a recipe keeps, or a rolled one that differs from it where there is a choice.
function choose<T extends { id: string }>(list: readonly T[], id: string | undefined, rolled: boolean, random: () => number): T
{
    const current = list.find(entry => entry.id === id);
    if (rolled) {return pick(list, random, current);}
    if (!current) {throw new Error(`a recipe to keep parts from names no block "${String(id)}"`);}
    return current;
}

/** `count` recipes rolled whole from one seed, the same every time: for checks over many rolled tunes. */
export function rolledRecipes(count: number, seed: number, blocks: Blocks): Recipe[]
{
    const stream = sequence(seed);
    return Array.from({ length: count }, () => rollRecipe(null, new Set(parts), blocks, stream));
}

// A value as a TypeScript literal in the house style: unquoted keys where they can be, double
// quotes, four-space indents and trailing commas.
function literal(value: unknown, indent: string): string
{
    const inner = `${indent}    `;
    if (typeof value === "string") {return JSON.stringify(value);}
    if (typeof value === "number" || typeof value === "boolean") {return String(value);}
    if (Array.isArray(value))
    {
        const items = value.map(item => literal(item, inner));
        const flat = `[${items.join(", ")}]`;
        return flat.length <= 80 && !flat.includes("\n") ? flat : `[\n${items.map(item => `${inner}${item},`).join("\n")}\n${indent}]`;
    }
    if (typeof value === "object" && value !== null)
    {
        const entries = Object.entries(value).filter(([, item]) => item !== undefined).map(([key, item]) => `${/^[a-z_]\w*$/i.test(key) ? key : JSON.stringify(key)}: ${literal(item, inner)}`);
        const flat = `{ ${entries.join(", ")} }`;
        return flat.length <= 100 && !flat.includes("\n") ? flat : `{\n${entries.map(entry => `${inner}${entry},`).join("\n")}\n${indent}}`;
    }
    throw new Error(`no literal for ${String(value)}`);
}

/** A rolled tune as a library file (`src/library/<id>.ts`): its score as written, frozen, so a later change to the generator leaves it as it was heard. */
export function libraryEntry(score: Score, id: string, name: string): string
{
    const { trim: _trim, ...written } = score;
    const constant = id.replace(/-(\w)/g, (_, letter: string) => letter.toUpperCase()).replace(/^(\d)/, "tune$1");
    const blurb = written.blurb.replace(/^A recipe: /, "Rolled in the workshop: ");
    const body = literal({ ...written, id, name, blurb }, "");
    return [
        "import type { WrittenScore } from \"../score.ts\";",
        "",
        `/** ${name}, rolled in the workshop as ${score.id}. */`,
        `export const ${constant}: WrittenScore = ${body};`,
        "",
    ].join("\n");
}
