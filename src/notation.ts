// The text notation tracks are written in, and the step-by-step events a score turns into.
//
// A line is bars split by "|". A bar is tokens: "<note>:<steps>" for a note, "[<note> <note>]:<steps>"
// for a chord and "_:<steps>" for a rest; ":<steps>" may be left out for one step. A note is a
// letter, an optional "#" or "b" and an octave, as "f#3" or "bb4" (c4 is MIDI 60). A drum bar is
// one character per step, a digit for a hit of that strength (9 is full) and "." for none. Every
// bar must add up to the score's steps per bar, or the score fails to compile.
//
// A note or chord may carry marks after its length, in any order: "!" an accent, "?" a ghost note,
// "^1" to "^9" a velocity of that many ninths (one of the three at most); "~" a glide from the note
// before, which must be a single note ending where this one starts; "/" a bend up into the note
// from a whole step below ("/1" to "/9" from that many semitones); "-" a fall of a whole step at its
// end ("-1" to "-9" semitones); "*" a vibrato that comes in late and deepens. So "a4:2!",
// "e5:4/1*" and "[c4 e4 g4]:4?". A note glides or bends in, not both; a chord doesn't glide.

import { expressionProblems, humanOffsets } from "./expression.ts";
import { productionProblems } from "./production.ts";
import type { Score, Track } from "./score.ts";

/** One sounding moment of a track: notes that start on a step and last some steps. */
export interface NoteEvent {
    /** The index of the track in the score. */
    track: number;
    step: number;
    length: number;
    /** MIDI notes; a drum hit has the single note 0. */
    notes: readonly number[];
    velocity: number;
    /** Semitones from the note before, where a glide starts; none without a glide. */
    glide?: number;
    /** Semitones below the note a bend up into it starts; none without a bend. */
    bend?: number;
    /** Semitones the note falls by at its end; none without a fall. */
    fall?: number;
    /** A vibrato that comes in late and deepens. */
    vibrato?: true;
    /** Seconds the note lands early (negative) or late, from the track's human timing; none without it. */
    nudge?: number;
}

/** One written token of a pitched line: its notes (none for a rest), its length in steps and its marks. */
export interface NoteToken {
    notes: readonly number[] | null;
    length: number;
    /** The velocity its mark sets; 1 without a mark. */
    velocity?: number;
    glide?: true;
    bend?: number;
    fall?: number;
    vibrato?: true;
}

/** An accent's velocity ("!"), against an unmarked note's 1. */
export const accentVelocity = 1.25;
/** A ghost note's velocity ("?"). */
export const ghostVelocity = 0.4;

/** A score's events in step order, and the length of its loop in steps. */
export interface CompiledScore {
    events: readonly NoteEvent[];
    loopSteps: number;
}

const semitones: Partial<Record<string, number>> = { c: 0, d: 2, e: 4, f: 5, g: 7, a: 9, b: 11 };

/** The MIDI note of a name such as "f#3" or "bb4"; throws on anything else. */
export function midi(name: string): number
{
    const [, letter, accidental, octave] = /^([a-g])([#b]?)(\d)$/.exec(name) ?? [];
    const semitone = semitones[letter ?? ""];
    if (semitone === undefined) {throw new Error(`bad note "${name}"`);}
    return 12 * (Number(octave) + 1) + semitone + (accidental === "#" ? 1 : accidental === "b" ? -1 : 0);
}

const names = ["c", "c#", "d", "d#", "e", "f", "f#", "g", "g#", "a", "a#", "b"];

// A MIDI note's name, with sharps.
function nameOf(note: number): string
{
    return `${names[note % 12] ?? "c"}${String(Math.floor(note / 12) - 1)}`;
}

/** Parses one token of a pitched line, as "a4:2!", "[c4 e4]:4?", "_:2" or "e5/1*"; throws on anything else. */
export function parseToken(token: string): NoteToken
{
    const [, body, steps, marks = ""] = /^(\[[^\]]+\]|_|[a-g][#b]?\d)(?::(\d+))?(\S*)$/.exec(token) ?? [];
    if (body === undefined) {throw new Error(`bad token "${token}"`);}
    const length = Number(steps ?? 1);
    if (!(length >= 1)) {throw new Error(`bad length in "${token}"`);}
    if (body === "_")
    {
        if (marks) {throw new Error(`a rest takes no marks: "${token}"`);}
        return { notes: null, length };
    }
    const notes = body.replaceAll(/[[\]]/g, "").trim().split(/\s+/).map(midi);
    const parsed: NoteToken = { notes, length };
    const seen = new Set<string>();
    for (const [mark, single, kind, digit] of marks.matchAll(/([!?~*])|([\^/-])(\d?)/g))
    {
        const sign = single ?? kind ?? "";
        const group = "!?^".includes(sign) ? "velocity" : sign;
        if (seen.has(group)) {throw new Error(`"${token}" marks its ${group === "velocity" ? "velocity" : `"${sign}"`} twice`);}
        seen.add(group);
        const amount = digit ? Number(digit) : 2;
        if (digit === "0") {throw new Error(`bad mark "${mark}" in "${token}"`);}
        if (sign === "!") {parsed.velocity = accentVelocity;}
        else if (sign === "?") {parsed.velocity = ghostVelocity;}
        else if (sign === "^")
        {
            if (!digit) {throw new Error(`"^" wants a digit in "${token}"`);}
            parsed.velocity = Number(digit) / 9;
        }
        else if (sign === "~") {parsed.glide = true;}
        else if (sign === "/") {parsed.bend = amount;}
        else if (sign === "-") {parsed.fall = amount;}
        else {parsed.vibrato = true;}
    }
    if (marks.replaceAll(/[!?~*]|[\^/-]\d?/g, "") !== "") {throw new Error(`bad marks "${marks}" in "${token}"`);}
    if (parsed.glide && parsed.bend !== undefined) {throw new Error(`"${token}" glides and bends in; one or the other`);}
    if (parsed.glide && notes.length > 1) {throw new Error(`a chord doesn't glide: "${token}"`);}
    return parsed;
}

/** Writes a token as the notation does, the inverse of `parseToken` (sharps for black keys, marks in a fixed order). */
export function formatToken(token: NoteToken): string
{
    const { notes, length, velocity = 1, glide, bend, fall, vibrato } = token;
    const body = notes === null ? "_" : notes.length === 1 ? nameOf(notes[0] ?? 60) : `[${notes.map(nameOf).join(" ")}]`;
    let marks = "";
    if (velocity === accentVelocity) {marks += "!";}
    else if (velocity === ghostVelocity) {marks += "?";}
    else if (velocity !== 1) {marks += `^${String(Math.round(velocity * 9))}`;}
    if (glide) {marks += "~";}
    if (bend !== undefined) {marks += bend === 2 ? "/" : `/${String(bend)}`;}
    if (fall !== undefined) {marks += fall === 2 ? "-" : `-${String(fall)}`;}
    if (vibrato) {marks += "*";}
    return `${body}:${String(length)}${marks}`;
}

// The bar for bar index `b` of a score, repeating a shorter list.
function barAt<T>(list: readonly T[], b: number): T
{
    const bar = list[b % list.length];
    if (bar === undefined) {throw new Error("a track has no bars");}
    return bar;
}

function parseLine(score: Score, line: string, where: string): Omit<NoteEvent, "track">[]
{
    const events: Omit<NoteEvent, "track">[] = [];
    const glides = new Set<number>();
    const bars = line.split("|");
    for (let b = 0; b < score.bars; b++)
    {
        let at = 0;
        for (const text of barAt(bars, b).match(/\[[^\]]+\]\S*|\S+/g) ?? [])
        {
            let token: NoteToken;
            try
            {
                token = parseToken(text);
            }
            catch (error)
            {
                throw new Error(`${where}: ${error instanceof Error ? error.message : String(error)} in bar ${String(b + 1)}`, { cause: error });
            }
            const { notes, length, velocity = 1, glide, bend, fall, vibrato } = token;
            if (notes)
            {
                if (glide) {glides.add(events.length);}
                events.push({ step: b * score.stepsPerBar + at, length, notes, velocity, ...bend === undefined ? {} : { bend }, ...fall === undefined ? {} : { fall }, ...vibrato ? { vibrato } : {} });
            }
            at += length;
        }
        if (at !== score.stepsPerBar) {throw new Error(`${where}: bar ${String(b + 1)} has ${String(at)} steps, wants ${String(score.stepsPerBar)}`);}
    }
    // A glide starts on the note before, looping round to the line's last note for its first.
    const loopSteps = score.bars * score.stepsPerBar;
    for (const index of glides)
    {
        const event = events[index];
        const before = events[(index + events.length - 1) % events.length];
        if (!event || !before) {continue;}
        const [from] = before.notes;
        const [to] = event.notes;
        if (before.notes.length !== 1 || from === undefined || to === undefined || (before.step + before.length) % loopSteps !== event.step)
        {
            throw new Error(`${where}: the note at step ${String(event.step)} glides, but no single note ends where it starts`);
        }
        event.glide = from - to;
    }
    return events;
}

function parseDrum(score: Score, drum: readonly string[], where: string): Omit<NoteEvent, "track">[]
{
    const events: Omit<NoteEvent, "track">[] = [];
    for (let b = 0; b < score.bars; b++)
    {
        const pattern = barAt(drum, b);
        if (pattern.length !== score.stepsPerBar) {throw new Error(`${where}: drum bar ${String(b + 1)} has ${String(pattern.length)} steps, wants ${String(score.stepsPerBar)}`);}
        for (let i = 0; i < pattern.length; i++)
        {
            const character = pattern.charAt(i);
            if (character === ".") {continue;}
            if (!/^\d$/.test(character)) {throw new Error(`${where}: bad drum hit "${character}" in bar ${String(b + 1)}`);}
            events.push({ step: b * score.stepsPerBar + i, length: 1, notes: [0], velocity: Number(character) / 9 });
        }
    }
    return events;
}

function trackEvents(score: Score, track: Track): Omit<NoteEvent, "track">[]
{
    const where = `${score.name} / ${track.name}`;
    return "line" in track ? parseLine(score, track.line, where) : parseDrum(score, track.drum, where);
}

/** Parses every track of a score into events in step order (tracks in score order within a step), each nudged by its track's human timing; throws on a bar that doesn't add up, a glide with no note to start from, unsound lanes or unsound production. */
export function compileScore(score: Score): CompiledScore
{
    const problems = [...expressionProblems(score), ...productionProblems(score)];
    if (problems.length > 0) {throw new Error(problems.join("; "));}
    const events = score.tracks.flatMap((track, index) =>
    {
        const own = trackEvents(score, track);
        const nudges = track.human ? humanOffsets(index, own.length, track.human) : [];
        return own.map((event, i) => ({ ...event, track: index, ...nudges[i] ? { nudge: nudges[i] } : {} }));
    });
    events.sort((a, b) => a.step - b.step);
    return { events, loopSteps: score.bars * score.stepsPerBar };
}
