// The production checks: the plate's and the hall's impulse responses wait out their predelay, die
// 60 dB over their length and darken as set, the gated one stays big until its gate and stops dead,
// all of them the same on every call; a score with every effect compiles and turns each on, unsound
// settings throw, a machine scales the new sends, and no loop turns any effect on, so every loop
// plays through the same nodes as before.

import { blocks, references } from "./blocks/index.ts";
import { instrumentProblems, keyVariants, outOfRange } from "./check.ts";
import { library } from "./library/index.ts";
import type { Machine } from "./machine.ts";
import { playOn } from "./machine.ts";
import { auditions, eightiesAuditions } from "./machines/auditions.ts";
import { machines, onMachine } from "./machines/index.ts";
import { compileScore } from "./notation.ts";
import { defaultGate, effectsOn, gatedImpulse, reverbImpulse, reverbSettings } from "./production.ts";
import { demos } from "./production-demos.ts";
import { compile } from "./recipe.ts";
import type { Production, Score, Track } from "./score.ts";

const sampleRate = 44_100;

// The RMS of samples `from` to `to` (seconds), both channels, and the RMS of their first difference (more where brighter).
function stretch(channels: readonly Float32Array[], from: number, to: number): { rms: number; edge: number }
{
    let sum = 0;
    let edge = 0;
    let count = 0;
    for (const data of channels)
    {
        const end = Math.min(data.length, Math.round(to * sampleRate));
        for (let i = Math.max(1, Math.round(from * sampleRate)); i < end; i++)
        {
            const sample = data[i] ?? 0;
            sum += sample * sample;
            edge += (sample - (data[i - 1] ?? 0)) ** 2;
            count++;
        }
    }
    return { rms: Math.sqrt(sum / Math.max(1, count)), edge: Math.sqrt(edge / Math.max(1, count)) };
}

const same = (a: readonly Float32Array[], b: readonly Float32Array[]): boolean => a.every((data, channel) => data.every((sample, i) => sample === b[channel]?.[i]));

function impulseProblems(): string[]
{
    const problems: string[] = [];
    const brightness: Record<string, number> = {};
    for (const kind of ["plate", "hall"] as const)
    {
        const settings = reverbSettings(kind, undefined);
        const { seconds, predelay } = settings;
        const channels = reverbImpulse(kind, settings, sampleRate);
        if (!same(channels, reverbImpulse(kind, settings, sampleRate))) {problems.push(`the ${kind} differs from one call to the next`);}
        if (channels[0].length !== Math.round((predelay + seconds) * sampleRate)) {problems.push(`the ${kind} is ${String(channels[0].length)} samples long, wants ${String(Math.round((predelay + seconds) * sampleRate))}`);}
        const silence = Math.floor(predelay * sampleRate) - 1;
        if (channels.some(data => data.subarray(0, silence).some(sample => sample !== 0))) {problems.push(`the ${kind} sounds before its predelay of ${String(predelay)} s`);}
        const early = stretch(channels, predelay + 0.07, predelay + 0.17);
        const late = stretch(channels, predelay + seconds * 0.6, predelay + seconds * 0.7);
        const end = stretch(channels, predelay + seconds * 0.95, predelay + seconds);
        if (!(early.rms > 0)) {problems.push(`the ${kind} is silent after its early reflections`);}
        if (end.rms / early.rms > 10 ** (-45 / 20)) {problems.push(`the ${kind}'s last 5 % is ${(20 * Math.log10(end.rms / early.rms)).toFixed(1)} dB under its start, wants 45 dB or more`);}
        if (late.edge / late.rms >= early.edge / early.rms) {problems.push(`the ${kind} does not darken as it decays`);}
        brightness[kind] = early.edge / early.rms;
    }
    if ((brightness.plate ?? 0) <= (brightness.hall ?? 0)) {problems.push("the plate is not brighter than the hall");}
    const gated = gatedImpulse({}, sampleRate);
    if (!same(gated, gatedImpulse({}, sampleRate))) {problems.push("the gated reverb differs from one call to the next");}
    const length = gated[0].length / sampleRate;
    if (length > defaultGate + 0.01) {problems.push(`the gated reverb rings for ${length.toFixed(3)} s, wants its gate of ${String(defaultGate)} s and a fade under 10 ms`);}
    const front = stretch(gated, 0.005, 0.055);
    const back = stretch(gated, defaultGate - 0.05, defaultGate);
    if (back.rms < 0.3 * front.rms) {problems.push(`the gated reverb's last 50 ms before the gate is ${(back.rms / front.rms).toFixed(2)} of its first, wants 0.3 or more (a room that holds up until cut)`);}
    if (gated.some(data => Math.abs(data.at(-1) ?? 0) > 1e-3 * front.rms)) {problems.push("the gated reverb's last sample isn't silent");}
    return problems;
}

const production: Production = {
    plate: { seconds: 1.5, predelay: 0.01, damping: 0.3 },
    hall: { seconds: 3, predelay: 0.03, damping: 0.6 },
    gated: { seconds: 0.3 },
    delay: { left: 3, right: 4, feedback: 0.35, pingPong: true, lowpass: 2800, highpass: 300 },
    bus: { drums: { threshold: -18, ratio: 4 }, pads: {}, master: { gain: 1.1 } },
};

// A one-bar score with every effect: the snare on the gated reverb, the lead on the plate and the delay (a lane), the pad on the hall, the bass saturated.
const testScore: Score = {
    id: "production-check",
    name: "Production check",
    style: "check",
    key: "A minor",
    tempo: 120,
    meter: "4/4",
    blurb: "Every reverb, the delay, every bus and saturation, for the data check.",
    bars: 1,
    stepsPerBar: 16,
    stepSeconds: 60 / 120 / 4,
    roomSeconds: 1.2,
    echo: { steps: 3, feedback: 0.3 },
    production,
    trim: 1,
    tracks: [
        { name: "lead", role: "lead", instrument: { kind: "pulse", level: 0.1, duty: 0.25 }, plate: 0.2, lanes: [{ param: "delay", points: [[0, 0], [1, 0.4]] }], line: "a4:4 c5:4 e5:8" },
        { name: "pad", role: "pad", instrument: { kind: "pad", level: 0.1 }, hall: 0.3, line: "[a3 c4 e4]:16" },
        { name: "bass", role: "bass", instrument: { kind: "sub", level: 0.1 }, drive: 0.4, line: "a2:8 e2:8" },
        { name: "snare", role: "snare", instrument: { kind: "hit", level: 0.1, filter: "bandpass", frequency: 1800 }, gated: 0.5, drum: ["....9.......9..."] },
    ],
};

function scoreProblems(): string[]
{
    const problems: string[] = [];
    try
    {
        compileScore(testScore);
    }
    catch (error)
    {
        return [`the test score does not compile: ${String(error)}`];
    }
    const on = JSON.stringify(effectsOn(testScore));
    const wanted = JSON.stringify({ sends: ["plate", "hall", "gated", "delay"], buses: ["drums", "pads", "master"], driven: [2] });
    if (on !== wanted) {problems.push(`the test score turns on ${on}, wants ${wanted}`);}
    const withTrack = (index: number, change: Partial<Track>): Score => ({ ...testScore, tracks: testScore.tracks.map((track, i) => i === index ? { ...track, ...change } : track) });
    const withProduction = (change: Production): Score => ({ ...testScore, production: { ...production, ...change } });
    const refused: readonly (readonly [string, Score])[] = [
        ["a plate send of 1.5", withTrack(0, { plate: 1.5 })],
        ["a negative gated send", withTrack(3, { gated: -0.1 })],
        ["drive 2", withTrack(2, { drive: 2 })],
        ["a delay lane up to 1.2", withTrack(0, { lanes: [{ param: "delay", points: [[0, 1.2]] }] })],
        ["a hall of 10 s", withProduction({ hall: { seconds: 10 } })],
        ["a plate damping of 2", withProduction({ plate: { damping: 2 } })],
        ["a gate of 1 s", withProduction({ gated: { seconds: 1 } })],
        ["a delay of 0 steps", withProduction({ delay: { left: 0, right: 4, feedback: 0.3 } })],
        ["a delay of 1.5 steps", withProduction({ delay: { left: 3, right: 1.5, feedback: 0.3 } })],
        ["a delay longer than 2 s", withProduction({ delay: { left: 3, right: 20, feedback: 0.3 } })],
        ["delay feedback 0.95", withProduction({ delay: { left: 3, right: 4, feedback: 0.95 } })],
        ["a delay highpass over its lowpass", withProduction({ delay: { left: 3, right: 4, feedback: 0.3, lowpass: 1000, highpass: 1500 } })],
        ["a bus ratio of 30", withProduction({ bus: { drums: { ratio: 30 } } })],
        ["a bus threshold of 6 dB", withProduction({ bus: { master: { threshold: 6 } } })],
    ];
    for (const [what, score] of refused)
    {
        let threw = false;
        try
        {
            compileScore(score);
        }
        catch
        {
            threw = true;
        }
        if (!threw) {problems.push(`a score with ${what} compiles, but should throw`);}
    }
    return problems;
}

// A machine at wet 0.5 halves the new sends and the delay lane and keeps the production.
function machineProblems(): string[]
{
    const machine: Machine = { id: "check", name: "Check", blurb: "", parts: { lead: { instrument: { kind: "triangle", level: 0.1 } } }, wet: 0.5 };
    const played = playOn(testScore, machine, 1);
    const problems: string[] = [];
    const [lead, pad, , snare] = played.tracks;
    if (lead?.plate !== 0.1 || pad?.hall !== 0.15 || snare?.gated !== 0.25) {problems.push(`at wet 0.5 the sends are plate ${String(lead?.plate)}, hall ${String(pad?.hall)}, gated ${String(snare?.gated)}, want 0.1, 0.15, 0.25`);}
    if (lead?.lanes?.[0]?.points.at(-1)?.[1] !== 0.2) {problems.push("at wet 0.5 the lead's delay lane doesn't end at 0.2");}
    if (played.production !== testScore.production) {problems.push("a machine drops the score's production");}
    if (played.tracks[2]?.drive !== 0.4) {problems.push("a machine drops a track's drive");}
    return problems;
}

// What each demo turns on.
const demoEffects: Readonly<Record<string, string>> = {
    "gated-snare": JSON.stringify({ sends: ["gated"], buses: [], driven: [] }),
    "ping-pong": JSON.stringify({ sends: ["delay"], buses: [], driven: [] }),
    "plate-hall": JSON.stringify({ sends: ["plate", "hall"], buses: [], driven: [] }),
    "bus-groove": JSON.stringify({ sends: ["plate", "hall", "gated", "delay"], buses: ["drums", "pads", "master"], driven: [4] }),
};

// Every demo compiles in range with sound instruments and turns on what it demonstrates.
function demoProblems(): string[]
{
    const problems: string[] = [];
    if (demos.map(score => score.id).join() !== Object.keys(demoEffects).join()) {problems.push(`the demos are ${demos.map(score => score.id).join(", ")}, want ${Object.keys(demoEffects).join(", ")}`);}
    for (const score of demos)
    {
        try
        {
            problems.push(...outOfRange(score), ...instrumentProblems(score));
        }
        catch (error)
        {
            problems.push(`demo ${score.id} does not compile: ${String(error)}`);
            continue;
        }
        const on = JSON.stringify(effectsOn(score));
        if (on !== demoEffects[score.id]) {problems.push(`demo ${score.id} turns on ${on}, wants ${demoEffects[score.id] ?? "nothing listed"}`);}
    }
    return problems;
}

// Every library tune, machine-voice audition and reference recipe (in three keys), on every machine,
// turns no effect on. The 1980s voices' auditions are new and may (the drum machines' gated toms).
function loopProblems(): { problems: string[]; scores: number }
{
    const newer = new Set<string>(Object.values(eightiesAuditions));
    const loops: Score[] = [...library, ...auditions.filter(score => !newer.has(score.id)), ...references.flatMap(({ recipe }) => keyVariants(recipe).map(variant => compile(variant, blocks)))];
    const problems: string[] = [];
    let scores = 0;
    for (const loop of loops)
    {
        for (const machine of machines)
        {
            const score = onMachine(loop, machine.id);
            scores++;
            const on = effectsOn(score);
            if (score.production || on.sends.length > 0 || on.buses.length > 0 || on.driven.length > 0) {problems.push(`${score.name} turns on ${JSON.stringify({ production: score.production ?? null, ...on })}, wants nothing`);}
        }
    }
    return { problems, scores };
}

/** The production checks as messages, and a line to print. */
export function productionCheck(): { problems: string[]; line: string }
{
    const loops = loopProblems();
    const problems = [...impulseProblems(), ...scoreProblems(), ...machineProblems(), ...demoProblems(), ...loops.problems];
    const line = `Production: the plate and the hall wait out their predelay, fall 45 dB or more and darken as they decay (the plate brighter), the gated reverb holds up until its gate and stops dead, all the same on every call; a score with every effect turns each on and 14 unsound ones throw; a machine scales the new sends; ${String(demos.length)} demos compile in range and turn on what they show; ${String(loops.scores)} loop scores (library, machine-voice auditions, references in three keys, on every machine) turn none on`;
    return { problems: problems.map(problem => `production: ${problem}`), line };
}
