// What the tune check and `pnpm run level` measure in the page: a score's notes against its
// instruments' ranges, its level after the limiter, its quietest bar, whether two renders give the
// same samples, and the trim that brings it to the target level. The thresholds live in the tools.

import { compileScore } from "./notation.ts";
import { stepOffset } from "./player.ts";
import { levels, renderScore } from "./render.ts";
import type { Score } from "./score.ts";
import { ranges } from "./voices.ts";

/** The RMS every library tune is trimmed to. */
export const targetRms = 0.065;

/** One tune's findings: `problems` lists what is wrong with the score itself; the numbers are for the tool to judge. */
export interface TuneReport {
    id: string;
    problems: string[];
    peak: number;
    rms: number;
    /** The RMS of the quietest bar, and which bar it is, counting from 1. */
    quietestBar: number;
    quietestRms: number;
    /** The largest difference between the samples of two renders. Chromium's oscillators are not bit-exact from one render to the next, so this is a few float32 steps rather than 0. */
    difference: number;
}

/** Every note of a score that falls outside its instrument's range, as messages. */
export function outOfRange(score: Score): string[]
{
    const problems: string[] = [];
    for (const event of compileScore(score).events)
    {
        const track = score.tracks[event.track];
        const range = track ? ranges[track.instrument.kind] : null;
        if (!track || !range) {continue;}
        for (const note of event.notes)
        {
            if (note < range[0] || note > range[1])
            {
                const bar = Math.floor(event.step / score.stepsPerBar) + 1;
                problems.push(`${track.name}: MIDI ${String(note)} in bar ${String(bar)} is outside ${track.instrument.kind}'s ${String(range[0])} to ${String(range[1])}`);
            }
        }
    }
    return problems;
}

// The RMS of each bar of a one-pass render that starts 0.05 s in, as renderScore does.
function barRms(score: Score, buffer: AudioBuffer): number[]
{
    const edge = (bar: number): number => Math.min(buffer.length, Math.round((0.05 + stepOffset(score, bar * score.stepsPerBar)) * buffer.sampleRate));
    return Array.from({ length: score.bars }, (_, bar) =>
    {
        const from = edge(bar);
        const to = Math.max(from + 1, edge(bar + 1));
        let sum = 0;
        for (let channel = 0; channel < buffer.numberOfChannels; channel++)
        {
            const data = buffer.getChannelData(channel);
            for (let i = from; i < to; i++) {sum += (data[i] ?? 0) ** 2;}
        }
        return Math.sqrt(sum / (buffer.numberOfChannels * (to - from)));
    });
}

// The largest difference between two renders' samples.
function difference(a: AudioBuffer, b: AudioBuffer): number
{
    if (a.length !== b.length || a.numberOfChannels !== b.numberOfChannels) {return Infinity;}
    let largest = 0;
    for (let channel = 0; channel < a.numberOfChannels; channel++)
    {
        const x = a.getChannelData(channel);
        const y = b.getChannelData(channel);
        for (let i = 0; i < x.length; i++) {largest = Math.max(largest, Math.abs((x[i] ?? 0) - (y[i] ?? 0)));}
    }
    return largest;
}

/** Compiles a score, checks its ranges, renders it twice and measures it. */
export async function inspect(score: Score): Promise<TuneReport>
{
    const report: TuneReport = { id: score.id, problems: [], peak: 0, rms: 0, quietestBar: 0, quietestRms: 0, difference: Infinity };
    try
    {
        report.problems.push(...outOfRange(score));
    }
    catch (error)
    {
        report.problems.push(`does not compile: ${String(error)}`);
        return report;
    }
    const first = await renderScore(score);
    const second = await renderScore(score);
    const { peak, rms } = levels(first);
    const bars = barRms(score, first);
    const quietest = Math.min(...bars);
    report.peak = peak;
    report.rms = rms;
    report.quietestBar = bars.indexOf(quietest) + 1;
    report.quietestRms = quietest;
    report.difference = difference(first, second);
    return report;
}

/** The trim that renders a score at `target` RMS, found in a few renders since the limiter bends the scale near the top. */
export async function levelTrim(score: Score, target = targetRms): Promise<number>
{
    let trim = score.trim;
    for (let round = 0; round < 6; round++)
    {
        const { rms } = levels(await renderScore({ ...score, trim }));
        if (Math.abs(rms / target - 1) < 0.0005) {break;}
        trim *= target / rms;
    }
    return trim;
}
