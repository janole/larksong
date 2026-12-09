// What the render check and the levelling measure in the page, run by hand from the console: a score's notes against its
// instruments' ranges, its level after the limiter, its quietest bar, whether two renders give the
// same samples, and the trim that brings it to the target level. The checks that need no audio are
// in check-data.ts, which runs in Node.

import { blocks, references } from "./blocks/index.ts";
import type { Meter, Mode } from "./harmony.ts";
import { meters, modes, pitchClass, tonicName } from "./harmony.ts";
import { library } from "./library/index.ts";
import { auditions } from "./machines/auditions.ts";
import { machines, onMachine } from "./machines/index.ts";
import { compileScore } from "./notation.ts";
import { stepOffset } from "./player.ts";
import type { Progression, Recipe, WrittenMelody } from "./recipe.ts";
import { compile, progressionBars } from "./recipe.ts";
import { levels, renderScore } from "./render.ts";
import type { AnalogInstrument, ChoirInstrument, FmInstrument, Instrument, MalletInstrument, SampledInstrument, Score, ScoreSection, SidInstrument, StringInstrument, Track, WidthSweep } from "./score.ts";
import { loudestSection, sectionScore } from "./song.ts";
import { instrumentRange } from "./voices.ts";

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
        const range = track ? instrumentRange(track.instrument) : null;
        // A drum track's hits carry no note: instrumentProblems checks a pitched drum's fixed one.
        if (!track || !range || "drum" in track) {continue;}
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

// What is wrong with a pulse width and its sweep: the width must stay inside the period.
function widthProblems(duty: number, sweep: WidthSweep | undefined): string[]
{
    const swing = sweep?.depth ?? 0;
    return duty - swing < 0.02 || duty + swing > 0.98 ? [`pulse width ${String(duty)} ± ${String(swing)} leaves 0.02 to 0.98`] : [];
}

// What is wrong with an FM voice's wiring: two to six operators, a carrier, and every modulator driving carriers before it.
function fmProblems(instrument: FmInstrument): string[]
{
    const { operators } = instrument;
    const found: string[] = [];
    if (operators.length < 2 || operators.length > 6) {found.push(`${String(operators.length)} operators, wants 2 to 6`);}
    if (!operators.some(operator => !operator.to)) {found.push("no operator is a carrier");}
    operators.forEach((operator, index) =>
    {
        const wrong = (operator.to ?? []).filter(target => !Number.isInteger(target) || target < 0 || target >= index);
        found.push(...wrong.map(target => `operator ${String(index + 1)} modulates operator ${String(target + 1)}, which must come before it`));
        // The voice modulates frequency, not phase as the chips did, and a modulator driving another
        // modulator made the Genesis lead warble by octaves in Chrome: modulators drive carriers only.
        const chained = (operator.to ?? []).filter(target => operators[target]?.to !== undefined);
        found.push(...chained.map(target => `operator ${String(index + 1)} modulates operator ${String(target + 1)}, a modulator; modulators may drive carriers only`));
    });
    return found;
}

// What is wrong with a SID voice's settings.
function sidProblems(instrument: SidInstrument): string[]
{
    const { wave, sync, pwm, arpeggio } = instrument;
    const found = wave === "pulse" && sync === undefined ? widthProblems(instrument.duty ?? 0.5, pwm) : [];
    if (sync !== undefined && (sync <= 1 || wave === "noise" || pwm)) {found.push("hard sync wants a ratio above 1, no noise and no width sweep");}
    if (arpeggio !== undefined && arpeggio <= 0) {found.push("an arpeggio wants a rate above 0");}
    return found;
}

// What is wrong with an analog voice's settings.
function analogProblems(instrument: AnalogInstrument): string[]
{
    const found = instrument.saw || instrument.pulse || instrument.sub ? [] : ["the mixer has no source up"];
    if (instrument.pulse) {found.push(...widthProblems(instrument.duty ?? 0.5, instrument.pwm));}
    return found;
}

// What is wrong with a modelled string: a pluck off the string, a body out of an instrument's range.
function stringProblems({ position = 0.2, body }: StringInstrument): string[]
{
    const found = position < 0.02 || position > 0.5 ? [`pluck position ${String(position)} leaves 0.02 to 0.5`] : [];
    if (body !== undefined && (body < 40 || body > 2000)) {found.push(`body ${String(body)} Hz leaves 40 to 2000`);}
    return found;
}

// What is wrong with a mallet: no modes, a mode that never sounds or never dies, a tremolo deeper than the level.
function malletProblems({ modes, tremolo }: MalletInstrument): string[]
{
    const found = modes.length === 0 ? ["no modes"] : [];
    if (modes.some(([ratio, level, decay]) => ratio <= 0 || level < 0 || decay <= 0)) {found.push("a mode wants a ratio and decay above 0 and a level of 0 or more");}
    const depth = tremolo?.depth ?? 0;
    if (depth < 0 || depth > 1) {found.push(`tremolo depth ${String(depth)} leaves 0 to 1`);}
    return found;
}

// What is wrong with a choir: too few or too many singers.
function choirProblems({ voices = 3 }: ChoirInstrument): string[]
{
    return Number.isInteger(voices) && voices >= 1 && voices <= 4 ? [] : [`${String(voices)} voices, wants 1 to 4`];
}

// What is wrong with a track's fixed note: a pitched drum needs one, and it must be in range.
function fixedNoteProblems(instrument: Instrument, track: Track): string[]
{
    const range = instrumentRange(instrument);
    if (!range) {return [];}
    const fixed = instrument.kind === "fm" || instrument.kind === "sid" ? instrument.note : undefined;
    if (fixed === undefined) {return "drum" in track ? [`a drum track's ${instrument.kind} needs a fixed note`] : [];}
    return fixed < range[0] || fixed > range[1] ? [`fixed note ${String(fixed)} is outside ${instrument.kind}'s ${String(range[0])} to ${String(range[1])}`] : [];
}

// What is wrong with a sampled instrument: its fallback must be synthesized and sound, and a damper's fade positive.
function sampledProblems({ fallback, release = 0.15 }: SampledInstrument, track: Track): string[]
{
    const found = fallback.kind === "sampled" ? ["a sampled fallback, wants a synthesized one"] : settingsProblems(fallback, track).map(problem => `fallback: ${problem}`);
    if (!(release > 0)) {found.push(`release ${String(release)}, wants more than 0`);}
    return found;
}

// What is wrong with one track's instrument settings, beyond its notes' range.
function settingsProblems(instrument: Instrument, track: Track): string[]
{
    const found = fixedNoteProblems(instrument, track);
    if (instrument.kind === "sampled") {found.push(...sampledProblems(instrument, track));}
    if (instrument.kind === "fm") {found.push(...fmProblems(instrument));}
    if (instrument.kind === "analog") {found.push(...analogProblems(instrument));}
    if (instrument.kind === "sid") {found.push(...sidProblems(instrument));}
    if (instrument.kind === "string") {found.push(...stringProblems(instrument));}
    if (instrument.kind === "mallet") {found.push(...malletProblems(instrument));}
    if (instrument.kind === "choir") {found.push(...choirProblems(instrument));}
    return found;
}

/** What is wrong with a score's instrument settings, as messages: an FM operator wired to one after it, a pitched drum with no fixed note, a pulse width outside the period, a modelled voice set up unsoundly. */
export function instrumentProblems(score: Score): string[]
{
    return score.tracks.flatMap(track => settingsProblems(track.instrument, track).map(problem => `${track.name}: ${problem}`));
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
        report.problems.push(...outOfRange(score), ...instrumentProblems(score));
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

/** The trim that renders a score at `target` RMS, found in up to `rounds` renders since the limiter bends the scale near the top, stopping at one within `tolerance` of it; `onRender` hears of each render. */
export async function levelTrim(score: Score, target = targetRms, rounds = 6, tolerance = 0.0005, onRender?: () => void): Promise<number>
{
    let trim = score.trim;
    for (let round = 0; round < rounds; round++)
    {
        onRender?.();
        const { rms } = levels(await renderScore({ ...score, trim }));
        if (Math.abs(rms / target - 1) < tolerance) {break;}
        trim *= target / rms;
    }
    return trim;
}

// Levelling a song renders only the first bars of its loudest section (a chorus's first half holds
// its crash and hook at full energy), at most three times: each render after the first corrects the
// trim the one before measured, and a render within a percent of the target ends it early.
const songLevelBars = 4;
const songRounds = 3;
const songTolerance = 0.01;

/** Levels a song as it starts to play: the trim that brings the first bars of its loudest section (by energy, normally the last chorus) to the target RMS, rendered offline on their own from the song's own trim (a guess, e.g. the last song's in its style, saves renders), with the section, the bars rendered, the renders and the seconds it took. */
export async function levelSong(score: Score): Promise<{ trim: number; section: ScoreSection; bars: number; renders: number; seconds: number }>
{
    const began = performance.now();
    const index = loudestSection(score);
    const section = score.sections?.[index];
    if (!section) {throw new Error(`${score.name} is no song`);}
    const cut = sectionScore(score, index, songLevelBars);
    let renders = 0;
    const trim = await levelTrim(cut, targetRms, songRounds, songTolerance, () => { renders++; });
    return { trim, section, bars: cut.bars, renders, seconds: (performance.now() - began) / 1000 };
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
    same("production", a.production ?? null, b.production ?? null);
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
        same(`${where} role`, track.role, other.role);
        same(`${where} expression`, [track.lanes ?? null, track.human ?? 0, track.glide ?? null], [other.lanes ?? null, other.human ?? 0, other.glide ?? null]);
        const mix = (t: Track): unknown[] => [t.pan ?? 0, t.room ?? 0, t.echo ?? 0, t.plate ?? 0, t.hall ?? 0, t.gated ?? 0, t.delay ?? 0, t.drive ?? 0, t.gate ?? 0.9, t.chorus ?? null];
        same(`${where} mix`, mix(track), mix(other));
        const barsB = bars(eventsB, index);
        const differing = bars(eventsA, index).flatMap((bar, i) => bar === barsB[i] ? [] : [i + 1]);
        same(`${where} bars whose notes differ`, differing, allowed[track.name] ?? []);
    });
    return found;
}

/** A reference recipe in its own key and in two others of its mode, a fourth and a sixth up. */
export function keyVariants(recipe: Recipe): Recipe[]
{
    return [0, 5, 9].map(shift => ({ ...recipe, key: { ...recipe.key, tonic: shift === 0 ? recipe.key.tonic : tonicName(pitchClass(recipe.key.tonic) + shift) } }));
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

/** Every library tune on every machine but the original, at its trim there (1 until levelled). */
export function machineTunes(): Score[]
{
    return machines.filter(machine => machine.id !== "original").flatMap(machine => library.map(score => onMachine(score, machine.id)));
}

/** Measures every library tune's trim, each style's (on its reference recipe), each machine voice's (on its audition) and each library tune's on each machine, and returns the four trim files, `src/library/trims.json`, `src/blocks/trims.json`, `src/machines/trims.json` and `src/machines/tune-trims.json`, as text to paste in. A manual step, from the console of the built page. */
export async function level(): Promise<{ library: string; blocks: string; machines: string; tunes: string }>
{
    const round = (trim: number): number => Math.round(trim * 10_000) / 10_000;
    const tunes: Record<string, number> = {};
    // A song kept in the library is levelled as it plays, so it has no trim.
    const loops = library.filter(score => !score.sections);
    for (const score of loops) {tunes[score.id] = round(await levelTrim(score));}
    const styles = Object.fromEntries(Object.entries(await levelStyleTrims()).map(([id, trim]) => [id, round(trim)]));
    const voices: Record<string, number> = {};
    for (const score of auditions) {voices[score.id] = round(await levelTrim(score));}
    // Each search starts from the tune's own trim, which is closer than 1.
    const onMachines: Record<string, Record<string, number>> = {};
    for (const machine of machines.filter(entry => entry.id !== "original"))
    {
        const trims: Record<string, number> = {};
        for (const score of loops) {trims[score.id] = round(await levelTrim({ ...onMachine(score, machine.id), trim: score.trim }));}
        onMachines[machine.id] = trims;
    }
    const json = (data: unknown): string => `${JSON.stringify(data, null, 4)}\n`;
    const files = { library: json(tunes), blocks: json(styles), machines: json(voices), tunes: json(onMachines) };
    console.log(`src/library/trims.json:\n${files.library}\nsrc/blocks/trims.json:\n${files.blocks}\nsrc/machines/trims.json:\n${files.machines}\nsrc/machines/tune-trims.json:\n${files.tunes}`);
    return files;
}

/** A stand-in melody for a progression that has no written one in the style's meter: each chord's root, third, fifth and third, a beat each, so a pairing compiles and sounds with a lead. */
export function guideMelody(progression: Progression, meter: Meter): WrittenMelody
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

// The render check's limits. The level window and the peak limit hold for every tune; a trim is
// stale when its tune no longer renders within 1 % of the target RMS; a bar quieter than about
// -46 dBFS counts as silent; and two renders may differ by a few float32 steps, since Chromium's
// oscillators are not bit-exact, but by nothing above -120 dBFS.
const rmsWindow = [0.05, 0.08] as const;
const peakLimit = 0.5;
const silentBar = 0.005;
const trimTolerance = 0.01;
const sameSamples = 1e-6;
// A pairing carries a stand-in melody whose notes meet the accompaniment's by chance, and the
// limiter (threshold 0.5, 3 ms attack) lets the odd transient through: allow it that much overshoot.
const pairingPeakLimit = 0.52;

// What is wrong with one render report, by the render check's limits.
function judge(report: RenderReport & { difference?: number }, peak: number, onTarget: boolean): string[]
{
    const found = [...report.problems];
    if (found.some(problem => problem.startsWith("does not compile"))) {return found;}
    if (report.rms < rmsWindow[0] || report.rms > rmsWindow[1]) {found.push(`RMS ${report.rms.toFixed(4)} is outside ${rmsWindow.join(" to ")}`);}
    if (report.peak > peak) {found.push(`peak ${report.peak.toFixed(3)} is above ${String(peak)}`);}
    if (report.quietestRms < silentBar) {found.push(`bar ${String(report.quietestBar)} is silent (RMS ${report.quietestRms.toFixed(5)})`);}
    if (onTarget && Math.abs(report.rms / targetRms - 1) > trimTolerance) {found.push(`trim is stale: RMS ${report.rms.toFixed(4)}, wants ${String(targetRms)}; run await larksong.level() in the page`);}
    if (report.difference !== undefined && !(report.difference <= sameSamples)) {found.push(`two renders differ by up to ${String(report.difference)}`);}
    return found;
}

/**
 * The render check, one render at a time so it stays light: every library tune, every style's
 * reference recipe in three keys, every machine voice's audition and every library tune on every
 * machine rendered twice (in level, no
 * silent bar, trim on target, the same samples twice), and with `pairings` every pairing with a
 * stand-in melody once. A manual step, in no gate: run it from the console of the built page in
 * Chrome. Logs a line per tune as it goes.
 */
export async function renderCheck(options: { pairings?: boolean } = {}): Promise<{ lines: string[]; failures: string[] }>
{
    const lines: string[] = [];
    const failures: string[] = [];
    const record = (report: RenderReport & { difference?: number }, problems: readonly string[]): void =>
    {
        const differ = report.difference === undefined ? "" : `  renders differ ${report.difference.toExponential(1)}`;
        const line = `${report.id}: peak ${report.peak.toFixed(3)}  RMS ${report.rms.toFixed(4)}  quietest bar ${String(report.quietestBar)} ${report.quietestRms.toFixed(4)}${differ}${problems.length > 0 ? `  FAILS: ${problems.join("; ")}` : ""}`;
        lines.push(line);
        console.log(line);
        failures.push(...problems.map(problem => `${report.id}: ${problem}`));
    };
    // A song kept in the library is levelled as it plays, so it is judged by no trim here.
    for (const score of library.filter(entry => !entry.sections))
    {
        const report = await inspect(score);
        record(report, judge(report, peakLimit, true));
    }
    for (const { recipe: own } of references)
    {
        for (const [index, recipe] of keyVariants(own).entries())
        {
            const report = await inspect(compile(recipe, blocks));
            record(report, judge(report, peakLimit, index === 0));
        }
    }
    for (const score of [...auditions, ...machineTunes().filter(entry => !entry.sections)])
    {
        const report = await inspect(score);
        record(report, judge(report, peakLimit, true));
    }
    if (options.pairings)
    {
        for (const pairing of pairings())
        {
            const report = await inspectPairing(pairing);
            record(report, judge(report, pairingPeakLimit, false));
        }
    }
    console.log(failures.length > 0 ? `Render check failed:\n${failures.join("\n")}` : "Render check passed.");
    return { lines, failures };
}
