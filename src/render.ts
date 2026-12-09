// Offline rendering: a score played through the same chain as on the page, into an
// OfflineAudioContext, for level checks (and later for export).

import { makeMaster, startScore, stepOffset } from "./player.ts";
import { loadPacks, scorePacks } from "./samples.ts";
import type { Score } from "./score.ts";

const sampleRate = 44_100;

/** A render's length and its level after the limiter, both channels together. */
export interface Levels {
    seconds: number;
    peak: number;
    rms: number;
    /** The largest step between two neighbouring samples: a click shows up here. */
    jump: number;
}

/** Renders `passes` loops of a score offline, starting 0.05 s in, and returns the samples; the sample packs it plays load first (a missing one renders its fallback). */
export async function renderScore(score: Score, passes = 1): Promise<AudioBuffer>
{
    await loadPacks(scorePacks(score));
    const seconds = stepOffset(score, score.bars * score.stepsPerBar * passes);
    const context = new OfflineAudioContext(2, Math.ceil(seconds * sampleRate), sampleRate);
    startScore(context, score, makeMaster(context), 0.05).schedule(seconds);
    return context.startRendering();
}

/** The length and level of a render. */
export function levels(buffer: AudioBuffer): Levels
{
    let peak = 0;
    let sum = 0;
    let jump = 0;
    for (let channel = 0; channel < buffer.numberOfChannels; channel++)
    {
        const data = buffer.getChannelData(channel);
        let last = data[0] ?? 0;
        for (const sample of data)
        {
            peak = Math.max(peak, Math.abs(sample));
            sum += sample * sample;
            jump = Math.max(jump, Math.abs(sample - last));
            last = sample;
        }
    }
    return { seconds: buffer.duration, peak, rms: Math.sqrt(sum / (buffer.numberOfChannels * buffer.length)), jump };
}

/** Renders a score offline and measures it. */
export async function measure(score: Score, passes = 1): Promise<Levels>
{
    return levels(await renderScore(score, passes));
}
