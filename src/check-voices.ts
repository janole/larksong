// The 1980s, modelled and sampled voice checks: every voice declares a range inside its kind's (a
// sampled one's inside its pack's and its fallback's) and has an audition on its own role that keeps
// to that range, every drum machine's audition plays each piece on its role and ends on the gated tom
// fill, every voice and kit plays every library tune on its role, in range (moved by whole octaves
// towards its own, as a machine would) and soundly set up, every modelled kind has a voice and is
// offered by the Parlour, and every sample pack has a voice whose fallback is the modelled voice of
// its role, and is offered by the Recital.

import { instrumentProblems, outOfRange } from "./check.ts";
import type { Kit, KitPiece } from "./eighties.ts";
import { cr78, eighties, linnDrum } from "./eighties.ts";
import { library } from "./library/index.ts";
import type { Machine, MachinePart } from "./machine.ts";
import { playOn } from "./machine.ts";
import { auditions, eightiesAuditions, modelledAuditions, sampledAuditions } from "./machines/auditions.ts";
import { parlourMachine } from "./machines/parlour.ts";
import { recitalMachine } from "./machines/recital.ts";
import type { ModelledVoice } from "./modelled.ts";
import { modelled } from "./modelled.ts";
import { compileScore } from "./notation.ts";
import { effectsOn } from "./production.ts";
import { sampled } from "./sampled.ts";
import { samplePacks } from "./samples.ts";
import type { Instrument, Role, SamplePack, Score } from "./score.ts";
import type { NoteRange } from "./voices.ts";
import { instrumentRange } from "./voices.ts";

// A pitched voice as these checks see it: its name, role, range and instrument, and its audition's id.
interface Checked extends ModelledVoice {
    key: string;
    audition: string;
}

// Every pitched 1980s, modelled and sampled voice.
const checked: readonly Checked[] = [
    ...Object.entries(eighties).map(([key, entry]) => ({ ...entry, key, audition: eightiesAuditions[key as keyof typeof eighties] })),
    ...Object.entries(modelled).map(([key, entry]) => ({ ...entry, key, audition: modelledAuditions[key as keyof typeof modelled].id })),
    ...Object.entries(sampled).map(([key, entry]) => ({ ...entry, key: `sampled ${key}`, audition: sampledAuditions[key as keyof typeof sampled].id })),
];

// The kinds made for the modelled voices.
const modelledKinds: readonly Instrument["kind"][] = ["string", "mallet", "piano", "choir"];

// A pitched voice: its declared range against its kind's, and its audition on its role, in that range.
function voiceProblems(): string[]
{
    const problems: string[] = [];
    for (const { key, audition, ...entry } of checked)
    {
        const [low, high] = entry.range;
        const kind = instrumentRange(entry.instrument);
        if (!(low < high)) {problems.push(`${key}: range ${String(low)} to ${String(high)} is empty`);}
        if (!kind || low < kind[0] || high > kind[1]) {problems.push(`${key}: range ${String(low)} to ${String(high)} leaves ${entry.instrument.kind}'s ${kind ? `${String(kind[0])} to ${String(kind[1])}` : "(unpitched)"}`);}
        const score = auditions.find(candidate => candidate.id === audition);
        const track = score?.tracks[0];
        if (!score || !track || score.tracks.length !== 1) {problems.push(`${key}: no audition ${audition} with one track`); continue;}
        if (track.role !== entry.role || track.instrument !== entry.instrument) {problems.push(`${key}: its audition plays ${track.role}, wants ${entry.role} with its own instrument`);}
        const notes = compileScore(score).events.flatMap(event => event.notes);
        const outside = notes.filter(note => note < low || note > high);
        if (notes.length === 0) {problems.push(`${key}: its audition plays no note`);}
        if (outside.length > 0) {problems.push(`${key}: its audition plays MIDI ${outside.join(", ")}, outside its ${String(low)} to ${String(high)}`);}
    }
    return problems;
}

// A drum machine's audition: a track per piece on the piece's role, each piece heard, toms in the last bar sent to the gated reverb.
function kitProblems(id: string, kit: Kit): string[]
{
    const score = auditions.find(candidate => candidate.id === id);
    if (!score) {return [`${id}: no audition`];}
    const problems: string[] = [];
    const events = compileScore(score).events;
    for (const [piece, { role, instrument }] of Object.entries(kit) as [KitPiece, Kit[KitPiece]][])
    {
        const index = score.tracks.findIndex(track => track.name === piece);
        const track = score.tracks[index];
        if (!track || !("drum" in track)) {problems.push(`${id}: no drum track for ${piece}`); continue;}
        if (track.role !== role || track.instrument !== instrument) {problems.push(`${id}: ${piece} plays ${track.role}, wants ${role} with its own instrument`);}
        if (!events.some(event => event.track === index)) {problems.push(`${id}: ${piece} never sounds`);}
    }
    const lastBar = (score.bars - 1) * score.stepsPerBar;
    const fill = events.filter(event => event.step >= lastBar && /Tom$/.test(score.tracks[event.track]?.name ?? ""));
    if (fill.length < 6) {problems.push(`${id}: the last bar has ${String(fill.length)} tom hits, wants a fill of 6 or more`);}
    if (fill.some(event => !score.tracks[event.track]?.gated)) {problems.push(`${id}: a tom in the fill doesn't send to the gated reverb`);}
    if (!effectsOn(score).sends.includes("gated")) {problems.push(`${id}: the gated reverb isn't on`);}
    return problems;
}

// The octave, -1 to 1, that puts the most of a tune's notes on `role` inside `range`, as a machine would move them.
function bestOctave(tune: Score, role: Role, range: NoteRange): number
{
    const notes = compileScore(tune).events.filter(event => tune.tracks[event.track]?.role === role && !("drum" in (tune.tracks[event.track] ?? {}))).flatMap(event => event.notes);
    const outside = (octave: number): number => notes.filter(note => note + 12 * octave < range[0] || note + 12 * octave > range[1]).length;
    return [0, -1, 1].reduce((best, octave) => outside(octave) < outside(best) ? octave : best);
}

// Each pitched voice alone on its role, moved by octaves into its range, and each kit's first piece on every drum role, for a tune.
function rolePlayers(tune: Score): Machine[]
{
    const voices = checked.map((entry): Machine =>
    {
        const octave = bestOctave(tune, entry.role, entry.range);
        return { id: `voice-${entry.key}`, name: entry.key, blurb: "one voice on its role.", parts: { [entry.role]: { instrument: entry.instrument, ...octave ? { octave } : {} } } };
    });
    const kits = Object.entries({ linnDrum, cr78 }).map(([name, kit]): Machine =>
    {
        const parts: Partial<Record<Role, MachinePart>> = {};
        for (const { role, instrument } of Object.values(kit)) {parts[role] ??= { instrument };}
        return { id: `eighties-${name}`, name, blurb: "a 1980s drum machine on the drum roles.", parts };
    });
    return [...voices, ...kits];
}

// Every voice and kit on its roles plays every library tune in range with sound settings.
function roleProblems(): { problems: string[]; scores: number }
{
    const problems: string[] = [];
    let scores = 0;
    for (const tune of library)
    {
        for (const machine of rolePlayers(tune))
        {
            const score = playOn(tune, machine, 1);
            scores++;
            problems.push(...[...outOfRange(score), ...instrumentProblems(score)].map(problem => `${machine.name} on ${tune.id}: ${problem}`));
        }
    }
    return { problems, scores };
}

// Every modelled kind has a modelled voice and is offered by the Parlour.
function modelledKindProblems(): string[]
{
    const voiced = new Set<Instrument["kind"]>(Object.values(modelled).map(entry => entry.instrument.kind));
    const offered = new Set<Instrument["kind"]>(Object.values(parlourMachine.parts).map(part => part.instrument.kind));
    return modelledKinds.flatMap(kind => [
        ...voiced.has(kind) ? [] : [`${kind}: no modelled voice plays it`],
        ...offered.has(kind) ? [] : [`${kind}: the Parlour offers no voice of it`],
    ]);
}

// Every sample pack has a sampled voice whose fallback is the modelled voice of its role, and the Recital offers one.
function sampledProblems(): string[]
{
    const problems: string[] = [];
    for (const pack of Object.keys(samplePacks) as SamplePack[])
    {
        if (!Object.values(sampled).some(entry => entry.instrument.pack === pack)) {problems.push(`${pack}: no sampled voice plays the pack`);}
    }
    for (const [key, entry] of Object.entries(sampled))
    {
        const fallback = Object.values(modelled).find(candidate => candidate.instrument === entry.instrument.fallback);
        if (fallback?.role !== entry.role) {problems.push(`sampled ${key}: its fallback isn't a modelled voice for ${entry.role}`);}
    }
    if (!Object.values(recitalMachine.parts).some(part => part.instrument.kind === "sampled")) {problems.push("the Recital offers no sampled voice");}
    return problems;
}

/** The 1980s, modelled and sampled voice checks as messages, and a line to print. */
export function voicesCheck(): { problems: string[]; line: string }
{
    const roles = roleProblems();
    const problems = [...voiceProblems(), ...kitProblems(eightiesAuditions.linnDrum, linnDrum), ...kitProblems(eightiesAuditions.cr78, cr78), ...modelledKindProblems(), ...sampledProblems(), ...roles.problems];
    const line = `Voices: ${String(Object.keys(eighties).length)} pitched 1980s, ${String(Object.keys(modelled).length)} modelled and ${String(Object.keys(sampled).length)} sampled voices declare a range inside their kind's and have an audition on their role within it; 2 drum machines play every piece on its role and end on a gated tom fill; each of ${String(modelledKinds.length)} modelled kinds has a voice and plays on the Parlour; each of ${String(Object.keys(samplePacks).length)} sample packs has a voice that falls back on the modelled voice of its role, and the Recital plays them; ${String(roles.scores)} library tunes with each voice (moved by octaves into its range, as a machine would) or kit on its roles compile in range`;
    return { problems: problems.map(problem => `voices: ${problem}`), line };
}
