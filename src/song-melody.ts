// Song generator 1: a melody for every section of a song from a seed, by the loop generator's
// rules (strong beats on chord tones, a weak note outside the chord reached and left by step, a
// leap of a fourth or more turned back by step, no cross relation) and some of a song's own.
//
// Each section has a profile: the verse low, narrow and talky (busy cells, repeated notes), the
// pre-chorus climbing, the chorus high with longer notes and its hook, the bridge freer and the
// solo freest, with bends, glides and vibrato where the style gives its lead them; the intro
// leaves the lead silent and the outro winds down to the tonic. Sections with the same name and
// chords sound the same each time (a chorus a key change higher is the same chorus, a step up),
// except the verse: a later verse keeps the first verse's opening bar and changes one or two bars
// after it.
//
// The hook is a one- or two-bar figure stated at the start of every chorus and again at its
// middle: written in the form, taken from the hand-written hook list (half the time, when one
// fits the choruses' chords), or rolled from the seed. No move between notes is wider than an
// octave, or wider than a fifth across a bar line or into a section unless a rest comes between.
//
// Pitches are found section by section, choruses first, then the pre-chorus, the verses and the
// rest in the form's order, so each can meet the sections already found on both sides. Within a
// section a pass back from its last note marks which notes can still reach the end by the rules,
// and a pass forward takes, note by note, the one nearest the section's contour by an order the
// seed shuffles. A section no walk fits is rolled again, and a song that still fits nothing begins
// again from the seed's next numbers. The same request gives the same notes everywhere.

import type { Chord, Meter, Mode } from "./harmony.ts";
import { chordMembers, degreeOffset, meters, modes } from "./harmony.ts";
import type { Density, RhythmCell, RhythmCells } from "./melody.ts";
import { chordAt, isCrossRelation, parseCell, parseMotif, strongSteps } from "./melody.ts";
import { sequence } from "./random.ts";
import type { SectionName } from "./song.ts";

/** A hand-written hook: one or two bars in scale degrees, as a song melody writes them, e.g. "5:4 5:2 6:2 5:8". */
export interface SongHook {
    id: string;
    meter: Meter;
    line: string;
}

/** A section as the song generator sees it: its name, its chords bar by bar (roots above the song's tonic, as a song plans them) and its key, in semitones above the song's tonic. */
export interface MelodySection {
    name: SectionName;
    bars: readonly (readonly Chord[])[];
    key: number;
}

/** What a song's melody is made for: its sections, mode, meter, the style's rhythm cells and what it allows the lead, the seed, the hook list and a written hook, if any. */
export interface SongMelodyRequest {
    sections: readonly MelodySection[];
    mode: Mode;
    meter: Meter;
    /** The song's tonic as a pitch class (0 for C) and the lead's range (MIDI), which every note keeps to with every key change. */
    tonic: number;
    range: readonly [number, number];
    cells: RhythmCells;
    /** Strong beats may take a chord's tensions: its written ones, and a 9th in the mode over a major or minor chord. */
    tensions: boolean;
    /** The solo's lead bends into notes, glides and holds with vibrato. */
    bends: boolean;
    seed: number;
    /** A seed of its own for the hook, so the melody's seed can change around the same hook; none takes the hook from the melody's seed. */
    hookSeed?: number;
    hooks: readonly SongHook[];
    hook?: string;
}

/** A note of a song's melody: its pitch in semitones above its section's tonic (null for a rest), its length in steps and its marks. */
export interface SongNote {
    pitch: number | null;
    length: number;
    marks: string;
}

/** A song's melody: per section, its bars of notes; and where its hook came from (the written one, a list hook's id, or "rolled"), its bars, and the bars of each chorus it is stated at. */
export interface SongMelody {
    sections: SongNote[][][];
    hook: { from: string; bars: number; at: number[] };
}

// The lowest note a song's melody may take, below the tonic: its fifth; and the highest, from it.
const low = -5;
const highest = 19;
// Each section's notes, in semitones from `low`, before a key change moves them.
const windows: Readonly<Record<SectionName, readonly [number, number]>> = {
    intro: [0, 12],
    verse: [0, 11],
    pre: [2, 14],
    chorus: [5, 19],
    bridge: [0, 16],
    solo: [0, 17],
    outro: [0, 12],
};
// The densities each section's cells come from, by weight.
const densityOf: Readonly<Record<SectionName, readonly (readonly [Density, number])[]>> = {
    intro: [["sparse", 1]],
    verse: [["busy", 3], ["medium", 2]],
    pre: [["medium", 3], ["busy", 1]],
    chorus: [["sparse", 2], ["medium", 2]],
    bridge: [["medium", 2], ["sparse", 1]],
    solo: [["busy", 3], ["medium", 1]],
    outro: [["sparse", 1]],
};
// The widest move between notes, and the widest across a bar line or into a section without a rest between.
const widest = 12;
const widestJoin = 7;
// A move this wide or wider is a leap and turns back by step.
const leap = 5;
// How often a section is rolled again before the song begins again, and how often the song begins again.
const rounds = 12;
const starts = 6;

const within = (semitones: number): number => (semitones % 12 + 12) % 12;
const isStep = (move: number): boolean => Math.abs(move) === 1 || Math.abs(move) === 2;
const leapOf = (move: number): number => Math.abs(move) >= leap ? Math.sign(move) : 0;

function pick<T>(list: readonly T[], random: () => number): T
{
    const item = list[Math.floor(random() * list.length)];
    if (item === undefined) {throw new Error("nothing to pick from");}
    return item;
}

function weighted<T>(options: readonly (readonly [T, number])[], random: () => number): T
{
    let roll = random() * options.reduce((sum, [, weight]) => sum + weight, 0);
    const found = options.find(([, weight]) => (roll -= weight) < 0) ?? options.at(-1);
    if (!found) {throw new Error("nothing to pick from");}
    return found[0];
}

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

/** A chord with its root counted from its section's tonic rather than the song's, and no key change of its own. */
export function inSection(chord: Chord, key: number): Chord
{
    const { key: _key, ...rest } = chord;
    return { ...rest, root: within(chord.root - key) };
}

/** Whether a pitch class (above the section's tonic) is one of a chord's tones: root, third, fifth or seventh. */
export function isChordTone(chord: Chord, pc: number): boolean
{
    return chordMembers(chord).tones.includes(within(pc));
}

/** Whether a pitch class may sound as a tension on a strong beat over a chord: one of its written tensions, or a 9th in the mode over a major or minor chord. */
export function isTension(chord: Chord, pc: number, mode: Mode): boolean
{
    const { tensions } = chordMembers(chord);
    if (tensions.includes(within(pc))) {return true;}
    const ninth = within(chord.root + 2);
    return chord.fifth === 7 && chord.seventh === undefined && within(pc) === ninth && scaleOver(chord, mode).has(ninth);
}

/**
 * The notes a melody may take over a chord, as pitch classes above the tonic: the mode, each chord
 * tone in place of the mode's note of its degree (the raised seventh over V in minor, E♭ over a
 * borrowed ♭VI in major), and an augmented second that leaves closed by moving the note that isn't
 * a chord tone (raising the sixth below a raised seventh, as melodic minor does).
 */
export function scaleOver(chord: Chord, mode: Mode): Set<number>
{
    const scale = [...modes[mode]];
    const root = within(chord.root);
    const rootDegree = [root, within(root + 1), within(root - 1)].map(pc => scale.indexOf(pc)).find(index => index >= 0) ?? 0;
    const members: [number, number][] = [[0, 0], [chord.third, chord.third <= 2 ? 1 : chord.third === 5 ? 3 : 2], [chord.fifth, 4], ...chord.seventh === undefined ? [] : [[chord.seventh, 6] as [number, number]]];
    for (const [interval, degrees] of members) {scale[(rootDegree + degrees) % 7] = within(root + interval);}
    const tones = chordMembers(chord).tones;
    const sorted = [...new Set(scale)].sort((a, b) => a - b);
    for (let i = 1; i < sorted.length; i++)
    {
        const [below, above] = [sorted[i - 1] ?? 0, sorted[i] ?? 0];
        if (above - below !== 3) {continue;}
        if (tones.includes(below)) {sorted[i] = above - 1;}
        else {sorted[i - 1] = below + 1;}
    }
    return new Set(sorted);
}

// One note to find: where it sits, the chords it must be a tone of (at each strong step it sounds
// over, in every place it is played) and the chords at its onset, how it meets the note before,
// the pitch it aims at, and a pitch it is held to, if any.
interface Slot {
    bar: number;
    start: number;
    length: number;
    strong: Chord[];
    onsets: Chord[];
    afterRest: boolean;
    crossesBar: boolean;
    same: boolean;
    first: boolean;
    last: boolean;
    /** The section's last note lands on its chord's root or third (`"close"`) or its root (`"home"`). */
    close?: "close" | "home";
    target: number;
    fixed?: number;
}

// A bar's rhythm and the chords it plays over in every place it is played.
interface BarSpec {
    cell: RhythmCell;
    chords: readonly (readonly Chord[])[];
}

// A note a section's first or last note must meet across a join: its pitch in this section's terms,
// and for the note after the section, the note after it unless a rest comes between (a leap into
// it must turn back by step there).
interface Join {
    pitch: number;
    crossRelation: boolean;
    turn?: number | null;
}

// The rules a walk keeps, for one section.
interface Rules {
    mode: Mode;
    tensions: boolean;
    window: readonly [number, number];
    before: readonly Join[];
    after: readonly Join[];
    repeatCost: number;
    leapCost: number;
    random: () => number;
}

// Whether a weak note isn't a tone of its chord in some place it's played.
const passing = (slot: Slot, pc: number): boolean => slot.strong.length === 0 && slot.onsets.some(chord => !isChordTone(chord, pc));

// The pitches a slot may take on its own.
function allowed(rules: Rules, slot: Slot): number[]
{
    const out: number[] = [];
    for (let pitch = rules.window[0]; pitch <= rules.window[1]; pitch++)
    {
        const pc = within(pitch);
        if (slot.fixed !== undefined && pitch !== slot.fixed) {continue;}
        if (!slot.onsets.every(chord => scaleOver(chord, rules.mode).has(pc))) {continue;}
        if (!slot.strong.every(chord => isChordTone(chord, pc) || rules.tensions && isTension(chord, pc, rules.mode))) {continue;}
        if ((slot.first || slot.last) && !slot.onsets.every(chord => isChordTone(chord, pc))) {continue;}
        if (slot.close && !slot.onsets.every(chord => [chord.root, chord.root + chord.third].map(within).slice(0, slot.close === "home" ? 1 : 2).includes(pc))) {continue;}
        if (slot.first && !rules.before.every(join => Math.abs(pitch - join.pitch) <= widestJoin && !(join.crossRelation && isCrossRelation(join.pitch, pitch, 0, rules.mode)))) {continue;}
        if (slot.last && !rules.after.every(join => Math.abs(pitch - join.pitch) <= widestJoin && !(join.crossRelation && isCrossRelation(pitch, join.pitch, 0, rules.mode)) && turnsBack(pitch, join))) {continue;}
        out.push(pitch);
    }
    return out;
}

// Whether a leap from a section's last note into the next section's first turns back by step after it, or a rest comes first.
function turnsBack(pitch: number, join: Join): boolean
{
    const leapt = leapOf(join.pitch - pitch);
    if (leapt === 0 || join.turn === null || join.turn === undefined) {return true;}
    const back = join.turn - join.pitch;
    return isStep(back) && Math.sign(back) === -leapt;
}

// Whether a note may follow another, `leapt` the direction of a leap into the one before.
function follows(rules: Rules, before: Slot, from: number, leapt: number, slot: Slot, to: number): boolean
{
    const move = to - from;
    const size = Math.abs(move);
    if (isCrossRelation(from, to, 0, rules.mode)) {return false;}
    if (slot.afterRest) {return size <= widest;}
    if (size > (slot.crossesBar ? widestJoin : widest)) {return false;}
    if (leapt !== 0 && !(isStep(move) && Math.sign(move) === -leapt)) {return false;}
    if (size > 2 && (passing(slot, within(to)) || passing(before, within(from)))) {return false;}
    return !(slot.last && size >= leap);
}

const wayOf = (pitch: number, leapt: number): string => `${String(pitch)}:${String(leapt)}`;
const leapInto = (slot: Slot, from: number, to: number): number => slot.afterRest ? 0 : leapOf(to - from);

// For each slot, the (pitch, leap into it) pairs from which the rest can still be played.
function reachable(rules: Rules, slots: readonly Slot[], options: readonly (readonly number[])[]): Set<string>[]
{
    const out: Set<string>[] = slots.map(() => new Set());
    for (let i = slots.length - 1; i >= 0; i--)
    {
        const [slot, next, later, here] = [slots[i], slots[i + 1], out[i + 1], out[i]];
        if (!slot || !here) {continue;}
        for (const pitch of options[i] ?? [])
        {
            for (const leapt of [-1, 0, 1])
            {
                const fine = !next || !later || (options[i + 1] ?? []).some(to => follows(rules, slot, pitch, leapt, next, to) && later.has(wayOf(to, leapInto(next, pitch, to))));
                if (fine) {here.add(wayOf(pitch, leapt));}
            }
        }
    }
    return out;
}

// What a move costs: a repeated note cheap where the rhythm asks for one, a step nothing, a third a little, a leap more.
function moveCost(rules: Rules, slot: Slot, move: number): number
{
    const size = Math.abs(move);
    if (size === 0) {return slot.same ? -4 : rules.repeatCost;}
    if (isStep(move)) {return 0;}
    return size < leap ? 1 : rules.leapCost + (size > 9 ? 3 : 0);
}

// One walk through the slots, each note the cheapest that keeps the rest playable; null when none can.
function walk(rules: Rules, slots: readonly Slot[]): number[] | null
{
    const options = slots.map(slot => allowed(rules, slot));
    const ways = reachable(rules, slots, options);
    const chosen: number[] = [];
    let last: number | null = null;
    // The leaps into the note before, one per place it's played (a section's first note goes on from the note before it in each).
    let leapts = [0];
    for (const [i, slot] of slots.entries())
    {
        const before = slots[i - 1];
        const previous: number | null = last;
        const fits: number[] = (options[i] ?? []).filter(pitch => previous === null || before === undefined
            ? rules.before.length === 0 ? ways[i]?.has(wayOf(pitch, 0)) : rules.before.every(join => ways[i]?.has(wayOf(pitch, leapOf(pitch - join.pitch))))
            : leapts.every(leapt => follows(rules, before, previous, leapt, slot, pitch)) && ways[i]?.has(wayOf(pitch, leapInto(slot, previous, pitch))));
        const ranked = fits.map(pitch => ({ pitch, cost: Math.abs(pitch - slot.target) + (previous === null ? 0 : moveCost(rules, slot, pitch - previous)) + rules.random() * 1.5 })).sort((a, b) => a.cost - b.cost);
        const best: number | undefined = ranked[0]?.pitch;
        if (best === undefined) {return null;}
        leapts = previous === null ? rules.before.length === 0 ? [0] : rules.before.map(join => leapOf(best - join.pitch)) : [leapInto(slot, previous, best)];
        last = best;
        chosen.push(best);
    }
    return chosen;
}

// The slots of a run of bars, each bar with its rhythm and its chords in every place it's played; `contour` gives each slot's target from its place in the run (0 to 1).
function slotsOf(bars: readonly BarSpec[], meter: Meter, contour: (at: number) => number): Slot[]
{
    const stepsPerBar = meters[meter].bar;
    const total = bars.length * stepsPerBar;
    const slots: Slot[] = [];
    let afterRest = true;
    let crossesBar = false;
    bars.forEach((spec, bar) =>
    {
        let start = 0;
        crossesBar = true;
        for (const beat of spec.cell)
        {
            if (beat.rest)
            {
                afterRest = true;
            }
            else
            {
                const strong: Chord[] = [];
                const onsets: Chord[] = [];
                for (const chords of spec.chords)
                {
                    const onset = chordAt(chords, start, stepsPerBar);
                    if (onset) {onsets.push(onset);}
                    for (const step of strongSteps(meter, chords.length))
                    {
                        const chord = chordAt(chords, step, stepsPerBar);
                        if (chord && step >= start && step < start + beat.length) {strong.push(chord);}
                    }
                }
                slots.push({ bar, start, length: beat.length, strong, onsets, afterRest, crossesBar: crossesBar && slots.length > 0, same: beat.same, first: slots.length === 0, last: false, target: contour((bar * stepsPerBar + start) / total) });
                afterRest = false;
            }
            crossesBar = false;
            start += beat.length;
        }
    });
    const lastSlot = slots.at(-1);
    if (lastSlot) {lastSlot.last = true;}
    return slots;
}

// A cell for a phrase's last bar: a sparse one ending on a note of a beat or longer, if the style has one.
function closingCell(cells: RhythmCells, meter: Meter, random: () => number): RhythmCell
{
    const parsed = cells.sparse.map(text => parseCell(text, meter));
    const closing = parsed.filter(cell => { const end = cell.at(-1); return end !== undefined && !end.rest && end.length >= 4; });
    return pick(closing.length > 0 ? closing : parsed, random);
}

// The cells of a section's bars, phrase by phrase: four-bar phrases in a pattern of two cells and a close, the second phrase of eight taking the first's cells.
function sectionCells(request: SongMelodyRequest, name: SectionName, bars: number, random: () => number): RhythmCell[]
{
    const choose = (): RhythmCell =>
    {
        const density = weighted(densityOf[name], random);
        return parseCell(pick(request.cells[density], random), request.meter);
    };
    const [a, b] = [choose(), choose()];
    const pattern = pick([[a, a, b], [a, b, a], [a, b, b]], random);
    return Array.from({ length: bars }, (_, bar) =>
    {
        const inPhrase = bar % 4;
        const phraseEnd = inPhrase === 3 || bar === bars - 1;
        return phraseEnd ? closingCell(request.cells, request.meter, random) : pattern[inPhrase] ?? a;
    });
}

// A section's notes as bars of the song's melody, its cells filled with the walked pitches.
function barsOf(cells: readonly RhythmCell[], pitches: readonly number[]): SongNote[][]
{
    let next = 0;
    return cells.map(cell => cell.map(beat => ({ pitch: beat.rest ? null : pitches[next++] ?? 0, length: beat.length, marks: "" })));
}

// A section's sounding notes in order, with their section index.
function noteList(bars: readonly SongNote[][]): number[]
{
    return bars.flat().flatMap(note => note.pitch === null ? [] : [note.pitch]);
}

/** A section's notes in its scale degrees, as a song's melody writes them: bars split by "|", e.g. "1:4 #4:4 5:8 | _:16". */
export function melodyText(bars: readonly (readonly SongNote[])[], mode: Mode): string
{
    const scale = modes[mode];
    return bars.map(bar => bar.map(note =>
    {
        if (note.pitch === null) {return `_:${String(note.length)}`;}
        const octave = Math.floor(note.pitch / 12);
        const pc = within(note.pitch);
        const [degree, accidental] = scale.includes(pc) ? [scale.indexOf(pc), ""] : scale.includes(within(pc - 1)) ? [scale.indexOf(within(pc - 1)), "#"] : [scale.indexOf(within(pc + 1)), "b"];
        const marks = octave > 0 ? "'".repeat(octave) : ",".repeat(-octave);
        return `${accidental}${String(degree + 1)}${marks}:${String(note.length)}${note.marks}`;
    }).join(" ")).join(" | ");
}

// A group of sections that sound alike: their indices, and the first verse a later verse varies.
interface Part {
    name: SectionName;
    sections: number[];
    variantOf?: number;
}

// The sections grouped: same name and chords play the same notes, a later verse over the first verse's chords varies it.
function partsOf(request: SongMelodyRequest): Part[]
{
    const parts: Part[] = [];
    const chordsOf = (index: number): string => { const section = request.sections[index]; return section ? JSON.stringify(section.bars.map(bar => bar.map(chord => inSection(chord, section.key)))) : ""; };
    request.sections.forEach((section, index) =>
    {
        const same = parts.findIndex(part => part.name === section.name && part.variantOf === undefined && chordsOf(part.sections[0] ?? -1) === chordsOf(index));
        const found = parts[same];
        if (found && section.name === "verse") {parts.push({ name: section.name, sections: [index], variantOf: same });}
        else if (found) {found.sections.push(index);}
        else {parts.push({ name: section.name, sections: [index] });}
    });
    return parts;
}

// Where a hook is stated in a chorus of `bars` bars: its first bar and the first of its second half.
const hookBars = (bars: number): number[] => [0, bars / 2];

// The figure each chorus starts with, in its notes and rhythm, and where it came from.
interface Hook {
    from: string;
    cells: RhythmCell[];
    pitches: number[];
}

// One song: what is fixed for the attempt and the sections found so far.
interface Song {
    request: SongMelodyRequest;
    /** The lead's range in semitones above the song's tonic, in the octave that holds most of the melody's window. */
    bounds: readonly [number, number];
    random: () => number;
    parts: Part[];
    found: (SongNote[][] | null)[];
    cells: (RhythmCell[] | null)[];
}

// The window a part's notes stay in, in every key it is played in.
function windowOf(song: Song, part: Part): [number, number]
{
    const [from, to] = windows[part.name];
    const [bottom, top] = song.bounds;
    const keys = [...part.sections, ...song.parts.filter(other => other.variantOf !== undefined && song.parts[other.variantOf] === part).flatMap(other => other.sections)].map(index => song.request.sections[index]?.key ?? 0);
    return [Math.max(low + from, bottom) - Math.min(...keys), Math.min(low + to, top) - Math.max(...keys)];
}

// A found section's note at `at` (0 its first, 1 its second, -1 its last), or null for a rest or none.
const noteAt = (found: SongNote[][] | null | undefined, at: number): number | null => found?.flat().at(at)?.pitch ?? null;

// A note across a join, moved by `shift` semitones into this section's key; a cross relation counts only in the same key.
const joinOf = (pitch: number, shift: number, turn: number | null): Join => ({ pitch: pitch + shift, crossRelation: shift === 0, turn: turn === null ? null : turn + shift });

// The notes already found next to a part's sections that its first and last notes must meet, in its own key's terms.
function joinsOf(song: Song, sections: readonly number[]): { before: Join[]; after: Join[] }
{
    const before: Join[] = [];
    const after: Join[] = [];
    for (const index of sections)
    {
        const [previous, here, next] = [-1, 0, 1].map(offset => song.request.sections[index + offset]);
        const cells = song.cells[index];
        if (!here) {continue;}
        const last = noteAt(song.found[index - 1], -1);
        if (previous && last !== null && cells?.[0]?.[0]?.rest !== true) {before.push(joinOf(last, previous.key - here.key, null));}
        const first = noteAt(song.found[index + 1], 0);
        if (next && first !== null && cells?.at(-1)?.at(-1)?.rest === false) {after.push(joinOf(first, next.key - here.key, noteAt(song.found[index + 1], 1)));}
    }
    return { before, after };
}

// The bar specs of a part: each bar's cell and its chords in every section of the part.
function specsOf(song: Song, sections: readonly number[], cells: readonly RhythmCell[]): BarSpec[]
{
    return cells.map((cell, bar) => ({ cell, chords: sections.map(index => { const section = song.request.sections[index]; return (section?.bars[bar] ?? []).map(chord => inSection(chord, section?.key ?? 0)); }) }));
}

// The contour a section's notes aim at, from its place in the section (0 to 1) in its window.
function contourOf(name: SectionName, [from, to]: readonly [number, number], random: () => number): (at: number) => number
{
    const span = to - from;
    const wave = random() * Math.PI * 2;
    switch (name)
    {
        case "verse": return at => from + span * 0.5 + 2.5 * Math.sin(wave + at * Math.PI * 4);
        case "pre": return at => from + span * (0.25 + 0.6 * at);
        case "chorus": return at => from + span * (0.6 + 0.25 * Math.sin(Math.PI * Math.min(1, at * 1.6)));
        case "bridge": return at => from + span * (0.45 + 0.2 * Math.sin(wave + at * Math.PI * 2));
        case "solo": return at => from + span * (0.5 + 0.3 * Math.sin(wave + at * Math.PI * 3));
        default: return at => from + span * (0.5 - 0.35 * at);
    }
}

// The walk's rules for a part.
function rulesOf(song: Song, part: Part, sections: readonly number[]): Rules
{
    const { before, after } = joinsOf(song, sections);
    const talky = part.name === "verse";
    const free = part.name === "solo" || part.name === "bridge";
    return { mode: song.request.mode, tensions: song.request.tensions, window: windowOf(song, part), before, after, repeatCost: talky ? 1.5 : 2.5, leapCost: free ? 1.5 : 3, random: song.random };
}

// Marks the last slot's close: a chorus or outro lands on its chord's root or third, the song's last note on its root.
function markClose(song: Song, part: Part, slots: readonly Slot[]): void
{
    const lastSlot = slots.at(-1);
    if (!lastSlot) {return;}
    const final = part.sections.includes(song.request.sections.length - 1);
    if (final) {lastSlot.close = "home";}
    else if (part.name === "chorus" || part.name === "outro") {lastSlot.close = "close";}
}

// The sounding notes' mean pitch over the song's tonic in a section's first place.
function meanOf(song: Song, part: Part, bars: readonly SongNote[][]): number
{
    const notes = noteList(bars);
    const key = song.request.sections[part.sections[0] ?? 0]?.key ?? 0;
    return notes.reduce((sum, note) => sum + note, 0) / Math.max(1, notes.length) + key;
}

// A rolled hook: one or two bars over the choruses' first bars and their middles, high in the chorus window.
function rollHook(song: Song, choruses: readonly Part[], bars: number): Hook | null
{
    const { request, random } = song;
    const sections = choruses.flatMap(part => part.sections);
    const cells = Array.from({ length: bars }, (_, bar) => bar === bars - 1 && bars === 2 ? closingCell(request.cells, request.meter, random) : parseCell(pick(request.cells[weighted<Density>([["medium", 2], ["sparse", 1]], random)], random), request.meter));
    const statements = sections.flatMap(index => hookBars(request.sections[index]?.bars.length ?? 0).map(at => ({ index, at })));
    const specs = cells.map((cell, bar) => ({ cell, chords: statements.map(({ index, at }) => { const section = request.sections[index]; return (section?.bars[at + bar] ?? []).map(chord => inSection(chord, section?.key ?? 0)); }) }));
    const first = choruses[0];
    if (!first) {return null;}
    const rules = { ...rulesOf(song, first, []), before: [], after: [] };
    const [from, to] = rules.window;
    const peak = random() * 0.3 + 0.55;
    const slots = slotsOf(specs, request.meter, at => from + (to - from) * (0.7 + 0.2 * Math.sin(Math.PI * Math.min(1, at / peak))));
    const lastSlot = slots.at(-1);
    if (lastSlot) {lastSlot.last = false;}
    const pitches = walk(rules, slots);
    return pitches ? { from: "rolled", cells, pitches } : null;
}

// A hand-written hook in this song: its cells and pitches, moved by octaves into the chorus window, if its notes fit every chorus's chords where it is stated.
function listHook(song: Song, choruses: readonly Part[], text: string, from: string): Hook | null
{
    const { request } = song;
    const motif = parseMotif(text, request.meter);
    const cells = motif.map(bar => parseCell(bar.map((note, i) => `${note.degree === null ? "-" : bar[i - 1]?.degree === note.degree && bar[i - 1]?.alter === note.alter ? "=" : ""}${String(note.length)}`).join(" "), request.meter));
    const written = motif.flat().flatMap(note => note.degree === null ? [] : [degreeOffset(request.mode, note.degree + 1) + note.alter]);
    const first = choruses[0];
    const smallest = Math.min(...choruses.map(part => request.sections[part.sections[0] ?? 0]?.bars.length ?? 0));
    // Its second statement ends before the chorus's last bar, which closes it.
    if (!first || motif.length > smallest / 2 - 1) {return null;}
    const sections = choruses.flatMap(part => part.sections);
    const statements = sections.flatMap(index => hookBars(request.sections[index]?.bars.length ?? 0).map(at => ({ index, at })));
    const specs = cells.map((cell, bar) => ({ cell, chords: statements.map(({ index, at }) => { const section = request.sections[index]; return (section?.bars[at + bar] ?? []).map(chord => inSection(chord, section?.key ?? 0)); }) }));
    const rules = { ...rulesOf(song, first, []), before: [], after: [] };
    for (const octave of [0, 12, -12])
    {
        const pitches = written.map(pitch => pitch + octave);
        const slots = slotsOf(specs, request.meter, () => 0);
        const lastSlot = slots.at(-1);
        if (lastSlot) {lastSlot.last = false;}
        slots.forEach((slot, i) => { slot.fixed = pitches[i]; });
        if (walk(rules, slots)) {return { from, cells, pitches };}
    }
    return null;
}

// The hook for this attempt: the written one, else half the time a list hook that fits, else a rolled one.
function chooseHook(song: Song, choruses: readonly Part[]): Hook | null
{
    const { request, random } = song;
    if (request.hook !== undefined)
    {
        const written = listHook(song, choruses, request.hook, "written");
        if (!written) {throw new Error(`the hook "${request.hook}" doesn't fit the chords under every statement of it`);}
        return written;
    }
    const smallest = Math.min(...choruses.map(part => request.sections[part.sections[0] ?? 0]?.bars.length ?? 0));
    if (random() < 0.5)
    {
        for (const hook of shuffled(request.hooks.filter(entry => entry.meter === request.meter), random))
        {
            const found = listHook(song, choruses, hook.line, hook.id);
            if (found) {return found;}
        }
    }
    const bars = smallest >= 8 ? pick([1, 2, 2], random) : 1;
    return rollHook(song, choruses, bars);
}

// A chorus part over the hook: its cells with the hook's at each statement, its walk held to the hook's notes there.
function chorus(song: Song, part: Part, hook: Hook): boolean
{
    const { request, random } = song;
    const bars = request.sections[part.sections[0] ?? 0]?.bars.length ?? 0;
    const at = hookBars(bars);
    for (let round = 0; round < rounds; round++)
    {
        const cells = sectionCells(request, part.name, bars, random);
        for (const start of at) {hook.cells.forEach((cell, bar) => { cells[start + bar] = cell; });}
        for (const index of part.sections) {song.cells[index] = cells;}
        const rules = rulesOf(song, part, part.sections);
        const slots = slotsOf(specsOf(song, part.sections, cells), request.meter, contourOf(part.name, rules.window, random));
        markClose(song, part, slots);
        for (const start of at)
        {
            const inHook = slots.filter(slot => slot.bar >= start && slot.bar < start + hook.cells.length);
            inHook.forEach((slot, i) => { slot.fixed = hook.pitches[i]; });
        }
        const pitches = walk(rules, slots);
        if (!pitches) {continue;}
        const found = barsOf(cells, pitches);
        for (const start of at)
        {
            const first = found[start]?.find(note => note.pitch !== null);
            if (first) {first.marks = "!";}
        }
        for (const index of part.sections) {song.found[index] = found;}
        return true;
    }
    return false;
}

// A part with no hook: the intro silent, any other walked from cells of its profile.
function plain(song: Song, part: Part, higherThan: number | null): boolean
{
    const { request, random } = song;
    const bars = request.sections[part.sections[0] ?? 0]?.bars.length ?? 0;
    if (part.name === "intro")
    {
        const cells = Array.from({ length: bars }, () => parseCell(`-${String(meters[request.meter].bar)}`, request.meter));
        for (const index of part.sections)
        {
            song.cells[index] = cells;
            song.found[index] = barsOf(cells, []);
        }
        return true;
    }
    // A verse's first notes meet what comes before every verse that shares its opening.
    const sharing = [...part.sections, ...song.parts.filter(other => other.variantOf !== undefined && song.parts[other.variantOf] === part).flatMap(other => other.sections)];
    for (let round = 0; round < rounds; round++)
    {
        const cells = sectionCells(request, part.name, bars, random);
        for (const index of sharing) {song.cells[index] = cells;}
        const rules = rulesOf(song, part, sharing);
        const slots = slotsOf(specsOf(song, part.sections, cells), request.meter, contourOf(part.name, rules.window, random));
        markClose(song, part, slots);
        const pitches = walk(rules, slots);
        if (!pitches) {continue;}
        const found = barsOf(cells, pitches);
        if (higherThan !== null && meanOf(song, part, found) >= higherThan) {continue;}
        if (part.name === "solo" && request.bends) {markSolo(found, random);}
        for (const index of part.sections) {song.found[index] = found;}
        for (const index of sharing.filter(index => !part.sections.includes(index))) {song.cells[index] = null;}
        return true;
    }
    return false;
}

// A later verse's cells: the first verse's with one or two bars in its second half in other cells, and which; null when they came out the same.
function variedCells(request: SongMelodyRequest, baseCells: readonly RhythmCell[], random: () => number): { cells: RhythmCell[]; varied: number[] } | null
{
    const bars = baseCells.length;
    const from = Math.max(1, Math.floor(bars / 2));
    const varied = shuffled(Array.from({ length: bars - from }, (_, i) => from + i), random).slice(0, pick([1, 2], random));
    const cells = baseCells.map((cell, bar) =>
    {
        if (!varied.includes(bar)) {return cell;}
        if (bar === bars - 1) {return closingCell(request.cells, request.meter, random);}
        const others = [...request.cells.busy, ...request.cells.medium].map(text => parseCell(text, request.meter)).filter(other => JSON.stringify(other) !== JSON.stringify(cell));
        return pick(others, random);
    });
    return varied.every(bar => JSON.stringify(cells[bar]) === JSON.stringify(baseCells[bar])) ? null : { cells, varied };
}

// Holds every slot outside the varied bars to the first verse's note there.
function holdKept(slots: readonly Slot[], varied: readonly number[], baseFound: readonly SongNote[][]): void
{
    const kept = baseFound.map(bar => bar.flatMap(note => note.pitch === null ? [] : [note.pitch]));
    const next = new Map<number, number>();
    for (const slot of slots.filter(entry => !varied.includes(entry.bar)))
    {
        const at = next.get(slot.bar) ?? 0;
        slot.fixed = kept[slot.bar]?.[at];
        next.set(slot.bar, at + 1);
    }
}

// A later verse: the first verse with one or two bars after its first in other cells, walked again around the bars it keeps.
function variant(song: Song, part: Part): boolean
{
    const { request, random } = song;
    const baseIndex = song.parts[part.variantOf ?? -1]?.sections[0] ?? -1;
    const baseCells = song.cells[baseIndex];
    const baseFound = song.found[baseIndex];
    if (!baseCells || !baseFound || baseCells.length < 2) {return false;}
    for (let round = 0; round < rounds; round++)
    {
        const rolled = variedCells(request, baseCells, random);
        if (!rolled) {continue;}
        const { cells, varied } = rolled;
        for (const index of part.sections) {song.cells[index] = cells;}
        const rules = rulesOf(song, part, part.sections);
        const slots = slotsOf(specsOf(song, part.sections, cells), request.meter, contourOf(part.name, rules.window, random));
        markClose(song, part, slots);
        holdKept(slots, varied, baseFound);
        const pitches = walk(rules, slots);
        if (!pitches) {continue;}
        const found = barsOf(cells, pitches);
        for (const index of part.sections) {song.found[index] = found;}
        return true;
    }
    return false;
}

// A solo note's marks after a move of `move` semitones (null after a rest): a bend up into it from a step below, or a glide into a quick step; vibrato on a long note.
function soloMarks(length: number, move: number | null, random: () => number): string
{
    const step = move !== null && move !== 0 && Math.abs(move) <= 2;
    const bend = step && move > 0 && length >= 4 && random() < 0.6 ? `/${String(move)}` : "";
    const glide = bend === "" && step && length <= 2 && random() < 0.3 ? "~" : "";
    return `${bend}${glide}${length >= 6 ? "*" : ""}`;
}

// The solo's marks: a long note held with vibrato, a note reached from below by step bent up into, a quick step glided into.
function markSolo(bars: SongNote[][], random: () => number): void
{
    const notes = bars.flat();
    notes.forEach((note, i) =>
    {
        const before = notes[i - 1]?.pitch ?? null;
        if (note.pitch !== null) {note.marks = soloMarks(note.length, before === null ? null : note.pitch - before, random);}
    });
}

// The lead's range above the song's tonic in the octave that holds most of the melody's window, the lower on a tie.
function boundsOf(request: SongMelodyRequest): [number, number]
{
    let best: [number, number] = [request.range[0] - request.tonic, request.range[1] - request.tonic];
    let most = -Infinity;
    for (let base = request.tonic; base < 128; base += 12)
    {
        const [bottom, top] = [request.range[0] - base, request.range[1] - base];
        const held = Math.min(top, low + highest) - Math.max(bottom, low);
        if (held > most)
        {
            most = held;
            best = [bottom, top];
        }
    }
    return best;
}

// One attempt at the whole song, or null when a part fits nothing; the hook is drawn from `hookRandom`.
function attempt(request: SongMelodyRequest, random: () => number, hookRandom: () => number): SongMelody | null
{
    const parts = partsOf(request);
    const song: Song = { request, bounds: boundsOf(request), random, parts, found: request.sections.map(() => null), cells: request.sections.map(() => null) };
    const choruses = parts.filter(part => part.name === "chorus");
    const hook = chooseHook(hookRandom === random ? song : { ...song, random: hookRandom }, choruses);
    if (!hook) {return null;}
    const order = [...choruses, ...parts.filter(part => part.name === "pre"), ...parts.filter(part => part.name === "verse"), ...parts.filter(part => !["chorus", "pre", "verse"].includes(part.name))];
    // The verse sits lower on average than the first chorus.
    let higher: number | null = null;
    for (const part of order)
    {
        let done: boolean;
        if (part.name === "chorus") {done = chorus(song, part, hook);}
        else if (part.variantOf === undefined) {done = plain(song, part, part.name === "verse" ? higher : null);}
        else {done = variant(song, part);}
        if (!done) {return null;}
        if (part === choruses[0])
        {
            const found = song.found[part.sections[0] ?? 0];
            higher = found ? meanOf(song, part, found) : null;
        }
    }
    const sections = song.found.map(found => found ?? []);
    const at = request.sections.flatMap((section, index) => section.name === "chorus" ? [index] : []);
    return { sections, hook: { from: hook.from, bars: hook.cells.length, at } };
}

/** The melody for a song request: per section, its bars of notes. Throws when a chorus can't hold a hook (none, or one with an odd number of bars or fewer than four), or when no notes meet the rules, which the data check rules out over its seeds on every song style and form. */
export function composeSongMelody(request: SongMelodyRequest): SongMelody
{
    const choruses = request.sections.filter(section => section.name === "chorus");
    if (choruses.length === 0) {throw new Error("a rolled song wants a chorus for its hook");}
    const odd = choruses.find(section => section.bars.length < 4 || section.bars.length % 2 !== 0);
    if (odd) {throw new Error(`a rolled song's chorus wants an even number of bars, four or more, not ${String(odd.bars.length)}`);}
    if (request.hook !== undefined) {parseMotif(request.hook, request.meter);}
    let laterHooks: (() => number) | undefined;
    const random = sequence(request.seed);
    const { hookSeed } = request;
    // A hook seed gives the same hook on every start, so the melody's seed changes around it; only
    // if no start fits it do further starts draw the hook on from its seed.
    for (let start = 0; start < (hookSeed === undefined ? starts : 2 * starts); start++)
    {
        const hookRandom = hookSeed === undefined ? random : start < starts ? sequence(hookSeed) : (laterHooks ??= sequence(hookSeed));
        const melody = attempt(request, random, hookRandom);
        if (melody) {return melody;}
    }
    throw new Error(`no song melody fits the rules for seed ${String(request.seed)}`);
}
