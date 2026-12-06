// The checks that need no audio, run in Node by `pnpm run test` (part of `ok` and `qa`) in a few
// seconds: every library tune and recipe compiles with its notes in range, no trim file names a
// tune or style that isn't there, every reference recipe survives its link and reproduces
// the library tune it was written from, every pairing of style and progression compiles (with a
// stand-in melody and with generated ones), the melody generator's rules hold over many seeds, the
// workshop's dice keep what is locked and always make a recipe that compiles, and the verdict
// export reads back as written. Levels need a render, a manual step: see renderCheck in check.ts.

import { blocks, references } from "./blocks/index.ts";
import { differences, guideMelody, keyVariants, outOfRange, pairings } from "./check.ts";
import { meters } from "./harmony.ts";
import { library } from "./library/index.ts";
import libraryTrims from "./library/trims.json" with { type: "json" };
import type { MelodyNote } from "./melody.ts";
import { chordAt, chordTones, densities, generateMelody, strongSteps } from "./melody.ts";
import { sequence } from "./random.ts";
import type { Rating } from "./ratings.ts";
import { formatRatings, parseRatings } from "./ratings.ts";
import type { Recipe } from "./recipe.ts";
import { compile, decodeRecipe, encodeRecipe, progressionBars } from "./recipe.ts";
import type { Part } from "./workshop.ts";
import { fittingMelodies, parts, rollRecipe } from "./workshop.ts";

/** What the generator's rules come to over many melodies: the worst value of each, and the melodies that broke one. */
export interface MelodyReport {
    melodies: number;
    progressions: number;
    /** The smallest share of moves that are steps (one or two semitones; a repeated note is no move) in any melody. */
    fewestSteps: number;
    widestMove: number;
    widestSpan: number;
    /** The fewest bars among bars 2 to 8 with bar 1's rhythm. */
    fewestReturns: number;
    problems: string[];
}

// The step each note of a melody starts on, by bar.
function noteStarts(bar: readonly MelodyNote[]): number[]
{
    let at = 0;
    return bar.map(entry =>
    {
        const start = at;
        at += entry.length;
        return start;
    });
}

/** Generates a melody for every style (its meter and lead range) and progression with each of `seeds` seeds, in a key that moves with the seed and the densities in turn, twice each, and measures the rules on what comes out. */
export function inspectMelodies(seeds: number): MelodyReport
{
    const report: MelodyReport = { melodies: 0, progressions: blocks.progressions.length, fewestSteps: 1, widestMove: 0, widestSpan: 0, fewestReturns: Infinity, problems: [] };
    const problem = (message: string): void =>
    {
        if (report.problems.length < 20) {report.problems.push(message);}
    };
    for (const style of blocks.styles)
    {
        const stepsPerBar = meters[style.meter].bar;
        for (const progression of blocks.progressions)
        {
            const bars = progressionBars(progression);
            for (let seed = 1; seed <= seeds; seed++)
            {
                const density = densities[seed % densities.length] ?? "medium";
                const request = { bars, tonic: seed % 12, mode: progression.mode, meter: style.meter, range: style.lead.range, density, seed };
                const where = `${style.id} over ${progression.id}, ${density} seed ${String(seed)}`;
                let melody: MelodyNote[][];
                try
                {
                    melody = generateMelody(request);
                }
                catch (error)
                {
                    problem(`${where}: ${String(error)}`);
                    continue;
                }
                report.melodies++;
                if (JSON.stringify(generateMelody(request)) !== JSON.stringify(melody)) {problem(`${where}: two runs differ`);}
                melody.forEach((bar, b) =>
                {
                    const chords = bars[b] ?? [];
                    const starts = noteStarts(bar);
                    for (const step of strongSteps(style.meter, chords.length))
                    {
                        const index = starts.filter(start => start <= step).length - 1;
                        const note = bar[index]?.note;
                        const chord = chordAt(chords, step, stepsPerBar);
                        if (note !== null && note !== undefined && chord && !chordTones(chord).includes(((note - request.tonic) % 12 + 12) % 12)) {problem(`${where}: bar ${String(b + 1)} step ${String(step)} is not a chord tone`);}
                    }
                });
                const notes = melody.flat().flatMap(entry => entry.note === null ? [] : [entry.note]);
                const moves = notes.slice(1).map((note, i) => Math.abs(note - (notes[i] ?? note)));
                // A repeated note is no move: the share of steps is among the moves that change pitch.
                const changes = moves.filter(move => move > 0);
                const steps = changes.filter(move => move <= 2).length / Math.max(1, changes.length);
                const rhythm = (bar: readonly MelodyNote[] | undefined): string => JSON.stringify(bar?.map(entry => entry.note === null ? -entry.length : entry.length));
                const returns = melody.slice(1, 8).filter(bar => rhythm(bar) === rhythm(melody[0])).length;
                const span = Math.max(...notes) - Math.min(...notes);
                report.fewestSteps = Math.min(report.fewestSteps, steps);
                report.widestMove = Math.max(report.widestMove, ...moves);
                report.widestSpan = Math.max(report.widestSpan, span);
                report.fewestReturns = Math.min(report.fewestReturns, returns);
                if (steps < 0.6) {problem(`${where}: only ${(steps * 100).toFixed(0)} % of moves are steps`);}
                if (Math.max(...moves) > 12) {problem(`${where}: a leap of ${String(Math.max(...moves))} semitones`);}
                if (span > 19) {problem(`${where}: spans ${String(span)} semitones`);}
                if (returns < 3) {problem(`${where}: bar 1's rhythm returns ${String(returns)} times in eight bars`);}
            }
        }
    }
    return report;
}

/** Every pairing in its three keys compiled with a seeded melody in each density (one seed per recipe), its notes in range and its link decoding to the same recipe, as messages. Not rendered: a rolled tune's level is for the page that plays it. */
export function inspectSeededPairings(): { recipes: number; problems: string[] }
{
    const problems: string[] = [];
    let recipes = 0;
    for (const [index, pairing] of pairings().entries())
    {
        const progression = blocks.progressions.find(entry => entry.id === pairing.progression);
        const tempo = references.find(entry => entry.recipe.style === pairing.style)?.recipe.tempo;
        if (!progression || tempo === undefined) {continue;}
        for (const [d, density] of densities.entries())
        {
            const recipe: Recipe = { style: pairing.style, progression: pairing.progression, key: { tonic: pairing.tonic, mode: progression.mode }, tempo, melody: { seed: index * densities.length + d + 1, density } };
            const link = encodeRecipe(recipe);
            recipes++;
            try
            {
                const score = compile(recipe, blocks);
                problems.push(...outOfRange(score).map(problem => `${link}: ${problem}`));
                if (JSON.stringify(decodeRecipe(link)) !== JSON.stringify(recipe)) {problems.push(`${link}: its link does not decode to the same recipe`);}
            }
            catch (error)
            {
                problems.push(`${link} does not compile: ${String(error)}`);
            }
        }
    }
    return { recipes, problems };
}

// Compiles a recipe and lists what is wrong with it: its link, its ranges, and, for a reference in
// its own key, how it differs from the library tune it reproduces.
function recipeProblems(recipe: Recipe, reproduces: { id: string; differs?: Readonly<Partial<Record<string, readonly number[]>>> } | null): string[]
{
    const link = encodeRecipe(recipe);
    try
    {
        const score = compile(recipe, blocks);
        const found = outOfRange(score);
        if (JSON.stringify(decodeRecipe(link)) !== JSON.stringify(recipe)) {found.push("its link does not decode to the same recipe");}
        if (reproduces)
        {
            const tune = library.find(entry => entry.id === reproduces.id);
            if (tune) {found.push(...differences(score, tune, reproduces.differs).map(difference => `differs from ${tune.id}: ${difference}`));}
            else {found.push(`reproduces "${reproduces.id}", which is not in the library`);}
        }
        return found.map(problem => `${link}: ${problem}`);
    }
    catch (error)
    {
        return [`${link} does not compile: ${String(error)}`];
    }
}

// The trim files against the tunes and styles there are: a trim for nothing is a failure, while a
// tune or style without one plays at trim 1 until someone levels it in the page, and is only listed.
function trimProblems(): { failures: string[]; unlevelled: string[] }
{
    const tuneIds = library.map(score => score.id);
    const styleIds = blocks.styles.map(style => style.id);
    const failures = [
        ...Object.keys(libraryTrims).filter(id => !tuneIds.includes(id)).map(id => `${id}: trim for a tune not in the library; remove it from src/library/trims.json`),
        ...Object.keys(blocks.trims).filter(id => !styleIds.includes(id)).map(id => `style ${id}: trim for a style that doesn't exist; remove it from src/blocks/trims.json`),
    ];
    const unlevelled = [...tuneIds.filter(id => !(id in libraryTrims)), ...styleIds.filter(id => !(id in blocks.trims)).map(id => `style ${id}`)];
    return { failures, unlevelled };
}

/** Rolls `count` recipes from the last one with a random set of parts rolled each time, and lists what is wrong: a recipe that doesn't compile in range or survive its link, a kept part that changed (unless it had to: a tempo outside the new style's range, a written melody that no longer fits), or a part rolled alone that came back the same. */
export function inspectRolls(count: number): string[]
{
    const found: string[] = [];
    const random = sequence(7);
    let recipe = rollRecipe(null, new Set(), blocks, random);
    for (let i = 0; i < count && found.length < 20; i++)
    {
        const rolled = new Set(parts.filter(() => random() < 0.4));
        const next = rollRecipe(recipe, rolled, blocks, random);
        const link = encodeRecipe(next);
        const style = blocks.styles.find(entry => entry.id === next.style);
        const kept = (part: Part, same: boolean, excused = false): void =>
        {
            if (!rolled.has(part) && !same && !excused) {found.push(`roll ${String(i)}: ${link} changed the kept ${part}`);}
            if (rolled.size === 1 && rolled.has(part) && same) {found.push(`roll ${String(i)}: rolling the ${part} alone kept it`);}
        };
        kept("style", next.style === recipe.style);
        kept("progression", next.progression === recipe.progression);
        kept("key", next.key.tonic === recipe.key.tonic);
        kept("tempo", next.tempo === recipe.tempo, style !== undefined && (recipe.tempo < style.tempo[0] || recipe.tempo > style.tempo[1]));
        const melody = recipe.melody;
        kept("melody", JSON.stringify(next.melody) === JSON.stringify(melody), "written" in melody && !fittingMelodies(blocks, next.style, next.progression).some(entry => entry.id === melody.written));
        try
        {
            found.push(...outOfRange(compile(next, blocks)).map(problem => `${link}: ${problem}`));
            if (JSON.stringify(decodeRecipe(link)) !== JSON.stringify(next)) {found.push(`${link}: its link does not decode to the same recipe`);}
        }
        catch (error)
        {
            found.push(`${link} does not compile: ${String(error)}`);
        }
        recipe = next;
    }
    return found;
}

// The verdict export reads back as written, and a line that isn't a verdict is reported, not taken.
function ratingProblems(): string[]
{
    const ratings = new Map<string, Rating>([["mothlight", { verdict: "keep", remark: "the bells" }], ["walled-town", { verdict: "drop", remark: "" }], ["#recipe=abc", { verdict: "maybe", remark: "too busy, ends nowhere" }]]);
    const read = parseRatings(formatRatings(ratings, ["mothlight", "walled-town", "the-aqueduct"], "2026-01-01") + "keeper mothlight nope\n");
    const found: string[] = [];
    if (JSON.stringify([...read.ratings]) !== JSON.stringify([...ratings])) {found.push("verdicts: the export does not read back as written");}
    if (read.rejected.length !== 1) {found.push(`verdicts: expected one rejected line, got ${String(read.rejected.length)}`);}
    return found;
}

/** Every check that needs no audio, with `seeds` seeds for the melody generator on each style and progression: lines to print, and the failures. */
export function checkData(seeds: number): { lines: string[]; failures: string[] }
{
    const trims = trimProblems();
    const failures: string[] = [...trims.failures, ...ratingProblems()];
    failures.push(...blocks.styles.filter(style => !references.some(reference => reference.recipe.style === style.id)).map(style => `style ${style.id} has no reference recipe`));
    for (const score of library) {failures.push(...outOfRange(score).map(problem => `${score.id}: ${problem}`));}
    for (const { recipe, reproduces, differs } of references)
    {
        for (const [index, variant] of keyVariants(recipe).entries()) {failures.push(...recipeProblems(variant, index === 0 && reproduces !== undefined ? { id: reproduces, differs } : null));}
    }
    const all = pairings();
    for (const pairing of all)
    {
        const style = blocks.styles.find(entry => entry.id === pairing.style);
        const progression = blocks.progressions.find(entry => entry.id === pairing.progression);
        const tempo = references.find(entry => entry.recipe.style === pairing.style)?.recipe.tempo;
        if (!style || !progression || tempo === undefined) {continue;}
        const recipe: Recipe = { style: style.id, progression: progression.id, key: { tonic: pairing.tonic, mode: progression.mode }, tempo, melody: { written: "guide" } };
        try
        {
            failures.push(...outOfRange(compile(recipe, { ...blocks, melodies: [guideMelody(progression, style.meter)] })).map(problem => `${pairing.style} over ${pairing.progression} in ${pairing.tonic}: ${problem}`));
        }
        catch (error)
        {
            failures.push(`${pairing.style} over ${pairing.progression} in ${pairing.tonic} does not compile: ${String(error)}`);
        }
    }
    const rolls = 2000;
    failures.push(...inspectRolls(rolls).map(problem => `workshop: ${problem}`));
    const seeded = inspectSeededPairings();
    failures.push(...seeded.problems);
    const melodies = inspectMelodies(seeds);
    failures.push(...melodies.problems.map(problem => `melody: ${problem}`));
    const wanted = seeds * blocks.styles.length * blocks.progressions.length;
    if (melodies.melodies !== wanted) {failures.push(`melody: ${String(melodies.melodies)} melodies came out, wanted ${String(wanted)}`);}
    const lines = [
        ...trims.unlevelled.length > 0 ? [`Not levelled yet, playing at trim 1: ${trims.unlevelled.join(", ")} (run await larksong.level() in the page to level them)`] : [],
        `${String(library.length)} library tunes and ${String(references.length * 3)} reference recipes compile, in range`,
        `${String(all.length)} pairings with a stand-in melody and ${String(seeded.recipes)} with a generated one compile, in range`,
        `${String(rolls)} workshop rolls keep their locks and compile, in range`,
        `${String(melodies.melodies)} generated melodies: steps at least ${(melodies.fewestSteps * 100).toFixed(0)} % of moves, widest move ${String(melodies.widestMove)} semitones, widest span ${String(melodies.widestSpan)}, bar 1's rhythm back at least ${String(melodies.fewestReturns)} times in eight bars`,
    ];
    return { lines, failures };
}
