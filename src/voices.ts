// The instruments: one function per kind that takes its settings from a score and returns a voice,
// which plays one note on the audio clock from a few nodes made for that note and dropped when it
// has rung out. Nothing here is random at play time, so a score sounds the same on every run.

import { sequence } from "./random.ts";
import type { FluteInstrument, HitInstrument, Instrument, PadInstrument, PluckInstrument, PulseInstrument, StruckInstrument, SubInstrument, ThumpInstrument, TriangleInstrument } from "./score.ts";

/** Plays one note: on `out`, at an audio time, a MIDI note for some seconds at a velocity from 0 to 1. */
export type Voice = (context: BaseAudioContext, out: AudioNode, time: number, note: number, seconds: number, velocity: number) => void;

/** The lowest and highest MIDI note an instrument kind plays well, both included. */
export type NoteRange = readonly [low: number, high: number];

/** Each instrument kind's range; null for the unpitched kinds, which ignore the note. The tune check holds every note to it. */
export const ranges: Readonly<Record<Instrument["kind"], NoteRange | null>> = {
    pulse: [45, 96], // a2 to c7
    triangle: [28, 72], // e1 to c5
    flute: [60, 96], // c4 to c7
    struck: [40, 96], // e2 to c7: higher partials pass 14 kHz and drop out
    pluck: [28, 93], // e1 to a6: above that the string's period is too few samples to tune well
    pad: [36, 79], // c2 to g5
    sub: [24, 55], // c1 to g3
    thump: null,
    hit: null,
};

const hertz = (note: number): number => 440 * 2 ** ((note - 69) / 12);

interface PluckedString {
    buffer: AudioBuffer;
    rate: number;
}
// Buffers depend only on the sample rate and their settings, so any context may share them.
const noiseBuffers = new Map<number, AudioBuffer>();
const strings = new Map<string, PluckedString>();
// A PeriodicWave belongs to the context that made it.
const waves = new WeakMap<BaseAudioContext, Map<string, PeriodicWave>>();

function noiseBuffer(sampleRate: number): AudioBuffer
{
    let buffer = noiseBuffers.get(sampleRate);
    if (!buffer)
    {
        buffer = new AudioBuffer({ length: sampleRate * 2, numberOfChannels: 1, sampleRate });
        const data = buffer.getChannelData(0);
        const next = sequence(7);
        for (let i = 0; i < data.length; i++) {data[i] = next() * 2 - 1;}
        noiseBuffers.set(sampleRate, buffer);
    }
    return buffer;
}

function noise(context: BaseAudioContext, time: number, seconds: number, to: AudioNode): void
{
    const source = new AudioBufferSourceNode(context, { buffer: noiseBuffer(context.sampleRate) });
    source.connect(to);
    // Start somewhere in the buffer that depends on the time, so hits don't all sound alike.
    source.start(time, time * 0.37 % 1.5, seconds);
}

// A plucked string (Karplus-Strong): a burst of noise one period long, fed back through an
// averaging filter so the high partials die first. Rendered a little flat and played back faster
// to land on the pitch.
function pluckedString(sampleRate: number, note: number, bright: number, ring: number): PluckedString
{
    const key = `${String(sampleRate)}:${String(note)}:${String(bright)}:${String(ring)}`;
    const known = strings.get(key);
    if (known) {return known;}
    const period = Math.max(2, Math.round(sampleRate / hertz(note)));
    const length = Math.round(Math.min(3.2, ring * 1.4 + 0.2) * sampleRate);
    const buffer = new AudioBuffer({ length, numberOfChannels: 1, sampleRate });
    const data = buffer.getChannelData(0);
    const loss = 10 ** (-3 * (period / sampleRate) / ring);
    const next = sequence(note * 101 + 3);
    let smooth = 0;
    let mean = 0;
    for (let i = 0; i < period; i++)
    {
        smooth += bright * (next() * 2 - 1 - smooth);
        data[i] = smooth;
        mean += smooth;
    }
    mean /= period;
    for (let i = 0; i < period; i++) {data[i] = (data[i] ?? 0) - mean;}
    for (let i = period; i < length; i++) {data[i] = loss * 0.5 * ((data[i - period] ?? 0) + (data[i - period + 1] ?? 0));}
    let peak = 0;
    for (const sample of data) {peak = Math.max(peak, Math.abs(sample));}
    const fade = Math.round(0.03 * sampleRate);
    for (let i = 0; i < length; i++) {data[i] = (data[i] ?? 0) / peak * Math.min(1, (i + 1) / 24, (length - i) / fade);}
    const made = { buffer, rate: hertz(note) * (period - 0.5) / sampleRate };
    strings.set(key, made);
    return made;
}

// A waveform from the levels of its harmonics, the fundamental first.
function wave(context: BaseAudioContext, harmonics: readonly number[]): PeriodicWave
{
    let known = waves.get(context);
    if (!known)
    {
        known = new Map();
        waves.set(context, known);
    }
    const key = harmonics.join(",");
    let made = known.get(key);
    if (!made)
    {
        made = context.createPeriodicWave(new Float32Array(harmonics.length + 1), new Float32Array([0, ...harmonics]));
        known.set(key, made);
    }
    return made;
}

const pulseHarmonics = (duty: number): number[] => Array.from({ length: 40 }, (_, i) => 2 / ((i + 1) * Math.PI) * Math.sin((i + 1) * Math.PI * duty));

interface Shape {
    attack: number;
    decay: number;
    sustain: number;
    release: number;
}

// A gain that rises to `peak`, settles at a share of it and lets go after `seconds`; `end` is when it is silent.
function envelope(context: BaseAudioContext, out: AudioNode, time: number, seconds: number, peak: number, shape: Shape): { gain: GainNode; end: number }
{
    const gain = new GainNode(context, { gain: 0 });
    gain.connect(out);
    const held = Math.max(seconds, shape.attack + 0.01);
    gain.gain.setValueAtTime(0, time);
    gain.gain.linearRampToValueAtTime(peak, time + shape.attack);
    gain.gain.setTargetAtTime(peak * shape.sustain, time + shape.attack, shape.decay);
    gain.gain.setTargetAtTime(0, time + held, shape.release);
    return { gain, end: time + held + shape.release * 7 };
}

function tone(context: BaseAudioContext, shape: OscillatorType | PeriodicWave, frequency: number, time: number, end: number, to: AudioNode, detune = 0): OscillatorNode
{
    const oscillator = new OscillatorNode(context, { frequency, detune });
    if (shape instanceof PeriodicWave) {oscillator.setPeriodicWave(shape);}
    else {oscillator.type = shape;}
    oscillator.connect(to);
    oscillator.start(time);
    oscillator.stop(end);
    return oscillator;
}

// A vibrato of `cents` on an oscillator, coming in `after` seconds into the note.
function vibrato(context: BaseAudioContext, oscillator: OscillatorNode, time: number, end: number, cents: number, rate: number, after: number): void
{
    const depth = new GainNode(context, { gain: 0 });
    depth.gain.setValueAtTime(0, time + after);
    depth.gain.linearRampToValueAtTime(cents, time + after + 0.2);
    depth.connect(oscillator.detune);
    tone(context, "sine", rate, time, end, depth);
}

function pulse(settings: PulseInstrument): Voice
{
    const { level, duty, vibrato: cents = 0, cutoff = 0, attack = 0.004, sustain = 0.65, release = 0.02 } = settings;
    return (context, out, time, note, seconds, velocity) =>
    {
        const { gain, end } = envelope(context, out, time, seconds, level * velocity, { attack, decay: 0.09, sustain, release });
        let to: AudioNode = gain;
        if (cutoff)
        {
            to = new BiquadFilterNode(context, { type: "lowpass", frequency: cutoff, Q: 0.6 });
            to.connect(gain);
        }
        const oscillator = tone(context, wave(context, pulseHarmonics(duty)), hertz(note), time, end, to);
        if (cents) {vibrato(context, oscillator, time, end, cents, 5.5, 0.2);}
    };
}

function triangle({ level }: TriangleInstrument): Voice
{
    return (context, out, time, note, seconds, velocity) =>
    {
        const { gain, end } = envelope(context, out, time, seconds, level * velocity, { attack: 0.004, decay: 0.2, sustain: 0.8, release: 0.02 });
        tone(context, "triangle", hertz(note), time, end, gain);
    };
}

function flute(settings: FluteInstrument): Voice
{
    const { level, harmonics = [1, 0.32, 0.1, 0.04], breath = 0.05, vibrato: cents = 9 } = settings;
    return (context, out, time, note, seconds, velocity) =>
    {
        const { gain, end } = envelope(context, out, time, seconds, level * velocity, { attack: 0.05, decay: 0.25, sustain: 0.85, release: 0.06 });
        const oscillator = tone(context, wave(context, harmonics), hertz(note), time, end, gain);
        vibrato(context, oscillator, time, end, cents, 5, 0.25);
        if (!breath) {return;}
        const puff = envelope(context, out, time, 0.05, level * velocity * breath * 4, { attack: 0.02, decay: 0.05, sustain: 0.25, release: 0.05 });
        const band = new BiquadFilterNode(context, { type: "bandpass", frequency: Math.min(6000, hertz(note) * 2.5), Q: 1.2 });
        band.connect(puff.gain);
        noise(context, time, Math.min(seconds, 0.5) + 0.3, band);
    };
}

function struck({ level, partials }: StruckInstrument): Voice
{
    return (context, out, time, note, _seconds, velocity) =>
    {
        for (const [ratio, amount, decay] of partials)
        {
            const frequency = hertz(note) * ratio;
            if (frequency > 14_000) {continue;}
            const gain = new GainNode(context, { gain: 0 });
            gain.connect(out);
            gain.gain.setValueAtTime(0, time);
            gain.gain.linearRampToValueAtTime(level * velocity * amount, time + 0.002);
            gain.gain.setTargetAtTime(0, time + 0.004, decay);
            tone(context, "sine", frequency, time, time + decay * 8 + 0.05, gain);
        }
    };
}

function pluck(settings: PluckInstrument): Voice
{
    const { level, bright = 0.6, ring = 1.6, damp = false } = settings;
    return (context, out, time, note, seconds, velocity) =>
    {
        const { buffer, rate } = pluckedString(context.sampleRate, note, bright, ring);
        const gain = new GainNode(context, { gain: level * velocity });
        gain.connect(out);
        if (damp) {gain.gain.setTargetAtTime(0, time + seconds, 0.05);}
        const source = new AudioBufferSourceNode(context, { buffer, playbackRate: rate });
        source.connect(gain);
        source.start(time);
        if (damp) {source.stop(time + seconds + 0.5);}
    };
}

function pad(settings: PadInstrument): Voice
{
    const { level, cutoff = 900, attack = 0.5, release = 0.4, wave: shape = "sawtooth" } = settings;
    return (context, out, time, note, seconds, velocity) =>
    {
        const { gain, end } = envelope(context, out, time, seconds, level * velocity, { attack, decay: 0.3, sustain: 1, release });
        const lowpass = new BiquadFilterNode(context, { type: "lowpass", frequency: cutoff, Q: 0.5 });
        lowpass.connect(gain);
        tone(context, shape, hertz(note), time, end, lowpass, -7);
        tone(context, shape, hertz(note), time, end, lowpass, 7);
    };
}

function sub({ level }: SubInstrument): Voice
{
    return (context, out, time, note, seconds, velocity) =>
    {
        const { gain, end } = envelope(context, out, time, seconds, level * velocity, { attack: 0.012, decay: 0.3, sustain: 0.75, release: 0.07 });
        tone(context, "sine", hertz(note), time, end, gain);
        const soft = new GainNode(context, { gain: 0.3 });
        soft.connect(gain);
        tone(context, "triangle", hertz(note), time, end, soft);
    };
}

function hit(settings: HitInstrument): Voice
{
    const { level, filter = "highpass", frequency = 7000, q = 0.7, attack = 0.001, decay = 0.02 } = settings;
    return (context, out, time, _note, _seconds, velocity) =>
    {
        const gain = new GainNode(context, { gain: 0 });
        gain.connect(out);
        gain.gain.setValueAtTime(0, time);
        gain.gain.linearRampToValueAtTime(level * velocity, time + attack);
        gain.gain.setTargetAtTime(0, time + attack + 0.004, decay);
        const band = new BiquadFilterNode(context, { type: filter, frequency, Q: q });
        band.connect(gain);
        noise(context, time, attack + decay * 8 + 0.05, band);
    };
}

function thump(settings: ThumpInstrument): Voice
{
    const { level, from = 120, to = 48, decay = 0.07, skin = 0, wave: shape = "sine" } = settings;
    const skinVoice = skin ? hit({ kind: "hit", level: level * skin, filter: "lowpass", frequency: 900, q: 0.7, decay: 0.03 }) : null;
    return (context, out, time, note, seconds, velocity) =>
    {
        const gain = new GainNode(context, { gain: 0 });
        gain.connect(out);
        gain.gain.setValueAtTime(0, time);
        gain.gain.linearRampToValueAtTime(level * velocity, time + 0.003);
        gain.gain.setTargetAtTime(0, time + 0.05, decay);
        const oscillator = tone(context, shape, from, time, time + decay * 8 + 0.1, gain);
        oscillator.frequency.setValueAtTime(from, time);
        oscillator.frequency.exponentialRampToValueAtTime(to, time + 0.09);
        skinVoice?.(context, out, time, note, seconds, velocity);
    };
}

/** The voice for an instrument's settings. */
export function voice(instrument: Instrument): Voice
{
    switch (instrument.kind)
    {
        case "pulse": return pulse(instrument);
        case "triangle": return triangle(instrument);
        case "flute": return flute(instrument);
        case "struck": return struck(instrument);
        case "pluck": return pluck(instrument);
        case "pad": return pad(instrument);
        case "sub": return sub(instrument);
        case "thump": return thump(instrument);
        case "hit": return hit(instrument);
    }
}
