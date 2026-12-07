// Production: the plate, hall and gated reverbs, the stereo delay, the bus compressors and track
// saturation a score may ask for. The impulse responses and which effects a score turns on are pure
// data, so the data check reads them in Node; `productionChain` builds the Web Audio nodes. A score
// that asks for none of it gets no extra node and plays as before.

import { sequence } from "./random.ts";
import type { Compressor, GatedReverb, Production, Reverb, Role, Score, StereoDelay, Track } from "./score.ts";
import { driveCurve } from "./voices.ts";

/** The effects a track sends to besides the room and the echo. */
export type Send = "plate" | "hall" | "gated" | "delay";

/** Every send, in a fixed order. */
export const sends: readonly Send[] = ["plate", "hall", "gated", "delay"];

/** The reverbs made from noise. */
export type ReverbKind = "plate" | "hall" | "gated";

/** The bus compressors. */
export type BusName = "drums" | "pads" | "master";

/** A reverb's settings with every default filled in. */
export type ReverbSettings = Required<Reverb>;

const reverbDefaults: Readonly<Record<"plate" | "hall", ReverbSettings>> = {
    plate: { seconds: 1.8, predelay: 0.005, damping: 0.2 },
    hall: { seconds: 2.8, predelay: 0.025, damping: 0.5 },
};

/** The gate's length in seconds when a score sets none. */
export const defaultGate = 0.25;

// The gate shuts over this many seconds, short enough to sound cut off, long enough not to click.
const gateFade = 0.008;

/** The delay a track's send reaches when the score sets none: a dotted eighth on the left, a quarter on the right. */
export const defaultDelay: StereoDelay = { left: 3, right: 4, feedback: 0.3 };

/** Each bus's compressor with every default filled in: gentle on the drums and the master, a short glue on the pads. */
export const busDefaults: Readonly<Record<BusName, Required<Compressor>>> = {
    drums: { threshold: -16, ratio: 3, knee: 6, attack: 0.01, release: 0.15, gain: 1.2 },
    pads: { threshold: -20, ratio: 2, knee: 8, attack: 0.02, release: 0.08, gain: 1.1 },
    master: { threshold: -12, ratio: 2, knee: 10, attack: 0.03, release: 0.25, gain: 1 },
};

/** Which bus a track's role plays into, if any. */
export function busOf(role: Role): BusName | null
{
    if (role === "kick" || role === "snare" || role === "hat" || role === "perc") {return "drums";}
    return role === "pad" ? "pads" : null;
}

/** The longest a delay side may wait, in seconds. */
export const maxDelaySeconds = 2;

/** What a score turns on: the sends some track uses (by value or by lane), the bus compressors it sets, and the tracks with saturation. Empty for a score that asks for nothing. */
export interface EffectsOn {
    sends: Send[];
    buses: BusName[];
    driven: number[];
}

/** The effects a score turns on. */
export function effectsOn(score: Score): EffectsOn
{
    const used = (send: Send): boolean => score.tracks.some(track => Boolean(track[send]) || (track.lanes ?? []).some(lane => lane.param === send));
    const bus = score.production?.bus ?? {};
    return {
        sends: sends.filter(used),
        buses: (["drums", "pads", "master"] as const).filter(name => bus[name] !== undefined),
        driven: score.tracks.flatMap((track, index) => track.drive ? [index] : []),
    };
}

/** A plate's or a hall's settings, the score's over the defaults. */
export function reverbSettings(kind: "plate" | "hall", production: Production | undefined): ReverbSettings
{
    return { ...reverbDefaults[kind], ...production?.[kind] };
}

// One channel of shaped noise: a one-pole lowpass whose smoothing follows a curve over the length
// (0 the first sample, 1 the last), under an envelope over the same.
function shapedNoise(length: number, seed: number, smoothing: (t: number) => number, envelope: (t: number) => number): Float32Array
{
    const data = new Float32Array(length);
    const next = sequence(seed);
    let smooth = 0;
    for (let i = 0; i < length; i++)
    {
        const t = i / Math.max(1, length - 1);
        smooth += smoothing(t) * (next() * 2 - 1 - smooth);
        data[i] = smooth * envelope(t);
    }
    return data;
}

// Early reflections: a few taps after the predelay, at times and levels that differ per channel.
function addReflections(data: Float32Array, sampleRate: number, predelay: number, taps: readonly number[], channel: number): void
{
    taps.forEach((tap, i) =>
    {
        const at = Math.round((predelay + tap * (1 + 0.07 * channel * (i % 2 ? 1 : -1))) * sampleRate);
        if (at < data.length) {data[at] = (data[at] ?? 0) + (channel === i % 2 ? 0.8 : 0.55) * 0.85 ** i;}
    });
}

/** A plate's or a hall's stereo impulse response: silence for the predelay, early reflections, then noise that dies 60 dB over `seconds` and darkens by its damping. The same samples on every call. */
export function reverbImpulse(kind: "plate" | "hall", settings: ReverbSettings, sampleRate: number): [Float32Array, Float32Array]
{
    const { seconds, predelay, damping } = settings;
    const length = Math.round((predelay + seconds) * sampleRate);
    const start = predelay / (predelay + seconds);
    // The tail swells in after the early reflections: at once on a plate, over 60 ms in a hall.
    const swell = (kind === "plate" ? 0.004 : 0.06) / (predelay + seconds);
    const taps = kind === "plate" ? [0.003, 0.007, 0.011] : [0.011, 0.019, 0.027, 0.041, 0.053, 0.067];
    const make = (channel: number): Float32Array =>
    {
        const data = shapedNoise(
            length,
            (kind === "plate" ? 53 : 71) + channel,
            t => Math.max(0.05, 1 - damping * (0.3 + 0.7 * t)),
            t =>
            {
                if (t < start) {return 0;}
                const since = (t - start) * (predelay + seconds);
                return Math.min(1, (t - start) / swell) * Math.exp(-6.9 * since / seconds);
            },
        );
        addReflections(data, sampleRate, predelay, taps, channel);
        return data;
    };
    return [make(0), make(1)];
}

/** A gated reverb's stereo impulse response: a big, dense room that hardly decays, cut off after `seconds`. */
export function gatedImpulse(settings: GatedReverb, sampleRate: number): [Float32Array, Float32Array]
{
    const seconds = settings.seconds ?? defaultGate;
    const total = seconds + gateFade;
    const length = Math.round(total * sampleRate);
    const make = (channel: number): Float32Array => shapedNoise(
        length,
        89 + channel,
        () => 0.45,
        t =>
        {
            const time = t * total;
            const front = Math.min(1, time / 0.004);
            const fall = time < seconds ? 1 : 1 - (time - seconds) / gateFade;
            return front * Math.exp(-1.2 * time / seconds) * fall;
        },
    );
    return [make(0), make(1)];
}

// Each impulse response as a buffer, made once per kind, settings and sample rate.
const buffers = new Map<string, AudioBuffer>();
function impulseBuffer(kind: ReverbKind, production: Production | undefined, sampleRate: number): AudioBuffer
{
    const settings = kind === "gated" ? { seconds: production?.gated?.seconds ?? defaultGate } : reverbSettings(kind, production);
    const key = `${kind}:${JSON.stringify(settings)}:${String(sampleRate)}`;
    let buffer = buffers.get(key);
    if (!buffer)
    {
        const channels = kind === "gated" ? gatedImpulse(settings, sampleRate) : reverbImpulse(kind, settings as ReverbSettings, sampleRate);
        buffer = new AudioBuffer({ length: channels[0].length, numberOfChannels: 2, sampleRate });
        buffer.copyToChannel(channels[0] as Float32Array<ArrayBuffer>, 0);
        buffer.copyToChannel(channels[1] as Float32Array<ArrayBuffer>, 1);
        buffers.set(key, buffer);
    }
    return buffer;
}

// A stereo delay into `to`: each side through its own delay and filters, repeating on its own or
// bouncing to the other side. Returns its input.
function stereoDelay(context: BaseAudioContext, settings: StereoDelay, stepSeconds: number, to: AudioNode): AudioNode
{
    const { left, right, feedback, pingPong = false, lowpass = 3000, highpass = 250 } = settings;
    const input = new GainNode(context, { gain: 1 });
    const merger = new ChannelMergerNode(context, { numberOfInputs: 2 });
    merger.connect(to);
    const side = (steps: number, channel: number): { delay: DelayNode; out: AudioNode } =>
    {
        const delay = new DelayNode(context, { delayTime: steps * stepSeconds, maxDelayTime: maxDelaySeconds });
        const out = delay
            .connect(new BiquadFilterNode(context, { type: "highpass", frequency: highpass, Q: 0.5 }))
            .connect(new BiquadFilterNode(context, { type: "lowpass", frequency: lowpass, Q: 0.5 }));
        out.connect(merger, 0, channel);
        return { delay, out };
    };
    const l = side(left, 0);
    const r = side(right, 1);
    input.connect(l.delay);
    if (pingPong)
    {
        l.out.connect(new GainNode(context, { gain: feedback })).connect(r.delay);
        r.out.connect(new GainNode(context, { gain: feedback })).connect(l.delay);
    }
    else
    {
        input.connect(r.delay);
        l.out.connect(new GainNode(context, { gain: feedback })).connect(l.delay);
        r.out.connect(new GainNode(context, { gain: feedback })).connect(r.delay);
    }
    return input;
}

// A compressor and its make-up gain into `to`; returns the compressor.
function compressor(context: BaseAudioContext, name: BusName, settings: Compressor, to: AudioNode): AudioNode
{
    const { threshold, ratio, knee, attack, release, gain } = { ...busDefaults[name], ...settings };
    const node = new DynamicsCompressorNode(context, { threshold, ratio, knee, attack, release });
    node.connect(new GainNode(context, { gain })).connect(to);
    return node;
}

/** A score's production on a context: where all of it mixes into, where each track's panned signal goes, each send's input (none for a send no track uses) and each track's saturation. */
export interface ProductionChain {
    /** Where the room, the echo, the reverbs, the delay and the tracks without a bus mix: the master compressor, or the score's bus itself. */
    mix: AudioNode;
    /** Where a track's panned signal goes: its bus's compressor, or the mix. */
    trackOut(track: Track): AudioNode;
    send: Partial<Record<Send, AudioNode>>;
    /** A soft clipper for a track with `drive`, or null. */
    saturation(track: Track): WaveShaperNode | null;
}

/** Builds the nodes a score's production needs into `bus`; with nothing asked for, everything goes to `bus` as it is. */
export function productionChain(context: BaseAudioContext, score: Score, bus: AudioNode): ProductionChain
{
    const production = score.production;
    const on = effectsOn(score);
    const busSettings = production?.bus ?? {};
    const mix = busSettings.master ? compressor(context, "master", busSettings.master, bus) : bus;
    const groups: Partial<Record<BusName, AudioNode>> = {};
    for (const name of ["drums", "pads"] as const)
    {
        const settings = busSettings[name];
        if (settings) {groups[name] = compressor(context, name, settings, mix);}
    }
    const send: Partial<Record<Send, AudioNode>> = {};
    for (const name of on.sends)
    {
        if (name === "delay") {send.delay = stereoDelay(context, production?.delay ?? defaultDelay, score.stepSeconds, mix);}
        else
        {
            const reverb = new ConvolverNode(context, { buffer: impulseBuffer(name, production, context.sampleRate) });
            reverb.connect(mix);
            send[name] = reverb;
        }
    }
    return {
        mix,
        trackOut: track =>
        {
            const name = busOf(track.role);
            return (name && groups[name]) ?? mix;
        },
        send,
        saturation: track => track.drive ? new WaveShaperNode(context, { curve: driveCurve(track.drive), oversample: "2x" }) : null,
    };
}

// A value's bounds check as a message, or none.
function outside(what: string, value: number | undefined, low: number, high: number): string[]
{
    return value === undefined || (value >= low && value <= high) ? [] : [`${what} ${String(value)}, outside ${String(low)} to ${String(high)}`];
}

// What is wrong with a compressor's settings.
function compressorProblems(name: BusName, settings: Compressor): string[]
{
    return [
        ...outside(`the ${name} bus's threshold`, settings.threshold, -60, 0),
        ...outside(`the ${name} bus's ratio`, settings.ratio, 1, 20),
        ...outside(`the ${name} bus's knee`, settings.knee, 0, 40),
        ...outside(`the ${name} bus's attack`, settings.attack, 0, 1),
        ...outside(`the ${name} bus's release`, settings.release, 0, 1),
        ...outside(`the ${name} bus's gain`, settings.gain, 0, 4),
    ];
}

// What is wrong with a stereo delay's settings at the score's step time.
function delayProblems(delay: StereoDelay, stepSeconds: number): string[]
{
    const found: string[] = [];
    for (const [side, steps] of [["left", delay.left], ["right", delay.right]] as const)
    {
        if (!Number.isInteger(steps) || steps < 1) {found.push(`the delay's ${side} side waits ${String(steps)} steps, wants a whole number from 1`);}
        else if (steps * stepSeconds > maxDelaySeconds) {found.push(`the delay's ${side} side waits ${(steps * stepSeconds).toFixed(2)} s, longer than ${String(maxDelaySeconds)} s`);}
    }
    found.push(...outside("the delay's feedback", delay.feedback, 0, 0.85));
    found.push(...outside("the delay's lowpass", delay.lowpass, 200, 20_000), ...outside("the delay's highpass", delay.highpass, 20, delay.lowpass ?? 3000));
    return found;
}

/** What is wrong with a score's production and its tracks' sends and saturation, as messages; none when sound. */
export function productionProblems(score: Score): string[]
{
    const found: string[] = [];
    const production = score.production;
    for (const kind of ["plate", "hall"] as const)
    {
        const reverb = production?.[kind];
        if (!reverb) {continue;}
        found.push(...outside(`the ${kind}'s seconds`, reverb.seconds, 0.3, 6), ...outside(`the ${kind}'s predelay`, reverb.predelay, 0, 0.2), ...outside(`the ${kind}'s damping`, reverb.damping, 0, 1));
    }
    found.push(...outside("the gated reverb's seconds", production?.gated?.seconds, 0.05, 0.6));
    if (production?.delay) {found.push(...delayProblems(production.delay, score.stepSeconds));}
    for (const [name, settings] of Object.entries(production?.bus ?? {}) as [BusName, Compressor | undefined][])
    {
        if (settings) {found.push(...compressorProblems(name, settings));}
    }
    for (const track of score.tracks)
    {
        for (const send of sends) {found.push(...outside(`${track.name}: the ${send} send`, track[send], 0, 1));}
        found.push(...outside(`${track.name}: drive`, track.drive, 0, 1));
    }
    return found.map(problem => `${score.name}: ${problem}`);
}
