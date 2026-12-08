// A recipe names the parts of a tune (a style, a progression, a key, a tempo and a melody) and
// compiles to a score, so the player, the check and the page never see where a tune came from.
//
// Patterns and melodies are written in the bar notation of notation.ts, with chord or scale terms
// in place of note names. A style's pattern term is "R" (the chord's root), "B" (its bass note,
// the root unless the chord is inverted), "3" or "5" (its third or fifth above the root), "C" (the
// whole chord, each tone and tension in the octave from the track's lowest note), "C1" to "C5" (the
// first to fifth note of that chord, counting up), "V" (the whole chord voice-led from the track's
// chord before, see voicing.ts), "A" (a passing note into the next chord's bass: the nearest tone of
// this chord to it, for a bass that moves), "_" for a rest, or terms in brackets sounding together, as "[R 5]". A melody's term is a scale degree from 1 to 7, with "#" or "b" in front for a note
// outside the mode. Each "'" after a term lifts it an octave and each "," lowers it. A term may
// carry note marks after its length (an accent, a glide, a bend, see notation.ts), which pass into
// the score as written.
//
// A seeded melody by generator 2 may name a hand-written motif, which the generator takes as its
// first phrase's statement and develops; the recipe and its link say which, or that there was none.

import type { Chord, Key, Meter, Mode } from "./harmony.ts";
import { chordMembers, degreeOffset, keyName, meters, noteName, parseChord, pitchClass } from "./harmony.ts";
import type { Density, MelodyNote, RhythmCells } from "./melody.ts";
import { densities, generateMelody, parseMotif } from "./melody.ts";
import { generateMelodyV1 } from "./melody-1.ts";
import { sequence } from "./random.ts";
import type { LineTrack, Score, Track } from "./score.ts";
import type { Voicing } from "./voicing.ts";
import { leadVoices } from "./voicing.ts";

/** A version of the melody generator: a seeded recipe names the one it was rolled with, and every version keeps making the notes it made. */
export type Generator = 1 | 2 | 3;

/** The generators, oldest first. */
export const generators: readonly Generator[] = [1, 2, 3];

/** The generator new rolls use. */
export const currentGenerator: Generator = 3;

/** A melody: a written melody's id, or the seed (0 to 2³² − 1), density and generator version that make one, with the motif it develops, if any (generator 2 on). */
export type Melody = { written: string } | { seed: number; density: Density; generator: Generator; motif?: string };

/** A tune named by its parts. The tempo is whole beats per minute. */
export interface Recipe {
    style: string;
    progression: string;
    key: Key;
    tempo: number;
    melody: Melody;
}

/** A chord progression in a mode, in any key: one chord per bar, or two joined by "-" for half a bar each (see parseChord in harmony.ts); a "+2" or "-1" between bars changes key by that many semitones from the next bar on. */
export interface Progression {
    id: string;
    name: string;
    mode: Mode;
    /** The bars, split by spaces, e.g. "i VII i v" or "I vi IVadd9 V7sus4 +2 I vi IV/V V". Eight or sixteen of them. */
    chords: string;
    /** The A and B sections in order, which together cover every bar. */
    sections: readonly { name: "A" | "B"; bars: number }[];
    /** A word or two for the feeling, e.g. "wistful". */
    mood: string;
}

/** How a track sounds and sits in the mix, without its notes. */
export type TrackMix = Omit<LineTrack, "line">;

/** An accompanying track: the pattern for a bar in chord terms, and the notes it may use. */
export interface PatternPart extends TrackMix {
    /** The lowest and highest note: a root is the lowest of its pitch class from the first. */
    register: readonly [number, number];
    /** The shape of a voice-led chord ("V"); close by default. */
    voicing?: Voicing;
    /** One bar each, tried in order: a bar takes the first whose notes all fit the register. */
    patterns: readonly string[];
    /** Patterns for a bar that changes chord halfway, in place of `patterns`; `patterns` by default. */
    split?: readonly string[];
    /** Patterns for the last bar of an A or a B section, in place of the others: a run into the next section. */
    ends?: Readonly<Partial<Record<"A" | "B", readonly string[]>>>;
}

/** A drum track, played as written. */
export interface DrumPart extends TrackMix {
    drum: readonly string[];
}

/** The lead that plays the melody, and the notes it may use: the melody sits in the octave that fits, nearest the middle. */
export interface LeadPart extends TrackMix {
    range: readonly [number, number];
}

/** What a variant plays on one track: patterns for a pattern track (replacing its patterns, split and ends together) or bars for a drum track. */
export type PartPatterns = Pick<PatternPart, "patterns" | "split" | "ends"> | Pick<DrumPart, "drum">;

/** Another way for some of a style's tracks to play, by track name: they change together, so they agree. */
export interface Variant {
    name: string;
    parts: Readonly<Record<string, PartPatterns>>;
}

/** Tracks that change together, and the variants they may play besides what the style writes. */
export interface VariantGroup {
    name: string;
    variants: readonly Variant[];
}

/** Which way each of a style's variant groups plays in each section: 0 for the tracks as written, n for the group's nth variant. */
export interface Accompaniment {
    A: readonly number[];
    B: readonly number[];
}

/** A style: the meter, the tempo it suits, the mix and every track's instrument and pattern. It knows nothing about any one tune. */
export interface Style {
    id: string;
    name: string;
    meter: Meter;
    tempo: readonly [number, number];
    /** The rhythm cells a generated melody's bars are made of. */
    cells: RhythmCells;
    swing?: number;
    roomSeconds: number;
    echo: { steps: number; feedback: number };
    lead: LeadPart;
    /** As written, these play the style's lab tune, which a written melody keeps. */
    tracks: readonly (PatternPart | DrumPart)[];
    /** Other patterns for groups of tracks, which a seeded recipe picks from. */
    groups?: readonly VariantGroup[];
}

/** A melody in scale degrees over a named progression and meter, so it follows the key and suits any lead. */
export interface WrittenMelody {
    id: string;
    name: string;
    progression: string;
    meter: Meter;
    /** The bars in degree terms, split by "|". */
    line: string;
}

/** A hand-written motif for the generator to develop: one or two bars in scale degrees, as over the tonic chord, in one meter. */
export interface Motif {
    id: string;
    name: string;
    meter: Meter;
    /** A word for the feeling, e.g. "playful". */
    mood: string;
    /** What makes it itself, e.g. "a leap up an octave, stepping down". */
    character: string;
    /** The bars in degree terms ("5:4" a fifth degree four steps long, "_:2" a rest), split by "|". */
    line: string;
}

/** The blocks a recipe is compiled from, and each style's trim. */
export interface Blocks {
    styles: readonly Style[];
    progressions: readonly Progression[];
    melodies: readonly WrittenMelody[];
    motifs: readonly Motif[];
    trims: Readonly<Partial<Record<string, number>>>;
}

/** A written token of a pattern or a melody: its term, its length in steps and its note marks. */
export interface Token {
    body: string;
    length: number;
    /** The note marks after its length, as notation.ts reads them, e.g. "!" or "/1*"; empty for none. */
    marks: string;
}

function find<T extends { id: string }>(list: readonly T[], id: string, what: string): T
{
    const found = list.find(item => item.id === id);
    if (!found) {throw new Error(`no ${what} "${id}"`);}
    return found;
}

/** A bar of a pattern or a melody as its tokens; throws on a bad one. */
export function tokens(bar: string, where: string): Token[]
{
    return (bar.match(/\[[^\]]+\]\S*|\S+/g) ?? []).map(token =>
    {
        const [, body, steps, marks = ""] = /^([^:]+?)(?::(\d+))?((?:[!?~*]|[\^/-]\d?)*)$/.exec(token) ?? [];
        if (body === undefined) {throw new Error(`${where}: bad token "${token}"`);}
        if (marks && body === "_") {throw new Error(`${where}: a rest takes no marks: "${token}"`);}
        return { body, length: Number(steps ?? 1), marks };
    });
}

/** The octave marks after a term ("'" up, "," down), as semitones. */
export function octaves(marks: string): number
{
    return 12 * ((marks.match(/'/g)?.length ?? 0) - (marks.match(/,/g)?.length ?? 0));
}

/** Chords written as a progression's are, bar by bar from key offset `key` (semitones above the tonic), each key change carried into the chords after it, and the key offset after the last bar; throws on a bad chord, a key change after the last bar or a bar with more than two chords. */
export function chordBars(chords: string, mode: Mode, key: number, where: string): { bars: Chord[][]; key: number }
{
    const bars: Chord[][] = [];
    let offset = key;
    const written = chords.trim().split(/\s+/);
    if (/^[+-]\d+$/.test(written.at(-1) ?? "")) {throw new Error(`${where} changes key after its last bar`);}
    for (const bar of written)
    {
        if (/^[+-]\d+$/.test(bar))
        {
            offset += Number(bar);
            continue;
        }
        bars.push(bar.split("-").map(numeral => parseChord(numeral, mode, offset)));
    }
    if (bars.some(bar => bar.length > 2)) {throw new Error(`${where}: a bar has more than two chords`);}
    return { bars, key: offset };
}

/** A progression's chords, bar by bar, each key change carried into the chords after it; throws when it isn't 8 or 16 bars covered by its sections. */
export function progressionBars(progression: Progression): Chord[][]
{
    const where = `progression ${progression.id}`;
    const { bars } = chordBars(progression.chords, progression.mode, 0, where);
    if (bars.length !== 8 && bars.length !== 16) {throw new Error(`${where} has ${String(bars.length)} bars, wants 8 or 16`);}
    if (progression.sections.reduce((sum, section) => sum + section.bars, 0) !== bars.length) {throw new Error(`${where}: its sections don't cover its bars`);}
    return bars;
}

/** A track's voice-led chord so far ("V"), carried from bar to bar: its register, shape and last notes. */
export interface Leading {
    register: readonly [number, number];
    shape: Voicing;
    notes: readonly number[] | null;
}

// The approach note into the next chord's bass: the tone of `chord` (or its bass) nearest that bass but not on it, next to where "B" plays it; on a tie the one that moves off this chord's bass, then the one below.
function approach(chord: Chord, next: Chord, tonic: number, low: number): number
{
    const target = low + ((tonic + next.root + next.bass - low) % 12 + 12) % 12;
    const members = chordMembers(chord);
    const rank = (step: number): number => Math.abs(step) * 4 + (((target + step - tonic) % 12 + 12) % 12 === members.bass ? 2 : 0) + (step > 0 ? 1 : 0);
    let best = 0;
    for (const pc of [...members.tones, ...members.tensions, members.bass])
    {
        const step = ((tonic + pc - target) % 12 + 18) % 12 - 6;
        if (step !== 0 && (best === 0 || rank(step) < rank(best))) {best = step;}
    }
    const note = target + best;
    return note < low ? note + 12 : note;
}

// The notes of one pattern term over a chord, or null for a rest; a "V" moves `leading` on, an "A" approaches `next` (the chord itself when there is none).
function voice(body: string, chord: Chord, tonic: number, leading: Leading, where: string, next: Chord): number[] | null
{
    const low = leading.register[0];
    if (body.startsWith("[") && body.endsWith("]"))
    {
        const notes = body.slice(1, -1).trim().split(/\s+/).flatMap(term => voice(term, chord, tonic, leading, where, next) ?? []);
        if (notes.length === 0) {throw new Error(`${where}: "${body}" sounds no note`);}
        return [...new Set(notes)].sort((a, b) => a - b);
    }
    const [, term, marks] = /^(C[1-5]?|[RB35VA_])([',]*)$/.exec(body) ?? [];
    if (term === undefined || marks === undefined) {throw new Error(`${where}: bad pattern term "${body}"`);}
    if (term === "_") {return null;}
    const lowest = (pc: number): number => low + ((pc - low) % 12 + 12) % 12;
    const shift = octaves(marks);
    const members = chordMembers(chord);
    const pitchClasses = [...members.tones, ...members.tensions].map(pc => pc + tonic);
    if (term === "V")
    {
        leading.notes = leadVoices(pitchClasses, leading.register, leading.shape, leading.notes);
        return leading.notes.map(note => note + shift);
    }
    if (term.startsWith("C"))
    {
        const close = [...new Set(pitchClasses.map(pc => lowest(pc) + shift))].sort((a, b) => a - b);
        if (term === "C") {return close;}
        const nth = close[Number(term.slice(1)) - 1];
        if (nth === undefined) {throw new Error(`${where}: bad pattern term "${body}"`);}
        return [nth];
    }
    if (term === "B") {return [lowest(tonic + chord.root + chord.bass) + shift];}
    if (term === "A") {return [approach(chord, next, tonic, low) + shift];}
    return [lowest(tonic + chord.root) + (term === "3" ? chord.third : term === "5" ? chord.fifth : 0) + shift];
}

// A token as the notation writes it: a rest, a note or a chord, with its length and marks.
function written(notes: readonly number[] | null, length: number, marks = ""): string
{
    const body = notes === null ? "_" : notes.length === 1 ? noteName(notes[0] ?? 0) : `[${notes.map(noteName).join(" ")}]`;
    return `${body}:${String(length)}${notes === null ? "" : marks}`;
}

// A token's marks for each piece of it split at a two-chord bar's middle: the velocity on both, a fall on the last, the rest on the first.
function pieceMarks(marks: string, piece: number, pieces: number): string
{
    if (pieces === 1) {return marks;}
    const velocity = /[!?]|\^\d/.exec(marks)?.[0] ?? "";
    const fall = /-\d?/.exec(marks)?.[0] ?? "";
    const rest = marks.replace(velocity, "").replace(fall, "");
    return `${velocity}${piece === 0 ? rest : ""}${piece === pieces - 1 ? fall : ""}`;
}

// A token's start and length, split at the middle of a two-chord bar so each half has its chord.
function pieces(at: number, length: number, half: number, split: boolean): (readonly [number, number])[]
{
    return split && at < half && at + length > half ? [[at, half - at], [half, at + length - half]] : [[at, length]];
}

/** One bar of a pattern over its one or two chords, or null when a note leaves the register; moves `leading` on only for a bar that fits. An "A" approaches the bar's second chord, or `next` (the next bar's first chord), or with none the bar's own chord. */
export function patternBar(pattern: string, chords: readonly Chord[], tonic: number, part: PatternPart, stepsPerBar: number, leading: Leading, next?: Chord): string | null
{
    const trial = { ...leading, register: part.register, shape: part.voicing ?? "close" };
    const half = stepsPerBar / 2;
    const where = `${part.name}: pattern "${pattern}"`;
    const out: string[] = [];
    let at = 0;
    for (const token of tokens(pattern, where))
    {
        const parts = pieces(at, token.length, half, chords.length === 2);
        for (const [piece, [start, length]] of parts.entries())
        {
            const chord = chords[start >= half ? chords.length - 1 : 0];
            if (!chord) {throw new Error(`${where}: a bar has no chord`);}
            const ahead = start < half && chords.length === 2 ? chords[1] : next;
            const notes = voice(token.body, chord, tonic, trial, where, ahead ?? chord);
            if (notes?.some(note => note > part.register[1])) {return null;}
            out.push(written(notes, length, pieceMarks(token.marks, piece, parts.length)));
        }
        at += token.length;
    }
    if (at !== stepsPerBar) {throw new Error(`${where} has ${String(at)} steps, wants ${String(stepsPerBar)}`);}
    Object.assign(leading, trial);
    return out.join(" ");
}

// The section each bar ends, by bar index, for the bars that end one.
function sectionEnds(progression: Progression): Map<number, "A" | "B">
{
    const ends = new Map<number, "A" | "B">();
    let bar = 0;
    for (const section of progression.sections)
    {
        bar += section.bars;
        ends.set(bar - 1, section.name);
    }
    return ends;
}

// The section each bar belongs to, by bar index.
function barSections(progression: Progression): ("A" | "B")[]
{
    return progression.sections.flatMap(section => Array.from({ length: section.bars }, () => section.name));
}

function patternTrack(parts: Readonly<Record<"A" | "B", PatternPart>>, sections: readonly ("A" | "B")[], bars: readonly Chord[][], ends: ReadonlyMap<number, "A" | "B">, tonic: number, stepsPerBar: number): LineTrack
{
    const { register: _register, voicing: _voicing, patterns: _patterns, split: _split, ends: _ends, ...mix } = parts.A;
    const leading: Leading = { register: parts.A.register, shape: parts.A.voicing ?? "close", notes: null };
    const line = bars.map((chords, b) =>
    {
        const part = parts[sections[b] ?? "A"];
        const section = ends.get(b);
        const choices = (section === undefined ? undefined : part.ends?.[section]) ?? (chords.length === 2 ? part.split : undefined) ?? part.patterns;
        for (const pattern of choices)
        {
            const bar = patternBar(pattern, chords, tonic, part, stepsPerBar, leading, (bars[b + 1] ?? bars[0])?.[0]);
            if (bar !== null) {return bar;}
        }
        throw new Error(`${part.name}: no pattern fits the register in bar ${String(b + 1)}`);
    });
    return { ...mix, line: line.join(" | ") };
}

// A drum track with each section's bars; as written when both sections play the same bars.
function drumTrack(parts: Readonly<Record<"A" | "B", DrumPart>>, sections: readonly ("A" | "B")[]): DrumPart
{
    if (parts.A.drum === parts.B.drum) {return parts.A;}
    const drum = sections.map((section, b) => parts[section].drum[b % parts[section].drum.length] ?? "");
    return { ...parts.A, drum };
}

// A track as one of its group's variants plays it (index 0: as the style writes it).
function variantPart(style: Style, part: PatternPart | DrumPart, group: number, index: number): PatternPart | DrumPart
{
    if (index === 0) {return part;}
    const variant = style.groups?.[group]?.variants[index - 1];
    if (!variant) {throw new Error(`style ${style.id} has no variant ${String(index)} in group ${String(group + 1)}`);}
    const patterns = variant.parts[part.name];
    if (!patterns) {return part;}
    const wrong = new Error(`style ${style.id}: variant ${variant.name} gives ${part.name} the wrong kind of pattern`);
    if ("drum" in part)
    {
        if (!("drum" in patterns)) {throw wrong;}
        return { ...part, drum: patterns.drum };
    }
    if ("drum" in patterns) {throw wrong;}
    const { patterns: _patterns, split: _split, ends: _ends, ...mix } = part;
    return { ...mix, ...patterns };
}

// The group a track belongs to, or -1; throws when a variant names a track the style doesn't have, or a track is in two groups.
function groupOf(style: Style, track: string): number
{
    const groups = (style.groups ?? []).flatMap((group, g) => group.variants.some(variant => track in variant.parts) ? [g] : []);
    if (groups.length > 1) {throw new Error(`style ${style.id}: track ${track} is in more than one variant group`);}
    return groups[0] ?? -1;
}

// Checks a style's variant groups: every variant names only tracks the style has, a track is in one group at most, and each part fits its track's kind.
function checkGroups(style: Style): void
{
    const names = style.tracks.map(track => track.name);
    for (const group of style.groups ?? [])
    {
        if (group.variants.length === 0) {throw new Error(`style ${style.id}: group ${group.name} has no variants`);}
        for (const variant of group.variants)
        {
            const unknown = Object.keys(variant.parts).find(name => !names.includes(name));
            if (unknown !== undefined) {throw new Error(`style ${style.id}: variant ${variant.name} names no track "${unknown}"`);}
        }
    }
    for (const track of style.tracks)
    {
        const group = groupOf(style, track.name);
        style.groups?.[group]?.variants.forEach((_, v) => variantPart(style, track, group, v + 1));
    }
}

/** The accompaniment a recipe plays: a written melody, or one by generator 1, plays the tracks as written; a seed from generator 2 on picks a variant per group, and the B section takes another one half the time. */
export function accompanimentFor(style: Style, melody: Melody): Accompaniment
{
    const groups = style.groups ?? [];
    if ("written" in melody || melody.generator === 1) {return { A: groups.map(() => 0), B: groups.map(() => 0) };}
    // Its own stream from the seed, so the melody's draws are not disturbed.
    const random = sequence((melody.seed ^ 0x2C_1B_3C_6D) >>> 0);
    const A: number[] = [];
    const B: number[] = [];
    for (const group of groups)
    {
        const choices = group.variants.length + 1;
        const a = Math.floor(random() * choices);
        const other = (a + 1 + Math.floor(random() * (choices - 1))) % choices;
        A.push(a);
        B.push(random() < 0.5 ? a : other);
    }
    return { A, B };
}

// The accompaniment in words, e.g. "drums: half-time; in B, drums: four on the floor", or "" when every group plays as written.
function accompanimentWords(style: Style, accompaniment: Accompaniment): string
{
    const named = (choice: readonly number[]): string[] => (style.groups ?? []).flatMap((group, g) =>
    {
        const index = choice[g] ?? 0;
        return index === 0 ? [] : [`${group.name}: ${group.variants[index - 1]?.name ?? "?"}`];
    });
    const a = named(accompaniment.A);
    const same = accompaniment.A.every((index, g) => index === accompaniment.B[g]);
    if (same) {return a.join(", ");}
    const b = named(accompaniment.B);
    return `${a.length > 0 ? a.join(", ") : "as written"}; in B, ${b.length > 0 ? b.join(", ") : "as written"}`;
}

// The written melody as the lead plays it in this key, in the octave that fits its range.
function leadTrack(lead: LeadPart, melody: WrittenMelody, key: Key, bars: number): LineTrack
{
    const { range, ...mix } = lead;
    const where = `melody ${melody.id}`;
    const lines = melody.line.split("|").map(bar => tokens(bar, where).map(token =>
    {
        if (token.body === "_") {return { ...token, offset: null };}
        const [, accidental, degree, marks] = /^([#b]?)([1-7])([',]*)$/.exec(token.body) ?? [];
        if (degree === undefined || marks === undefined) {throw new Error(`${where}: bad degree "${token.body}"`);}
        return { ...token, offset: degreeOffset(key.mode, Number(degree)) + (accidental === "#" ? 1 : accidental === "b" ? -1 : 0) + octaves(marks) };
    }));
    if (lines.length !== bars) {throw new Error(`${where} has ${String(lines.length)} bars, wants ${String(bars)}`);}
    const offsets = lines.flat().flatMap(token => token.offset === null ? [] : [token.offset]);
    const [low, high] = [Math.min(...offsets), Math.max(...offsets)];
    const middle = (range[0] + range[1]) / 2;
    let base: number | null = null;
    for (let tonic = pitchClass(key.tonic); tonic < 128; tonic += 12)
    {
        const fits = tonic + low >= range[0] && tonic + high <= range[1];
        if (fits && (base === null || Math.abs(tonic + (low + high) / 2 - middle) < Math.abs(base + (low + high) / 2 - middle))) {base = tonic;}
    }
    if (base === null) {throw new Error(`${where} doesn't fit ${lead.name}'s range in ${keyName(key)}`);}
    const tonic = base;
    const line = lines.map(bar => bar.map(token => `${token.offset === null ? "_" : noteName(tonic + token.offset)}:${String(token.length)}${token.marks}`).join(" "));
    return { ...mix, line: line.join(" | ") };
}

// A generated melody as the lead plays it: its notes are already in the lead's range.
function rolledTrack(lead: LeadPart, bars: readonly (readonly MelodyNote[])[]): LineTrack
{
    const { range: _range, ...mix } = lead;
    const line = bars.map(bar => bar.map(({ note, length }) => `${note === null ? "_" : noteName(note)}:${String(length)}`).join(" "));
    return { ...mix, line: line.join(" | ") };
}

// A seeded melody as the lead plays it, and the words for it in the blurb.
function seededLead(melody: { seed: number; density: Density; generator: Generator; motif?: string }, style: Style, progression: Progression, bars: Chord[][], tonic: number, blocks: Blocks): { lead: LineTrack; about: string }
{
    const { seed, density, generator } = melody;
    const motif = melody.motif === undefined ? undefined : find(blocks.motifs, melody.motif, "motif");
    if (motif && generator === 1) {throw new Error(`generator 1 takes no motif, not ${motif.id}`);}
    if (motif && motif.meter !== style.meter) {throw new Error(`motif ${motif.id} is in ${motif.meter}, style ${style.id} in ${style.meter}`);}
    const request = { bars, tonic, mode: progression.mode, meter: style.meter, range: style.lead.range, density, cells: style.cells, seed, ...motif ? { motif: parseMotif(motif.line, motif.meter) } : {}, ...generator >= 3 ? { avoidCrossRelations: true } : {} };
    const lead = rolledTrack(style.lead, generator === 1 ? generateMelodyV1(request) : generateMelody(request));
    return { lead, about: `a ${density} melody rolled from seed ${seed.toString(36)} by generator ${String(generator)}${motif ? ` on the motif ${motif.name} (${motif.character})` : ""}` };
}

/** Compiles a recipe from the blocks to a score, with the accompaniment its melody picks unless one is given; throws on anything that doesn't fit together. */
export function compile(recipe: Recipe, blocks: Blocks, accompaniment?: Accompaniment): Score
{
    const style = find(blocks.styles, recipe.style, "style");
    const progression = find(blocks.progressions, recipe.progression, "progression");
    if (recipe.key.mode !== progression.mode) {throw new Error(`progression ${progression.id} is in ${progression.mode}, not ${recipe.key.mode}`);}
    if (recipe.tempo < style.tempo[0] || recipe.tempo > style.tempo[1]) {throw new Error(`style ${style.id} plays at ${String(style.tempo[0])} to ${String(style.tempo[1])} BPM, not ${String(recipe.tempo)}`);}
    const meter = meters[style.meter];
    const bars = progressionBars(progression);
    const tonic = pitchClass(recipe.key.tonic);
    let lead: LineTrack;
    let name: string;
    let about: string;
    if ("written" in recipe.melody)
    {
        const melody = find(blocks.melodies, recipe.melody.written, "melody");
        if (melody.progression !== progression.id) {throw new Error(`melody ${melody.id} is written over ${melody.progression}, not ${progression.id}`);}
        if (melody.meter !== style.meter) {throw new Error(`melody ${melody.id} is in ${melody.meter}, style ${style.id} in ${style.meter}`);}
        lead = leadTrack(style.lead, melody, recipe.key, bars.length);
        name = melody.name;
        about = `the ${melody.name} melody`;
    }
    else
    {
        ({ lead, about } = seededLead(recipe.melody, style, progression, bars, tonic, blocks));
        name = `Seed ${recipe.melody.seed.toString(36)}`;
    }
    checkGroups(style);
    const choice = accompaniment ?? accompanimentFor(style, recipe.melody);
    const sections = barSections(progression);
    const ends = sectionEnds(progression);
    const tracks: Track[] = [
        lead,
        ...style.tracks.map(part =>
        {
            const group = groupOf(style, part.name);
            const A = group < 0 ? part : variantPart(style, part, group, choice.A[group] ?? 0);
            const B = group < 0 ? part : variantPart(style, part, group, choice.B[group] ?? 0);
            if ("drum" in A && "drum" in B) {return drumTrack({ A, B }, sections);}
            if (!("drum" in A) && !("drum" in B)) {return patternTrack({ A, B }, sections, bars, ends, tonic, meter.bar);}
            throw new Error(`style ${style.id}: ${part.name} changes kind between sections`);
        }),
    ];
    const words = accompanimentWords(style, choice);
    return {
        id: encodeRecipe(recipe),
        name,
        style: style.name,
        key: keyName(recipe.key),
        tempo: recipe.tempo,
        meter: style.meter,
        blurb: `A recipe: the ${style.name} style over the ${progression.name} progression (${progression.mood}), with ${about}${words === "" ? "" : ` (accompaniment: ${words})`}.`,
        bars: bars.length,
        stepsPerBar: meter.bar,
        stepSeconds: 60 / recipe.tempo / meter.beat,
        ...style.swing === undefined ? {} : { swing: style.swing },
        roomSeconds: style.roomSeconds,
        echo: style.echo,
        trim: blocks.trims[style.id] ?? 1,
        tracks,
    };
}

// Link format, after BeepBox's song links: a version first, so an old link keeps decoding when
// the format changes, then fields that each start with a one-letter tag, in URL-safe characters.
// Blocks are named by id, not by position, so adding or reordering blocks breaks no link.
const version = "1";
const modeLetters: Readonly<Record<Mode, string>> = { major: "M", minor: "m", dorian: "d", mixolydian: "x" };
const idPattern = /^[a-z0-9-]+$/;
const maxSeed = 0xFF_FF_FF_FF;

// A seeded melody's fields: "r" and the seed, "d" and the density's first letter, "g" and the
// generator unless it is the first, so links from before generator versions stay as they were, and
// "m" and the motif, if there is one.
function seedFields(melody: { seed: number; density: Density; generator: Generator; motif?: string }): string[]
{
    if (!densities.includes(melody.density)) {throw new Error(`density "${melody.density}" is not one of ${densities.join(", ")}`);}
    if (!generators.includes(melody.generator)) {throw new Error(`generator ${String(melody.generator)} is not one of ${generators.join(", ")}`);}
    if (melody.motif !== undefined && melody.generator === 1) {throw new Error("generator 1 takes no motif");}
    return [`r${melody.seed.toString(36)}`, `d${melody.density.charAt(0)}`, ...melody.generator === 1 ? [] : [`g${String(melody.generator)}`], ...melody.motif === undefined ? [] : [`m${melody.motif}`]];
}

/** A recipe as a short URL-safe string, e.g. "1.smusic-box-waltz.pmothlight.kem.t84.wmothlight", or with a seed, density and generator, "….r2s8f.dm.g2" (generator 1, the first, goes without "g"), and a motif, "….g2.mfanfare". */
export function encodeRecipe(recipe: Recipe): string
{
    for (const id of [recipe.style, recipe.progression, ...("written" in recipe.melody ? [recipe.melody.written] : []), ...("motif" in recipe.melody && recipe.melody.motif !== undefined ? [recipe.melody.motif] : [])])
    {
        if (!idPattern.test(id)) {throw new Error(`id "${id}" is not lowercase letters, digits and "-"`);}
    }
    if (!Number.isInteger(recipe.tempo) || recipe.tempo <= 0) {throw new Error(`tempo ${String(recipe.tempo)} is not a whole number of beats`);}
    if ("seed" in recipe.melody && !(Number.isInteger(recipe.melody.seed) && recipe.melody.seed >= 0 && recipe.melody.seed <= maxSeed)) {throw new Error(`seed ${String(recipe.melody.seed)} is not a whole number from 0 to ${String(maxSeed)}`);}
    pitchClass(recipe.key.tonic);
    const melody = "written" in recipe.melody ? [`w${recipe.melody.written}`] : seedFields(recipe.melody);
    return [version, `s${recipe.style}`, `p${recipe.progression}`, `k${keyField(recipe.key)}`, `t${String(recipe.tempo)}`, ...melody].join(".");
}

/** A key as a link's "k" field writes it, e.g. "csm" for C# minor. */
export function keyField(key: Key): string
{
    return `${key.tonic.replace("#", "s")}${modeLetters[key.mode]}`;
}

/** The key a link's "k" field names, e.g. "csm" for C# minor; throws on anything else. */
export function decodeKey(field: string): Key
{
    const [, tonic, accidental, letter] = /^([a-g])(s|b)?([Mmdx])$/.exec(field) ?? [];
    const mode = (Object.keys(modeLetters) as Mode[]).find(name => modeLetters[name] === letter);
    if (tonic === undefined || mode === undefined) {throw new Error("a link needs a key");}
    return { tonic: `${tonic}${accidental === "s" ? "#" : accidental ?? ""}`, mode };
}

// The generator a link's "g" field names; none means generator 1, which is never written out.
function decodeGenerator(version: string | undefined): Generator
{
    const generator = generators.find(entry => version === undefined ? entry === 1 : String(entry) === version);
    if (generator === undefined || version === "1") {throw new Error(`bad generator "${version ?? ""}"`);}
    return generator;
}

// A seeded melody from its link fields: the seed in base 36, the density's first letter, the generator, the motif.
function decodeSeeded(seed: string, letter: string, version: string | undefined, motif: string | undefined): Melody
{
    const value = Number.parseInt(seed, 36);
    if (!/^[0-9a-z]{1,7}$/.test(seed) || value > maxSeed) {throw new Error(`bad seed "${seed}"`);}
    const density = densities.find(name => name.charAt(0) === letter);
    if (density === undefined) {throw new Error(`bad density "${letter}"`);}
    const generator = decodeGenerator(version);
    if (motif === undefined) {return { seed: value, density, generator };}
    if (!idPattern.test(motif)) {throw new Error(`bad motif id "${motif}"`);}
    if (generator === 1) {throw new Error("a recipe link by generator 1 has no motif");}
    return { seed: value, density, generator, motif };
}

// The melody a link's "w" field names, or its "r", "d", "g" and "m" fields (seed, density's first
// letter, generator and motif; a link from before generator versions has no "g" and means generator 1).
function decodeMelody(written: string | undefined, seed: string | undefined, letter: string | undefined, version: string | undefined, motif: string | undefined): Melody
{
    if (seed === undefined && (version !== undefined || motif !== undefined)) {throw new Error("a recipe link has a generator or a motif only with a seed");}
    if ((written === undefined) === (seed === undefined)) {throw new Error("a recipe link needs a melody or a seed");}
    if (seed !== undefined && letter === undefined) {throw new Error("a seeded recipe link needs a density");}
    if (seed === undefined && letter !== undefined) {throw new Error("a recipe link has a density only with a seed");}
    if (written !== undefined)
    {
        if (!idPattern.test(written)) {throw new Error(`bad melody id "${written}"`);}
        return { written };
    }
    return decodeSeeded(seed ?? "", letter ?? "", version, motif);
}

/** The recipe a string from `encodeRecipe` names; throws on a string that isn't one. */
export function decodeRecipe(text: string): Recipe
{
    const [head, ...fields] = text.split(".");
    if (head !== version) {throw new Error(`recipe link version "${head ?? ""}" is not ${version}`);}
    const values = new Map(fields.map(field => [field.charAt(0), field.slice(1)]));
    if (values.size !== fields.length) {throw new Error("a recipe link field appears twice");}
    if ([...values.keys()].some(tag => !"spktwrdgm".includes(tag) || tag === "")) {throw new Error("a recipe link has an unknown field");}
    const style = values.get("s") ?? "";
    const progression = values.get("p") ?? "";
    const tempo = values.get("t") ?? "";
    if (!idPattern.test(style) || !idPattern.test(progression)) {throw new Error("a recipe link needs a style and a progression");}
    if (!/^[1-9]\d*$/.test(tempo)) {throw new Error("a recipe link needs a tempo");}
    return { style, progression, key: decodeKey(values.get("k") ?? ""), tempo: Number(tempo), melody: decodeMelody(values.get("w"), values.get("r"), values.get("d"), values.get("g"), values.get("m")) };
}
