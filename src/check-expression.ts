// The expression checks: every note mark of the notation round-trips and wrong ones throw, a
// written line with every mark compiles to the events it says, automation lanes evaluate to fixed
// values and refuse what a track can't move, human timing stays small and repeats, a machine keeps
// only the lanes its voice can move, and marks in a style's pattern and a written melody reach the
// score. That a score without any of this plays as on main is the chord checks' loop hash.

import { blocks } from "./blocks/index.ts";
import { laneSpan, laneValue } from "./expression.ts";
import type { Machine } from "./machine.ts";
import { playOn } from "./machine.ts";
import type { NoteEvent, NoteToken } from "./notation.ts";
import { accentVelocity, compileScore, formatToken, ghostVelocity, parseToken } from "./notation.ts";
import type { Recipe, WrittenMelody } from "./recipe.ts";
import { compile, progressionBars } from "./recipe.ts";
import type { Lane, Score, Track } from "./score.ts";

// Every mark alone and in company, on notes and chords.
const forms = [
    "a4", "a4:2", "_:3", "[c4 e4 g4]:4",
    "a4:2!", "a4:2?", "a4:2^1", "a4:2^7", "a4:2^9",
    "a4:2~", "a4:2/", "a4:2/1", "a4:2/5", "a4:2-", "a4:2-1", "a4:2-7", "a4:2*",
    "bb4:4!~*", "f#3:8^4/3-1*", "e5:4*-?", "[c4 e4]:4!/-*", "[d4 f#4 a4]:2^3",
];

// Tokens the notation must refuse.
const refused = [
    "a4:2!!", "a4:2!?", "a4:2^5!", "_:2!", "a4:2~/", "[c4 e4]:2~", "a4:2^", "a4:2^0", "a4:2/0", "a4:2x", "a4:2~~", "a4:2//1", "h4:2", "a4:0",
];

// The marks a token carries, from its fields, for comparing a token with its round trip.
const fields = (token: NoteToken): string => JSON.stringify([token.notes, token.length, token.velocity ?? 1, token.glide ?? false, token.bend ?? null, token.fall ?? null, token.vibrato ?? false]);

function tokenProblems(): string[]
{
    const problems: string[] = [];
    for (const form of forms)
    {
        try
        {
            const token = parseToken(form);
            const written = formatToken(token);
            const again = parseToken(written);
            if (fields(again) !== fields(token)) {problems.push(`"${form}" writes as "${written}", which reads back as ${fields(again)}, not ${fields(token)}`);}
            if (formatToken(again) !== written) {problems.push(`"${written}" writes as "${formatToken(again)}" the second time`);}
        }
        catch (error)
        {
            problems.push(`"${form}" does not parse: ${String(error)}`);
        }
    }
    const expected: readonly (readonly [string, Partial<NoteToken>])[] = [
        ["a4:2!", { velocity: accentVelocity }],
        ["a4:2?", { velocity: ghostVelocity }],
        ["a4:2^7", { velocity: 7 / 9 }],
        ["a4:2/", { bend: 2 }],
        ["a4:2/1", { bend: 1 }],
        ["a4:2-", { fall: 2 }],
        ["a4:2-7", { fall: 7 }],
    ];
    for (const [form, want] of expected)
    {
        const token = parseToken(form);
        for (const [key, value] of Object.entries(want))
        {
            if (token[key as keyof NoteToken] !== value) {problems.push(`"${form}" reads ${key} ${JSON.stringify(token[key as keyof NoteToken])}, wants ${JSON.stringify(value)}`);}
        }
    }
    for (const form of refused)
    {
        let threw = false;
        try
        {
            parseToken(form);
        }
        catch
        {
            threw = true;
        }
        if (!threw) {problems.push(`"${form}" parses, but should throw`);}
    }
    return problems;
}

const levelLane: Lane = { param: "level", points: [[0, 0.5], [2, 1]] };
const cutoffLane: Lane = { param: "cutoff", points: [[0, 0], [1, 2], [2, 2]] };

// A two-bar score with every mark on its lead, lanes on the lead and the pad, and human timing on three tracks.
const testScore: Score = {
    id: "expression-check",
    name: "Expression check",
    style: "check",
    key: "A minor",
    tempo: 120,
    meter: "4/4",
    blurb: "Every note mark and lane, for the data check.",
    bars: 2,
    stepsPerBar: 16,
    stepSeconds: 60 / 120 / 4,
    roomSeconds: 1.2,
    echo: { steps: 3, feedback: 0.3 },
    trim: 1,
    tracks: [
        {
            name: "lead", role: "lead", instrument: { kind: "analog", level: 0.2, saw: 1, pulse: 0.5, duty: 0.5, filter: { type: "lowpass", cutoff: 1200, resonance: 4 } },
            glide: 0.1, human: 0.01, lanes: [levelLane, cutoffLane, { param: "width", points: [[0, 0], [2, 0.2]] }],
            line: "a4:4~ c5:4^7~ e5:4/1* g5:4-3 | a5:8?~ [c5 e5]:4! e5:4",
        },
        { name: "pad", role: "pad", instrument: { kind: "pad", level: 0.1 }, room: 0.2, human: 0.03, lanes: [{ param: "room", points: [[1, 0], [2, 0.4]] }], line: "[a3 c4 e4]:16" },
        { name: "bass", role: "bass", instrument: { kind: "sub", level: 0.1 }, line: "a2:4 a2:4 e2:4 a2:4" },
        { name: "hat", role: "hat", instrument: { kind: "hit", level: 0.05 }, human: 0.004, drum: ["6.3.6.3.6.3.6.3."] },
    ],
};

// The lead's events as the line writes them, without their human offsets.
const leadEvents: readonly Omit<NoteEvent, "track" | "nudge">[] = [
    { step: 0, length: 4, notes: [69], velocity: 1, glide: 7 },
    { step: 4, length: 4, notes: [72], velocity: 7 / 9, glide: -3 },
    { step: 8, length: 4, notes: [76], velocity: 1, bend: 1, vibrato: true },
    { step: 12, length: 4, notes: [79], velocity: 1, fall: 3 },
    { step: 16, length: 8, notes: [81], velocity: ghostVelocity, glide: -2 },
    { step: 24, length: 4, notes: [72, 76], velocity: accentVelocity },
    { step: 28, length: 4, notes: [76], velocity: 1 },
];

// An event's fields in a fixed order, for comparing.
const shown = (event: Omit<NoteEvent, "track" | "nudge">): string => JSON.stringify([event.step, event.length, event.notes, event.velocity, event.glide ?? null, event.bend ?? null, event.fall ?? null, event.vibrato ?? false]);

function scoreProblems(): string[]
{
    const problems: string[] = [];
    let events: readonly NoteEvent[];
    try
    {
        events = compileScore(testScore).events;
    }
    catch (error)
    {
        return [`the test score does not compile: ${String(error)}`];
    }
    const lead = events.filter(event => event.track === 0);
    if (lead.map(shown).join() !== leadEvents.map(shown).join()) {problems.push(`the test lead compiles to ${lead.map(shown).join(" ")}, wants ${leadEvents.map(shown).join(" ")}`);}
    if (JSON.stringify(compileScore(testScore).events) !== JSON.stringify(events)) {problems.push("the test score compiles to different events the second time");}
    testScore.tracks.forEach((track, index) =>
    {
        const own = events.filter(event => event.track === index);
        const nudges = own.map(event => event.nudge ?? 0);
        if (!track.human)
        {
            if (nudges.some(nudge => nudge !== 0)) {problems.push(`${track.name} has no human timing, but its notes are nudged`);}
            return;
        }
        if (nudges.some(nudge => Math.abs(nudge) > (track.human ?? 0))) {problems.push(`${track.name}: a nudge goes past its human timing of ${String(track.human)} s`);}
        if (own.length > 1 && new Set(nudges).size < 2) {problems.push(`${track.name}: its nudges are all the same`);}
    });
    const refusedScores: readonly (readonly [string, (tracks: Track[]) => Track[]])[] = [
        ["a glide after a rest", tracks => tracks.map((track, i) => i === 0 ? { ...track, line: "_:4 a4:4~ c5:8 | a4:16" } : track)],
        ["a glide after a chord", tracks => tracks.map((track, i) => i === 0 ? { ...track, line: "[a4 c5]:4 a4:4~ c5:8 | a4:16" } : track)],
        ["a cutoff lane on a sub", tracks => tracks.map((track, i) => i === 2 ? { ...track, lanes: [cutoffLane] } : track)],
        ["a chorus lane with no chorus", tracks => tracks.map((track, i) => i === 1 ? { ...track, lanes: [{ param: "chorus", points: [[0, 1]] }] } : track)],
        ["two level lanes", tracks => tracks.map((track, i) => i === 1 ? { ...track, lanes: [levelLane, levelLane] } : track)],
        ["lane points out of order", tracks => tracks.map((track, i) => i === 1 ? { ...track, lanes: [{ param: "level", points: [[1, 1], [0, 0.5]] }] } : track)],
        ["a lane past the last bar", tracks => tracks.map((track, i) => i === 1 ? { ...track, lanes: [{ param: "level", points: [[3, 1]] }] } : track)],
        ["a lane with no points", tracks => tracks.map((track, i) => i === 1 ? { ...track, lanes: [{ param: "level", points: [] }] } : track)],
        ["a width lane past the period", tracks => tracks.map((track, i) => i === 0 ? { ...track, lanes: [{ param: "width", points: [[0, 0.45]] }] } : track)],
        ["human timing of 0.2 s", tracks => tracks.map((track, i) => i === 1 ? { ...track, human: 0.2 } : track)],
    ];
    for (const [what, change] of refusedScores)
    {
        let threw = false;
        try
        {
            compileScore({ ...testScore, tracks: change([...testScore.tracks]) });
        }
        catch
        {
            threw = true;
        }
        if (!threw) {problems.push(`a score with ${what} compiles, but should throw`);}
    }
    return problems;
}

// Lane values at fixed bars, and a stretch across a loop's end.
function laneProblems(): string[]
{
    const problems: string[] = [];
    const values: readonly (readonly [Lane, number, number])[] = [
        [levelLane, 0, 0.5], [levelLane, 1, 0.75], [levelLane, 2, 1],
        [cutoffLane, 0.5, 1], [cutoffLane, 1, 2], [cutoffLane, 1.5, 2],
        [{ param: "room", points: [[1, 0], [2, 0.4]] }, 0.5, 0],
        [{ param: "room", points: [[1, 0], [2, 0.4]] }, 1.25, 0.1],
    ];
    for (const [lane, bar, want] of values)
    {
        const got = laneValue(lane, bar);
        if (Math.abs(got - want) > 1e-12) {problems.push(`a ${lane.param} lane at bar ${String(bar)} is ${String(got)}, wants ${String(want)}`);}
    }
    const span = JSON.stringify(laneSpan(levelLane, 2, 1.5, 2.5));
    const wanted = JSON.stringify([[1.5, 0.875], [2 - 1e-6, 1], [2, 0.5], [2.5, 0.625]]);
    if (span !== wanted) {problems.push(`a level lane from bar 1.5 to 2.5 runs ${span}, wants ${wanted}`);}
    if (JSON.stringify(laneSpan(cutoffLane, 2, 0, 4)) !== JSON.stringify(laneSpan(cutoffLane, 2, 0, 4))) {problems.push("a lane evaluates differently the second time");}
    return problems;
}

// A machine that plays the lead on a triangle and halves the sends keeps only the lead's level lane and halves the pad's room lane.
function machineProblems(): string[]
{
    const machine: Machine = { id: "check", name: "Check", blurb: "", parts: { lead: { instrument: { kind: "triangle", level: 0.1 } } }, wet: 0.5 };
    const played = playOn(testScore, machine, 1);
    const problems: string[] = [];
    const lanes = played.tracks.map(track => (track.lanes ?? []).map(lane => lane.param).join(","));
    if (lanes[0] !== "level") {problems.push(`on a triangle the lead keeps lanes ${lanes[0] ?? ""}, wants level`);}
    const room = played.tracks[1]?.lanes?.[0]?.points.at(-1)?.[1];
    if (room !== 0.2) {problems.push(`at wet 0.5 the pad's room lane ends at ${String(room)}, wants 0.2`);}
    try
    {
        compileScore(played);
    }
    catch (error)
    {
        problems.push(`the test score on a machine does not compile: ${String(error)}`);
    }
    return problems;
}

// Marks in a style's pattern and in a written melody reach the score.
function recipeProblems(): string[]
{
    const style = blocks.styles.find(entry => entry.id === "chiptune");
    const progression = blocks.progressions.find(entry => entry.mode === "major");
    if (!style || !progression) {return ["the recipe check wants the chiptune style and a major progression"];}
    const tracks = style.tracks.map(track => track.name === "bass" && !("drum" in track) ? { ...track, patterns: ["R:2! R:2? R':2 R:2 R:2 R':2 R:2 R':2"] } : track);
    const bars = progressionBars(progression).length;
    const melody: WrittenMelody = { id: "marked", name: "Marked", progression: progression.id, meter: style.meter, line: Array.from({ length: bars }, () => "1:4! 3:4~ 5:4/1* 1':4-").join(" | ") };
    const recipe: Recipe = { style: style.id, progression: progression.id, key: { tonic: "c", mode: "major" }, tempo: style.tempo[0], melody: { written: melody.id } };
    try
    {
        const score = compile(recipe, { ...blocks, styles: [{ ...style, tracks, groups: [] }], melodies: [melody] });
        const { events } = compileScore(score);
        const lead = score.tracks.findIndex(track => track.role === "lead");
        const bass = score.tracks.findIndex(track => track.name === "bass");
        const problems: string[] = [];
        const leadNotes = events.filter(event => event.track === lead);
        if (!leadNotes.some(event => event.velocity === accentVelocity) || !leadNotes.some(event => event.glide !== undefined) || !leadNotes.some(event => event.bend === 1 && event.vibrato) || !leadNotes.some(event => event.fall === 2)) {problems.push("a written melody's marks don't all reach the lead");}
        const bassNotes = events.filter(event => event.track === bass);
        if (!bassNotes.some(event => event.velocity === accentVelocity) || !bassNotes.some(event => event.velocity === ghostVelocity)) {problems.push("a pattern's marks don't reach the bass");}
        return problems;
    }
    catch (error)
    {
        return [`a recipe with marks does not compile: ${String(error)}`];
    }
}

/** The expression checks as messages, and a line to print. */
export function expressionCheck(): { problems: string[]; line: string }
{
    const problems = [...tokenProblems(), ...scoreProblems(), ...laneProblems(), ...machineProblems(), ...recipeProblems()];
    const line = `Expression: ${String(forms.length)} note forms round-trip and ${String(refused.length)} wrong ones throw; a line with every mark compiles to its events, glides and refused scores throw; lanes evaluate to fixed values; human timing stays within its bound and repeats; a machine keeps only the lanes its voice moves; marks in a pattern and a melody reach the score`;
    return { problems: problems.map(problem => `expression: ${problem}`), line };
}
