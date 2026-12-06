// The text notation tracks are written in, and the step-by-step events a score turns into.
//
// A line is bars split by "|". A bar is tokens: "<note>:<steps>" for a note, "[<note> <note>]:<steps>"
// for a chord and "_:<steps>" for a rest; ":<steps>" may be left out for one step. A note is a
// letter, an optional "#" or "b" and an octave, as "f#3" or "bb4" (c4 is MIDI 60). A drum bar is
// one character per step, a digit for a hit of that strength (9 is full) and "." for none. Every
// bar must add up to the score's steps per bar, or the score fails to compile.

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
}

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
    const bars = line.split("|");
    for (let b = 0; b < score.bars; b++)
    {
        let at = 0;
        for (const token of barAt(bars, b).match(/\[[^\]]+\](?::\d+)?|\S+/g) ?? [])
        {
            const [, body, steps] = /^(\[[^\]]+\]|[^:]+)(?::(\d+))?$/.exec(token) ?? [];
            if (body === undefined) {throw new Error(`${where}: bad token "${token}" in bar ${String(b + 1)}`);}
            const length = Number(steps ?? 1);
            if (body !== "_")
            {
                events.push({ step: b * score.stepsPerBar + at, length, notes: body.replaceAll(/[[\]]/g, "").trim().split(/\s+/).map(midi), velocity: 1 });
            }
            at += length;
        }
        if (at !== score.stepsPerBar) {throw new Error(`${where}: bar ${String(b + 1)} has ${String(at)} steps, wants ${String(score.stepsPerBar)}`);}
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

/** Parses every track of a score into events in step order (tracks in score order within a step); throws on a bar that doesn't add up. */
export function compileScore(score: Score): CompiledScore
{
    const events = score.tracks.flatMap((track, index) => trackEvents(score, track).map(event => ({ ...event, track: index })));
    events.sort((a, b) => a.step - b.step);
    return { events, loopSteps: score.bars * score.stepsPerBar };
}
