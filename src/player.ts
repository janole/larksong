// The scheduler: plays a score's events on the audio clock through its room, its echo and the
// master limiter. Step k of the loop sounds at a fixed offset from the start, so the timing can't
// drift. Notes are placed 1.5 s ahead, which keeps a background tab playing when the browser slows
// its timers to one a second.

import { compileScore } from "./notation.ts";
import { sequence } from "./random.ts";
import type { Chorus, Score } from "./score.ts";
import { type ChordVoice, voice } from "./voices.ts";

const lookAhead = 1.5;
const tickMs = 100;
// Room and echo sends ring on this long after a stop before the score's nodes are let go.
const tailSeconds = 6;

/** A score sounding on a context: call `schedule` with an audio time to place every note up to it. */
export interface Playing {
    score: Score;
    /** The audio time of the first step. */
    start: number;
    schedule(until: number): void;
    /** Fades the notes out at once and lets the room and the echo ring out. */
    stop(): void;
}

/** The master chain every score plays into: a volume gain before a limiter. Returns the volume gain. */
export function makeMaster(context: BaseAudioContext): GainNode
{
    const limiter = new DynamicsCompressorNode(context, { threshold: -6, knee: 6, ratio: 12, attack: 0.003, release: 0.25 });
    limiter.connect(context.destination);
    const volume = new GainNode(context, { gain: 1 });
    volume.connect(limiter);
    return volume;
}

/** Seconds from the start to step `k`, with swing on the off-beat steps. */
export function stepOffset(score: Score, k: number): number
{
    const swing = score.swing ?? 0.5;
    return (Math.floor(k / 2) * 2 + (k % 2 ? 2 * swing : 0)) * score.stepSeconds;
}

// A dark, decaying stereo noise: the room's impulse response, made once per length and sample rate.
const rooms = new Map<string, AudioBuffer>();
function roomBuffer(sampleRate: number, seconds: number): AudioBuffer
{
    const key = `${String(sampleRate)}:${String(seconds)}`;
    let buffer = rooms.get(key);
    if (!buffer)
    {
        const length = Math.round(seconds * sampleRate);
        buffer = new AudioBuffer({ length, numberOfChannels: 2, sampleRate });
        for (let channel = 0; channel < 2; channel++)
        {
            const data = buffer.getChannelData(channel);
            const next = sequence(31 + channel);
            let smooth = 0;
            for (let i = 0; i < length; i++)
            {
                const t = i / length;
                smooth += 0.3 * (next() * 2 - 1 - smooth);
                data[i] = smooth * Math.exp(-5 * t) * (1 - t);
            }
        }
        rooms.set(key, buffer);
    }
    return buffer;
}

// A chorus from `from` into `to`: on each side a copy through a delay swung by one triangle, in
// opposite phase left and right. Returns the triangle, which runs until stopped.
function chorus(context: BaseAudioContext, settings: Chorus, from: AudioNode, to: AudioNode, start: number): OscillatorNode
{
    const merger = new ChannelMergerNode(context, { numberOfInputs: 2 });
    merger.connect(to);
    const swing = new OscillatorNode(context, { type: "triangle", frequency: settings.rate });
    for (const [channel, sign] of [[0, 1], [1, -1]] as const)
    {
        const delay = new DelayNode(context, { delayTime: settings.delay, maxDelayTime: 0.05 });
        swing.connect(new GainNode(context, { gain: sign * settings.depth })).connect(delay.delayTime);
        from.connect(delay).connect(new GainNode(context, { gain: settings.mix })).connect(merger, 0, channel);
    }
    swing.start(start);
    return swing;
}

/** Starts a score on a context into `destination` with its first step at audio time `start`; nothing sounds until `schedule` is called. */
export function startScore(context: BaseAudioContext, score: Score, destination: AudioNode, start: number): Playing
{
    const { events, loopSteps } = compileScore(score);
    const gain = (value: number, to: AudioNode): GainNode =>
    {
        const node = new GainNode(context, { gain: value });
        node.connect(to);
        return node;
    };
    const bus = gain(score.trim, destination);
    const room = new ConvolverNode(context, { buffer: roomBuffer(context.sampleRate, score.roomSeconds) });
    room.connect(bus);
    const delay = new DelayNode(context, { delayTime: score.echo.steps * score.stepSeconds, maxDelayTime: 2 });
    const dark = new BiquadFilterNode(context, { type: "lowpass", frequency: 2600, Q: 0.5 });
    delay.connect(dark);
    dark.connect(gain(score.echo.feedback, delay));
    dark.connect(bus);
    const swings: OscillatorNode[] = [];
    const inputs = score.tracks.map(track =>
    {
        const input = new GainNode(context, { gain: 1 });
        const panner = new StereoPannerNode(context, { pan: track.pan ?? 0 });
        panner.connect(bus);
        input.connect(panner);
        if (track.chorus) {swings.push(chorus(context, track.chorus, input, panner, start));}
        if (track.room) {input.connect(gain(track.room, room));}
        if (track.echo) {input.connect(gain(track.echo, delay));}
        return input;
    });
    const voices: ChordVoice[] = score.tracks.map(track => voice(track.instrument));
    // A little velocity spread, the same on every run.
    const human = sequence(99);
    let index = 0;
    let loop = 0;
    return {
        score,
        start,
        schedule(until)
        {
            for (;;)
            {
                const event = events[index];
                if (!event) {return;}
                const k = loop * loopSteps + event.step;
                const time = start + stepOffset(score, k);
                if (time > until) {return;}
                const track = score.tracks[event.track];
                const play = voices[event.track];
                const input = inputs[event.track];
                if (!track || !play || !input) {return;}
                const seconds = (stepOffset(score, k + event.length) - stepOffset(score, k)) * (track.gate ?? 0.9);
                const velocity = event.velocity * (0.9 + 0.2 * human());
                play(context, input, time, event.notes, seconds, velocity);
                if (++index === events.length)
                {
                    index = 0;
                    loop++;
                }
            }
        },
        stop()
        {
            for (const input of inputs) {input.gain.setTargetAtTime(0, context.currentTime, 0.04);}
            for (const swing of swings) {swing.stop(context.currentTime + tailSeconds);}
            setTimeout(() => { bus.disconnect(); }, tailSeconds * 1000);
        },
    };
}

/** Plays one score at a time on a live AudioContext, made on the first play (browsers want a click first). */
export class Player
{
    private context: AudioContext | null = null;
    private master: GainNode | null = null;
    private playing: Playing | null = null;
    private timer = 0;
    private volume = 1;
    private meters: AnalyserNode[] = [];
    private readonly samples = new Float32Array(1024);

    /** The score now playing, if any. */
    get score(): Score | null
    {
        return this.playing?.score ?? null;
    }

    /** Starts a score, stopping whatever played before. */
    play(score: Score): void
    {
        if (!this.context || !this.master)
        {
            this.context = new AudioContext();
            this.master = makeMaster(this.context);
            this.master.gain.value = this.volume;
            const splitter = new ChannelSplitterNode(this.context, { numberOfOutputs: 2 });
            this.master.connect(splitter);
            const made = this.context;
            this.meters = [0, 1].map(channel =>
            {
                const meter = new AnalyserNode(made, { fftSize: 1024 });
                splitter.connect(meter, channel);
                return meter;
            });
        }
        const context = this.context;
        void context.resume();
        this.stop();
        const playing = startScore(context, score, this.master, context.currentTime + 0.12);
        playing.schedule(context.currentTime + lookAhead);
        this.playing = playing;
        this.timer = window.setInterval(() => { playing.schedule(context.currentTime + lookAhead); }, tickMs);
    }

    /** Stops the score now playing; its room and echo ring out. */
    stop(): void
    {
        window.clearInterval(this.timer);
        this.playing?.stop();
        this.playing = null;
    }

    /** Sets the master volume, 1 being the level the trims were set for. */
    setVolume(value: number): void
    {
        this.volume = value;
        if (this.context && this.master) {this.master.gain.setTargetAtTime(value, this.context.currentTime, 0.02);}
    }

    /** The peak level of the left and right output over the last few milliseconds, 1 at full scale; empty before the first play. */
    levels(): number[]
    {
        return this.meters.map(meter =>
        {
            meter.getFloatTimeDomainData(this.samples);
            let peak = 0;
            for (const sample of this.samples) {peak = Math.max(peak, Math.abs(sample));}
            return peak;
        });
    }

    /** How far into the loop the tune now sounds, from 0 to just under 1, or null when stopped. */
    progress(): number | null
    {
        if (!this.playing || !this.context) {return null;}
        const { score, start } = this.playing;
        const since = Math.max(0, this.context.currentTime - start);
        const loop = score.bars * score.stepsPerBar * score.stepSeconds;
        return (since % loop) / loop;
    }

    /** The bar now sounding, counting from 0, or null when stopped. */
    bar(): number | null
    {
        const progress = this.progress();
        return progress === null || !this.playing ? null : Math.floor(progress * this.playing.score.bars);
    }
}
