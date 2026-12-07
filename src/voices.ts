// The instruments: one function per kind that takes its settings from a score and returns a voice,
// which plays one note on the audio clock from a few nodes made for that note and dropped when it
// has rung out. Nothing here is random at play time, so a score sounds the same on every run.

import { sequence } from "./random.ts";
import type { AnalogInstrument, Filter, FluteInstrument, FmInstrument, HitInstrument, Instrument, PadInstrument, PluckInstrument, PulseInstrument, SidInstrument, StruckInstrument, SubInstrument, Sweep, ThumpInstrument, TriangleInstrument, WidthSweep } from "./score.ts";

/** Plays one note: on `out`, at an audio time, a MIDI note for some seconds at a velocity from 0 to 1. */
export type Voice = (context: BaseAudioContext, out: AudioNode, time: number, note: number, seconds: number, velocity: number) => void;

/** Plays the notes of one event together, as a voice does one note; a SID voice may play them as an arpeggio. */
export type ChordVoice = (context: BaseAudioContext, out: AudioNode, time: number, notes: readonly number[], seconds: number, velocity: number) => void;

/** The lowest and highest MIDI note an instrument kind plays well, both included. */
export type NoteRange = readonly [low: number, high: number];

/** Each instrument kind's range; null for the unpitched kinds, which ignore the note. The data check holds every note to it. */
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
    fm: [24, 96], // c1 to c7
    analog: [24, 88], // c1 to e6: higher, the filter's resonance and the sub octave get thin
    sid: [24, 96], // c1 to c7
};

const hertz = (note: number): number => 440 * 2 ** ((note - 69) / 12);

interface PluckedString {
    buffer: AudioBuffer;
    rate: number;
}
// Buffers depend only on the sample rate and their settings, so any context may share them.
const noiseBuffers = new Map<number, AudioBuffer>();
const steppedBuffers = new Map<number, AudioBuffer>();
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

// The SID's noise: a new random value every few samples, so playing it faster raises its pitch.
const noiseHold = 32;
function steppedNoise(sampleRate: number): AudioBuffer
{
    let buffer = steppedBuffers.get(sampleRate);
    if (!buffer)
    {
        buffer = new AudioBuffer({ length: sampleRate * 2, numberOfChannels: 1, sampleRate });
        const data = buffer.getChannelData(0);
        const next = sequence(64);
        let value = 0;
        for (let i = 0; i < data.length; i++)
        {
            if (i % noiseHold === 0) {value = next() * 2 - 1;}
            data[i] = value;
        }
        steppedBuffers.set(sampleRate, buffer);
    }
    return buffer;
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

// A waveform from one period sampled by `shape` (phase 0 to 1), through its first 64 harmonics; cached by `key`.
function sampledWave(context: BaseAudioContext, key: string, shape: (phase: number) => number): PeriodicWave
{
    let known = waves.get(context);
    if (!known)
    {
        known = new Map();
        waves.set(context, known);
    }
    let made = known.get(key);
    if (!made)
    {
        const size = 2048;
        const samples = Array.from({ length: size }, (_, n) => shape(n / size));
        const real = new Float32Array(65);
        const imag = new Float32Array(65);
        for (let k = 1; k <= 64; k++)
        {
            let cos = 0;
            let sin = 0;
            samples.forEach((x, n) =>
            {
                cos += x * Math.cos(2 * Math.PI * k * n / size);
                sin += x * Math.sin(2 * Math.PI * k * n / size);
            });
            real[k] = 2 * cos / size;
            imag[k] = 2 * sin / size;
        }
        made = context.createPeriodicWave(real, imag);
        known.set(key, made);
    }
    return made;
}

// A sine fed back into its own phase by `amount`, as an FM operator with feedback: the average of
// its last two outputs bends the phase, run for a few periods until it settles.
function feedbackWave(context: BaseAudioContext, amount: number): PeriodicWave
{
    const size = 2048;
    const period = new Float64Array(size);
    let last = 0;
    let before = 0;
    for (let round = 0; round < 4; round++)
    {
        for (let n = 0; n < size; n++)
        {
            const y = Math.sin(2 * Math.PI * n / size + amount * (last + before) / 2);
            before = last;
            last = y;
            period[n] = y;
        }
    }
    return sampledWave(context, `feedback:${String(amount)}`, phase => period[Math.floor(phase * size)] ?? 0);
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

// A frequency over time: the audio times where it changes, each with its hertz.
type Pitch = readonly (readonly [time: number, hertz: number])[];

// Sets a parameter that follows the pitch (a frequency, or a pulse's delay) through `value`; a
// sweep glides a single pitch in from some semitones away.
function follow(param: AudioParam, pitch: Pitch, value: (hertz: number) => number, sweep?: Sweep): void
{
    const [first] = pitch;
    if (sweep && first && pitch.length === 1)
    {
        param.setValueAtTime(value(first[1] * 2 ** (sweep.semitones / 12)), first[0]);
        param.exponentialRampToValueAtTime(value(first[1]), first[0] + sweep.seconds);
        return;
    }
    for (const [time, hertz] of pitch) {param.setValueAtTime(value(hertz), time);}
}

// A band-limited pulse wave: a sawtooth less a copy of it delayed by the duty's share of a period.
// Moving the delay sweeps the width. Returns the sawtooth, to which a vibrato may be added.
function pulseWave(context: BaseAudioContext, pitch: Pitch, duty: number, sweep: WidthSweep | undefined, glide: Sweep | undefined, time: number, end: number, to: AudioNode): OscillatorNode
{
    const saw = tone(context, "sawtooth", pitch[0]?.[1] ?? 440, time, end, to);
    follow(saw.frequency, pitch, hertz => hertz, glide);
    const delay = new DelayNode(context, { maxDelayTime: 0.1 });
    follow(delay.delayTime, pitch, hertz => duty / hertz, glide);
    saw.connect(delay);
    delay.connect(new GainNode(context, { gain: -1 })).connect(to);
    if (sweep)
    {
        const depth = new GainNode(context, { gain: 0 });
        follow(depth.gain, pitch, hertz => sweep.depth / hertz, glide);
        depth.connect(delay.delayTime);
        tone(context, "triangle", sweep.rate, time, end, depth);
    }
    return saw;
}

// A resonant filter, or two in series, with an envelope on its cutoff; returns its input.
function filterChain(context: BaseAudioContext, filter: Filter, steep: boolean, out: AudioNode, time: number, seconds: number, release: number, note: number, velocity: number): AudioNode
{
    const { type, cutoff, resonance = type === "bandpass" ? 1 : 0, amount = 0, attack = 0.005, decay = 0.25, sustain = 0, track = 0 } = filter;
    const top = Math.min(18_000, context.sampleRate * 0.45);
    const at = (octaves: number): number => Math.min(top, cutoff * 2 ** (track * (note - 60) / 12 + octaves));
    let next = out;
    for (let stage = steep ? 1 : 0; stage >= 0; stage--)
    {
        // The resonance sits on the first stage; a second one only steepens the slope.
        const q = stage === 0 ? resonance : type === "bandpass" ? resonance : -3;
        const node = new BiquadFilterNode(context, { type, frequency: at(0), Q: q });
        node.connect(next);
        if (amount)
        {
            const frequency = node.frequency;
            frequency.setValueAtTime(at(0), time);
            frequency.exponentialRampToValueAtTime(at(amount * velocity), time + attack);
            frequency.setTargetAtTime(at(amount * velocity * sustain), time + attack, decay);
            frequency.setTargetAtTime(at(0), time + Math.max(seconds, attack + 0.01), release);
        }
        next = node;
    }
    return next;
}

// A soft clipping curve: more `drive`, more squash.
function driveCurve(drive: number): Float32Array<ArrayBuffer>
{
    const gain = 1 + drive * 8;
    return Float32Array.from({ length: 1025 }, (_, i) => Math.tanh(gain * (i / 512 - 1)) / Math.tanh(gain));
}

function fm(settings: FmInstrument): Voice
{
    const { level, operators, touch = 0.4, note: fixed, sweep } = settings;
    return (context, out, time, note, seconds, velocity) =>
    {
        const base = hertz(fixed ?? note);
        const touched = 1 - touch + touch * velocity;
        const pitch: Pitch = [[time, base]];
        const end = Math.max(...operators.map(({ attack = 0.002, release = 0.1 }) => time + Math.max(seconds, attack + 0.01) + release * 7));
        const oscillators = operators.map(({ ratio, detune = 0, feedback = 0 }) =>
        {
            const oscillator = new OscillatorNode(context, { frequency: base * ratio, detune });
            if (feedback) {oscillator.setPeriodicWave(feedbackWave(context, feedback));}
            follow(oscillator.frequency, pitch, hertz => hertz * ratio, sweep);
            oscillator.start(time);
            oscillator.stop(end);
            return oscillator;
        });
        operators.forEach((operator, index) =>
        {
            const { ratio, level: amount, to, attack = 0.002, decay = 0.3, sustain = 1, release = 0.1 } = operator;
            const oscillator = oscillators[index];
            if (!oscillator) {return;}
            const shape = { attack, decay, sustain, release };
            if (!to)
            {
                oscillator.connect(envelope(context, out, time, seconds, level * velocity * amount, shape).gain);
                return;
            }
            // A modulator's deviation in hertz: its index times its own frequency.
            const bus = new GainNode(context, { gain: 1 });
            for (const target of to)
            {
                const carrier = oscillators[target];
                if (carrier) {bus.connect(carrier.frequency);}
            }
            // A modulator that is itself modulated has a sideband at 0 Hz (2f less twice f), which
            // would shift the pitch of what it drives and beat against the carrier: block it.
            let into: AudioNode = bus;
            if (operators.some(other => other.to?.includes(index)))
            {
                into = new BiquadFilterNode(context, { type: "highpass", frequency: 20, Q: Math.SQRT1_2 });
                into.connect(bus);
            }
            oscillator.connect(envelope(context, into, time, seconds, amount * base * ratio * touched, shape).gain);
        });
    };
}

function analog(settings: AnalogInstrument): Voice
{
    const { level, saw = 0, pulse: square = 0, sub: low = 0, duty = 0.5, pwm, detune = 0, filter, steep = false, drive = 0, attack = 0.005, decay = 0.3, sustain = 1, release = 0.15 } = settings;
    const curve = drive ? driveCurve(drive) : null;
    return (context, out, time, note, seconds, velocity) =>
    {
        const { gain, end } = envelope(context, out, time, seconds, level * velocity, { attack, decay, sustain, release });
        let into: AudioNode = gain;
        if (curve)
        {
            into = new WaveShaperNode(context, { curve, oversample: "2x" });
            into.connect(gain);
        }
        const mix = new GainNode(context, { gain: 1 });
        mix.connect(filterChain(context, filter, steep, into, time, seconds, release, note, velocity));
        const sets = detune ? [-detune, detune] : [0];
        for (const cents of sets)
        {
            const frequency = hertz(note) * 2 ** (cents / 1200);
            const source = (amount: number): GainNode =>
            {
                const node = new GainNode(context, { gain: amount / sets.length });
                node.connect(mix);
                return node;
            };
            if (saw) {tone(context, "sawtooth", frequency, time, end, source(saw));}
            if (square) {pulseWave(context, [[time, frequency]], duty, pwm, undefined, time, end, source(square));}
            if (low) {tone(context, "square", frequency / 2, time, end, source(low));}
        }
    };
}

// The SID voice's waveform from `time` to `end` into `into`: an oscillator to put a vibrato on, or null for noise.
function sidSource(settings: SidInstrument, context: BaseAudioContext, pitch: Pitch, time: number, end: number, into: AudioNode): OscillatorNode | null
{
    const { wave: shape, duty = 0.5, pwm, sync, sweep } = settings;
    const base = pitch[0]?.[1] ?? 440;
    if (shape === "noise")
    {
        const source = new AudioBufferSourceNode(context, { buffer: steppedNoise(context.sampleRate), loop: true });
        follow(source.playbackRate, pitch, hertz => hertz * 4 * noiseHold / context.sampleRate, sweep);
        source.connect(into);
        source.start(time, time * 0.37 % 1.5);
        source.stop(end);
        return null;
    }
    if (shape === "pulse" && !sync) {return pulseWave(context, pitch, duty, pwm, sweep, time, end, into);}
    // A pulse reaches here only synced, which replaces this.
    let waveform: OscillatorType | PeriodicWave = shape === "saw" ? "sawtooth" : "triangle";
    if (sync)
    {
        const slave = (phase: number): number =>
        {
            const p = phase * sync % 1;
            return shape === "saw" ? 2 * p - 1 : shape === "triangle" ? 1 - 4 * Math.abs(p - 0.5) : p < duty ? 1 : -1;
        };
        waveform = sampledWave(context, `sync:${shape}:${String(sync)}:${String(duty)}`, slave);
    }
    const oscillator = tone(context, waveform, base, time, end, into);
    follow(oscillator.frequency, pitch, hertz => hertz, sweep);
    return oscillator;
}

// One SID note, or an arpeggio, on one oscillator.
function sidNote(settings: SidInstrument, context: BaseAudioContext, out: AudioNode, pitch: Pitch, seconds: number, velocity: number): void
{
    const { level, ring, filter, vibrato: cents = 0, click = 0, sweep, attack = 0.002, decay = 0.2, sustain = 0.7, release = 0.05 } = settings;
    const [first] = pitch;
    if (!first) {return;}
    const [time, base] = first;
    const { gain, end } = envelope(context, out, time, seconds, level * velocity, { attack, decay, sustain, release });
    let into: AudioNode = gain;
    if (filter) {into = filterChain(context, filter, false, into, time, seconds, release, 69 + 12 * Math.log2(base / 440), velocity);}
    if (ring)
    {
        const ringed = new GainNode(context, { gain: 0 });
        ringed.connect(into);
        const modulator = new OscillatorNode(context, { frequency: base * ring });
        follow(modulator.frequency, pitch, hertz => hertz * ring, sweep);
        modulator.connect(ringed.gain);
        modulator.start(time);
        modulator.stop(end);
        into = ringed;
    }
    const oscillator = sidSource(settings, context, pitch, time, end, into);
    if (oscillator && cents) {vibrato(context, oscillator, time, end, cents, 6, 0.25);}
    if (click)
    {
        const burst = new GainNode(context, { gain: level * velocity });
        burst.connect(out);
        burst.gain.setValueAtTime(level * velocity, time);
        burst.gain.linearRampToValueAtTime(0, time + click);
        const source = new AudioBufferSourceNode(context, { buffer: steppedNoise(context.sampleRate), playbackRate: 8 });
        source.connect(burst);
        source.start(time, time * 0.37 % 1.5, click + 0.01);
    }
}

function sid(settings: SidInstrument): ChordVoice
{
    const { note: fixed, arpeggio = 0 } = settings;
    return (context, out, time, notes, seconds, velocity) =>
    {
        const played = fixed === undefined ? notes : [fixed];
        if (arpeggio && played.length > 1)
        {
            const count = Math.max(1, Math.round(seconds * arpeggio));
            const pitch: Pitch = Array.from({ length: count }, (_, i) => [time + i / arpeggio, hertz(played[i % played.length] ?? 0)] as const);
            sidNote(settings, context, out, pitch, seconds, velocity);
            return;
        }
        for (const note of played) {sidNote(settings, context, out, [[time, hertz(note)]], seconds, velocity);}
    };
}

// Plays every note of a chord on a voice made for single notes.
const together = (play: Voice): ChordVoice => (context, out, time, notes, seconds, velocity) =>
{
    for (const note of notes) {play(context, out, time, note, seconds, velocity);}
};

/** The voice for an instrument's settings. */
export function voice(instrument: Instrument): ChordVoice
{
    switch (instrument.kind)
    {
        case "pulse": return together(pulse(instrument));
        case "triangle": return together(triangle(instrument));
        case "flute": return together(flute(instrument));
        case "struck": return together(struck(instrument));
        case "pluck": return together(pluck(instrument));
        case "pad": return together(pad(instrument));
        case "sub": return together(sub(instrument));
        case "thump": return together(thump(instrument));
        case "hit": return together(hit(instrument));
        case "fm": return together(fm(instrument));
        case "analog": return together(analog(instrument));
        case "sid": return sid(instrument);
    }
}
