// The scheduler: plays a score's events on the audio clock through its room, its echo, its
// production (see production.ts) and the master limiter. Step k of the loop sounds at a fixed offset from the start, so the timing can't
// drift. Notes are placed 1.5 s ahead, which keeps a background tab playing when the browser slows
// its timers to one a second.

import { laneSpan } from "./expression.ts";
import type { NoteEvent } from "./notation.ts";
import { compileScore } from "./notation.ts";
import { productionChain } from "./production.ts";
import { sequence } from "./random.ts";
import { loadPacks, scorePacks } from "./samples.ts";
import type { Chorus, Lane, LaneParam, Score, Track } from "./score.ts";
import { bendTime, type ChordVoice, type Curve, type NoteShape, voice } from "./voices.ts";

const lookAhead = 1.5;
const tickMs = 100;
// A switch of machine starts at the first bar at least this far ahead, so its first notes are placed in time.
const switchMargin = 0.1;
// Room and echo sends ring on this long after a stop before the score's nodes are let go.
const tailSeconds = 6;
// A song that plays once stops this long after its last bar, so its last notes sound out first.
const songEnd = 1.5;

/** A score sounding on a context: call `schedule` with an audio time to place every note up to it. */
export interface Playing {
    score: Score;
    /** The audio time of step 0, which may lie in the past for a score that takes over at a later step. */
    start: number;
    /** How many passes of the score it plays: Infinity for a loop, 1 for a song played once. */
    passes: number;
    schedule(until: number): void;
    /** Glides the score's trim to `trim` over `seconds`, from now. */
    retrim(trim: number, seconds: number): void;
    /** Moves each track's fader to the gain the same track has in `score` (the same tune with another mix), at once. */
    refade(score: Score): void;
    /** Fades the notes out and lets the room and the echo ring out: at once, or just before audio time `at`, so no note from `at` on sounds. */
    stop(at?: number): void;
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

/** The step at which the first bar starting at or after audio time `time` begins, for a score whose step 0 sounds at `start`. */
export function barStepAfter(score: Score, start: number, time: number): number
{
    const bar = score.stepsPerBar;
    let k = Math.max(0, Math.floor((time - start) / (bar * score.stepSeconds)) * bar);
    while (start + stepOffset(score, k) < time) {k += bar;}
    while (k >= bar && start + stepOffset(score, k - bar) >= time) {k -= bar;}
    return k;
}

/** Where a score's event list resumes at step `from`: the index of the first event at or after it, and the loop it falls in. */
export function eventCursor(steps: readonly number[], loopSteps: number, from: number): { index: number; loop: number }
{
    const loop = Math.floor(from / loopSteps);
    const index = steps.findIndex(step => step >= from - loop * loopSteps);
    return index === -1 ? { index: 0, loop: loop + 1 } : { index, loop };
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
// opposite phase left and right. Returns the triangle, which runs until stopped, and the copies' mix gains.
function chorus(context: BaseAudioContext, settings: Chorus, from: AudioNode, to: AudioNode, start: number): { swing: OscillatorNode; mixes: AudioParam[] }
{
    const mixes: AudioParam[] = [];
    const merger = new ChannelMergerNode(context, { numberOfInputs: 2 });
    merger.connect(to);
    const swing = new OscillatorNode(context, { type: "triangle", frequency: settings.rate });
    for (const [channel, sign] of [[0, 1], [1, -1]] as const)
    {
        const delay = new DelayNode(context, { delayTime: settings.delay, maxDelayTime: 0.05 });
        swing.connect(new GainNode(context, { gain: sign * settings.depth })).connect(delay.delayTime);
        const mix = new GainNode(context, { gain: settings.mix });
        mixes.push(mix.gain);
        from.connect(delay).connect(mix).connect(merger, 0, channel);
    }
    swing.start(start);
    return { swing, mixes };
}

// Seconds a note's lane curves run on past its end, into its release.
const curveTail = 1;
// Glide time in seconds when a track sets none.
const defaultGlide = 0.08;

// How an event moves while it sounds: its glide or bend, fall and vibrato, and the curves of its track's voice lanes from `time` on.
function noteShape(track: Track, event: NoteEvent, time: number, seconds: number, barTime: (bar: number) => number, timeBar: (time: number) => number, bars: number): NoteShape | undefined
{
    const shape: NoteShape = {};
    if (event.glide !== undefined) {shape.slide = { semitones: event.glide, seconds: Math.min(track.glide ?? defaultGlide, seconds * 0.8) };}
    if (event.bend !== undefined) {shape.slide = { semitones: -event.bend, seconds: bendTime(seconds) };}
    if (event.fall !== undefined) {shape.fall = event.fall;}
    if (event.vibrato) {shape.vibrato = true;}
    for (const lane of track.lanes ?? [])
    {
        if (lane.param !== "cutoff" && lane.param !== "width") {continue;}
        const curve: Curve = laneSpan(lane, bars, timeBar(time), timeBar(time + seconds + curveTail)).map(([bar, value]) => [Math.max(time, barTime(bar)), value]);
        shape[lane.param] = curve;
    }
    return Object.keys(shape).length > 0 ? shape : undefined;
}

/** Starts a score on a context into `destination` with step 0 at audio time `start`, playing from step `from` on for `passes` passes (endless by default); nothing sounds until `schedule` is called. */
export function startScore(context: BaseAudioContext, score: Score, destination: AudioNode, start: number, from = 0, passes = Infinity): Playing
{
    const { events, loopSteps } = compileScore(score);
    const gain = (value: number, to: AudioNode): GainNode =>
    {
        const node = new GainNode(context, { gain: value });
        node.connect(to);
        return node;
    };
    const bus = gain(score.trim, destination);
    const production = productionChain(context, score, bus);
    const mix = production.mix;
    const room = new ConvolverNode(context, { buffer: roomBuffer(context.sampleRate, score.roomSeconds) });
    room.connect(mix);
    const delay = new DelayNode(context, { delayTime: score.echo.steps * score.stepSeconds, maxDelayTime: 2 });
    const dark = new BiquadFilterNode(context, { type: "lowpass", frequency: 2600, Q: 0.5 });
    delay.connect(dark);
    dark.connect(gain(score.echo.feedback, delay));
    dark.connect(mix);
    const swings: OscillatorNode[] = [];
    // The parameters each track-level lane moves, laid out a loop at a time as the notes are placed.
    const moved: { lane: Lane; params: AudioParam[] }[] = [];
    // The listener's fader on each track, after its level lane, so it moves the sends too.
    const faders: GainNode[] = [];
    const inputs = score.tracks.map(track =>
    {
        const input = new GainNode(context, { gain: 1 });
        const lane = (param: LaneParam): Lane | undefined => track.lanes?.find(entry => entry.param === param);
        const level = lane("level");
        // Saturation, then a level lane's gain of its own, apart from the input's, which a stop fades.
        let out: AudioNode = input;
        const saturation = production.saturation(track);
        if (saturation)
        {
            input.connect(saturation);
            out = saturation;
        }
        if (level)
        {
            const levelGain = new GainNode(context, { gain: 1 });
            out.connect(levelGain);
            out = levelGain;
            moved.push({ lane: level, params: [levelGain.gain] });
        }
        const fader = new GainNode(context, { gain: track.gain ?? 1 });
        out.connect(fader);
        out = fader;
        faders.push(fader);
        const panner = new StereoPannerNode(context, { pan: track.pan ?? 0 });
        panner.connect(production.trackOut(track));
        out.connect(panner);
        if (track.chorus)
        {
            const made = chorus(context, track.chorus, out, panner, start);
            swings.push(made.swing);
            const mix = lane("chorus");
            if (mix) {moved.push({ lane: mix, params: made.mixes });}
        }
        const sends = [["room", track.room, room], ["echo", track.echo, delay], ...(["plate", "hall", "gated", "delay"] as const).map(param => [param, track[param], production.send[param]] as const)] as const;
        for (const [param, value, to] of sends)
        {
            const send = lane(param);
            if ((!value && !send) || !to) {continue;}
            const node = gain(value ?? 0, to);
            out.connect(node);
            if (send) {moved.push({ lane: send, params: [node.gain] });}
        }
        return input;
    });
    const barSeconds = score.stepsPerBar * score.stepSeconds;
    const barTime = (bar: number): number => start + bar * barSeconds;
    const timeBar = (time: number): number => (time - start) / barSeconds;
    // Lays every track-level lane over loop `loop`.
    const layLanes = (loop: number): void =>
    {
        for (const { lane, params } of moved)
        {
            const span = laneSpan(lane, score.bars, loop * score.bars, (loop + 1) * score.bars);
            for (const param of params)
            {
                span.forEach(([bar, value], i) =>
                {
                    if (i === 0) {param.setValueAtTime(value, barTime(bar));}
                    else {param.linearRampToValueAtTime(value, barTime(bar));}
                });
            }
        }
    };
    const voices: ChordVoice[] = score.tracks.map(track => voice(track.instrument));
    // A little velocity spread, the same on every run.
    const human = sequence(99);
    let { index, loop } = eventCursor(events.map(event => event.step), loopSteps, from);
    let laid = -1;
    let stopAt = Infinity;
    let stopped = false;
    const playing: Playing = {
        score,
        start,
        passes,
        schedule(until)
        {
            for (;;)
            {
                const event = events[index];
                if (!event || loop >= playing.passes) {return;}
                const k = loop * loopSteps + event.step;
                const time = start + stepOffset(score, k);
                if (time > until || time >= stopAt) {return;}
                if (loop > laid)
                {
                    layLanes(loop);
                    laid = loop;
                }
                const track = score.tracks[event.track];
                const play = voices[event.track];
                const input = inputs[event.track];
                if (!track || !play || !input) {return;}
                const seconds = (stepOffset(score, k + event.length) - stepOffset(score, k)) * (track.gate ?? 0.9);
                const velocity = event.velocity * (0.9 + 0.2 * human());
                const at = time + (event.nudge ?? 0);
                play(context, input, at, event.notes, seconds, velocity, noteShape(track, event, at, seconds, barTime, timeBar, score.bars));
                if (++index === events.length)
                {
                    index = 0;
                    loop++;
                }
            }
        },
        retrim(trim, seconds)
        {
            const now = context.currentTime;
            bus.gain.cancelScheduledValues(now);
            bus.gain.setValueAtTime(bus.gain.value, now);
            bus.gain.linearRampToValueAtTime(trim, now + seconds);
            playing.score = { ...playing.score, trim };
        },
        refade(next)
        {
            const now = context.currentTime;
            faders.forEach((fader, index) =>
            {
                fader.gain.cancelScheduledValues(now);
                fader.gain.setTargetAtTime(next.tracks[index]?.gain ?? 1, now, 0.02);
            });
            playing.score = { ...playing.score, tracks: next.tracks };
        },
        stop(at)
        {
            const now = context.currentTime;
            const end = Math.max(now, Math.min(stopAt, at ?? now));
            stopAt = end;
            for (const input of inputs)
            {
                input.gain.cancelScheduledValues(now);
                if (end <= now) {input.gain.setTargetAtTime(0, now, 0.04);}
                else
                {
                    // Down to silence just before the bar where the next score takes over.
                    const from = Math.max(now, end - 0.03);
                    input.gain.setValueAtTime(1, from);
                    input.gain.linearRampToValueAtTime(0, Math.max(from + 0.001, end - 0.005));
                }
            }
            if (stopped) {return;}
            stopped = true;
            for (const swing of swings) {swing.stop(end + tailSeconds);}
            setTimeout(() => { bus.disconnect(); }, (end - now + tailSeconds) * 1000);
        },
    };
    return playing;
}

// True when two scores' tracks play the same notes on the same instruments, so they differ at most in their faders.
function sameSounds(a: Score, b: Score): boolean
{
    return a.tracks.length === b.tracks.length && a.tracks.every((track, index) =>
    {
        const other = b.tracks[index];
        return other !== undefined && other.instrument === track.instrument && ("line" in track ? "line" in other && other.line === track.line : !("line" in other));
    });
}

/** Seconds one pass of a score lasts. */
export function passSeconds(score: Score): number
{
    return stepOffset(score, score.bars * score.stepsPerBar);
}

/** Plays one score at a time on a live AudioContext, made on the first play (browsers want a click first). */
export class Player
{
    private context: AudioContext | null = null;
    private master: GainNode | null = null;
    private playing: Playing | null = null;
    private playingSource: Score | null = null;
    // Scores a switch has replaced, still placing their notes up to the bar where the next takes over.
    private leaving: { playing: Playing; until: number }[] = [];
    // The audio time of the bar where the latest switch takes over, while it lies ahead.
    private switchAt = 0;
    private timer = 0;
    private volume = 1;
    private songLoop = false;
    /** Called when a song that plays once has ended and stopped. */
    onEnd: (() => void) | null = null;
    private meters: AnalyserNode[] = [];
    private readonly samples = new Float32Array(1024);

    /** The score now playing, if any (after a switch, the one that takes over, from the moment it was asked for). */
    get score(): Score | null
    {
        return this.playing?.score ?? null;
    }

    /** What the score now playing was made from (the tune before a machine played it), or the score itself. */
    get source(): Score | null
    {
        return this.playing ? this.playingSource : null;
    }

    /** Starts a score, stopping whatever played before; `source` is what it was made from, the score itself by default. */
    play(score: Score, source: Score = score): void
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
        // The first time, a sample pack loads while the tune starts: its instruments play their fallbacks until it is in.
        void loadPacks(scorePacks(score));
        const playing = startScore(context, score, this.master, context.currentTime + 0.12, 0, score.sections && !this.songLoop ? 1 : Infinity);
        playing.schedule(context.currentTime + lookAhead);
        this.playing = playing;
        this.playingSource = source;
        this.timer = window.setInterval(() => { this.tick(); }, tickMs);
    }

    /**
     * Puts another score with the same timing (the same tune on another machine) in place of the one
     * playing, from the next bar on, without a gap or an overlap: the old one falls silent just before
     * that bar and the new one starts on it. A switch asked for before that bar replaces the one
     * waiting, at the same bar. Does nothing when stopped.
     */
    switchTo(score: Score, source: Score = score): void
    {
        const current = this.playing;
        const context = this.context;
        if (!current || !context || !this.master) {return;}
        const now = context.currentTime;
        let at = this.switchAt;
        if (at <= now + switchMargin / 2)
        {
            at = current.start + stepOffset(current.score, barStepAfter(current.score, current.start, now + switchMargin));
            this.leaving.push({ playing: current, until: at });
        }
        void loadPacks(scorePacks(score));
        // A score still waiting for its bar never sounds: it is muted before its first note.
        current.stop(at);
        const next = startScore(context, score, this.master, current.start, barStepAfter(current.score, current.start, at), current.passes);
        next.schedule(now + lookAhead);
        this.playing = next;
        this.playingSource = source;
        this.switchAt = at;
    }

    /**
     * Puts the same tune with another mix in place of the one playing, at its trim: a change of
     * faders only is heard at once, a change of sound at the next bar, as a switch of machine is.
     * Does nothing when stopped.
     */
    remix(score: Score): void
    {
        const current = this.playing;
        if (!current) {return;}
        const next = { ...score, trim: current.score.trim };
        if (sameSounds(current.score, next)) {current.refade(next);}
        else {this.switchTo(next, this.playingSource ?? next);}
    }

    /** Glides the score now playing to another trim over `seconds` (a song that started at a guess, now levelled); does nothing when stopped. */
    retrim(trim: number, seconds = 2): void
    {
        this.playing?.retrim(trim, seconds);
    }

    /** True while a switch waits for the bar where it takes over. */
    pending(): boolean
    {
        return this.playing !== null && this.context !== null && this.switchAt > this.context.currentTime;
    }

    // Places the notes of the score playing, and of the ones a switch is replacing, up to the look-ahead.
    private tick(): void
    {
        const context = this.context;
        if (!context) {return;}
        const until = context.currentTime + lookAhead;
        this.leaving = this.leaving.filter(entry => entry.until > context.currentTime);
        for (const entry of this.leaving) {entry.playing.schedule(Math.min(until, entry.until));}
        this.playing?.schedule(until);
        const playing = this.playing;
        if (playing && context.currentTime > playing.start + playing.passes * passSeconds(playing.score) + songEnd)
        {
            this.stop();
            this.onEnd?.();
        }
    }

    /** True when a song plays round and round instead of once. */
    get loopsSongs(): boolean
    {
        return this.songLoop;
    }

    /** Lets a song play round and round, or once; a song playing keeps going, and with the loop off stops after the pass it is in. */
    setSongLoop(on: boolean): void
    {
        this.songLoop = on;
        const playing = this.playing;
        if (!playing?.score.sections || !this.context) {return;}
        const pass = Math.floor(Math.max(0, this.context.currentTime - playing.start) / passSeconds(playing.score));
        playing.passes = on ? Infinity : pass + 1;
    }

    /** Stops the score now playing; its room and echo ring out. */
    stop(): void
    {
        window.clearInterval(this.timer);
        for (const entry of this.leaving) {entry.playing.stop();}
        this.leaving = [];
        this.switchAt = 0;
        this.playing?.stop();
        this.playing = null;
        this.playingSource = null;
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
        // A song played once holds at its end while its last notes sound out.
        if (since >= this.playing.passes * loop) {return 1 - 1e-9;}
        return (since % loop) / loop;
    }

    /** The bar now sounding, counting from 0, or null when stopped. */
    bar(): number | null
    {
        const progress = this.progress();
        return progress === null || !this.playing ? null : Math.floor(progress * this.playing.score.bars);
    }
}
