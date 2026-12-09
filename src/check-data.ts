// The checks that need no audio, run in Node by `pnpm run test` (part of `ok` and `qa`) in a few
// seconds: every library tune, machine-voice audition and recipe, on every machine too, compiles with its notes in range
// and its instruments wired soundly, no trim file names a tune, style or voice that isn't there,
// every reference recipe survives its link and reproduces
// the library tune it was written from, every pairing of style and progression compiles (with a
// stand-in melody and with generated ones), the melody generator's rules hold over many seeds, on
// every motif too, which must mostly come out as written, the
// workshop's dice keep what is locked and always make a recipe that compiles, the verdict
// export reads back as written, and the chords, the note marks and lanes, the production effects, the 1980s, modelled and sampled voices, the sample pack's manifest, the written test song, the rolled songs, the song arrangements, the synth-pop styles with their reference songs and the song workshop's dice hold (see check-chords.ts, check-expression.ts, check-production.ts, check-voices.ts, check-samples.ts, check-song.ts, check-song-melody.ts, check-arrangement.ts, check-styles.ts and check-song-workshop.ts). Levels need a render, a manual step: see renderCheck in check.ts.

import { blocks, references } from "./blocks/index.ts";
import { differences, guideMelody, instrumentProblems, keyVariants, machineTunes, outOfRange, pairings } from "./check.ts";
import { arrangementCheck } from "./check-arrangement.ts";
import { chordProblems } from "./check-chords.ts";
import { expressionCheck } from "./check-expression.ts";
import { mixCheck } from "./check-mix.ts";
import { productionCheck } from "./check-production.ts";
import { samplesCheck } from "./check-samples.ts";
import { songCheck } from "./check-song.ts";
import { songMelodyCheck } from "./check-song-melody.ts";
import { songWorkshopCheck } from "./check-song-workshop.ts";
import { stylesCheck } from "./check-styles.ts";
import { voicesCheck } from "./check-voices.ts";
import type { Chord, Meter, Mode } from "./harmony.ts";
import { degreeOffset, meters, modes } from "./harmony.ts";
import { library } from "./library/index.ts";
import libraryTrims from "./library/trims.json" with { type: "json" };
import { defaultMachine, detentAngle, detentsIn, linkHash, machineFromParams, machineIndex, ratingRef, splitRatingRef, stepMachine } from "./machine-switch.ts";
import { auditions, auditionTrimIds } from "./machines/auditions.ts";
import { machines, machineTrims, onMachine } from "./machines/index.ts";
import type { ComposedMelody, MelodyNote, MotifBars, MotifNote } from "./melody.ts";
import { chordAt, chordTones, composeMelody, densities, forms, generateMelody, isCrossRelation, parseCell, parseMotif, strongSteps } from "./melody.ts";
import { compileScore } from "./notation.ts";
import { barStepAfter, eventCursor, stepOffset } from "./player.ts";
import { sequence } from "./random.ts";
import type { Rating } from "./ratings.ts";
import { formatRatings, parseRatings } from "./ratings.ts";
import type { Accompaniment, Recipe, Style } from "./recipe.ts";
import { accompanimentFor, compile, currentGenerator, decodeRecipe, encodeRecipe, generators, progressionBars } from "./recipe.ts";
import type { Role, Score } from "./score.ts";
import type { Part } from "./workshop.ts";
import { fittingMotifs, melodyFits, parts, rollRecipe } from "./workshop.ts";

/** What the generator's rules come to over many melodies: the extremes, a variety report per style, and the melodies that broke a rule. */
export interface MelodyReport {
    melodies: number;
    progressions: number;
    /** The smallest share of moves that are steps (one or two semitones; a repeated note is no move) in any melody: reported, not required. */
    fewestSteps: number;
    widestMove: number;
    widestSpan: number;
    /** Per style: how many different first bars, how many different bar rhythms a tune has on average, and how often each form and development comes up. */
    variety: string[];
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

// The pitch classes (above the tonic) a chord forbids: for each of its tones outside the mode, the
// mode's own note of that degree (B♭ under a G major V in C minor), which would grind against it,
// and the mode's note an augmented second below it (A♭ there), which melodic minor raises.
function clashes(chord: Chord, mode: Mode): number[]
{
    const scale = modes[mode];
    const degree = scale.indexOf(chord.root % 12);
    return degree < 0 ? [] : chordTones(chord).flatMap((tone, k) =>
    {
        const natural = scale[(degree + 2 * k) % 7] ?? tone;
        const below = (tone + 9) % 12;
        return natural === tone ? [] : [natural, ...scale.includes(below) ? [below] : []];
    });
}

// Where a melody breaks the harmony: a strong beat that isn't a tone of its chord, or a note that clashes with the chord at its onset.
function harmonyProblems(melody: readonly (readonly MelodyNote[])[], bars: readonly (readonly Chord[])[], meter: Meter, mode: Mode, tonic: number): string[]
{
    const stepsPerBar = meters[meter].bar;
    const degree = (note: number): number => ((note - tonic) % 12 + 12) % 12;
    const found: string[] = [];
    melody.forEach((bar, b) =>
    {
        const chords = bars[b] ?? [];
        const starts = noteStarts(bar);
        for (const step of strongSteps(meter, chords.length))
        {
            const note = bar[starts.filter(start => start <= step).length - 1]?.note;
            const chord = chordAt(chords, step, stepsPerBar);
            if (note !== null && note !== undefined && chord && !chordTones(chord).includes(degree(note))) {found.push(`bar ${String(b + 1)} step ${String(step)} is not a chord tone`);}
        }
        bar.forEach((entry, i) =>
        {
            const chord = chordAt(chords, starts[i] ?? 0, stepsPerBar);
            if (entry.note !== null && chord && clashes(chord, mode).includes(degree(entry.note))) {found.push(`bar ${String(b + 1)} step ${String(starts[i] ?? 0)} clashes with the chord`);}
        });
    });
    const notes = melody.flatMap((bar, b) => bar.flatMap(entry => entry.note === null ? [] : [{ note: entry.note, bar: b + 1 }]));
    notes.slice(1).forEach((entry, i) =>
    {
        const before = notes[i];
        if (before && isCrossRelation(before.note, entry.note, tonic, mode)) {found.push(`bar ${String(entry.bar)}: a cross relation from the note before`);}
    });
    return found;
}

// How a melody moves: the share of steps among the moves that change pitch (a repeated note is no
// move), its widest move and span, and the moves that break a rule: a leap over an octave, a span
// over a twelfth, a leap of a fourth or more that doesn't turn back by step.
function motionOf(melody: readonly (readonly MelodyNote[])[]): { steps: number; widestMove: number; span: number; problems: string[] }
{
    const notes = melody.flat().flatMap(entry => entry.note === null ? [] : [entry.note]);
    const moves = notes.slice(1).map((note, i) => note - (notes[i] ?? note));
    const changes = moves.filter(move => move !== 0);
    const steps = changes.filter(move => Math.abs(move) <= 2).length / Math.max(1, changes.length);
    const widestMove = Math.max(...moves.map(Math.abs));
    const span = Math.max(...notes) - Math.min(...notes);
    const problems: string[] = [];
    if (widestMove > 12) {problems.push(`a leap of ${String(widestMove)} semitones`);}
    if (span > 19) {problems.push(`spans ${String(span)} semitones`);}
    const unanswered = moves.findIndex((move, i) =>
    {
        const next = moves[i + 1];
        return Math.abs(move) >= 5 && next !== undefined && !(Math.abs(next) <= 2 && next !== 0 && Math.sign(next) === -Math.sign(move));
    });
    if (unanswered >= 0) {problems.push(`the leap into note ${String(unanswered + 2)} doesn't turn back by step`);}
    return { steps, widestMove, span, problems };
}

const percent = (count: number, total: number): string => `${(count / Math.max(1, total) * 100).toFixed(0)} %`;

// Counts as "name 25 %", in a fixed order.
function shares(counts: ReadonlyMap<string, number>, names: readonly string[]): string
{
    const total = [...counts.values()].reduce((sum, count) => sum + count, 0);
    return names.map(name => `${name} ${percent(counts.get(name) ?? 0, total)}`).join(", ");
}

/** Generates a melody with the current generator for every style (its meter, lead range and rhythm cells) and progression with each of `seeds` seeds, in a key that moves with the seed and the densities in turn, twice each, holds each to the rules that guard against mistakes (strong beats on chord tones, no clash with the chord, no leap over an octave, a leap turned back by step, a span within a twelfth, the same notes twice) and reports how varied they come out. */
export function inspectMelodies(seeds: number): MelodyReport
{
    const report: MelodyReport = { melodies: 0, progressions: blocks.progressions.length, fewestSteps: 1, widestMove: 0, widestSpan: 0, variety: [], problems: [] };
    const problem = (message: string): void =>
    {
        if (report.problems.length < 20) {report.problems.push(message);}
    };
    const rhythm = (bar: readonly MelodyNote[] | undefined): string => (bar ?? []).map(entry => entry.note === null ? -entry.length : entry.length).join(" ");
    for (const style of blocks.styles)
    {
        const openings = new Set<string>();
        const formCounts = new Map<string, number>();
        const developmentCounts = new Map<string, number>();
        let barRhythms = 0;
        let tunes = 0;
        for (const progression of blocks.progressions)
        {
            const bars = progressionBars(progression);
            for (let seed = 1; seed <= seeds; seed++)
            {
                const density = densities[seed % densities.length] ?? "medium";
                const request = { bars, tonic: seed % 12, mode: progression.mode, meter: style.meter, range: style.lead.range, density, cells: style.cells, seed, avoidCrossRelations: true };
                const where = `${style.id} over ${progression.id}, ${density} seed ${String(seed)}`;
                let composed: ComposedMelody;
                try
                {
                    composed = composeMelody(request);
                }
                catch (error)
                {
                    problem(`${where}: ${String(error)}`);
                    continue;
                }
                const melody = composed.bars;
                report.melodies++;
                if (JSON.stringify(generateMelody(request)) !== JSON.stringify(melody)) {problem(`${where}: two runs differ`);}
                for (const found of harmonyProblems(melody, bars, style.meter, progression.mode, request.tonic)) {problem(`${where}: ${found}`);}
                const motion = motionOf(melody);
                report.fewestSteps = Math.min(report.fewestSteps, motion.steps);
                report.widestMove = Math.max(report.widestMove, motion.widestMove);
                report.widestSpan = Math.max(report.widestSpan, motion.span);
                for (const found of motion.problems) {problem(`${where}: ${found}`);}
                openings.add(rhythm(melody[0]));
                barRhythms += new Set(melody.map(bar => rhythm(bar))).size;
                tunes++;
                const form = `${String(melody.length)} bars ${composed.form}`;
                formCounts.set(form, (formCounts.get(form) ?? 0) + 1);
                for (const development of composed.developments) {developmentCounts.set(development, (developmentCounts.get(development) ?? 0) + 1);}
            }
        }
        const formNames = ([16, 8] as const).map(bars => forms[bars].map(form => `${String(bars)} bars ${form.name}`));
        const missing = formNames.flat().filter(name => !formCounts.has(name));
        if (missing.length > 0) {problem(`${style.id}: the form ${missing.join(", ")} never comes up`);}
        const formShares = formNames.map(names => shares(new Map(names.map(name => [name.replace(/^\d+ bars /, ""), formCounts.get(name) ?? 0])), names.map(name => name.replace(/^\d+ bars /, ""))));
        report.variety.push(`${style.id}: ${String(openings.size)} different first bars, ${(barRhythms / Math.max(1, tunes)).toFixed(1)} bar rhythms a tune; forms over 16 bars ${formShares[0] ?? ""}, over 8 ${formShares[1] ?? ""}; developed bars ${shares(developmentCounts, ["repeat", "sequence", "inversion", "fragmentation"])}`);
    }
    return report;
}

/** What the motifs come to: how many melodies were made on one, and per motif how often its first bar came out note for note. */
export interface MotifReport {
    melodies: number;
    /** Per motif, the share of its melodies whose first bar came out as written (up to the octave), and of its first bar's notes that did. */
    fidelity: { id: string; whole: number; notes: number }[];
    problems: string[];
}

/** The fewest motifs, and the share of its notes a motif must keep on average, or its writing fights the rules. */
const motifCount = 30;
const motifFidelity = 0.8;

// The motif blocks themselves: enough of them, ids unique and link-safe, lines that parse in their meter, a motif for every style's meter.
function motifProblems(): string[]
{
    const found: string[] = [];
    if (blocks.motifs.length < motifCount) {found.push(`${String(blocks.motifs.length)} motifs, wants at least ${String(motifCount)}`);}
    const ids = blocks.motifs.map(motif => motif.id);
    found.push(...ids.filter((id, i) => ids.indexOf(id) !== i).map(id => `motif ${id} appears twice`));
    found.push(...ids.filter(id => !/^[a-z0-9-]+$/.test(id)).map(id => `motif id "${id}" is not lowercase letters, digits and "-"`));
    for (const motif of blocks.motifs)
    {
        try
        {
            parseMotif(motif.line, motif.meter);
        }
        catch (error)
        {
            found.push(`motif ${motif.id}: ${String(error)}`);
        }
    }
    found.push(...blocks.styles.filter(style => fittingMotifs(blocks, style.id).length === 0).map(style => `style ${style.id} has no motif in ${style.meter}`));
    return found;
}

// How many of the motif's first-bar notes a melody plays as written (up to the octave, moved to the
// first chord), or null when its first bar doesn't have the motif's rhythm. The first bar is written
// over the tonic chord; a second meets the progression's chord and bends to it, so it isn't counted.
function firstBarFidelity(melody: readonly (readonly MelodyNote[])[], motif: MotifBars, chords: readonly (readonly Chord[])[], mode: Mode, tonic: number): { kept: number; notes: number } | null
{
    const root = Math.max(0, modes[mode].indexOf((chords[0]?.[0]?.root ?? 0) % 12));
    const wanted = (chords[0]?.length ?? 1) === 1 ? motif[0] ?? [] : [];
    const played = wanted.length === 0 ? [] : melody[0] ?? [];
    const differs = (entry: MelodyNote, note: MotifNote | undefined): boolean => !note || entry.length !== note.length || (entry.note === null) !== (note.degree === null);
    if (played.length !== wanted.length || played.some((entry, i) => differs(entry, wanted[i]))) {return null;}
    const offsets = wanted.map(note => note.degree === null ? null : tonic + degreeOffset(mode, note.degree + root + 1) + note.alter);
    const octaves = played.flatMap((entry, i) => entry.note === null || offsets[i] === null ? [] : [entry.note - (offsets[i] ?? 0)]);
    const count = (octave: number): number => octaves.filter(found => found === octave).length;
    const octave = [...new Set(octaves)].sort((a, b) => count(b) - count(a))[0] ?? 0;
    return { kept: count(octave), notes: octaves.length };
}

/** Generates melodies on every motif, for every style in its meter and every progression with each of `seeds` seeds, holds them to the generator's rules (as inspectMelodies does) and reports how faithfully the motif came out. */
export function inspectMotifs(seeds: number): MotifReport
{
    const report: MotifReport = { melodies: 0, fidelity: [], problems: [] };
    const problem = (message: string): void =>
    {
        if (report.problems.length < 20) {report.problems.push(message);}
    };
    for (const motif of blocks.motifs)
    {
        let bars: ReturnType<typeof parseMotif>;
        try
        {
            bars = parseMotif(motif.line, motif.meter);
        }
        catch
        {
            continue;
        }
        let whole = 0;
        let kept = 0;
        let notes = 0;
        let tunes = 0;
        for (const style of blocks.styles.filter(entry => entry.meter === motif.meter))
        {
            for (const progression of blocks.progressions)
            {
                const chords = progressionBars(progression);
                for (let seed = 1; seed <= seeds; seed++)
                {
                    const density = densities[seed % densities.length] ?? "medium";
                    const request = { bars: chords, tonic: seed % 12, mode: progression.mode, meter: style.meter, range: style.lead.range, density, cells: style.cells, seed, motif: bars, avoidCrossRelations: true };
                    const where = `motif ${motif.id}, ${style.id} over ${progression.id}, ${density} seed ${String(seed)}`;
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
                    for (const found of [...harmonyProblems(melody, chords, style.meter, progression.mode, request.tonic), ...motionOf(melody).problems]) {problem(`${where}: ${found}`);}
                    const fidelity = firstBarFidelity(melody, bars, chords, progression.mode, request.tonic);
                    if (!fidelity)
                    {
                        problem(`${where}: the motif's rhythm did not come out`);
                        continue;
                    }
                    kept += fidelity.kept;
                    notes += fidelity.notes;
                    if (fidelity.kept === fidelity.notes) {whole++;}
                    tunes++;
                }
            }
        }
        const fidelity = { id: motif.id, whole: whole / Math.max(1, tunes), notes: kept / Math.max(1, notes) };
        report.fidelity.push(fidelity);
        if (fidelity.notes < motifFidelity) {problem(`motif ${motif.id} keeps ${percent(kept, notes)} of its notes, wants ${percent(motifFidelity, 1)}`);}
    }
    return report;
}

// Every style's rhythm cells parse in its meter, at least eight different ones per density.
function cellProblems(): string[]
{
    return blocks.styles.flatMap(style => densities.flatMap(density =>
    {
        const cells = style.cells[density];
        const found: string[] = [];
        for (const cell of cells)
        {
            try
            {
                parseCell(cell, style.meter);
            }
            catch (error)
            {
                found.push(`style ${style.id}: ${String(error)}`);
            }
        }
        if (new Set(cells).size < 8) {found.push(`style ${style.id} has ${String(new Set(cells).size)} ${density} rhythm cells, wants at least 8`);}
        return found;
    }));
}

// Accompaniments that between them play every variant of a style in both sections: the nth plays each group's nth variant in A (its last, where it has fewer) and the next one in B.
function coveringAccompaniments(style: Style): Accompaniment[]
{
    const groups = style.groups ?? [];
    const most = Math.max(0, ...groups.map(group => group.variants.length));
    return Array.from({ length: most + 1 }, (_, n) => ({
        A: groups.map(group => Math.min(n, group.variants.length)),
        B: groups.map(group => Math.min((n + 1) % (most + 1), group.variants.length)),
    }));
}

// Seeded accompaniment picks over many seeds: every variant of every style comes up in both
// sections, a written melody and generator 1 play the tracks as written, and a seed picks the same twice.
function accompanimentProblems(): string[]
{
    const found: string[] = [];
    for (const style of blocks.styles)
    {
        const seen = { A: new Set<string>(), B: new Set<string>() };
        for (let seed = 0; seed < 500; seed++)
        {
            const melody = { seed, density: "medium" as const, generator: currentGenerator };
            const picked = accompanimentFor(style, melody);
            if (JSON.stringify(picked) !== JSON.stringify(accompanimentFor(style, melody))) {found.push(`style ${style.id}: seed ${String(seed)} picks two accompaniments`);}
            for (const section of ["A", "B"] as const) {picked[section].forEach((index, g) => seen[section].add(`${String(g)}.${String(index)}`));}
        }
        const wanted = (style.groups ?? []).flatMap((group, g) => Array.from({ length: group.variants.length + 1 }, (_, index) => `${String(g)}.${String(index)}`));
        for (const section of ["A", "B"] as const)
        {
            const missing = wanted.filter(entry => !seen[section].has(entry));
            if (missing.length > 0) {found.push(`style ${style.id}: no seed picks ${missing.join(", ")} (group.variant) in ${section}`);}
        }
        for (const melody of [{ written: "x" }, { seed: 1, density: "medium" as const, generator: 1 as const }])
        {
            const picked = accompanimentFor(style, melody);
            if ([...picked.A, ...picked.B].some(index => index !== 0)) {found.push(`style ${style.id}: ${"written" in melody ? "a written melody" : "generator 1"} does not play the tracks as written`);}
        }
        if ((style.groups ?? []).length === 0) {found.push(`style ${style.id} has no accompaniment variants`);}
    }
    return found;
}

// Older generators' leads, hashed, for links the listens rated: an old version keeps compiling as it did.
// Generator 1, for links the first listen rated.
const frozenLeads: readonly (readonly [string, string])[] = [
    ["1.schiptune.pfalling-leaves.kcm.t134.r1qw5l0t.ds", "1e4235cc"],
    ["1.sambient.psea-breeze.kfsx.t77.rwsb5rc.ds", "5d6334f8"],
    ["1.smusic-box-waltz.pmothlight.kcsm.t85.rvo10eq.dm", "389a6c8f"],
    ["1.smedieval-folk.preel.kfsd.t77.r8vxb04.ds", "7f4bf8fa"],
    ["1.schiptune.pcanon.kdM.t138.rume9eq.db", "707c37cf"],
    // Generator 2, for links the second listen kept (and the one with the cross relation that led to generator 3).
    ["1.sambient.pevening-walk.kdsM.t70.r1iwjdow.dm.g2", "49f5d766"],
    ["1.sambient.popen-road.kfx.t82.rtkpwnv.dm.g2", "26057cc2"],
    ["1.smusic-box-waltz.pfalling-leaves.kfsm.t76.rh7csf4.db.g2", "72f113ba"],
    ["1.scosy-guitar.pover-the-log-bridge.kgd.t96.r1b9mzxl.db.g2", "42716e5b"],
    ["1.schiptune.pwalled-town.kcsM.t143.r1dwumx0.dm.g2", "18c85bf3"],
    ["1.schiptune.plighthouse.kdm.t130.rbrxmuf.ds.g2.mcomes-in-late", "aef56641"],
];

// FNV-1a, as 8 hex digits.
function hash(text: string): string
{
    let value = 0x81_1C_9D_C5;
    for (const char of text) {value = Math.imul(value ^ char.charCodeAt(0), 0x01_00_01_93) >>> 0;}
    return value.toString(16).padStart(8, "0");
}

// The rated links of older generators whose lead no longer comes out as it was heard.
function frozenProblems(): string[]
{
    return frozenLeads.flatMap(([link, expected]) =>
    {
        const lead = compile(decodeRecipe(link), blocks).tracks[0];
        const found = lead && "line" in lead ? hash(lead.line) : "none";
        return found === expected ? [] : [`${link}: its generator no longer plays the melody that was rated (lead ${found}, was ${expected})`];
    });
}

/** Every pairing in its three keys compiled with a seeded melody in each density by every generator (one seed per recipe), and on a motif of the style's meter by the current one, its notes in range and its link decoding to the same recipe, as messages. Not rendered: a rolled tune's level is for the page that plays it. */
export function inspectSeededPairings(): { recipes: number; problems: string[] }
{
    const problems: string[] = [];
    let recipes = 0;
    for (const [index, pairing] of pairings().entries())
    {
        const progression = blocks.progressions.find(entry => entry.id === pairing.progression);
        const tempo = references.find(entry => entry.recipe.style === pairing.style)?.recipe.tempo;
        if (!progression || tempo === undefined) {continue;}
        const motifs = fittingMotifs(blocks, pairing.style);
        for (const [d, density] of densities.entries())
        {
            const seed = index * densities.length + d + 1;
            const motif = motifs[seed % Math.max(1, motifs.length)];
            const melodies = [...generators.map(generator => ({ seed, density, generator })), ...motif ? [{ seed, density, generator: currentGenerator, motif: motif.id }] : []];
            for (const melody of melodies)
            {
                const recipe: Recipe = { style: pairing.style, progression: pairing.progression, key: { tonic: pairing.tonic, mode: progression.mode }, tempo, melody };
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
        found.push(...onEveryMachine(score, "played"));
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
    // A song kept in the library is levelled as it plays and has no trim.
    const tuneIds = library.filter(score => !score.sections).map(score => score.id);
    const styleIds = blocks.styles.map(style => style.id);
    const voiceIds = auditions.map(score => score.id);
    const failures = [
        ...Object.keys(libraryTrims).filter(id => !tuneIds.includes(id)).map(id => `${id}: trim for a tune not in the library; remove it from src/library/trims.json`),
        ...Object.keys(blocks.trims).filter(id => !styleIds.includes(id)).map(id => `style ${id}: trim for a style that doesn't exist; remove it from src/blocks/trims.json`),
        ...auditionTrimIds.filter(id => !voiceIds.includes(id)).map(id => `voice ${id}: trim for a machine voice that has no audition; remove it from src/machines/trims.json`),
        ...Object.entries(machineTrims).flatMap(([machine, trims]) => machines.some(entry => entry.id === machine && machine !== "original")
            ? Object.keys(trims ?? {}).filter(id => !tuneIds.includes(id)).map(id => `${id} on ${machine}: trim for a tune not in the library; remove it from src/machines/tune-trims.json`)
            : [`machine ${machine}: trims for a machine that doesn't exist or plays tunes as written; remove it from src/machines/tune-trims.json`]),
    ];
    const unlevelled = [
        ...tuneIds.filter(id => !(id in libraryTrims)),
        ...styleIds.filter(id => !(id in blocks.trims)).map(id => `style ${id}`),
        ...voiceIds.filter(id => !auditionTrimIds.includes(id)).map(id => `voice ${id}`),
        ...machines.filter(machine => machine.id !== "original").flatMap(machine => tuneIds.filter(id => machineTrims[machine.id]?.[id] === undefined).map(id => `${id} on ${machine.id}`)),
    ];
    return { failures, unlevelled };
}

// What is wrong with a score: a note out of range, unsound instrument settings, a bar that doesn't add up.
function scoreProblems(score: Score, where = score.id): string[]
{
    try
    {
        return [...outOfRange(score), ...instrumentProblems(score)].map(problem => `${where}: ${problem}`);
    }
    catch (error)
    {
        return [`${where} does not compile: ${String(error)}`];
    }
}

// What is wrong with the written scores: the library's, the machine voices' auditions and every library tune on every machine.
function writtenProblems(): string[]
{
    return [...library, ...auditions, ...machineTunes()].flatMap(score => scoreProblems(score));
}

// The melodic roles every machine but the original must give a voice, so no tune plays half on the machine and half as written.
const melodicRoles: readonly Role[] = ["lead", "harmony", "bass", "pad", "arp"];

// What is wrong with the machines themselves: a repeated id, or a melodic role left to the tune.
function machineProblems(): string[]
{
    const found = machines.filter((machine, index) => machines.findIndex(entry => entry.id === machine.id) !== index).map(machine => `machine ${machine.id} appears twice`);
    for (const machine of machines.filter(entry => entry.id !== "original"))
    {
        found.push(...melodicRoles.filter(role => !machine.parts[role]).map(role => `machine ${machine.id} has no voice for the ${role}`));
    }
    return found;
}

// A compiled score on every machine but the original, as problems, each named `where` on the machine.
function onEveryMachine(score: Score, where: string): string[]
{
    return machines.filter(machine => machine.id !== "original").flatMap(machine => scoreProblems(onMachine(score, machine.id), `${where} on ${machine.id}`));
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
        kept("melody", JSON.stringify(next.melody) === JSON.stringify(melody), !melodyFits(blocks, melody, next.style, next.progression));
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

// Links name the machine and read it back; old links, and the original, read as before; the dial steps
// and turns through every machine and stops at the ends; verdicts are kept per tune and machine and
// export and import that way; and a switch at a bar boundary keeps the tune's timing and resumes it
// at that bar on every machine, for every library tune and reference recipe.
function machineSwitchProblems(): string[]
{
    const recipeLink = encodeRecipe(references[0]?.recipe ?? (() => { throw new Error("no reference recipe"); })());
    return [...machineLinkProblems(recipeLink), ...dialProblems(), ...machineRatingProblems(recipeLink), ...switchTimingProblems()];
}

// A hash's parameters and the machine they name.
function readHash(hash: string): { params: URLSearchParams; machine: string }
{
    const params = new URLSearchParams(hash.slice(1));
    return { params, machine: machineFromParams(params) };
}

// Each machine round-trips in tune and recipe links; the original and old links read as before.
function machineLinkProblems(recipeLink: string): string[]
{
    const found: string[] = [];
    for (const machine of machines)
    {
        for (const [kind, ref] of [["tune", library[0]?.id ?? ""], ["recipe", recipeLink]] as const)
        {
            const back = readHash(linkHash(kind, ref, machine.id));
            if (back.machine !== machine.id || back.params.get(kind) !== ref) {found.push(`machine switch: a ${kind} link on ${machine.id} reads back as ${back.params.get(kind) ?? "nothing"} on ${back.machine}`);}
        }
    }
    if (linkHash("tune", "mothlight", defaultMachine) !== "#tune=mothlight" || linkHash("recipe", recipeLink, defaultMachine) !== `#recipe=${recipeLink}`) {found.push("machine switch: a link on the original isn't written as links were before");}
    if (readHash("#tune=mothlight").machine !== defaultMachine || readHash("#tune=mothlight&machine=nope").machine !== defaultMachine) {found.push("machine switch: an old link or an unknown machine doesn't open on the original");}
    return found;
}

// The dial starts on the original, turns back to each detent, and steps through every machine, stopping at the ends.
function dialProblems(): string[]
{
    const found: string[] = [];
    if (machines[0]?.id !== defaultMachine) {found.push("machine switch: the original isn't the dial's first machine");}
    for (const machine of machines)
    {
        const index = machineIndex(machine.id);
        if (detentsIn(detentAngle(index, machines.length) - detentAngle(0, machines.length), machines.length) !== index) {found.push(`machine switch: the dial's detent for ${machine.id} doesn't turn back to it`);}
    }
    let id = defaultMachine;
    const visited = [id];
    for (let step = 1; step < machines.length + 2; step++)
    {
        id = stepMachine(id, 1);
        visited.push(id);
    }
    if (visited.at(-1) !== machines.at(-1)?.id || new Set(visited).size !== machines.length || stepMachine(defaultMachine, -1) !== defaultMachine) {found.push(`machine switch: the dial doesn't step through every machine and stop at the ends (${visited.join(", ")})`);}
    return found;
}

// Verdicts are kept per tune and machine, under the id the tune has on the machine, and export and import that way.
function machineRatingProblems(recipeLink: string): string[]
{
    const found: string[] = [];
    if (ratingRef("mothlight", defaultMachine) !== "mothlight") {found.push("machine switch: a verdict on the original isn't kept under the tune's own id");}
    for (const machine of machines)
    {
        const ref = ratingRef(recipeLink, machine.id);
        const split = splitRatingRef(ref);
        if (split.ref !== recipeLink || split.machine !== machine.id || /\s/.test(ref)) {found.push(`machine switch: the verdict reference ${ref} doesn't name ${machine.id}`);}
        const score = library[0];
        if (score && onMachine(score, machine.id).id !== ratingRef(score.id, machine.id)) {found.push(`machine switch: ${score.id} on ${machine.id} has an id that isn't its verdict reference`);}
    }
    const ratings = new Map<string, Rating>([[ratingRef("mothlight", defaultMachine), { verdict: "keep", remark: "" }], [ratingRef("mothlight", "dx7"), { verdict: "drop", remark: "too glassy" }], [ratingRef(recipeLink, "juno"), { verdict: "maybe", remark: "" }]]);
    const back = parseRatings(formatRatings(ratings, library.map(entry => entry.id), "2026-01-01"));
    if (JSON.stringify([...back.ratings].sort()) !== JSON.stringify([...ratings].sort()) || back.rejected.length > 0) {found.push("machine switch: verdicts per tune and machine don't export and import as written");}
    return found;
}

// A switch lands on the next bar after a few audio times and resumes the score's events from there.
function switchStepProblems(score: Score): string[]
{
    const found: string[] = [];
    const { events, loopSteps } = compileScore(score);
    const steps = events.map(event => event.step);
    for (const time of [0.05, 2.3, loopSteps * score.stepSeconds * 1.5 + 0.01])
    {
        const k = barStepAfter(score, 0, time);
        if (k % score.stepsPerBar !== 0 || stepOffset(score, k) < time || (k > 0 && stepOffset(score, k - score.stepsPerBar) >= time)) {found.push(`machine switch: ${score.id} at ${String(time)} s switches at step ${String(k)}, not the next bar`);}
        const { index, loop } = eventCursor(steps, loopSteps, k);
        const first = loop * loopSteps + (steps[index] ?? 0);
        const before = index > 0 ? loop * loopSteps + (steps[index - 1] ?? 0) : (loop - 1) * loopSteps + (steps.at(-1) ?? 0);
        if (first < k || before >= k) {found.push(`machine switch: ${score.id} resumed at step ${String(k)} starts at step ${String(first)}`);}
    }
    return found;
}

// Every library tune and reference recipe switches at the next bar, and no machine changes its timing, which would make a switch jump.
function switchTimingProblems(): string[]
{
    const found: string[] = [];
    for (const score of [...library, ...references.map(reference => compile(reference.recipe, blocks))])
    {
        found.push(...switchStepProblems(score));
        const changed = machines.filter(machine =>
        {
            const played = onMachine(score, machine.id);
            return played.stepsPerBar !== score.stepsPerBar || played.stepSeconds !== score.stepSeconds || played.bars !== score.bars || played.swing !== score.swing;
        });
        found.push(...changed.map(machine => `machine switch: ${score.id} on ${machine.id} changes the tune's timing, so a switch would jump`));
    }
    return found;
}

// Seeds per motif, style in its meter and progression.
const motifSeeds = 2;

// Random progressions of the richer chords the voice leading is checked over.
const voicedProgressions = 1000;

/** Every check that needs no audio, with `seeds` seeds for the melody generator on each style and progression: lines to print, and the failures. */
export function checkData(seeds: number): { lines: string[]; failures: string[] }
{
    const trims = trimProblems();
    const failures: string[] = [...trims.failures, ...ratingProblems(), ...frozenProblems(), ...cellProblems(), ...accompanimentProblems()];
    failures.push(...blocks.styles.filter(style => !references.some(reference => reference.recipe.style === style.id)).map(style => `style ${style.id} has no reference recipe`));
    failures.push(...writtenProblems(), ...machineProblems(), ...machineSwitchProblems(), ...motifProblems());
    for (const { recipe, reproduces, differs } of references)
    {
        for (const [index, variant] of keyVariants(recipe).entries()) {failures.push(...recipeProblems(variant, index === 0 && reproduces !== undefined ? { id: reproduces, differs } : null));}
    }
    const all = pairings();
    let accompanied = 0;
    for (const pairing of all)
    {
        const style = blocks.styles.find(entry => entry.id === pairing.style);
        const progression = blocks.progressions.find(entry => entry.id === pairing.progression);
        const tempo = references.find(entry => entry.recipe.style === pairing.style)?.recipe.tempo;
        if (!style || !progression || tempo === undefined) {continue;}
        const recipe: Recipe = { style: style.id, progression: progression.id, key: { tonic: pairing.tonic, mode: progression.mode }, tempo, melody: { written: "guide" } };
        for (const accompaniment of coveringAccompaniments(style))
        {
            const where = `${pairing.style} over ${pairing.progression} in ${pairing.tonic} (accompaniment A ${accompaniment.A.join(",")}, B ${accompaniment.B.join(",")})`;
            accompanied++;
            try
            {
                const score = compile(recipe, { ...blocks, melodies: [guideMelody(progression, style.meter)] }, accompaniment);
                failures.push(...outOfRange(score).map(problem => `${where}: ${problem}`), ...onEveryMachine(score, where));
            }
            catch (error)
            {
                failures.push(`${where} does not compile: ${String(error)}`);
            }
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
    const chords = chordProblems(voicedProgressions);
    failures.push(...chords.problems);
    const expression = expressionCheck();
    failures.push(...expression.problems);
    const production = productionCheck();
    failures.push(...production.problems);
    const voices = voicesCheck();
    failures.push(...voices.problems);
    const samples = samplesCheck();
    failures.push(...samples.problems);
    const song = songCheck();
    failures.push(...song.problems);
    const songMelody = songMelodyCheck();
    failures.push(...songMelody.problems);
    const arrangement = arrangementCheck();
    failures.push(...arrangement.problems);
    const styles = stylesCheck();
    failures.push(...styles.problems);
    const songWorkshop = songWorkshopCheck();
    failures.push(...songWorkshop.problems);
    const mix = mixCheck();
    failures.push(...mix.problems);
    const motifs = inspectMotifs(motifSeeds);
    failures.push(...motifs.problems.map(problem => `motif: ${problem}`));
    const byFidelity = [...motifs.fidelity].sort((a, b) => a.notes - b.notes);
    const lines = [
        ...trims.unlevelled.length > 0 ? [`Not levelled yet, playing at trim 1: ${trims.unlevelled.join(", ")} (run await larksong.level() in the page to level them)`] : [],
        `${String(library.length)} library tunes, ${String(auditions.length)} voice auditions and ${String(references.length * 3)} reference recipes compile, in range`,
        `${String(all.length)} pairings with a stand-in melody (${String(accompanied)} with every accompaniment variant in A and in B) and ${String(seeded.recipes)} with a generated one compile, in range`,
        `On each of ${String(machines.length - 1)} machines (${machines.filter(machine => machine.id !== "original").map(machine => machine.name).join(", ")}), every library tune, reference recipe and accompanied pairing compiles in range`,
        `Machine switch: links name each of ${String(machines.length)} machines and read back (old links open on the original), the dial steps through them, verdicts keep per tune and machine, and every library tune and reference recipe changes machine at the next bar with its timing kept`,
        `${String(rolls)} workshop rolls keep their locks and compile, in range`,
        `${String(frozenLeads.length)} rated links by generators 1 and 2 play as they did; every style has at least 8 rhythm cells per density`,
        `${String(melodies.melodies)} melodies by generator ${String(currentGenerator)}: every strong beat a chord tone, no clash with a chord, no cross relation, every leap turned back by step; widest move ${String(melodies.widestMove)} semitones, widest span ${String(melodies.widestSpan)}, fewest steps ${(melodies.fewestSteps * 100).toFixed(0)} % of moves`,
        "Variety (reported, not required):",
        ...melodies.variety.map(line => `  ${line}`),
        chords.line,
        expression.line,
        production.line,
        voices.line,
        samples.line,
        song.line,
        songMelody.line,
        arrangement.line,
        styles.line,
        songWorkshop.line,
        mix.line,
        `${String(blocks.motifs.length)} motifs, ${String(motifs.melodies)} melodies on them (${String(motifSeeds)} seeds per motif, style in its meter and progression) keep the generator's rules; notes of the motif's first bar kept as written (and whole first bars), least faithful first:`,
        `  ${byFidelity.map(entry => `${entry.id} ${(entry.notes * 100).toFixed(0)} % (whole ${(entry.whole * 100).toFixed(0)} %)`).join(", ")}`,
    ];
    return { lines, failures };
}
