// A score is everything the player needs to play a tune, as plain data: no functions, so a score
// can go into a link, be exported and be compared in a check. Instruments are named by kind with
// their settings; voices.ts turns them into sound. Settings left out take the defaults noted here.

/** A sine partial of struck metal: its frequency ratio to the note, its level and its decay time constant in seconds. */
export type Overtone = readonly [ratio: number, level: number, decay: number];

/** A pulse wave, as on an 8-bit console. */
export interface PulseInstrument {
    kind: "pulse";
    level: number;
    /** The share of the period the wave is high, e.g. 0.125, 0.25 or 0.5. */
    duty: number;
    /** Vibrato depth in cents; none by default. */
    vibrato?: number;
    /** A lowpass cutoff in hertz that rounds the wave off; none by default. */
    cutoff?: number;
    /** Envelope: attack 0.004 s, sustain 0.65 of the peak, release 0.02 s. */
    attack?: number;
    sustain?: number;
    release?: number;
}

/** A plain triangle wave. */
export interface TriangleInstrument {
    kind: "triangle";
    level: number;
}

/** A wind voice: a few harmonics, a soft front, breath noise and a late vibrato. */
export interface FluteInstrument {
    kind: "flute";
    level: number;
    /** Harmonic levels, the fundamental first; a wooden flute's by default. */
    harmonics?: readonly number[];
    /** The breath noise's share; 0.05 by default, 0 for none. */
    breath?: number;
    /** Vibrato depth in cents; 9 by default. */
    vibrato?: number;
}

/** Struck metal (a bell, a music box): partials that die at different speeds and ring past the note's end. */
export interface StruckInstrument {
    kind: "struck";
    level: number;
    partials: readonly Overtone[];
}

/** A plucked string (Karplus-Strong). */
export interface PluckInstrument {
    kind: "pluck";
    level: number;
    /** How much of the high end the pluck starts with, 0 to 1; 0.6 by default. */
    bright?: number;
    /** Seconds to fall by 60 dB; 1.6 by default. */
    ring?: number;
    /** Stop the string at the note's end (pizzicato, bass) instead of letting it ring; false by default. */
    damp?: boolean;
}

/** Two detuned oscillators behind a lowpass, swelling in. */
export interface PadInstrument {
    kind: "pad";
    level: number;
    /** Lowpass cutoff in hertz; 900 by default. */
    cutoff?: number;
    /** Attack 0.5 s and release 0.4 s by default. */
    attack?: number;
    release?: number;
    /** The oscillators' wave; sawtooth by default. */
    wave?: OscillatorType;
}

/** A round bass: a sine with a little triangle over it. */
export interface SubInstrument {
    kind: "sub";
    level: number;
}

/** A pitched thump: a kick, or a frame drum with some skin noise. Ignores the note. */
export interface ThumpInstrument {
    kind: "thump";
    level: number;
    /** The pitch falls from `from` to `to` hertz; 120 to 48 by default. */
    from?: number;
    to?: number;
    /** Decay time constant in seconds; 0.07 by default. */
    decay?: number;
    /** The share of skin noise on the front; none by default. */
    skin?: number;
    /** The oscillator's wave; sine by default. */
    wave?: OscillatorType;
}

/** A burst of filtered noise: hats, snares, brushes, shakers, tambourines. Ignores the note. */
export interface HitInstrument {
    kind: "hit";
    level: number;
    /** The noise filter; a highpass at 7000 Hz with Q 0.7 by default. */
    filter?: BiquadFilterType;
    frequency?: number;
    q?: number;
    /** Attack 0.001 s and decay time constant 0.02 s by default. */
    attack?: number;
    decay?: number;
}

/** An instrument, named by its kind with its settings. */
export type Instrument =
    | PulseInstrument
    | TriangleInstrument
    | FluteInstrument
    | StruckInstrument
    | PluckInstrument
    | PadInstrument
    | SubInstrument
    | ThumpInstrument
    | HitInstrument;

interface TrackBase {
    name: string;
    instrument: Instrument;
    /** Stereo position from -1 (left) to 1 (right); centre by default. */
    pan?: number;
    /** The sends to the room and the echo, 0 to 1; none by default. */
    room?: number;
    echo?: number;
    /** The share of its length a note sounds for; 0.9 by default. */
    gate?: number;
}

/** A pitched track: bars in the notation of notation.ts, split by "|"; fewer bars than the score repeat. */
export interface LineTrack extends TrackBase {
    line: string;
}

/** A drum track: one string per bar, one character per step, a digit for a hit of that strength and "." for none; fewer bars than the score repeat. */
export interface DrumTrack extends TrackBase {
    drum: readonly string[];
}

/** One instrument's part in a score. */
export type Track = LineTrack | DrumTrack;

/** A whole tune as data: timing, mix and tracks. */
export interface Score {
    /** A stable, URL-safe id. */
    id: string;
    name: string;
    /** The style in a few words, e.g. "chiptune"; the library page groups by it. */
    style: string;
    /** Tonic and mode, e.g. "A minor" or "D dorian". */
    key: string;
    /** Beats per minute, a beat being the meter's felt beat (a dotted quarter in 6/8). */
    tempo: number;
    /** Time signature, e.g. "4/4", "3/4" or "6/8". */
    meter: string;
    blurb: string;
    bars: number;
    stepsPerBar: number;
    /** Seconds per step (usually a sixteenth). */
    stepSeconds: number;
    /** Where the off-beat step falls between two on-beat steps: 0.5 is straight, more swings; 0.5 by default. */
    swing?: number;
    /** The room's length in seconds. */
    roomSeconds: number;
    /** The echo's delay in steps and its feedback. */
    echo: { steps: number; feedback: number };
    /** The tune's gain into the master, set so every tune plays at about the same loudness. */
    trim: number;
    tracks: readonly Track[];
}

/** A score as written in the library, without its trim: `larksong.level()` in the page measures that for `src/library/trims.json`. */
export type WrittenScore = Omit<Score, "trim">;
