// A melody from a seed, by rules: four-bar phrases (A A′ B A″ over sixteen bars, A A″ over eight),
// each a statement, its variation, a contrast that holds the phrase's one highest note, and a
// cadence. A one-bar rhythm cell carries the phrase; strong beats take chord tones, weak notes move
// by step, a leap is at most a sixth and turns back by step, and a repeated bar follows the chord
// under it while its tail changes. The same request gives the same notes on every machine.
//
// Pitches are found phrase by phrase: a pass back from the cadence marks which notes can still lead
// to a phrase that keeps every rule, and a pass forward takes, note by note, the one nearest a
// target (the bar it repeats, or an arch up to the peak and down to the cadence) by an order the
// seed shuffles. So the rules hold exactly, not mostly. A phrase no walk fits is rolled again (its
// third and fourth bars and its peak), then let a weak note leave by a third (an escape tone), and a
// melody with a phrase that still fits nothing begins again from the seed's next numbers.

import type { Chord, Meter, Mode } from "./harmony.ts";
import { meters, modes } from "./harmony.ts";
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

/** What a melody is made for: the chords bar by bar (relative to the tonic), the key, meter and lead range, and the seed. */
export interface MelodyRequest {
    bars: readonly (readonly Chord[])[];
    /** The tonic's pitch class, 0 for C. */
    tonic: number;
    mode: Mode;
    meter: Meter;
    range: readonly [number, number];
    density: Density;
    seed: number;
}

// A cell is a bar's note lengths in steps; a negative length is a rest.
type Cell = readonly number[];

const cells: Readonly<Record<Meter, Readonly<Record<Density, readonly Cell[]>>>> = {
    "4/4": {
        sparse: [[4, 4, 8], [6, 2, 8], [8, 4, 4], [8, 6, 2]],
        medium: [[4, 4, 4, 4], [6, 2, 4, 4], [4, 2, 2, 8], [4, 4, 6, 2], [2, 2, 4, 4, 4], [8, 2, 2, 4]],
        busy: [[2, 2, 2, 2, 4, 4], [4, 2, 2, 4, 2, 2], [2, 2, 4, 2, 2, 4], [3, 1, 2, 2, 4, 4], [2, 2, 2, 2, 2, 2, 4]],
    },
    "3/4": {
        sparse: [[8, 4], [4, 8], [6, 2, 4]],
        medium: [[4, 4, 4], [6, 2, 4], [4, 2, 2, 4], [4, 4, 2, 2]],
        busy: [[2, 2, 4, 4], [2, 2, 2, 2, 4], [4, 2, 2, 2, 2], [3, 1, 2, 2, 4]],
    },
    "6/8": {
        sparse: [[4, 2, 6], [6, 4, 2], [2, 4, 6]],
        medium: [[4, 2, 4, 2], [2, 2, 2, 6], [6, 2, 2, 2], [4, 2, 2, 2, 2]],
        busy: [[2, 2, 2, 2, 2, 2], [2, 2, 2, 4, 2], [3, 1, 2, 4, 2], [2, 2, 2, 2, 4]],
    },
};

// A phrase's last bar, ending on a long note.
const cadences: Readonly<Record<Meter, readonly Cell[]>> = {
    "4/4": [[4, 4, 8], [2, 2, 4, 8], [6, 2, 8], [8, 8], [4, 12]],
    "3/4": [[4, 8], [12], [2, 2, 8]],
    "6/8": [[6, 6], [4, 2, 6], [12], [2, 2, 2, 6]],
};

// The tune's last bar: a long note, room, and a note that leads back to bar 1.
const endings: Readonly<Record<Meter, readonly Cell[]>> = {
    "4/4": [[8, -4, 4], [12, -2, 2], [4, 8, -2, 2]],
    "3/4": [[8, -2, 2], [6, -4, 2]],
    "6/8": [[8, -2, 2], [6, -4, 2]],
};

// How often each density's cells come up, by the density asked for.
const cellWeights: Readonly<Record<Density, Readonly<Record<Density, number>>>> = {
    sparse: { sparse: 0.75, medium: 0.25, busy: 0 },
    medium: { sparse: 0.15, medium: 0.7, busy: 0.15 },
    busy: { sparse: 0, medium: 0.3, busy: 0.7 },
};

type PhraseKind = "A" | "A2" | "B" | "A3";

// Per phrase kind: the bars (by index in the phrase) that repeat a bar of another phrase (kind, index).
const repeats: Readonly<Record<PhraseKind, readonly (readonly [number, PhraseKind, number])[]>> = {
    A: [[1, "A", 0]],
    A2: [[0, "A", 0], [1, "A", 1]],
    B: [[1, "B", 0]],
    A3: [[0, "A", 0], [1, "A", 1]],
};

// The widest the melody spans: a twelfth.
const melodySpan = 19;
// The widest move between two notes: a sixth.
const widest = 9;
// A move this wide or wider is a leap, which the next move answers by a step back.
const leap = 5;
// The share of moves that may be other than steps: a phrase is walked again while it has more, and
// rolled again if it keeps having more, so every phrase (and so the tune) moves by step at least 60 %
// of the time. A repeated note is no move, so it counts on neither side.
const otherMoves = 0.4;
// A phrase is walked again, with the seed's next choices, up to this many times until its steps are enough.
const tries = 8;
// How far from the tune's first note a phrase's cadence may land: a fourth.
const home = 5;
// A phrase that no peak fits is rolled again, its third and fourth bars and its peak's place, up to this many times.
const rounds = 16;
// The rounds before a weak note may leave by a third.
const strictRounds = 6;
// How many times a whole melody is begun again before the generator gives up.
const starts = 4;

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

// The mode's scale with the chord's tones in place of the notes they clash with, and an augmented
// second closed by raising the note below it, as melodic minor does over a major dominant.
function scaleOver(mode: Mode, chord: Chord): Set<number>
{
    const scale = [...modes[mode]];
    for (const tone of chordTones(chord))
    {
        const clash = scale.findIndex(note => (note - tone + 12) % 12 === 1 || (tone - note + 12) % 12 === 1);
        if (!scale.includes(tone) && clash >= 0) {scale[clash] = tone;}
    }
    scale.sort((a, b) => a - b);
    for (let i = 1; i < scale.length; i++)
    {
        const [low, high] = [scale[i - 1] ?? 0, scale[i] ?? 0];
        if (high - low === 3) {scale[i - 1] = low + 1;}
    }
    return new Set(scale);
}

function pick<T>(list: readonly T[], random: () => number): T
{
    const item = list[Math.floor(random() * list.length)];
    if (item === undefined) {throw new Error("nothing to pick from");}
    return item;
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

function chooseCell(meter: Meter, density: Density, random: () => number, avoid?: Cell): Cell
{
    const weights = cellWeights[density];
    let roll = random();
    const kind = densities.find(name => (roll -= weights[name]) < 0) ?? density;
    const choices = cells[meter][kind].filter(cell => cell !== avoid);
    return pick(choices.length > 0 ? choices : cells[meter][kind], random);
}

// The onset of each element of a cell.
function onsets(cell: Cell): number[]
{
    let at = 0;
    return cell.map(length =>
    {
        const start = at;
        at += Math.abs(length);
        return start;
    });
}

// A small change to a cell: a long note split in two, two notes joined across a weak step, or a
// weak note left out. The downbeat always keeps its note.
function varyCell(cell: Cell, strong: readonly number[], random: () => number): Cell
{
    const starts = onsets(cell);
    const changes: Cell[] = [];
    cell.forEach((length, i) =>
    {
        const next = cell[i + 1];
        const weak = !strong.includes(starts[i] ?? 0);
        if (length >= 4 && length % 2 === 0) {changes.push([...cell.slice(0, i), length / 2, length / 2, ...cell.slice(i + 1)]);}
        if (length > 0 && next !== undefined && next > 0 && !strong.includes(starts[i + 1] ?? 0)) {changes.push([...cell.slice(0, i), length + next, ...cell.slice(i + 2)]);}
        if (i > 0 && length > 0 && weak && (cell[i - 1] ?? 0) > 0) {changes.push([...cell.slice(0, i), -length, ...cell.slice(i + 1)]);}
    });
    return changes.length > 0 ? pick(changes, random) : cell;
}

// A cell with every element that crosses the middle of the bar cut there, for a two-chord bar.
function cutAt(cell: Cell, middle: number): Cell
{
    const starts = onsets(cell);
    return cell.flatMap((length, i) =>
    {
        const start = starts[i] ?? 0;
        const end = start + Math.abs(length);
        if (start >= middle || end <= middle) {return [length];}
        const sign = Math.sign(length);
        return [sign * (middle - start), sign * (end - middle)];
    });
}

interface Slot {
    bar: number;
    /** Its index among the bar's elements. */
    index: number;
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
    pickup: boolean;
    target: number;
    /** The note the bar it repeats has here, moved with the chord, if it repeats a bar of an earlier phrase. */
    motif: number | null;
    /** For a bar repeating one of its own phrase: the earlier note's index in the phrase, and how far the chord moved. */
    echo: { at: number; shift: number } | null;
    tail: boolean;
}

interface Context {
    request: MelodyRequest;
    random: () => number;
    low: number;
    high: number;
    stepsPerBar: number;
}

// The bar a phrase's notes are placed in, with their chords and roles; targets are filled in later.
function slots(context: Context, rhythms: readonly Cell[], firstBar: number, final: boolean): Slot[]
{
    const { request, stepsPerBar } = context;
    const out: Slot[] = [];
    rhythms.forEach((rhythm, offset) =>
    {
        const bar = firstBar + offset;
        const chords = request.bars[bar] ?? [];
        const strong = strongSteps(request.meter, chords.length);
        const starts = onsets(rhythm);
        rhythm.forEach((length, index) =>
        {
            const start = starts[index] ?? 0;
            const end = start + Math.abs(length);
            const covered = strong.filter(step => step >= start && step < end).flatMap(step => chordAt(chords, step, stepsPerBar) ?? []);
            const onset = chordAt(chords, start, stepsPerBar);
            if (!onset) {throw new Error(`bar ${String(bar + 1)} has no chord`);}
            out.push({ bar, index, start, length: Math.abs(length), rest: length < 0, chords: covered, onset, afterRest: (rhythm[index - 1] ?? 1) < 0, peak: false, cadence: false, pickup: false, target: 0, motif: null, echo: null, tail: false });
        });
    });
    const notes = out.filter(slot => !slot.rest);
    const last = notes.at(-1);
    if (final && last)
    {
        last.pickup = true;
        const cadence = notes.at(-2);
        if (cadence) {cadence.cadence = true;}
    }
    else if (last) {last.cadence = true;}
    return out;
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
}

// The notes a slot may take on its own: chord tones on strong steps, the scale elsewhere, under
// the peak, and the cadence's root or third, near the tune's first note.
function allowed(phrase: Phrase, slot: Slot): number[]
{
    const { context, peak } = phrase;
    const { request, low } = context;
    const scale = scaleOver(request.mode, slot.onset);
    const out: number[] = [];
    for (let note = slot.peak ? peak : low; note <= (slot.peak ? peak : peak - 1); note++)
    {
        const degree = above(note, request.tonic);
        const harmony = slot.chords.length > 0 ? slot.chords.every(chord => chordTones(chord).includes(degree)) : scale.has(degree);
        if (harmony && fitsRole(phrase, slot, note, degree)) {out.push(note);}
    }
    return out;
}

// A cadence on the root or third, and (but for the tune's last) home near where the tune began, so
// the next phrase, which starts there, can follow; a pickup a step from the tune's first note.
function fitsRole(phrase: Phrase, slot: Slot, note: number, degree: number): boolean
{
    const { first } = phrase;
    const tones = chordTones(slot.onset);
    if (slot.cadence && degree !== tones[0] && degree !== tones[1]) {return false;}
    if (slot.cadence && !phrase.final && first !== null && Math.abs(note - first) > home) {return false;}
    return !slot.pickup || (first !== null && isStep(note - first));
}

// Whether a note may follow another: no move wider than a sixth, a leap (`leapt` gives its
// direction) answered by a step back, weak notes reached and left by step (or by repeating a
// note; left by a third in an escape round), and no leap into a
// cadence or a pickup. `before` is null for a phrase's first note, which owes the last phrase nothing.
function follows(phrase: Phrase, before: Slot | null, from: number, leapt: number, slot: Slot, to: number): boolean
{
    const step = to - from;
    const size = Math.abs(step);
    if (size > widest) {return false;}
    if (leapt !== 0 && !(isStep(step) && Math.sign(step) === -leapt)) {return false;}
    if (!slot.afterRest && slot.chords.length === 0 && size > 2) {return false;}
    if (!slot.afterRest && before !== null && before.chords.length === 0 && size > (phrase.escape ? 4 : 2)) {return false;}
    return !((slot.cadence || slot.pickup) && size >= leap);
}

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

// The note the bar a slot repeats has there, moved with the chord, if it repeats one.
function motifOf(slot: Slot, chosen: readonly number[]): number | null
{
    if (slot.echo === null) {return slot.motif;}
    const echoed = chosen[slot.echo.at];
    return echoed === undefined ? null : echoed + slot.echo.shift;
}

// The order the seed tries a slot's notes in: near its target (the bar it repeats, or the arch),
// by step rather than leap, a repeated bar's tail away from where it was.
function cost(phrase: Phrase, slot: Slot, note: number, previous: number | null, chosen: readonly number[]): number
{
    const motif = motifOf(slot, chosen);
    let total = Math.abs(note - (motif ?? slot.target)) * (motif === null ? 0.7 : 1);
    if (previous !== null)
    {
        const size = Math.abs(note - previous);
        total += size === 0 ? 5 : isStep(note - previous) ? 0 : size < leap ? 1.5 : 3.5;
    }
    if (slot.tail && motif !== null && note === motif) {total += 3;}
    // The tune ends on the root where it can.
    if (slot.cadence && phrase.final && above(note, phrase.context.request.tonic) !== chordTones(slot.onset)[0]) {total += 4;}
    return total + phrase.context.random() * 1.5;
}

// One pass through the phrase, each note the cheapest that keeps the rest playable; null when the
// phrase can't be played from `previous` at all.
function walk(phrase: Phrase, options: readonly (readonly number[])[], ways: readonly Set<string>[], previous: number | null): number[] | null
{
    const chosen: number[] = [];
    let last = previous;
    let leapt = 0;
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

// A phrase's four bars: the cell twice, the cell or a small change of it, then a cadence (or the
// tune's ending); a two-chord bar is cut at its chord change.
function rhythmsFor(context: Context, cell: Cell, firstBar: number, final: boolean): Cell[]
{
    const { request, random, stepsPerBar } = context;
    return [0, 1, 2, 3].map(offset =>
    {
        const bar = firstBar + offset;
        const chords = request.bars[bar]?.length ?? 1;
        const varied = (): Cell => random() < 0.6 ? varyCell(cell, strongSteps(request.meter, chords), random) : cell;
        const base = offset < 2 ? cell : offset === 2 ? varied() : pick((final ? endings : cadences)[request.meter], random);
        return chords === 2 ? cutAt(base, stepsPerBar / 2) : base;
    });
}

// The phrase's peak notes to try, in the seed's order: first those in the band its kind prefers
// (B's at the top and at least A's), then any chord tone in the upper part of the window.
function peakNotes(context: Context, peakSlot: Slot, kind: PhraseKind, peakA: number): number[]
{
    const { request, random, low, high } = context;
    const [floor, ceiling] = kind === "B" ? [Math.max(high - 5, peakA), high] : kind === "A2" ? [low + 7, high - 3] : [low + 7, high - 4];
    const fits = (note: number): boolean => peakSlot.chords.every(chord => chordTones(chord).includes(above(note, request.tonic)));
    const band = (from: number, to: number): number[] => Array.from({ length: Math.max(0, to - from + 1) }, (_, i) => from + i).filter(fits);
    const preferred = band(floor, ceiling);
    const fallback = band(low + 5, high).filter(note => !preferred.includes(note));
    return [...shuffled(preferred, random), ...shuffled(fallback, random)];
}

// Gives a repeated bar's notes the source bar's notes as targets, moved with the chord; its tail
// is told to change, and a weak note in the tail goes its own way. A source note of the same
// phrase (`at`) is read when the search reaches it.
function markRepeat(bar: readonly Slot[], source: readonly ({ slot: Slot; at: number } | Placed)[]): void
{
    const tail = bar.length >= 4 ? 2 : 1;
    bar.forEach((slot, n) =>
    {
        const from = source.find(entry => entry.slot.index === slot.index);
        if (!from) {return;}
        slot.tail = n >= bar.length - tail;
        if (slot.tail && slot.chords.length === 0) {return;}
        const moved = shift(from.slot.onset, slot.onset);
        if ("at" in from) {slot.echo = { at: from.at, shift: moved };}
        else {slot.motif = from.note + moved;}
    });
}

// Where a phrase's arch starts and ends: A low in the window, B a little under A's peak, the
// returning A phrases where the tune began; each ends within two semitones of its start.
function archEnds(context: Context, kind: PhraseKind, peakA: number, first: number | null): [number, number]
{
    const { random, low } = context;
    const start = kind === "A" ? low + 3 + Math.floor(random() * 6) : kind === "B" ? peakA - 4 + Math.floor(random() * 4) : first ?? low + 5;
    return [start, start + Math.floor(random() * 5) - 2];
}

// The arch each note aims at: from the start up to the peak, then down to the end.
function aim(notes: readonly Slot[], peakSlot: Slot, firstBar: number, stepsPerBar: number, [start, peak, end]: readonly [number, number, number]): void
{
    const time = (slot: Slot): number => (slot.bar - firstBar) * stepsPerBar + slot.start;
    const peakAt = time(peakSlot);
    const length = 4 * stepsPerBar;
    for (const slot of notes)
    {
        const at = time(slot);
        slot.target = at <= peakAt ? start + (peak - start) * at / Math.max(1, peakAt) : peak + (end - peak) * (at - peakAt) / Math.max(1, length - peakAt);
    }
}

// The phrase's notes, walked up to `tries` times until enough of its moves are steps; null if no walk gets there.
function walkPhrase(rules: Phrase, previous: number | null): number[] | null
{
    const options = rules.notes.map(slot => allowed(rules, slot));
    const ways = reachable(rules, options);
    for (let attempt = 0; attempt < tries; attempt++)
    {
        const walked = walk(rules, options, ways, previous);
        if (!walked) {return null;}
        if (stepShare(walked, previous) >= 1 - otherMoves) {return walked;}
    }
    return null;
}

/** A melody for the request: per bar, its notes and rests. Throws only when no notes meet the rules, which the check rules out for 1,000 seeds on every block. */
export function generateMelody(request: MelodyRequest): MelodyNote[][]
{
    const phrases = request.bars.length / 4;
    const form: readonly PhraseKind[] = phrases === 2 ? ["A", "A3"] : phrases === 4 ? ["A", "A2", "B", "A3"] : [];
    if (form.length === 0) {throw new Error(`a melody wants 8 or 16 bars, not ${String(request.bars.length)}`);}
    const random = sequence(request.seed);
    // A melody with a phrase that no round fits begins again with the seed's next numbers.
    for (let start = 0; start < starts; start++)
    {
        const melody = compose(request, form, random);
        if (melody) {return melody;}
    }
    throw new Error(`no melody fits the rules for seed ${String(request.seed)}`);
}

// One try at a whole melody, or null when a phrase fits nothing.
function compose(request: MelodyRequest, form: readonly PhraseKind[], random: () => number): MelodyNote[][] | null
{
    const { bar: stepsPerBar } = meters[request.meter];
    const middle = (request.range[0] + request.range[1]) / 2;
    const low = Math.max(request.range[0], Math.round(middle - 10));
    const high = Math.min(request.range[1], low + melodySpan);
    const context: Context = { request, random, low, high, stepsPerBar };

    const cellA = chooseCell(request.meter, request.density, random);
    const cellB = chooseCell(request.meter, request.density, random, cellA);
    const placedBars = new Map<string, Placed[]>();
    const rhythms: Cell[] = [];
    const result: Placed[] = [];
    let previous: number | null = null;
    let first: number | null = null;
    let peakA = high - 6;

    function attemptPhrase(kind: PhraseKind, firstBar: number, final: boolean, round: number): { rhythms: Cell[]; placed: Placed[] } | null
    {
        const phraseRhythms = rhythmsFor(context, kind === "B" ? cellB : cellA, firstBar, final);
        const notes = slots(context, phraseRhythms, firstBar, final).filter(slot => !slot.rest);
        // The peak goes on the third bar's downbeat, or now and then (and in later rounds) on another strong note of it.
        const peakChoices = notes.filter(slot => slot.bar === firstBar + 2 && slot.chords.length > 0);
        const peakSlot = round === 0 && random() < 0.75 ? peakChoices[0] : pick(peakChoices, random);
        if (!peakSlot) {return null;}
        peakSlot.peak = true;
        const peaks = peakNotes(context, peakSlot, kind, peakA);
        // Targets: the bar each repeats, moved with its chord, else an arch from the start to the peak and on to the cadence.
        const [start, end] = archEnds(context, kind, peakA, first);
        for (const [offset, sourceKind, sourceOffset] of repeats[kind])
        {
            const own = sourceKind === kind;
            const sourceBar = form.indexOf(sourceKind) * 4 + sourceOffset;
            if (JSON.stringify(own ? phraseRhythms[sourceOffset] : rhythms[sourceBar]) !== JSON.stringify(phraseRhythms[offset])) {continue;}
            const source = own ? notes.flatMap((slot, at) => slot.bar === sourceBar ? [{ slot, at }] : []) : placedBars.get(`${sourceKind}.${String(sourceOffset)}`) ?? [];
            markRepeat(notes.filter(slot => slot.bar === firstBar + offset), source);
        }
        for (const peak of peaks)
        {
            aim(notes, peakSlot, firstBar, stepsPerBar, [start, peak, end]);
            const chosen = walkPhrase({ context, notes, peak, final, first, escape: round >= strictRounds }, previous);
            if (chosen)
            {
                if (kind === "A") {peakA = peak;}
                return { rhythms: phraseRhythms, placed: notes.map((slot, i) => ({ slot, note: chosen[i] ?? 0 })) };
            }
        }
        return null;
    }

    for (const [phrase, kind] of form.entries())
    {
        const firstBar = phrase * 4;
        const final = phrase === form.length - 1;
        let found: { rhythms: Cell[]; placed: Placed[] } | null = null;
        // The first round plays the phrase as planned; later rounds roll its third and fourth bars and its peak's place again.
        for (let round = 0; round < rounds && !found; round++) {found = attemptPhrase(kind, firstBar, final, round);}
        if (!found) {return null;}
        rhythms.push(...found.rhythms);
        const { placed } = found;
        for (let offset = 0; offset < 4; offset++) {placedBars.set(`${kind}.${String(offset)}`, placed.filter(entry => entry.slot.bar === firstBar + offset));}
        first ??= placed[0]?.note ?? null;
        previous = placed.at(-1)?.note ?? previous;
        result.push(...placed);
    }

    let next = 0;
    return rhythms.map((rhythm, bar) => rhythm.map(length =>
    {
        if (length < 0) {return { note: null, length: -length };}
        const entry = result[next++];
        if (entry?.slot.bar !== bar) {throw new Error("melody slots out of order");}
        return { note: entry.note, length };
    }));
}
