// Generators 2 and 3: a melody from a seed, by rules (generator 3 adds one, about cross relations, below). The seed picks a form (A A′ B A″, AABA, ABAC, or
// call and response over sixteen bars; A A″, AA, AB or call and response over eight) and a character
// for the tune: how wide it ranges, how readily it leaps, how often it repeats a note. Each form
// gives every bar of its four-bar phrases a role: a statement in the phrase's rhythm cell, a bar
// that repeats or develops the statement (a sequence a step or a third away, an inversion, or its
// head cut off and repeated), a free bar, a half close, or the phrase's cadence. Rhythm cells come
// from the style, so a jig sounds like a jig and a waltz lilts.
//
// Strong beats take chord tones; a weak note that is not a chord tone is reached and left by step;
// over a chord with a tone outside the mode (V in minor), weak notes take the chord's tone, not the
// mode's; a leap of a fourth or more (up to an octave) turns back by step; each phrase has one
// highest note, in any of its first three bars. From generator 3 on, two neighbouring notes never
// step by a semitone between a degree's natural and altered forms (B♭ to B♮ into V in D minor), a
// cross relation; generator 2 keeps its notes. The same request gives the same notes everywhere.
//
// Pitches are found phrase by phrase: a pass back from the cadence marks which notes can still lead
// to a phrase that keeps every rule, and a pass forward takes, note by note, the one nearest a
// target (the note the bar it repeats or develops has there, a contour for a statement, else an
// arch up to the peak and down to the cadence) by an order the seed shuffles. A phrase no walk fits
// is planned again, then let a weak note leave by a third (an escape tone), and a melody with a
// phrase that still fits nothing begins again from the seed's next numbers.
//
// A request may bring a hand-written motif of one or two bars: it is then the first phrase's
// statement, in its own rhythm, its notes the targets the walk aims at most of all, so the rules
// still win where the motif would break one; the bars after it repeat and develop it as they would
// a statement of the generator's own, and a two-bar motif takes a form whose second bar may hold it.

import type { Chord, Meter, Mode } from "./harmony.ts";
import { degreeOffset, meters, modes } from "./harmony.ts";
import { sequence } from "./random.ts";

/** How many notes a bar's rhythm cell has, from long notes to running ones. */
export type Density = "sparse" | "medium" | "busy";

/** The densities, from sparse to busy. */
export const densities: readonly Density[] = ["sparse", "medium", "busy"];

/** A note (MIDI) or a rest (null), and its length in steps. */
export interface MelodyNote {
    note: number | null;
    length: number;
}

/** A style's rhythm cells by density: each a bar of note lengths in steps, "-2" a rest, "=2" a note that repeats the one before. */
export type RhythmCells = Readonly<Record<Density, readonly string[]>>;

/** A motif's note: a scale degree counted from 0 for the tonic (7 an octave up, below 0 under it) and raised or lowered by `alter` semitones, or null for a rest; with its length in steps. */
export interface MotifNote {
    degree: number | null;
    alter: number;
    length: number;
}

/** A hand-written motif as the generator takes it: one or two bars of notes, written as over the tonic chord. */
export type MotifBars = readonly (readonly MotifNote[])[];

/** What a melody is made for: the chords bar by bar (relative to the tonic), the key, meter, lead range and the style's rhythm cells, the seed, and a motif to begin with, if any. */
export interface MelodyRequest {
    bars: readonly (readonly Chord[])[];
    /** The tonic's pitch class, 0 for C. */
    tonic: number;
    mode: Mode;
    meter: Meter;
    range: readonly [number, number];
    density: Density;
    cells: RhythmCells;
    seed: number;
    motif?: MotifBars;
    /** Generator 3 on: no semitone step between a degree's natural and altered forms. */
    avoidCrossRelations?: boolean;
}

/** How a bar comes from its phrase's first: played again over its own chord, or developed. */
export type Development = "repeat" | "sequence" | "inversion" | "fragmentation";

/** A melody, with its form and how each bar that comes from its phrase's first bar was made, for the variety report. */
export interface ComposedMelody {
    bars: MelodyNote[][];
    form: string;
    developments: Development[];
}

interface Beat {
    length: number;
    rest: boolean;
    /** Repeats the note before, where the rules let it. */
    same: boolean;
    /** The note a cadence or half close lands on; the last note when none is marked. */
    arrive: boolean;
}

/** A bar's rhythm: its notes and rests in order. */
export type RhythmCell = readonly Beat[];

/** A rhythm cell from its text ("4 2 =2 -2 6"; "!" marks the note a close lands on); throws when it doesn't fill a bar of the meter. */
export function parseCell(text: string, meter: Meter): RhythmCell
{
    const cell = text.trim().split(/\s+/).map(token =>
    {
        const [, mark, digits] = /^([-=!]?)(\d+)$/.exec(token) ?? [];
        if (digits === undefined || Number(digits) <= 0) {throw new Error(`bad rhythm "${text}"`);}
        return { length: Number(digits), rest: mark === "-", same: mark === "=", arrive: mark === "!" };
    });
    const total = cell.reduce((sum, beat) => sum + beat.length, 0);
    if (total !== meters[meter].bar) {throw new Error(`rhythm "${text}" has ${String(total)} steps, a bar of ${meter} ${String(meters[meter].bar)}`);}
    if (cell.some((beat, i) => beat.same && (cell[i - 1]?.rest ?? true))) {throw new Error(`rhythm "${text}" repeats a note that isn't there`);}
    return cell;
}

/** A motif from its text: one or two bars split by "|", each note a degree ("1" to "7", "#" or "b" in front, "'" or "," after for octaves) or "_" for a rest, then ":" and its length in steps, e.g. "1:4 2:2 3:2 5:8". Throws when a bar doesn't fill the meter. */
export function parseMotif(line: string, meter: Meter): MotifBars
{
    const bars = line.split("|").map(bar => bar.trim().split(/\s+/).map(token =>
    {
        const [, body, accidental, digit, marks, length] = /^(_|([#b]?)([1-7])([',]*)):(\d+)$/.exec(token) ?? [];
        if (body === undefined || length === undefined) {throw new Error(`bad motif note "${token}" in "${line}"`);}
        if (body === "_") {return { degree: null, alter: 0, length: Number(length) };}
        const octaves = (marks?.match(/'/g)?.length ?? 0) - (marks?.match(/,/g)?.length ?? 0);
        return { degree: Number(digit) - 1 + 7 * octaves, alter: accidental === "#" ? 1 : accidental === "b" ? -1 : 0, length: Number(length) };
    }));
    if (bars.length < 1 || bars.length > 2) {throw new Error(`motif "${line}" has ${String(bars.length)} bars, wants one or two`);}
    for (const bar of bars) {parseCell(motifCell(bar), meter);}
    return bars;
}

// A motif bar's rhythm as a cell's text: a rest as "-", a note the same as the one before as "=".
function motifCell(bar: readonly MotifNote[]): string
{
    return bar.map((note, i) =>
    {
        const before = bar[i - 1];
        if (note.degree === null) {return `-${String(note.length)}`;}
        const same = before !== undefined && before.degree === note.degree && before.alter === note.alter;
        return `${same ? "=" : ""}${String(note.length)}`;
    }).join(" ");
}

// A phrase's last bar; "!" marks the long note it lands on, and notes after it lead on.
const cadences: Readonly<Record<Meter, readonly string[]>> = {
    "4/4": ["4 4 !8", "2 2 4 !8", "6 2 !8", "8 !8", "4 !12", "!12 2 2", "4 !8 2 2"],
    "3/4": ["4 !8", "!12", "2 2 !8", "!8 2 2", "6 2 !4"],
    "6/8": ["6 !6", "4 2 !6", "!12", "2 2 2 !6", "!8 2 2"],
};

// The tune's last bar: a long note, room, and a note that leads back to bar 1.
const endings: Readonly<Record<Meter, readonly string[]>> = {
    "4/4": ["!8 -4 4", "!12 -2 2", "4 !8 -2 2"],
    "3/4": ["!8 -2 2", "!6 -4 2"],
    "6/8": ["!8 -2 2", "!6 -4 2"],
};

// How often each density's cells come up, by the density asked for.
const cellWeights: Readonly<Record<Density, Readonly<Record<Density, number>>>> = {
    sparse: { sparse: 0.75, medium: 0.25, busy: 0 },
    medium: { sparse: 0.15, medium: 0.7, busy: 0.15 },
    busy: { sparse: 0, medium: 0.3, busy: 0.7 },
};

// A form is four-bar phrases, each with the rhythm cell it states (A, B or C) and a role per bar:
// "s" the statement, "f" a free bar, "x" the statement repeated or developed, "y" the statement
// answered (developed, now and then repeated), "r<phrase>.<bar>" a bar of an earlier phrase
// again, "h" a half close and "c" a cadence. The last bar of the tune is always its ending.
interface PhraseSpec {
    cell: "A" | "B" | "C";
    bars: readonly [string, string, string, string];
}

/** The forms by number of bars, each a name and its phrases. */
export const forms: Readonly<Record<8 | 16, readonly { name: string; phrases: readonly PhraseSpec[] }[]>> = {
    16: [
        { name: "A A′ B A″", phrases: [{ cell: "A", bars: ["s", "x", "f", "c"] }, { cell: "A", bars: ["r0.0", "r0.1", "f", "c"] }, { cell: "B", bars: ["s", "x", "f", "c"] }, { cell: "A", bars: ["r0.0", "r0.1", "f", "c"] }] },
        { name: "AABA", phrases: [{ cell: "A", bars: ["s", "x", "f", "h"] }, { cell: "A", bars: ["r0.0", "r0.1", "r0.2", "c"] }, { cell: "B", bars: ["s", "x", "f", "h"] }, { cell: "A", bars: ["r0.0", "r0.1", "r0.2", "c"] }] },
        { name: "ABAC", phrases: [{ cell: "A", bars: ["s", "x", "f", "h"] }, { cell: "B", bars: ["s", "x", "f", "c"] }, { cell: "A", bars: ["r0.0", "r0.1", "r0.2", "h"] }, { cell: "C", bars: ["s", "x", "f", "c"] }] },
        { name: "call and response", phrases: [{ cell: "A", bars: ["s", "h", "y", "c"] }, { cell: "A", bars: ["r0.0", "h", "y", "c"] }, { cell: "B", bars: ["s", "h", "y", "c"] }, { cell: "A", bars: ["r0.0", "h", "r0.2", "c"] }] },
    ],
    8: [
        { name: "A A″", phrases: [{ cell: "A", bars: ["s", "x", "f", "c"] }, { cell: "A", bars: ["r0.0", "r0.1", "f", "c"] }] },
        { name: "AA", phrases: [{ cell: "A", bars: ["s", "x", "f", "h"] }, { cell: "A", bars: ["r0.0", "r0.1", "r0.2", "c"] }] },
        { name: "AB", phrases: [{ cell: "A", bars: ["s", "x", "f", "h"] }, { cell: "B", bars: ["s", "x", "f", "c"] }] },
        { name: "call and response", phrases: [{ cell: "A", bars: ["s", "h", "y", "c"] }, { cell: "A", bars: ["r0.0", "h", "y", "c"] }] },
    ],
};

// A statement's shape, as semitones above its first note's target, note by note: none (the arch
// alone), a turn, a leap up or down and back, an arpeggio, repeated notes rising, an octave leap.
const contours: readonly (readonly number[])[] = [[], [0, 2, 0, -2, 0], [0, 7, 5, 4, 2], [0, -5, -3, -1, 0], [0, 4, 7, 5], [0, 0, 2, 4], [0, 12, 11, 9, 7], [0, -2, 0, 2, 4], [0, 5, 4, 2, 0]];

// The widest move between two notes: an octave. A move wider than a sixth costs extra.
const widest = 12;
const wide = 9;
// A move this wide or wider is a leap, which the next move answers by a step back.
const leap = 5;
// A phrase is walked again, with the seed's next choices, up to this many times until its steps are enough.
const tries = 8;
// How far from the tune's first note a phrase's last note may land: a fourth.
const home = 5;
// A phrase that no peak fits is planned again, up to this many times.
const rounds = 16;
// The rounds before a weak note may leave by a third.
const strictRounds = 6;
// How many times a whole melody is begun again before the generator gives up.
const starts = 4;
// The widest a tune may range: an octave and a fifth.
const widestSpan = 19;
// How hard a motif's note pulls the walk: well above a statement's contour (1) or a developed bar (1.4).
const motifPull = 3;
// How many more of the motif's phrase's moves may be other than steps, since a motif may leap.
const motifMoves = 0.25;

/** The steps in a bar that count as strong beats: the downbeat, the middle of a bar of four beats or two, and the chord change of a two-chord bar. */
export function strongSteps(meter: Meter, chords: number): number[]
{
    const { bar, beat } = meters[meter];
    const strong = (bar / beat) % 2 === 0 ? [0, bar / 2] : [0];
    return chords === 2 && !strong.includes(bar / 2) ? [...strong, bar / 2] : strong;
}

/** The chord sounding at a step of a bar of one or two chords. */
export function chordAt(chords: readonly Chord[], step: number, stepsPerBar: number): Chord | undefined
{
    return chords[chords.length === 2 && step >= stepsPerBar / 2 ? 1 : 0];
}

/** A chord's root, third and fifth as pitch classes above the tonic. */
export function chordTones(chord: Chord): number[]
{
    return [chord.root, chord.root + chord.third, chord.root + chord.fifth].map(tone => tone % 12);
}

const above = (note: number, tonic: number): number => ((note - tonic) % 12 + 12) % 12;
const isStep = (move: number): boolean => Math.abs(move) === 1 || Math.abs(move) === 2;

/** The mode's scale over a chord: each chord tone in place of the mode's note of the same degree (the raised seventh over V in minor), and an augmented second closed by raising the note below it, as melodic minor does. */
export function scaleOver(mode: Mode, chord: Chord): Set<number>
{
    const scale = [...modes[mode]];
    const degree = scale.indexOf(chord.root % 12);
    if (degree >= 0)
    {
        chordTones(chord).forEach((tone, k) => { scale[(degree + 2 * k) % 7] = tone; });
    }
    scale.sort((a, b) => a - b);
    for (let i = 1; i < scale.length; i++)
    {
        const [low, high] = [scale[i - 1] ?? 0, scale[i] ?? 0];
        if (high - low === 3) {scale[i - 1] = low + 1;}
    }
    return new Set(scale);
}

// A note moved by scale degrees in the mode; a note outside the mode moves by whole tones.
function degreeShift(note: number, degrees: number, tonic: number, mode: Mode): number
{
    const scale = modes[mode];
    const index = scale.indexOf(above(note, tonic));
    if (index < 0) {return note + 2 * degrees;}
    const moved = index + degrees;
    const octave = Math.floor(moved / 7);
    return note - (scale[index] ?? 0) + 12 * octave + (scale[moved - 7 * octave] ?? 0);
}

function pick<T>(list: readonly T[], random: () => number): T
{
    const item = list[Math.floor(random() * list.length)];
    if (item === undefined) {throw new Error("nothing to pick from");}
    return item;
}

// One of `options` by weight.
function weighted<T>(options: readonly (readonly [T, number])[], random: () => number): T
{
    let roll = random() * options.reduce((sum, [, weight]) => sum + weight, 0);
    const found = options.find(([, weight]) => (roll -= weight) < 0) ?? options.at(-1);
    if (!found) {throw new Error("nothing to pick from");}
    return found[0];
}

// Fisher–Yates on the seeded stream: sort() with a random comparator isn't the same on every engine.
function shuffled<T>(list: readonly T[], random: () => number): T[]
{
    const out = [...list];
    for (let i = out.length - 1; i > 0; i--)
    {
        const j = Math.floor(random() * (i + 1));
        [out[i], out[j]] = [out[j] as T, out[i] as T];
    }
    return out;
}

function chooseCell(request: MelodyRequest, random: () => number, avoid: readonly string[] = []): string
{
    const weights = cellWeights[request.density];
    const kind = weighted(densities.map(name => [name, weights[name]] as const), random);
    const choices = request.cells[kind].filter(cell => !avoid.includes(cell));
    return pick(choices.length > 0 ? choices : request.cells[kind], random);
}

// The onset of each element of a cell.
function onsets(cell: RhythmCell): number[]
{
    let at = 0;
    return cell.map(beat =>
    {
        const start = at;
        at += beat.length;
        return start;
    });
}

// A small change to a cell: a long note split in two, two notes joined across a weak step, or a
// weak note left out. The downbeat keeps what it has.
function varyCell(cell: RhythmCell, strong: readonly number[], random: () => number): RhythmCell
{
    const starts = onsets(cell);
    const plain = { rest: false, same: false, arrive: false };
    const isNote = (beat: Beat | undefined): boolean => beat !== undefined && !beat.rest;
    const changes: RhythmCell[] = [];
    cell.forEach((beat, i) =>
    {
        const [before, next, after] = [cell.slice(0, i), cell[i + 1], cell.slice(i + 1)];
        const weak = !strong.includes(starts[i] ?? 0);
        if (isNote(beat) && beat.length >= 4 && beat.length % 2 === 0) {changes.push([...before, { ...beat, length: beat.length / 2 }, { ...plain, length: beat.length / 2 }, ...after]);}
        if (isNote(beat) && next && isNote(next) && !strong.includes(starts[i + 1] ?? 0)) {changes.push([...before, { ...beat, length: beat.length + next.length }, ...cell.slice(i + 2)]);}
        if (isNote(beat) && weak && isNote(cell[i - 1])) {changes.push([...before, { ...plain, rest: true, length: beat.length }, ...after.map((later, j) => j === 0 ? { ...later, same: false } : later)]);}
    });
    return changes.length > 0 ? pick(changes, random) : cell;
}

/** Where a note of a repeated or developed bar comes from: the onset in the source bar, and which repetition of a fragment it is in. */
interface From {
    onset: number;
    rep: number;
}

type Transform = { kind: "repeat" } | { kind: "sequence"; degrees: number } | { kind: "inversion" } | { kind: "fragmentation"; degrees: number };

interface Source {
    phrase: number;
    bar: number;
    transform: Transform;
}

interface BarPlan {
    cell: RhythmCell;
    from: readonly (From | null)[];
    source: Source | null;
    /** Its role's letter in the form, for the record of developments. */
    role: string;
    statement: boolean;
    close: "cadence" | "half" | "ending" | null;
    /** The motif bar it plays, note for element of its cell. */
    motif: readonly MotifNote[] | null;
}

// A cell with every element that crosses the middle of the bar cut there, for a two-chord bar; the
// second piece repeats the first's note where it can, and takes over a mark to land on.
function cutAt(cell: RhythmCell, from: readonly (From | null)[], middle: number): { cell: Beat[]; from: (From | null)[] }
{
    const starts = onsets(cell);
    const out: { cell: Beat[]; from: (From | null)[] } = { cell: [], from: [] };
    cell.forEach((beat, i) =>
    {
        const start = starts[i] ?? 0;
        const end = start + beat.length;
        const source = from[i] ?? null;
        if (start >= middle || end <= middle)
        {
            out.cell.push(beat);
            out.from.push(source);
            return;
        }
        out.cell.push({ ...beat, length: middle - start, arrive: false }, { length: end - middle, rest: beat.rest, same: !beat.rest, arrive: beat.arrive });
        out.from.push(source, source === null ? null : { onset: source.onset + middle - start, rep: source.rep });
    });
    return out;
}

interface Slot {
    bar: number;
    start: number;
    length: number;
    rest: boolean;
    /** The chords at the strong steps it covers: its note must be a tone of each. Empty for a weak note. */
    chords: Chord[];
    /** The chord at its onset, whose scale a weak note takes. */
    onset: Chord;
    afterRest: boolean;
    peak: boolean;
    cadence: boolean;
    half: boolean;
    /** Lands near the tune's first note, so the next phrase can start there. */
    home: boolean;
    pickup: boolean;
    same: boolean;
    target: number;
    targetWeight: number;
    /** The note the bar it repeats or develops asks for here, once the notes it depends on are chosen. */
    motif: ((chosen: readonly number[]) => number | null) | null;
    motifWeight: number;
    tail: boolean;
    from: From | null;
}

interface Character {
    span: number;
    offset: number;
    /** What a third or wider costs, and a leap. */
    leapCosts: readonly [number, number];
    /** The share of moves a phrase may make other than by step. */
    otherMoves: number;
    repeatCost: number;
}

interface Context {
    request: MelodyRequest;
    random: () => number;
    low: number;
    high: number;
    stepsPerBar: number;
    character: Character;
    motif: MotifBars | undefined;
}

// A phrase's notes and rests with their chords and roles; targets are filled in later.
function slots(context: Context, plans: readonly BarPlan[], firstBar: number): Slot[]
{
    const { request, stepsPerBar } = context;
    const out: Slot[] = [];
    plans.forEach((plan, offset) =>
    {
        const bar = firstBar + offset;
        const chords = request.bars[bar] ?? [];
        const strong = strongSteps(request.meter, chords.length);
        const { cell, from } = chords.length === 2 ? cutAt(plan.cell, plan.from, stepsPerBar / 2) : { cell: plan.cell, from: plan.from };
        const starts = onsets(cell);
        const barSlots: Slot[] = cell.map((beat, index) =>
        {
            const start = starts[index] ?? 0;
            const end = start + beat.length;
            const covered = strong.filter(step => step >= start && step < end).flatMap(step => chordAt(chords, step, stepsPerBar) ?? []);
            const onset = chordAt(chords, start, stepsPerBar);
            if (!onset) {throw new Error(`bar ${String(bar + 1)} has no chord`);}
            return { bar, start, length: beat.length, rest: beat.rest, chords: covered, onset, afterRest: cell[index - 1]?.rest ?? false, peak: false, cadence: false, half: false, home: false, pickup: false, same: beat.same, target: 0, targetWeight: 0.7, motif: null, motifWeight: 1, tail: false, from: from[index] ?? null };
        });
        if (plan.close !== null) {markClose(barSlots, cell, plan.close, offset === 3);}
        out.push(...barSlots);
    });
    return out;
}

// Marks the note a close lands on (the marked one, else the last, or the last but one in the
// tune's ending, whose last note leads back to bar 1) and the ending's pickup.
function markClose(bar: readonly Slot[], cell: RhythmCell, close: "cadence" | "half" | "ending", phraseEnd: boolean): void
{
    const notes = bar.filter(slot => !slot.rest);
    const marked = cell.flatMap((beat, i) => beat.arrive && !beat.rest ? [bar[i]] : []).at(-1);
    const arrival = marked ?? (close === "ending" ? notes.at(-2) : notes.at(-1));
    if (arrival)
    {
        arrival.cadence = close !== "half";
        arrival.half = close === "half";
        arrival.home = close !== "ending" && phraseEnd;
    }
    const last = notes.at(-1);
    if (close === "ending" && last && last !== arrival) {last.pickup = true;}
}

interface Placed {
    slot: Slot;
    note: number;
}

interface Phrase {
    context: Context;
    notes: readonly Slot[];
    peak: number;
    final: boolean;
    /** The tune's first note, which the pickup leads back to. */
    first: number | null;
    /** A weak note may leave by a third (an escape tone): the last resort when the strict rules fit nothing. */
    escape: boolean;
    /** The share of moves that may be other than steps. */
    otherMoves: number;
}

const isTone = (chord: Chord, note: number, tonic: number): boolean => chordTones(chord).includes(above(note, tonic));

// The notes a slot may take on its own: chord tones on strong steps and at a half close, the
// scale over the chord elsewhere, under the peak, and a cadence's root or third.
function allowed(phrase: Phrase, slot: Slot): number[]
{
    const { context, peak, first } = phrase;
    const { request, low } = context;
    const scale = scaleOver(request.mode, slot.onset);
    const tones = chordTones(slot.onset);
    const out: number[] = [];
    for (let note = slot.peak ? peak : low; note <= (slot.peak ? peak : peak - 1); note++)
    {
        const degree = above(note, request.tonic);
        const harmony = slot.chords.length > 0 ? slot.chords.every(chord => chordTones(chord).includes(degree)) : slot.half ? tones.includes(degree) : scale.has(degree);
        if (harmony && fitsRole(slot, note, degree, tones, first)) {out.push(note);}
    }
    return out;
}

// A cadence on the chord's root or third; a phrase's last note near the tune's first, so the next
// phrase can start there; a pickup a step from the tune's first note.
function fitsRole(slot: Slot, note: number, degree: number, tones: readonly number[], first: number | null): boolean
{
    if (slot.cadence && degree !== tones[0] && degree !== tones[1]) {return false;}
    if (slot.home && first !== null && Math.abs(note - first) > home) {return false;}
    return !slot.pickup || (first !== null && isStep(note - first));
}

// Whether a note may follow another: no move wider than an octave, a leap (`leapt` gives its
// direction) answered by a step back, a weak note that is not a chord tone reached and left by
// step (or by repeating a note; left by a third in an escape round), and no leap into a close or
// a pickup. `before` is null for a phrase's first note.
function follows(phrase: Phrase, before: Slot | null, from: number, leapt: number, slot: Slot, to: number): boolean
{
    const { tonic } = phrase.context.request;
    const step = to - from;
    const size = Math.abs(step);
    if (size > widest) {return false;}
    if (leapt !== 0 && !(isStep(step) && Math.sign(step) === -leapt)) {return false;}
    if (!slot.afterRest && (passing(slot, to, tonic) && size > 2 || before !== null && passing(before, from, tonic) && size > (phrase.escape ? 4 : 2))) {return false;}
    if (phrase.context.request.avoidCrossRelations === true && isCrossRelation(from, to, tonic, phrase.context.request.mode)) {return false;}
    return !((slot.cadence || slot.half || slot.pickup) && size >= leap);
}

/** Whether two notes are a semitone apart as the natural and altered forms of one degree of the mode (B♭ and B♮ in D minor, the raised sixth over V), a cross relation; a note outside the mode is a raised degree where the note below is in the mode, else a lowered one. */
export function isCrossRelation(from: number, to: number, tonic: number, mode: Mode): boolean
{
    if (Math.abs(to - from) !== 1) {return false;}
    const scale = modes[mode];
    const [inside, outside] = [above(from, tonic), above(to, tonic)].sort((a, b) => Number(scale.includes(b)) - Number(scale.includes(a)));
    if (inside === undefined || outside === undefined || !scale.includes(inside) || scale.includes(outside)) {return false;}
    const natural = scale.includes((outside + 11) % 12) ? (outside + 11) % 12 : (outside + 1) % 12;
    return natural === inside;
}

// A weak note that is not a tone of its chord, which moves by step.
const passing = (slot: Slot, note: number, tonic: number): boolean => slot.chords.length === 0 && !isTone(slot.onset, note, tonic);

const leapOf = (step: number): number => Math.abs(step) >= leap ? Math.sign(step) : 0;

// For each note of the phrase, the (note, leap into it) pairs from which the rest of the phrase can
// still be played, worked back from the last note.
function reachable(phrase: Phrase, options: readonly (readonly number[])[]): Set<string>[]
{
    const { notes } = phrase;
    const out: Set<string>[] = notes.map(() => new Set());
    for (let i = notes.length - 1; i >= 0; i--)
    {
        const slot = notes[i];
        const next = notes[i + 1];
        const later = out[i + 1];
        const here = out[i];
        if (!slot || !here) {continue;}
        for (const note of options[i] ?? [])
        {
            for (const leapt of [-1, 0, 1])
            {
                const fine = !next || !later || (options[i + 1] ?? []).some(to => follows(phrase, slot, note, leapt, next, to) && later.has(`${String(to)}:${String(leapOf(to - note))}`));
                if (fine) {here.add(`${String(note)}:${String(leapt)}`);}
            }
        }
    }
    return out;
}

// The order the seed tries a slot's notes in: near its target (the bar it repeats or develops, a
// statement's contour, or the arch), by step rather than leap as the tune's character weighs it,
// a repeated note where the rhythm asks for one, a repeated bar's tail away from where it was.
function cost(phrase: Phrase, slot: Slot, note: number, previous: number | null, chosen: readonly number[]): number
{
    const { character, request, random } = phrase.context;
    const motif = slot.motif?.(chosen) ?? null;
    let total = motif === null ? Math.abs(note - slot.target) * slot.targetWeight : Math.abs(note - motif) * slot.motifWeight;
    if (previous !== null) {total += moveCost(character, slot, note - previous);}
    if (slot.tail && motif !== null && note === motif) {total += 3;}
    // A cadence lands on the root where it can; the tune's end all the more.
    if (slot.cadence && above(note, request.tonic) !== chordTones(slot.onset)[0]) {total += phrase.final ? 4 : 1.5;}
    return total + random() * 1.5;
}

// What a move costs: nothing by step, a repeated note unless the rhythm asks for one, a third or
// wider, a leap, and a leap past a sixth more, as the tune's character weighs them.
function moveCost(character: Character, slot: Slot, move: number): number
{
    const size = Math.abs(move);
    if (size === 0) {return slot.same ? -4 : character.repeatCost;}
    if (isStep(move)) {return 0;}
    return size < leap ? character.leapCosts[0] : character.leapCosts[1] + (size > wide ? 3 : 0);
}

// One pass through the phrase, each note the cheapest that keeps the rest playable; null when the
// phrase can't be played from `previous` at all.
function walk(phrase: Phrase, options: readonly (readonly number[])[], ways: readonly Set<string>[], previous: number | null, leaptIn: number): number[] | null
{
    const chosen: number[] = [];
    let last = previous;
    let leapt = leaptIn;
    for (const [i, slot] of phrase.notes.entries())
    {
        const before = i === 0 ? null : phrase.notes[i - 1] ?? null;
        const fits = (options[i] ?? []).filter(note => (last === null || follows(phrase, before, last, leapt, slot, note)) && ways[i]?.has(`${String(note)}:${String(last === null ? 0 : leapOf(note - last))}`));
        const ranked = fits.map(note => ({ note, cost: cost(phrase, slot, note, last, chosen) })).sort((a, b) => a.cost - b.cost);
        const best = ranked[0]?.note;
        if (best === undefined) {return null;}
        leapt = last === null ? 0 : leapOf(best - last);
        last = best;
        chosen.push(best);
    }
    return chosen;
}

// The share of moves that are steps, counting the move into the phrase; a repeated note is no move.
function stepShare(notes: readonly number[], previous: number | null): number
{
    const all = previous === null ? notes : [previous, ...notes];
    const moves = all.slice(1).map((note, i) => Math.abs(note - (all[i] ?? note))).filter(move => move > 0);
    return moves.length === 0 ? 1 : moves.filter(move => move <= 2).length / moves.length;
}

const shift = (from: Chord, to: Chord): number => ((to.root - from.root) % 12 + 18) % 12 - 6;
const identity = (cell: RhythmCell): From[] => onsets(cell).map(onset => ({ onset, rep: 0 }));

// The statement's head, cut off at the middle of the bar (at the first beat in 3/4) and repeated
// to fill it, or null when no note starts there.
function fragment(cell: RhythmCell, meter: Meter): { cell: Beat[]; from: From[] } | null
{
    const { bar, beat } = meters[meter];
    const unit = meter === "3/4" ? beat : bar / 2;
    const starts = onsets(cell);
    const head = cell.filter((_, i) => (starts[i] ?? 0) < unit);
    if (head.reduce((sum, entry) => sum + entry.length, 0) !== unit || head[0]?.rest !== false) {return null;}
    const out: { cell: Beat[]; from: From[] } = { cell: [], from: [] };
    for (let rep = 0; rep < bar / unit; rep++)
    {
        head.forEach((entry, i) =>
        {
            out.cell.push({ ...entry, arrive: false });
            out.from.push({ onset: starts[i] ?? 0, rep });
        });
    }
    return out;
}

// How an "x" bar (the statement repeated or developed) or a "y" bar (the statement answered) comes from the statement.
function develop(role: "x" | "y", statement: RhythmCell, context: Context): { transform: Transform; cell: RhythmCell; from: readonly From[] }
{
    const { random, request } = context;
    const pieces = fragment(statement, request.meter);
    const kinds: readonly (readonly [Development, number])[] = role === "x"
        ? [["repeat", 0.4], ["sequence", 0.25], ["inversion", 0.15], ["fragmentation", pieces ? 0.2 : 0]]
        : [["repeat", 0.25], ["sequence", 0.45], ["inversion", 0.3]];
    const kind = weighted(kinds, random);
    if (kind === "fragmentation" && pieces) {return { transform: { kind, degrees: pick([-1, 1, -1, 1, 0], random) }, ...pieces };}
    const transform: Transform = kind === "sequence" ? { kind, degrees: pick([-2, -1, 1, 2], random) } : kind === "inversion" ? { kind } : { kind: "repeat" };
    return { transform, cell: statement, from: identity(statement) };
}

// The bars of a phrase as its form plans them.
function planPhrase(context: Context, spec: PhraseSpec, index: number, earlier: readonly (readonly BarPlan[])[], statement: RhythmCell, final: boolean): BarPlan[]
{
    const own: BarPlan[] = [];
    spec.bars.forEach((role, offset) =>
    {
        const motif = index === 0 && offset < 2 ? context.motif?.[offset] : undefined;
        own.push(motif ? motifPlan(motif, role, context.request.meter) : planBar(context, offset === 3 && final ? "ending" : role, { index, earlier, statement, own }));
    });
    return own;
}

// A bar that plays a bar of the motif, in its rhythm.
function motifPlan(motif: readonly MotifNote[], role: string, meter: Meter): BarPlan
{
    const cell = parseCell(motifCell(motif), meter);
    return { role: role === "s" ? "s" : "m", cell, from: identity(cell), source: null, statement: false, close: null, motif };
}

// A free bar's rhythm: the statement changed a little, the statement, or another of the style's cells.
function freeCell(context: Context, statement: RhythmCell): RhythmCell
{
    const { request, random } = context;
    const roll = random();
    if (roll < 0.5) {return varyCell(statement, strongSteps(request.meter, 1), random);}
    return roll < 0.75 ? statement : parseCell(chooseCell(request, random), request.meter);
}

// One bar of a phrase for its role (or "ending" for the tune's last), given the phrase's bars so far.
function planBar(context: Context, role: string, phrase: { index: number; earlier: readonly (readonly BarPlan[])[]; statement: RhythmCell; own: readonly BarPlan[] }): BarPlan
{
    const { request, random } = context;
    const { meter } = request;
    const { statement } = phrase;
    const plain = { role, from: [] as (From | null)[], source: null, statement: false, close: null, motif: null };
    if (role === "ending") {return { ...plain, cell: parseCell(pick(endings[meter], random), meter), close: "ending" };}
    if (role === "c" || role === "h") {return { ...plain, cell: parseCell(pick(cadences[meter], random), meter), close: role === "c" ? "cadence" : "half" };}
    if (role === "s") {return { ...plain, cell: statement, statement: true };}
    if (role === "f") {return { ...plain, cell: freeCell(context, statement) };}
    if (role === "x" || role === "y")
    {
        const { transform, cell, from } = develop(role, phrase.own[0]?.cell ?? statement, context);
        return { ...plain, cell, from, source: { phrase: phrase.index, bar: 0, transform } };
    }
    const [, from, bar] = /^r(\d)\.(\d)$/.exec(role) ?? [];
    const source = phrase.earlier[Number(from)]?.[Number(bar)];
    if (!source) {throw new Error(`form role "${role}" names no earlier bar`);}
    return { ...plain, cell: source.cell, from: identity(source.cell), source: { phrase: Number(from), bar: Number(bar), transform: { kind: "repeat" } } };
}

// Gives the notes of a repeated or developed bar their targets from the source bar's notes: moved
// with the chord (a repeat, whose tail is told to change and whose weak tail notes go their own
// way), by scale degrees (a sequence, a fragment's later repetitions), or mirrored around the
// bar's first note (an inversion). A source note of the same phrase is read when the walk reaches it.
function markSource(context: Context, bar: readonly Slot[], transform: Transform, source: readonly { slot: Slot; at: number | null; note: number | null }[]): void
{
    const { tonic, mode } = context.request;
    const valueOf = (entry: { at: number | null; note: number | null }) => (chosen: readonly number[]): number | null => entry.at === null ? entry.note : chosen[entry.at] ?? null;
    const [axisEntry] = source;
    const [firstHere] = bar;
    const tail = bar.length >= 4 ? 2 : 1;
    bar.forEach((slot, n) =>
    {
        const from = slot.from;
        const entry = from === null ? undefined : source.find(candidate => candidate.slot.start <= from.onset && from.onset < candidate.slot.start + candidate.slot.length);
        if (!from || !entry || !axisEntry || !firstHere) {return;}
        const value = valueOf(entry);
        if (transform.kind === "repeat")
        {
            slot.tail = n >= bar.length - tail;
            if (slot.tail && slot.chords.length === 0) {return;}
            const moved = shift(entry.slot.onset, slot.onset);
            slot.motif = chosen =>
            {
                const note = value(chosen);
                return note === null ? null : note + moved;
            };
            return;
        }
        slot.motifWeight = 1.4;
        if (transform.kind === "inversion")
        {
            const axis = valueOf(axisEntry);
            const moved = shift(axisEntry.slot.onset, firstHere.onset);
            slot.motif = chosen =>
            {
                const [note, centre] = [value(chosen), axis(chosen)];
                return note === null || centre === null ? null : 2 * centre - note + moved;
            };
            return;
        }
        const degrees = transform.kind === "sequence" ? transform.degrees : transform.degrees * from.rep;
        slot.motif = chosen =>
        {
            const note = value(chosen);
            return note === null ? null : degreeShift(note, degrees, tonic, mode);
        };
    });
}

// The phrase's peak notes to try, in the seed's order: first those in the band its kind prefers
// (a new contrasting phrase's at the top and at least the first phrase's), then any chord tone in
// the upper part of the window.
function peakNotes(context: Context, peakSlot: Slot, kind: "first" | "return" | "contrast", peakA: number): number[]
{
    const { request, random, low, high } = context;
    const [floor, ceiling] = kind === "contrast" ? [Math.max(high - 4, peakA), high] : [low + 9, high - 2];
    const fits = (note: number): boolean => peakSlot.chords.every(chord => isTone(chord, note, request.tonic));
    const band = (from: number, to: number): number[] => Array.from({ length: Math.max(0, to - from + 1) }, (_, i) => from + i).filter(fits);
    const preferred = band(floor, ceiling);
    const fallback = band(low + 5, high).filter(note => !preferred.includes(note));
    return [...shuffled(preferred, random), ...shuffled(fallback, random)];
}

// The arch each note aims at, from the start up to the peak and down to the end; a statement's
// notes follow the tune's contour from where the arch has its first note.
function aim(notes: readonly Slot[], plans: readonly BarPlan[], contour: readonly number[], peakSlot: Slot, firstBar: number, stepsPerBar: number, [start, peak, end]: readonly [number, number, number]): void
{
    const time = (slot: Slot): number => (slot.bar - firstBar) * stepsPerBar + slot.start;
    const peakAt = time(peakSlot);
    const length = 4 * stepsPerBar;
    for (const slot of notes)
    {
        const at = time(slot);
        slot.target = at <= peakAt ? start + (peak - start) * at / Math.max(1, peakAt) : peak + (end - peak) * (at - peakAt) / Math.max(1, length - peakAt);
    }
    if (contour.length === 0) {return;}
    plans.forEach((plan, offset) =>
    {
        if (!plan.statement) {return;}
        const bar = notes.filter(slot => slot.bar === firstBar + offset);
        const base = bar[0]?.target ?? start;
        bar.forEach((slot, i) =>
        {
            slot.target = base + (contour[Math.min(i, contour.length - 1)] ?? 0);
            slot.targetWeight = 1;
        });
    });
}

// How many scale degrees a motif moves from the tonic chord to the chord of a phrase's first bar.
function motifShift(request: MelodyRequest, bar: number): number
{
    const chord = request.bars[bar]?.[0];
    return chord ? Math.max(0, modes[request.mode].indexOf(chord.root % 12)) : 0;
}

// A motif note's pitch in the octave of the tonic's pitch class.
const motifPitch = (request: MelodyRequest, degree: number, alter: number, moved: number): number => request.tonic + degreeOffset(request.mode, degree + moved + 1) + alter;

// The tune's window moved, as little as it can be (or widened, if it must), so the motif fits in it
// in some octave of the lead's range, with room for a peak above it and, where the span allows,
// for a phrase to close below it, within a fourth of its first note.
function fitWindow(request: MelodyRequest, motif: MotifBars, low: number, high: number): [number, number]
{
    const moved = motifShift(request, 0);
    const pitches = motif.flat().flatMap(note => note.degree === null ? [] : [motifPitch(request, note.degree, note.alter, moved)]);
    // A fourth above holds a tone of any chord for the peak; the room below gives way first.
    const top = Math.max(...pitches) + home;
    const bottom = Math.max(Math.min(...pitches) - home + 1, top - widestSpan);
    let best: [number, number] | null = null;
    for (let octave = -24; octave <= 120; octave += 12)
    {
        const [from, to] = [bottom + octave, top + octave];
        if (from < request.range[0] || to > request.range[1]) {continue;}
        const window: [number, number] = to - from > high - low ? [from, to] : from < low ? [from, from + high - low] : to > high ? [to - high + low, to] : [low, high];
        if (best === null || Math.abs(window[0] - low) < Math.abs(best[0] - low)) {best = window;}
    }
    return best ?? [low, high];
}

// The notes of the bars that play the motif, each with its motif note's pitch: moved by scale
// degrees from the tonic chord to the phrase's first chord, in the octave where its first note is
// nearest the arch's start while every note stays in the window, under its top note (the peak's place).
function placeMotif(context: Context, notes: readonly Slot[], plans: readonly BarPlan[], firstBar: number, start: number): { slot: Slot; pitch: number }[]
{
    const { request, low, high } = context;
    const moved = motifShift(request, firstBar);
    const marked = plans.flatMap((plan, offset) =>
    {
        const motif = plan.motif;
        if (!motif) {return [];}
        const starts = onsets(plan.cell);
        return notes.filter(slot => slot.bar === firstBar + offset).flatMap(slot =>
        {
            const onset = slot.from?.onset ?? slot.start;
            const note = motif.find((_, i) => (starts[i] ?? 0) <= onset && onset < (starts[i] ?? 0) + (motif[i]?.length ?? 0));
            return note?.degree === null || note === undefined ? [] : [{ slot, pitch: motifPitch(request, note.degree, note.alter, moved) }];
        });
    });
    const [head] = marked;
    if (!head) {return [];}
    const misfit = (octave: number): number => Math.abs(head.pitch + octave - start) + 4 * marked.reduce((sum, { pitch }) => sum + Math.max(0, pitch + octave - (high - 1)) + Math.max(0, low - pitch - octave), 0);
    let best = 0;
    for (let octave = -24; octave <= 120; octave += 12)
    {
        if (misfit(octave) < misfit(best)) {best = octave;}
    }
    return marked.map(({ slot, pitch }) => ({ slot, pitch: pitch + best }));
}

// The phrase's notes, walked up to `tries` times until enough of its moves are steps; null if no walk gets there.
function walkPhrase(rules: Phrase, previous: number | null, leaptIn: number): number[] | null
{
    const options = rules.notes.map(slot => allowed(rules, slot));
    const ways = reachable(rules, options);
    for (let attempt = 0; attempt < tries; attempt++)
    {
        const walked = walk(rules, options, ways, previous, leaptIn);
        if (!walked) {return null;}
        if (stepShare(walked, previous) >= 1 - rules.otherMoves) {return walked;}
    }
    return null;
}

/** A melody for the request: per bar, its notes and rests. Throws only when no notes meet the rules, which the data check rules out over its seeds on every block. */
export function generateMelody(request: MelodyRequest): MelodyNote[][]
{
    return composeMelody(request).bars;
}

/** A melody for the request with its form and developments. */
export function composeMelody(request: MelodyRequest): ComposedMelody
{
    const all = request.bars.length === 8 || request.bars.length === 16 ? forms[request.bars.length] : [];
    // A two-bar motif wants a form whose first phrase's second bar repeats or develops the first.
    const choices = request.motif?.length === 2 ? all.filter(form => form.phrases[0]?.bars[1] === "x") : all;
    if (choices.length === 0) {throw new Error(`a melody wants 8 or 16 bars, not ${String(request.bars.length)}`);}
    const random = sequence(request.seed);
    // A melody with a phrase that no round fits begins again with the seed's next numbers.
    for (let start = 0; start < starts; start++)
    {
        const melody = compose(request, pick(choices, random), random);
        if (melody) {return melody;}
    }
    throw new Error(`no melody fits the rules for seed ${String(request.seed)}`);
}

interface Peak {
    offset: number;
    start: number;
    note: number;
}

// The phrase's peak: where the phrase it repeats had it (in the first round), else on a strong note
// of its first three bars outside the motif, most often the third; with the note it had there, if it repeats one.
function choosePeak(notes: readonly Slot[], plans: readonly BarPlan[], index: number, peaks: readonly Peak[], firstRound: boolean, random: () => number): { slot: Slot; echoed: number | null } | null
{
    const firstBar = index * 4;
    // Not in a bar that plays the motif, which keeps its own shape under the peak.
    const strong = notes.filter(slot => slot.bar < firstBar + 3 && slot.chords.length > 0 && !slot.cadence && !slot.half);
    const free = strong.filter(slot => !plans[slot.bar - firstBar]?.motif);
    const candidates = free.length > 0 ? free : strong;
    for (const [offset, plan] of plans.entries())
    {
        const source = plan.source;
        const earlier = source && source.phrase !== index && source.transform.kind === "repeat" ? peaks[source.phrase] : undefined;
        const slot = firstRound && earlier?.offset === source?.bar ? candidates.find(entry => entry.bar === firstBar + offset && entry.start === earlier?.start) : undefined;
        if (slot && earlier) {return { slot, echoed: earlier.note };}
    }
    return candidates.length > 0 ? { slot: weighted(candidates.map(slot => [slot, [1, 2, 4][slot.bar - firstBar] ?? 1] as const), random), echoed: null } : null;
}

// Gives every repeated or developed bar of the phrase its targets from its source bar, in this
// phrase (read as the walk goes) or an earlier one (already placed).
function markSources(context: Context, plans: readonly BarPlan[], notes: readonly Slot[], index: number, placed: readonly (readonly (readonly Placed[])[])[]): void
{
    const firstBar = index * 4;
    plans.forEach((plan, offset) =>
    {
        if (!plan.source) {return;}
        const { phrase, bar } = plan.source;
        const source = phrase === index
            ? notes.flatMap((slot, at) => slot.bar === firstBar + bar ? [{ slot, at, note: null }] : [])
            : (placed[phrase]?.[bar] ?? []).map(entry => ({ slot: entry.slot, at: null, note: entry.note }));
        markSource(context, notes.filter(slot => slot.bar === firstBar + offset), plan.source.transform, source);
    });
}

// The tune's character: its span and where it sits in the lead's range, and how it moves.
function characterOf(random: () => number): Character
{
    const moves = random();
    const [leapCosts, otherMoves] = moves < 0.35 ? [[1.5, 3.5] as const, 0.4] : moves < 0.75 ? [[1, 2.5] as const, 0.5] : [[0.5, 1.5] as const, 0.6];
    return { span: pick([14, 16, 16, 19], random), offset: Math.floor(random() * 7) - 3, leapCosts, otherMoves, repeatCost: pick([2, 3.5, 5], random) };
}

// The notes a tune may use: its character's span where its character puts it in the lead's range,
// moved to fit the motif, if there is one.
function windowOf(request: MelodyRequest, character: Character): [number, number]
{
    const middle = (request.range[0] + request.range[1]) / 2 + character.offset;
    const low = Math.max(request.range[0], Math.round(middle - character.span / 2));
    const high = Math.min(request.range[1], low + character.span);
    return request.motif ? fitWindow(request, request.motif, low, high) : [low, high];
}

// The rhythm cell each of the A, B and C phrases states: the motif's first bar for A, if there is
// one, and otherwise a cell of the style's, each different from the others.
function phraseCells(request: MelodyRequest, random: () => number): Partial<Record<PhraseSpec["cell"], string>>
{
    const first = request.motif?.[0];
    const texts: Partial<Record<PhraseSpec["cell"], string>> = first ? { A: motifCell(first) } : {};
    for (const name of ["A", "B", "C"] as const) {texts[name] ??= chooseCell(request, random, Object.values(texts));}
    return texts;
}

// One try at a whole melody in a form, or null when a phrase fits nothing.
function compose(request: MelodyRequest, form: { name: string; phrases: readonly PhraseSpec[] }, random: () => number): ComposedMelody | null
{
    const { bar: stepsPerBar } = meters[request.meter];
    const character = characterOf(random);
    const motif = request.motif;
    const [low, high] = windowOf(request, character);
    const context: Context = { request, random, low, high, stepsPerBar, character, motif };

    const texts = phraseCells(request, random);
    const contourOf: Record<PhraseSpec["cell"], readonly number[]> = { A: pick(contours, random), B: pick(contours, random), C: pick(contours, random) };
    const plans: BarPlan[][] = [];
    const placed: Placed[][][] = [];
    const peaks: Peak[] = [];
    const developments: Development[] = [];
    let previous: number | null = null;
    let leaptIn = 0;
    let first: number | null = null;
    let peakA = high - 6;

    function attemptPhrase(spec: PhraseSpec, index: number, round: number): { plans: BarPlan[]; placed: Placed[]; peak: Peak } | null
    {
        const firstBar = index * 4;
        const final = index === form.phrases.length - 1;
        const phrasePlans = planPhrase(context, spec, index, plans, parseCell(texts[spec.cell] ?? "", request.meter), final);
        const notes = slots(context, phrasePlans, firstBar).filter(slot => !slot.rest);
        const returning = spec.bars[0].startsWith("r");
        const kind = returning ? "return" : index === 0 ? "first" : "contrast";
        const chosenPeak = choosePeak(notes, phrasePlans, index, peaks, round === 0, random);
        if (!chosenPeak) {return null;}
        const { slot: peakSlot, echoed } = chosenPeak;
        peakSlot.peak = true;
        const peakList = peakNotes(context, peakSlot, kind, peakA);
        const archStart = kind === "first" ? low + 4 + Math.floor(random() * 4) : kind === "contrast" ? peakA - 6 + Math.floor(random() * 4) : first ?? low + 3;
        const archEnd = archStart + Math.floor(random() * 5) - 2;
        // A motif's phrase tries the peaks above the motif first, so the motif can sound as written.
        const motifNotes = placeMotif(context, notes, phrasePlans, firstBar, archStart);
        const motifTop = Math.max(-1, ...motifNotes.filter(({ slot }) => slot !== peakSlot).map(({ pitch }) => pitch));
        const peakOrder = [...echoed === null ? [] : [echoed], ...peakList.filter(note => note !== echoed && note > motifTop), ...peakList.filter(note => note !== echoed && note <= motifTop)];
        markSources(context, phrasePlans, notes, index, placed);
        for (const peak of peakOrder)
        {
            aim(notes, phrasePlans, contourOf[spec.cell], peakSlot, firstBar, stepsPerBar, [archStart, peak, archEnd]);
            for (const { slot, pitch } of motifNotes)
            {
                slot.target = pitch;
                slot.targetWeight = motifPull;
            }
            const otherMoves = phrasePlans.some(plan => plan.motif) ? Math.min(1, character.otherMoves + motifMoves) : character.otherMoves;
            const chosen = walkPhrase({ context, notes, peak, final, first, escape: round >= strictRounds, otherMoves }, previous, leaptIn);
            if (chosen)
            {
                if (kind === "first") {peakA = peak;}
                return { plans: phrasePlans, placed: notes.map((slot, i) => ({ slot, note: chosen[i] ?? 0 })), peak: { offset: peakSlot.bar - firstBar, start: peakSlot.start, note: peak } };
            }
        }
        return null;
    }

    for (const [index, spec] of form.phrases.entries())
    {
        let found: ReturnType<typeof attemptPhrase> = null;
        // Each round plans the phrase's choices again: its free bars, closes, developments and peak.
        for (let round = 0; round < rounds && !found; round++) {found = attemptPhrase(spec, index, round);}
        if (!found) {return null;}
        plans.push(found.plans);
        peaks.push(found.peak);
        const entries = found.placed;
        placed.push([0, 1, 2, 3].map(offset => entries.filter(entry => entry.slot.bar === index * 4 + offset)));
        developments.push(...found.plans.flatMap(plan => plan.source && (plan.role === "x" || plan.role === "y") ? [plan.source.transform.kind] : []));
        first ??= entries[0]?.note ?? null;
        const [beforeLast, last] = [entries.at(-2)?.note, entries.at(-1)?.note];
        leaptIn = last !== undefined && beforeLast !== undefined ? leapOf(last - beforeLast) : 0;
        previous = last ?? previous;
    }

    const all = placed.flat(2);
    let next = 0;
    const bars = plans.flat().map((plan, bar) =>
    {
        const chords = request.bars[bar]?.length ?? 1;
        const { cell } = chords === 2 ? cutAt(plan.cell, plan.from, stepsPerBar / 2) : plan;
        return cell.map(beat =>
        {
            if (beat.rest) {return { note: null, length: beat.length };}
            const entry = all[next++];
            if (entry?.slot.bar !== bar) {throw new Error("melody slots out of order");}
            return { note: entry.note, length: beat.length };
        });
    });
    return { bars, form: form.name, developments };
}
