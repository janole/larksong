// What the tune check and `pnpm run level` measure in the page: a score's notes against its
// instruments' ranges, its level after the limiter, its quietest bar, whether two renders give the
// same samples, and the trim that brings it to the target level; and for recipes, that each
// compiles, survives its link and reproduces the library tune it was written from. The thresholds live in the tools.

import { blocks, references } from "./blocks/index.ts";
import type { Mode } from "./harmony.ts";
import { modes, pitchClass, tonicName } from "./harmony.ts";
import { library } from "./library/index.ts";
import { compileScore } from "./notation.ts";
import { stepOffset } from "./player.ts";
import type { Meter, Progression, Recipe, WrittenMelody } from "./recipe.ts";
import { compile, decodeRecipe, encodeRecipe, meters, progressionBars } from "./recipe.ts";
import { levels, renderScore } from "./render.ts";
import type { Score } from "./score.ts";
import { ranges } from "./voices.ts";

/** The RMS every library tune is trimmed to. */
export const targetRms = 0.065;

/** One tune's findings: `problems` lists what is wrong with the score itself; the numbers are for the tool to judge. */
export interface TuneReport {
    id: string;
    problems: string[];
    peak: number;
    rms: number;
    /** The RMS of the quietest bar, and which bar it is, counting from 1. */
    quietestBar: number;
    quietestRms: number;
    /** The largest difference between the samples of two renders. Chromium's oscillators are not bit-exact from one render to the next, so this is a few float32 steps rather than 0. */
    difference: number;
}

/** Every note of a score that falls outside its instrument's range, as messages. */
export function outOfRange(score: Score): string[]
{
    const problems: string[] = [];
    for (const event of compileScore(score).events)
    {
        const track = score.tracks[event.track];
        const range = track ? ranges[track.instrument.kind] : null;
        if (!track || !range) {continue;}
        for (const note of event.notes)
        {
            if (note < range[0] || note > range[1])
            {
                const bar = Math.floor(event.step / score.stepsPerBar) + 1;
                problems.push(`${track.name}: MIDI ${String(note)} in bar ${String(bar)} is outside ${track.instrument.kind}'s ${String(range[0])} to ${String(range[1])}`);
            }
        }
    }
    return problems;
}

// The RMS of each bar of a one-pass render that starts 0.05 s in, as renderScore does.
function barRms(score: Score, buffer: AudioBuffer): number[]
{
    const edge = (bar: number): number => Math.min(buffer.length, Math.round((0.05 + stepOffset(score, bar * score.stepsPerBar)) * buffer.sampleRate));
    return Array.from({ length: score.bars }, (_, bar) =>
    {
        const from = edge(bar);
        const to = Math.max(from + 1, edge(bar + 1));
        let sum = 0;
        for (let channel = 0; channel < buffer.numberOfChannels; channel++)
        {
            const data = buffer.getChannelData(channel);
            for (let i = from; i < to; i++) {sum += (data[i] ?? 0) ** 2;}
        }
        return Math.sqrt(sum / (buffer.numberOfChannels * (to - from)));
    });
}

// The largest difference between two renders' samples.
function difference(a: AudioBuffer, b: AudioBuffer): number
{
    if (a.length !== b.length || a.numberOfChannels !== b.numberOfChannels) {return Infinity;}
    let largest = 0;
    for (let channel = 0; channel < a.numberOfChannels; channel++)
    {
        const x = a.getChannelData(channel);
        const y = b.getChannelData(channel);
        for (let i = 0; i < x.length; i++) {largest = Math.max(largest, Math.abs((x[i] ?? 0) - (y[i] ?? 0)));}
    }
    return largest;
}

/** What one render of a score shows: a tune report without the comparison of two renders. */
export type RenderReport = Omit<TuneReport, "difference">;

// Compiles a score, checks its ranges, renders it once and measures it; no render when it doesn't compile.
async function examine(score: Score): Promise<{ report: RenderReport; buffer: AudioBuffer | null }>
{
    const report: RenderReport = { id: score.id, problems: [], peak: 0, rms: 0, quietestBar: 0, quietestRms: 0 };
    try
    {
        report.problems.push(...outOfRange(score));
    }
    catch (error)
    {
        report.problems.push(`does not compile: ${String(error)}`);
        return { report, buffer: null };
    }
    const buffer = await renderScore(score);
    const { peak, rms } = levels(buffer);
    const bars = barRms(score, buffer);
    const quietest = Math.min(...bars);
    report.peak = peak;
    report.rms = rms;
    report.quietestBar = bars.indexOf(quietest) + 1;
    report.quietestRms = quietest;
    return { report, buffer };
}

/** Compiles a score, checks its ranges, renders it twice and measures it. */
export async function inspect(score: Score): Promise<TuneReport>
{
    const { report, buffer } = await examine(score);
    return { ...report, difference: buffer ? difference(buffer, await renderScore(score)) : Infinity };
}

/** The trim that renders a score at `target` RMS, found in a few renders since the limiter bends the scale near the top. */
export async function levelTrim(score: Score, target = targetRms): Promise<number>
{
    let trim = score.trim;
    for (let round = 0; round < 6; round++)
    {
        const { rms } = levels(await renderScore({ ...score, trim }));
        if (Math.abs(rms / target - 1) < 0.0005) {break;}
        trim *= target / rms;
    }
    return trim;
}

/** Where two scores differ in timing, mix, instruments or notes, as messages; empty when they play the same. Names, blurbs and trims are not compared. `allowed` names, by track name, the bars whose notes are known to differ: those must differ, and nothing else may. */
export function differences(a: Score, b: Score, allowed: Readonly<Partial<Record<string, readonly number[]>>> = {}): string[]
{
    const found: string[] = [];
    const same = (what: string, x: unknown, y: unknown): void =>
    {
        if (JSON.stringify(x) !== JSON.stringify(y)) {found.push(`${what}: ${JSON.stringify(x)} against ${JSON.stringify(y)}`);}
    };
    for (const field of ["key", "tempo", "meter", "bars", "stepsPerBar", "stepSeconds", "roomSeconds", "echo"] as const) {same(field, a[field], b[field]);}
    same("swing", a.swing ?? 0.5, b.swing ?? 0.5);
    same("track count", a.tracks.length, b.tracks.length);
    const eventsA = compileScore(a).events;
    const eventsB = compileScore(b).events;
    // A track's events bar by bar, as text to compare.
    const bars = (events: typeof eventsA, index: number): string[] => Array.from({ length: a.bars }, (_, bar) => JSON.stringify(events.filter(event => event.track === index && Math.floor(event.step / a.stepsPerBar) === bar)));
    a.tracks.forEach((track, index) =>
    {
        const other = b.tracks[index];
        if (!other) {return;}
        const where = `track ${String(index + 1)} (${track.name})`;
        same(`${where} instrument`, track.instrument, other.instrument);
        same(`${where} mix`, [track.pan ?? 0, track.room ?? 0, track.echo ?? 0, track.gate ?? 0.9], [other.pan ?? 0, other.room ?? 0, other.echo ?? 0, other.gate ?? 0.9]);
        const barsB = bars(eventsB, index);
        const differing = bars(eventsA, index).flatMap((bar, i) => bar === barsB[i] ? [] : [i + 1]);
        same(`${where} bars whose notes differ`, differing, allowed[track.name] ?? []);
    });
    return found;
}

/** A recipe's findings: `reference` is true in the recipe's own key, where its style's trim must hit the target. */
export interface RecipeReport extends TuneReport {
    reference: boolean;
}

// A reference recipe in its own key and in two others of the same mode, a fourth and a sixth up.
function keyVariants(recipe: Recipe): Recipe[]
{
    return [0, 5, 9].map(shift => ({ ...recipe, key: { ...recipe.key, tonic: shift === 0 ? recipe.key.tonic : tonicName(pitchClass(recipe.key.tonic) + shift) } }));
}

/** Compiles, round-trips and measures every reference recipe in three keys, and lists styles without a reference. */
export async function inspectRecipes(): Promise<{ reports: RecipeReport[]; problems: string[] }>
{
    const problems = blocks.styles.filter(style => !references.some(reference => reference.recipe.style === style.id)).map(style => `style ${style.id} has no reference recipe`);
    const reports: RecipeReport[] = [];
    for (const { recipe: own, reproduces, differs } of references)
    {
        for (const [index, recipe] of keyVariants(own).entries())
        {
            const reference = index === 0;
            let score: Score;
            try
            {
                score = compile(recipe, blocks);
            }
            catch (error)
            {
                problems.push(`${encodeRecipe(recipe)} does not compile: ${String(error)}`);
                continue;
            }
            const report = await inspect(score);
            if (JSON.stringify(decodeRecipe(score.id)) !== JSON.stringify(recipe)) {report.problems.push("its link does not decode to the same recipe");}
            if (reference && reproduces !== undefined)
            {
                const tune = library.find(entry => entry.id === reproduces);
                if (tune) {report.problems.push(...differences(score, tune, differs).map(difference => `differs from ${tune.id}: ${difference}`));}
                else {report.problems.push(`reproduces "${reproduces}", which is not in the library`);}
            }
            reports.push({ ...report, reference });
        }
    }
    return { reports, problems };
}

/** The trim per style that brings its reference recipe to the target RMS. */
export async function levelStyleTrims(): Promise<Record<string, number>>
{
    const trims: Record<string, number> = {};
    for (const { recipe } of references) {trims[recipe.style] = await levelTrim(compile(recipe, blocks));}
    return trims;
}

// A degree term for a note some semitones above the tonic, sharpened where the mode lacks it.
function degreeTerm(mode: Mode, semitones: number): string
{
    const octave = Math.floor(semitones / 12);
    const within = semitones - 12 * octave;
    const steps = modes[mode];
    const exact = steps.indexOf(within);
    const term = exact >= 0 ? String(exact + 1) : `#${String(steps.indexOf(within - 1) + 1)}`;
    return term + (octave > 0 ? "'".repeat(octave) : ",".repeat(-octave));
}

// A stand-in melody for a progression that has no written one in the style's meter: each chord's
// root, third, fifth and third, a beat each, so a pairing compiles and sounds with a lead.
function guideMelody(progression: Progression, meter: Meter): WrittenMelody
{
    const { bar, beat } = meters[meter];
    const line = progressionBars(progression).map(chords => chords.flatMap(chord =>
    {
        const tones = [0, chord.third, chord.fifth, chord.third];
        const notes: string[] = [];
        for (let at = 0, i = 0; at < bar / chords.length; at += beat, i++)
        {
            const length = Math.min(beat, bar / chords.length - at);
            notes.push(`${degreeTerm(progression.mode, chord.root + (tones[i % tones.length] ?? 0))}:${String(length)}`);
        }
        return notes;
    }).join(" "));
    return { id: "guide", name: "guide tones", progression: progression.id, meter, line: line.join(" | ") };
}

/** A style and a progression in one key: the style's reference tonic, or a fourth or a sixth above it, in the progression's mode. */
export interface Pairing {
    style: string;
    progression: string;
    tonic: string;
}

/** Every pairing of a style and a progression, each in three keys. Every pairing is legal: a style takes any progression. */
export function pairings(): Pairing[]
{
    return blocks.styles.flatMap(style =>
    {
        const reference = references.find(entry => entry.recipe.style === style.id)?.recipe;
        if (!reference) {return [];}
        return blocks.progressions.flatMap(progression => [0, 5, 9].map(shift => ({ style: style.id, progression: progression.id, tonic: tonicName(pitchClass(reference.key.tonic) + shift) })));
    });
}

/** Compiles a pairing with guide tones for its melody at its style's reference tempo, checks its ranges, renders it once and measures it. */
export async function inspectPairing(pairing: Pairing): Promise<RenderReport>
{
    const style = blocks.styles.find(entry => entry.id === pairing.style);
    const progression = blocks.progressions.find(entry => entry.id === pairing.progression);
    const tempo = references.find(entry => entry.recipe.style === pairing.style)?.recipe.tempo;
    const id = `${pairing.style} over ${pairing.progression} in ${pairing.tonic}`;
    if (!style || !progression || tempo === undefined) {return { id, problems: ["no such style or progression"], peak: 0, rms: 0, quietestBar: 0, quietestRms: 0 };}
    const recipe: Recipe = { style: style.id, progression: progression.id, key: { tonic: pairing.tonic, mode: progression.mode }, tempo, melody: { written: "guide" } };
    let score: Score;
    try
    {
        score = compile(recipe, { ...blocks, melodies: [guideMelody(progression, style.meter)] });
    }
    catch (error)
    {
        return { id, problems: [`does not compile: ${String(error)}`], peak: 0, rms: 0, quietestBar: 0, quietestRms: 0 };
    }
    const { report } = await examine(score);
    return { ...report, id };
}
