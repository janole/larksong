// The workshop's rules for songs: which parts a song recipe has, and rolling any set of them while
// keeping the rest, so that what comes out always fits together. A style's forms are its sets of
// progressions poured into its shape (see songs/shape.ts), so the form part chooses the
// progressions too.

import { pitchClass, tonicName } from "./harmony.ts";
import type { SongBlocks, SongForm, SongRecipe, SongStyle } from "./song.ts";

/** The parts of a song recipe, each with its own control, die and lock in the workshop. */
export type SongPart = "style" | "form" | "key" | "tempo" | "hook" | "melody";

/** The song parts in the order the workshop shows them. */
export const songParts: readonly SongPart[] = ["style", "form", "key", "tempo", "hook", "melody"];

/** The highest seed, for the melody and for the hook. */
export const maxSongSeed = 0xFF_FF_FF_FF;

function pick<T>(list: readonly T[], random: () => number, avoid?: T): T
{
    const choices = list.length > 1 && avoid !== undefined ? list.filter(item => item !== avoid) : list;
    const chosen = choices[Math.floor(random() * choices.length)];
    if (chosen === undefined) {throw new Error("nothing to pick from");}
    return chosen;
}

function find<T extends { id: string }>(list: readonly T[], id: string, what: string): T
{
    const found = list.find(item => item.id === id);
    if (!found) {throw new Error(`no ${what} "${id}"`);}
    return found;
}

/** Whether a form's melody is rolled from a seed: it writes no section's melody. */
export function rollsMelody(form: SongForm): boolean
{
    return form.sections.every(section => section.melody === undefined);
}

/** Whether a form's hook is rolled from a hook seed: its melody is rolled and it writes no hook. */
export function rollsHook(form: SongForm): boolean
{
    return rollsMelody(form) && form.hook === undefined;
}

/**
 * Rolls the parts in `roll` anew (a part rolled alone never comes back the same where there is a
 * choice) and keeps the others from `from`, then mends what no longer fits: a kept form the style
 * doesn't list gives way to one it does, the key takes the form's mode, a tempo outside the style's
 * range moves to its nearest end, and the seeds come and go with what the form rolls (a kept song
 * with no hook seed keeps none, its hook drawn from the melody seed). A new style
 * comes from `offered` (style ids); a kept one may be any in the blocks. With no `from`, every part
 * is rolled.
 */
export function rollSong(from: SongRecipe | null, roll: ReadonlySet<SongPart>, blocks: SongBlocks, offered: readonly string[], random: () => number): SongRecipe
{
    const rolls = (part: SongPart): boolean => from === null || roll.has(part);
    const style: SongStyle = rolls("style") ? find(blocks.styles, pick(offered, random, from?.style), "song style") : find(blocks.styles, from?.style ?? "", "song style");
    const keptForm = from !== null && style.forms.includes(from.form) ? from.form : undefined;
    const formId = rolls("form") || keptForm === undefined ? pick(style.forms, random, from?.form) : keptForm;
    const form = find(blocks.forms, formId, "song form");
    const tonic = rollTonic(rolls("key") ? null : from, from, random);
    const [slow, fast] = style.tempo;
    const tempo = from === null || roll.has("tempo") ? pick(Array.from({ length: fast - slow + 1 }, (_, i) => slow + i), random, from?.tempo) : Math.min(fast, Math.max(slow, from.tempo));
    return { style: style.id, form: form.id, key: { tonic, mode: form.mode }, tempo, ...songSeeds(form, from, roll, random) };
}

// The tonic `kept` has, or with none, one rolled that differs from `from`'s.
function rollTonic(kept: SongRecipe | null, from: SongRecipe | null, random: () => number): string
{
    if (kept) {return kept.key.tonic;}
    return tonicName(pick(Array.from({ length: 12 }, (_, pc) => pc), random, from ? pitchClass(from.key.tonic) : undefined));
}

// The seeds a song in `form` takes: the melody seed if the form rolls its melody, the hook seed if it rolls its hook, each kept from `from` unless rolled or missing.
function songSeeds(form: SongForm, from: SongRecipe | null, roll: ReadonlySet<SongPart>, random: () => number): { seed?: number; hook?: number }
{
    const fresh = (): number => Math.floor(random() * (maxSongSeed + 1));
    const rolled = (part: SongPart): boolean => from === null || roll.has(part);
    const melody = rollsMelody(form) ? { seed: rolled("melody") || from?.seed === undefined ? fresh() : from.seed } : {};
    // A song kept without a hook seed (an older link) keeps drawing its hook from the melody seed.
    const keepsNone = !rolled("hook") && from?.hook === undefined;
    const hook = rollsHook(form) && !keepsNone ? { hook: rolled("hook") || from?.hook === undefined ? fresh() : from.hook } : {};
    return { ...melody, ...hook };
}
