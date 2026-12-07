// Automation lanes and human timing: which parameters a track's lanes may move, a lane's value at
// any bar, the stretch of a lane under one note, and seeded early and late offsets. Pure data, so
// the data check and the player read the same curves.

import { sequence } from "./random.ts";
import type { Lane, LaneParam, Score, Track } from "./score.ts";

/** The most seconds a note may land early or late by a track's `human`. */
export const maxHuman = 0.05;

/** The parameters a track's lanes may move: the track's own, and those its instrument declares. */
export function laneParams(track: Track): readonly LaneParam[]
{
    const params: LaneParam[] = ["level", "room", "echo", "plate", "hall", "gated", "delay"];
    if (track.chorus) {params.push("chorus");}
    const instrument = track.instrument;
    switch (instrument.kind)
    {
        case "analog":
            params.push("cutoff");
            if (instrument.pulse) {params.push("width");}
            break;
        case "sid":
            if (instrument.filter) {params.push("cutoff");}
            if (instrument.wave === "pulse" && !instrument.sync) {params.push("width");}
            break;
        case "pad":
            params.push("cutoff");
            break;
        case "pulse":
            if (instrument.cutoff) {params.push("cutoff");}
            break;
        default:
            break;
    }
    return params;
}

/** A lane's value at a bar position within the loop. */
export function laneValue(lane: Lane, bar: number): number
{
    const { points } = lane;
    const first = points[0];
    if (!first) {return 0;}
    if (bar <= first[0]) {return first[1];}
    for (let i = 1; i < points.length; i++)
    {
        const [b1, v1] = points[i] ?? first;
        if (bar > b1) {continue;}
        const [b0, v0] = points[i - 1] ?? first;
        return b1 === b0 ? v1 : v0 + (v1 - v0) * (bar - b0) / (b1 - b0);
    }
    return points.at(-1)?.[1] ?? first[1];
}

/** A lane from bar `from` to bar `to`, counted from the first loop's start on (so past `bars` into later loops): its value at both ends and at every point between, as [bar, value] in order. */
export function laneSpan(lane: Lane, bars: number, from: number, to: number): [number, number][]
{
    const at = (bar: number): number => laneValue(lane, bar - Math.floor(bar / bars) * bars);
    const span: [number, number][] = [[from, at(from)]];
    for (let loop = Math.floor(from / bars); loop * bars < to; loop++)
    {
        const base = loop * bars;
        for (const [bar] of lane.points)
        {
            // A point on the loop's end is the next loop's start, where the curve jumps back.
            const global = base + bar;
            if (global > from && global < to && bar < bars) {span.push([global, at(global)]);}
        }
        if (base + bars > from && base + bars < to)
        {
            span.push([base + bars - 1e-6, laneValue(lane, bars)], [base + bars, at(base + bars)]);
        }
    }
    span.push([to, at(to)]);
    return span.filter(([bar], i) => i === 0 || bar !== span[i - 1]?.[0]);
}

// The bounds a lane's values must keep.
const bounds: Readonly<Record<LaneParam, readonly [number, number]>> = {
    level: [0, 2],
    room: [0, 1],
    echo: [0, 1],
    plate: [0, 1],
    hall: [0, 1],
    gated: [0, 1],
    delay: [0, 1],
    chorus: [0, 2],
    cutoff: [-4, 4],
    width: [-0.45, 0.45],
};

/** What is wrong with a score's lanes and human timing, as messages; none when sound. */
export function expressionProblems(score: Score): string[]
{
    const problems: string[] = [];
    for (const track of score.tracks)
    {
        const where = `${score.name} / ${track.name}`;
        if (track.human !== undefined && !(track.human >= 0 && track.human <= maxHuman)) {problems.push(`${where}: human timing ${String(track.human)} s, wants 0 to ${String(maxHuman)}`);}
        if (track.glide !== undefined && !(track.glide > 0 && track.glide <= 1)) {problems.push(`${where}: glide ${String(track.glide)} s, wants above 0 and up to 1`);}
        const allowed = laneParams(track);
        const seen = new Set<LaneParam>();
        for (const lane of track.lanes ?? [])
        {
            if (!allowed.includes(lane.param)) {problems.push(`${where}: a "${lane.param}" lane, but the track moves only ${allowed.join(", ")}`);}
            if (seen.has(lane.param)) {problems.push(`${where}: two "${lane.param}" lanes`);}
            seen.add(lane.param);
            if (lane.points.length === 0) {problems.push(`${where}: a "${lane.param}" lane with no points`);}
            const [low, high] = bounds[lane.param];
            lane.points.forEach(([bar, value], i) =>
            {
                if (!(bar >= 0 && bar <= score.bars)) {problems.push(`${where}: "${lane.param}" lane point at bar ${String(bar)}, outside 0 to ${String(score.bars)}`);}
                if (i > 0 && bar < (lane.points[i - 1]?.[0] ?? 0)) {problems.push(`${where}: "${lane.param}" lane points out of order at bar ${String(bar)}`);}
                if (!(value >= low && value <= high)) {problems.push(`${where}: "${lane.param}" lane value ${String(value)}, outside ${String(low)} to ${String(high)}`);}
            });
            if (lane.param === "width")
            {
                const instrument = track.instrument;
                const duty = "duty" in instrument ? instrument.duty ?? 0.5 : 0.5;
                const depth = "pwm" in instrument ? instrument.pwm?.depth ?? 0 : 0;
                const widest = Math.max(...lane.points.map(([, value]) => Math.abs(value)));
                if (duty - widest - depth <= 0.05 || duty + widest + depth >= 0.95) {problems.push(`${where}: a "width" lane takes the duty ${String(duty)} within 0.05 of the period's ends`);}
            }
        }
    }
    return problems;
}

/** Each event's human offset in seconds, for a track with `human` set: early or late by up to that much, from a stream seeded by the track's place in the score. */
export function humanOffsets(trackIndex: number, count: number, human: number): number[]
{
    const next = sequence(0x48_75_6D + trackIndex * 7919);
    return Array.from({ length: count }, () => Math.round((next() * 2 - 1) * human * 1e6) / 1e6);
}
