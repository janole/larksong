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
    /** Breath noise that sounds through the whole note, through a band around the pitch, as a share of the level; none by default. */
    air?: number;
    /** A slow, unsteady drift of the pitch, in cents either way; none by default. */
    wobble?: number;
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

/** A modelled plucked string (Karplus-Strong) with a pluck position and a body: harp, guitar, koto, harpsichord. */
export interface StringInstrument {
    kind: "string";
    level: number;
    /** How much of the high end the pluck starts with, 0 to 1; 0.6 by default. */
    bright?: number;
    /** Seconds to fall by 60 dB at middle C; lower strings ring longer and higher ones shorter. 2 by default. */
    ring?: number;
    /** Where the string is plucked, as a share of its length from the bridge, 0.02 to 0.5: near the bridge is thin and bright, the middle hollow; 0.2 by default. */
    position?: number;
    /** The main resonance of the instrument's body in hertz, with a second an octave and a fifth up; none by default. */
    body?: number;
    /** Stop the string at the note's end instead of letting it ring; false by default. */
    damp?: boolean;
}

/** A modal mallet instrument (marimba, vibraphone, kalimba, glockenspiel, tubular bells, a music box): tuned modes struck by a mallet's click; harder or louder strikes bring up the upper modes. */
export interface MalletInstrument {
    kind: "mallet";
    level: number;
    /** The modes at middle C: each one's frequency ratio to the note, level and decay time constant in seconds; higher notes die faster. */
    modes: readonly Overtone[];
    /** How hard the mallet is, 0 (soft yarn) to 1 (brass): the click's level and brightness, and how much the upper modes sound; 0.5 by default. */
    hardness?: number;
    /** A motor tremolo, as on a vibraphone: the level swings by `depth` (0 to 1) at `rate` hertz; none by default. */
    tremolo?: { rate: number; depth: number };
    /** Stop the bar at the note's end, as a damper pedal lifted; false by default (it rings out). */
    damp?: boolean;
}

/** A modelled piano: a hammer's knock, partials stretched a little sharp, each dying at its own speed after a quicker first fall, on two slightly detuned strings. */
export interface PianoInstrument {
    kind: "piano";
    level: number;
    /** How bright the tone is at full velocity, 0 to 1; softer notes are darker. 0.5 by default. */
    bright?: number;
    /** The slow fall's time constant in seconds at middle C, lower notes longer; 3 by default. */
    decay?: number;
    /** The detune between a note's two strings in cents, which makes them beat; 1.5 by default. */
    detune?: number;
    /** The inharmonicity that stretches the partials sharp at middle C, more in the treble; 0.0004 by default. */
    stretch?: number;
    /** Hold the sustain pedal: notes ring past their end; false by default (the damper falls at the note's end). */
    pedal?: boolean;
}

/** The instruments of the optional sample pack (`public/samples/`), each a few pinned CC0 recordings. */
export type SamplePack = "piano" | "harp" | "marimba" | "vibraphone" | "kalimba";

/** A recorded instrument from the optional sample pack: the nearest recorded note, pitched to the note played. While the pack is missing or still loading, its `fallback` plays instead. */
export interface SampledInstrument {
    kind: "sampled";
    level: number;
    pack: SamplePack;
    /** A synthesized voice for the same role, never a sampled one: it plays whenever the pack isn't there. */
    fallback: Instrument;
    /** Fade the recording out at the note's end, as a damper; false by default (it rings out). */
    damp?: boolean;
    /** The fade's time constant after a damped note's end in seconds; 0.15 by default. */
    release?: number;
}

/** The vowels a choir voice sings. */
export type Vowel = "ah" | "oh" | "oo";

/** Choir voices: detuned sawtooths through the formant filters of a sung vowel, with a slow vibrato. */
export interface ChoirInstrument {
    kind: "choir";
    level: number;
    vowel: Vowel;
    /** Singers per note, 1 to 4, a little apart in pitch; 3 by default. */
    voices?: number;
    /** Breath noise through the same formants, as a share; 0.05 by default. */
    breath?: number;
    /** Attack 0.15 s and release 0.3 s by default. */
    attack?: number;
    release?: number;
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

/** A pitch glide at the front of a note: it starts `semitones` above (or below) the note and falls (or rises) to it in `seconds`; a drum's pitch drop. */
export interface Sweep {
    semitones: number;
    seconds: number;
}

/** One FM operator: a sine at a ratio of the note's frequency with its own envelope. A carrier sounds; a modulator drives the frequency of the operators it names. */
export interface Operator {
    /** The frequency as a multiple of the note's, e.g. 1, 0.5 or 3.5. */
    ratio: number;
    /** Detune in cents; none by default. */
    detune?: number;
    /** A carrier's share of the voice's level, or a modulator's modulation index (peak deviation over its own frequency). */
    level: number;
    /** The operators this one modulates, each listed before it; a carrier when left out. */
    to?: readonly number[];
    /** Self-feedback, 0 to about 1.5: the sine leans towards a sawtooth; none by default. */
    feedback?: number;
    /** Envelope: attack 0.002 s, decay time constant 0.3 s, sustain 1 (of the peak), release 0.1 s by default. */
    attack?: number;
    decay?: number;
    sustain?: number;
    release?: number;
}

/** Frequency modulation, as on the DX7 (six operators) and the Genesis's YM2612 (four): two to six operators wired by their `to`. */
export interface FmInstrument {
    kind: "fm";
    level: number;
    operators: readonly Operator[];
    /** How much velocity scales the modulation indices, 0 to 1; 0.4 by default. */
    touch?: number;
    /** Plays this MIDI note whatever the track says: for drum tracks. */
    note?: number;
    sweep?: Sweep;
}

/** A resonant filter with an envelope on its cutoff. */
export interface Filter {
    type: "lowpass" | "bandpass" | "highpass";
    /** Cutoff in hertz at rest. */
    cutoff: number;
    /** Resonance in dB (lowpass, highpass) or as Q (bandpass); 0 by default. */
    resonance?: number;
    /** How many octaves the envelope opens the cutoff above rest, at full velocity; none by default. Negative closes it. */
    amount?: number;
    /** The cutoff envelope: attack 0.005 s, decay time constant 0.25 s, sustain 0 of the amount by default. */
    attack?: number;
    decay?: number;
    sustain?: number;
    /** How far the cutoff follows the note, 0 to 1 (1 moves it an octave per octave from middle C); 0 by default. */
    track?: number;
}

/** A slow sweep of a pulse wave's width: the duty swings by `depth` either way at `rate` hertz. */
export interface WidthSweep {
    depth: number;
    rate: number;
}

/** A subtractive synth voice, after the Juno-106: sawtooth, pulse and a sub-octave square mixed into a resonant filter. */
export interface AnalogInstrument {
    kind: "analog";
    level: number;
    /** The mixer: each source's level; none of a source left out. */
    saw?: number;
    pulse?: number;
    /** A square an octave down. */
    sub?: number;
    /** The pulse's duty, 0.5 by default, and its sweep; none by default. */
    duty?: number;
    pwm?: WidthSweep;
    /** A second set of oscillators this many cents up, the first going as far down; one set by default. */
    detune?: number;
    filter: Filter;
    /** Two filter stages in series for a 24 dB slope instead of 12; false by default. */
    steep?: boolean;
    /** Soft clipping after the filter, 0 to 1, for some grit; none by default. */
    drive?: number;
    /** Envelope: attack 0.005 s, decay time constant 0.3 s, sustain 1, release 0.15 s by default. */
    attack?: number;
    decay?: number;
    sustain?: number;
    release?: number;
}

/** The SID's waveforms. Noise is pitched: the note sets how fast it changes. */
export type SidWave = "triangle" | "saw" | "pulse" | "noise";

/** The Commodore 64's SID voice: one waveform through an ADSR, with ring modulation or hard sync against a second oscillator, the multimode filter, and chords as fast arpeggios. */
export interface SidInstrument {
    kind: "sid";
    level: number;
    wave: SidWave;
    /** The pulse's duty, 0.5 by default, and its sweep; none by default. */
    duty?: number;
    pwm?: WidthSweep;
    /** Ring modulation by a sine at this ratio of the note; none by default. */
    ring?: number;
    /** Hard sync: the waveform restarts every period of the note while running at this ratio of it (above 1); none by default. Not with noise or a width sweep. */
    sync?: number;
    /** The filter; none by default. */
    filter?: Filter;
    /** Plays a chord as an arpeggio, this many notes a second (50 is one per PAL frame); chords sound together by default. */
    arpeggio?: number;
    /** Vibrato depth in cents, coming in after 0.25 s; none by default. */
    vibrato?: number;
    /** A burst of noise on the front, this many seconds long: the C64's drum trick; none by default. */
    click?: number;
    /** Plays this MIDI note whatever the track says: for drum tracks. */
    note?: number;
    sweep?: Sweep;
    /** Envelope: attack 0.002 s, decay time constant 0.2 s, sustain 0.7, release 0.05 s by default. */
    attack?: number;
    decay?: number;
    sustain?: number;
    release?: number;
}

/** A chorus on a track: a copy delayed by `delay` seconds, swinging by `depth` seconds either way at `rate` hertz, in opposite phase on the left and the right, after the Juno-106's. */
export interface Chorus {
    rate: number;
    delay: number;
    depth: number;
    /** The delayed copies' level against the dry signal's 1. */
    mix: number;
}

/** An instrument, named by its kind with its settings. */
export type Instrument =
    | PulseInstrument
    | TriangleInstrument
    | FluteInstrument
    | StruckInstrument
    | PluckInstrument
    | StringInstrument
    | MalletInstrument
    | PianoInstrument
    | SampledInstrument
    | ChoirInstrument
    | PadInstrument
    | SubInstrument
    | ThumpInstrument
    | HitInstrument
    | FmInstrument
    | AnalogInstrument
    | SidInstrument;

/** What a track does in a tune, so a machine knows which of its voices plays it: the melody, chords, a bass, a held pad, a broken-chord or run figure, or one of the drums (perc for the rest, such as a tambourine). */
export type Role = "lead" | "harmony" | "bass" | "pad" | "arp" | "kick" | "snare" | "hat" | "perc";

/**
 * What an automation lane moves. On the track: "level" (a gain on top of the mix, 1 as written),
 * "room", "echo", "plate", "hall", "gated" and "delay" (the send, in place of the track's) and
 * "chorus" (the chorus's mix, in place of its own). In the voice, for the kinds that declare it (see expression.ts): "cutoff" (octaves above
 * or below the filter as written) and "width" (added to the pulse's duty).
 */
export type LaneParam = "level" | "room" | "echo" | "plate" | "hall" | "gated" | "delay" | "chorus" | "cutoff" | "width";

/** One parameter's curve over the bars: points of a bar position (0 is the first bar's start, `bars` the loop's end) and a value, straight lines between them, held before the first and after the last; every loop plays it again. */
export interface Lane {
    param: LaneParam;
    points: readonly (readonly [bar: number, value: number])[];
}

interface TrackBase {
    name: string;
    role: Role;
    instrument: Instrument;
    /** Stereo position from -1 (left) to 1 (right); centre by default. */
    pan?: number;
    /** The sends to the room and the echo, 0 to 1; none by default. */
    room?: number;
    echo?: number;
    /** The sends to the score's plate, hall and gated reverbs and its stereo delay (see `Production`), 0 to 1; none by default. */
    plate?: number;
    hall?: number;
    gated?: number;
    delay?: number;
    /** Soft clipping on the track before its level and pan, 0 to 1, as the analog voice's `drive`; none by default. */
    drive?: number;
    /** The share of its length a note sounds for; 0.9 by default. */
    gate?: number;
    /** A chorus before the pan; none by default. */
    chorus?: Chorus;
    /** Seconds a note marked "~" takes to glide from the note before; 0.08 by default. */
    glide?: number;
    /** Seeded human timing: each note lands up to this many seconds early or late, the same on every run; none by default. At most 0.05. */
    human?: number;
    /** Automation lanes: parameters that move over the bars; none by default. */
    lanes?: readonly Lane[];
    /** The listener's fader (see mix.ts): a gain after the track's level lane, before its pan and sends, 0 for muted; 1 by default. */
    gain?: number;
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

/** A reverb made from shaped noise. A plate is dense and bright from the first moment; a hall waits, speaks in a few early reflections, then darkens as it decays. */
export interface Reverb {
    /** Seconds until the tail is 60 dB down; a plate 1.8 s and a hall 2.8 s by default. */
    seconds?: number;
    /** Seconds of silence before the first reflection; a plate 0.005 s and a hall 0.025 s by default. */
    predelay?: number;
    /** How fast the high end dies against the low, 0 (bright) to 1 (dark); a plate 0.2 and a hall 0.5 by default. */
    damping?: number;
}

/** A gated reverb: a big, dense room that stops dead after `seconds`, the 1980s drum sound. */
export interface GatedReverb {
    /** Seconds before the gate shuts; 0.25 by default. */
    seconds?: number;
}

/** A stereo delay with a filter in its loop: each side repeats after its own number of steps (3 is a dotted eighth and 4 a quarter in sixteenths). */
export interface StereoDelay {
    left: number;
    right: number;
    /** Each repeat's level against the one before, below 0.9. */
    feedback: number;
    /** Ping-pong: the repeats bounce left, right, left, each side waiting its own steps; false (each side repeats on its own) by default. */
    pingPong?: boolean;
    /** The loop's lowpass and highpass in hertz; 3000 and 250 by default. */
    lowpass?: number;
    highpass?: number;
}

/** A compressor on a bus; every setting left out takes the bus's default (see production.ts). */
export interface Compressor {
    /** Threshold in dB, -60 to 0. */
    threshold?: number;
    /** Ratio, 1 to 20. */
    ratio?: number;
    /** Knee in dB, 0 to 40. */
    knee?: number;
    /** Attack and release in seconds. */
    attack?: number;
    release?: number;
    /** Make-up gain after it, 0 to 4. */
    gain?: number;
}

/** A score's mix effects beyond the room and the echo: its reverbs and stereo delay (fed by the tracks' sends) and its bus compressors. Each is off unless the score sets it or a track sends to it. */
export interface Production {
    /** Settings for the reverbs and the delay the tracks send to; the defaults when left out (a delay of 3 steps left and 4 right at feedback 0.3). */
    plate?: Reverb;
    hall?: Reverb;
    gated?: GatedReverb;
    delay?: StereoDelay;
    /** A compressor on the drum tracks (kick, snare, hat and perc), one on the pad tracks, and one on the whole score before the master limiter; none by default. */
    bus?: {
        drums?: Compressor;
        pads?: Compressor;
        master?: Compressor;
    };
}

/** One section of a song as its score marks it: its name (e.g. "verse"), its first bar (from 0), its length in bars and its energy, 1 (quiet) to 5 (full). */
export interface ScoreSection {
    name: string;
    bar: number;
    bars: number;
    energy: number;
}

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
    /** Reverbs, stereo delay and bus compression; none by default. */
    production?: Production;
    /** A song's sections in order, covering every bar: a score with them is a song, which plays once and stops (see song.ts); none for a loop. */
    sections?: readonly ScoreSection[];
    /** The tune's gain into the master, set so every tune plays at about the same loudness. */
    trim: number;
    tracks: readonly Track[];
}

/** A score as written in the library, without its trim: `larksong.level()` in the page measures that for `src/library/trims.json`. */
export type WrittenScore = Omit<Score, "trim">;
