// The music theory a recipe needs, as small tables: meters, modes, keys, scale degrees and the
// diatonic triads that roman numerals name.

/** The meters a style can have. */
export type Meter = "3/4" | "4/4" | "6/8";

/** Steps per bar and steps per felt beat (a dotted quarter in 6/8), in sixteenths. */
export const meters: Readonly<Record<Meter, { bar: number; beat: number }>> = {
    "3/4": { bar: 12, beat: 4 },
    "4/4": { bar: 16, beat: 4 },
    "6/8": { bar: 12, beat: 6 },
};

/** The modes a progression can be written in. */
export type Mode = "major" | "minor" | "dorian" | "mixolydian";

/** Each mode's seven degrees as semitones above the tonic. */
export const modes: Readonly<Record<Mode, readonly number[]>> = {
    major: [0, 2, 4, 5, 7, 9, 11],
    minor: [0, 2, 3, 5, 7, 8, 10],
    dorian: [0, 2, 3, 5, 7, 9, 10],
    mixolydian: [0, 2, 4, 5, 7, 9, 10],
};

/** A key: a tonic as a lowercase note name without octave ("e", "f#", "bb"), and a mode. */
export interface Key {
    tonic: string;
    mode: Mode;
}

const letters: Partial<Record<string, number>> = { c: 0, d: 2, e: 4, f: 5, g: 7, a: 9, b: 11 };
const sharpNames = ["c", "c#", "d", "d#", "e", "f", "f#", "g", "g#", "a", "a#", "b"];

/** The pitch class (0 for C to 11 for B) of a tonic such as "f#" or "bb"; throws on anything else. */
export function pitchClass(tonic: string): number
{
    const [, letter, accidental] = /^([a-g])([#b]?)$/.exec(tonic) ?? [];
    const semitone = letters[letter ?? ""];
    if (semitone === undefined) {throw new Error(`bad tonic "${tonic}"`);}
    return (semitone + (accidental === "#" ? 1 : accidental === "b" ? -1 : 0) + 12) % 12;
}

/** The tonic name for a pitch class, spelled with sharps. */
export function tonicName(pc: number): string
{
    return sharpNames[(pc % 12 + 12) % 12] ?? "c";
}

/** A key as people write it, e.g. "E minor" or "F# dorian". */
export function keyName(key: Key): string
{
    return `${key.tonic.charAt(0).toUpperCase()}${key.tonic.slice(1)} ${key.mode}`;
}

/** A MIDI note as the notation spells it, e.g. 66 as "f#4". */
export function noteName(note: number): string
{
    return `${tonicName(note)}${String(Math.floor(note / 12) - 1)}`;
}

/** Semitones above the tonic of a scale degree (1 to 7, or more for the octaves above) in a mode. */
export function degreeOffset(mode: Mode, degree: number): number
{
    const steps = modes[mode];
    const index = degree - 1;
    return 12 * Math.floor(index / 7) + (steps[(index % 7 + 7) % 7] ?? 0);
}

/**
 * A chord: its root in semitones above the tonic (0 to 11, a key change included), its third (or the
 * suspended 2nd or 4th in its place) and fifth in semitones above the root, and its bass note in
 * semitones above the root (0, the third or the fifth for an inversion, any for a slash chord). A
 * richer chord adds its seventh, its tensions above the root (a 9th as 14, an added 6th as the 13th,
 * 21) and the key change it sounds in; a triad has none of them.
 */
export interface Chord {
    root: number;
    third: number;
    fifth: number;
    bass: number;
    seventh?: number;
    tensions?: readonly number[];
    /** Semitones the key has moved by since the progression's start, 1 to 11; none by default. */
    key?: number;
}

const numerals = ["i", "ii", "iii", "iv", "v", "vi", "vii"];

// The mode a chord may borrow from when its quality isn't its mode's: the parallel major or minor.
const parallels: Readonly<Record<Mode, Mode>> = { major: "minor", mixolydian: "minor", minor: "major", dorian: "major" };

type Quality = "major" | "minor" | "diminished";

const qualityOf = (third: number, fifth: number): Quality => fifth === 6 ? "diminished" : third === 4 ? "major" : "minor";
const within = (semitones: number): number => (semitones % 12 + 12) % 12;

// A numeral's degree (1 to 7, 0 for none) and its root above the tonic: in the mode, or, with an
// accidental, a semitone off the major scale's degree, as "bVI" and "#iv" are written.
function rootOf(accidental: string, body: string, mode: Mode): { degree: number; root: number }
{
    const degree = numerals.indexOf(body.toLowerCase()) + 1;
    if (degree === 0) {return { degree, root: 0 };}
    if (!accidental) {return { degree, root: degreeOffset(mode, degree) };}
    return { degree, root: within(degreeOffset("major", degree) + (accidental === "#" ? 1 : -1)) };
}

// The third and fifth of a triad of a written quality on a degree: its mode's, or the parallel
// mode's when only that has it on the same root, or as written for a numeral with an accidental.
function triad(numeral: string, mode: Mode, degree: number, root: number, written: Quality, altered: boolean): { third: number; fifth: number }
{
    if (altered) {return { third: written === "major" ? 4 : 3, fifth: written === "diminished" ? 6 : 7 };}
    const inMode = (from: Mode): { third: number; fifth: number } => ({ third: degreeOffset(from, degree + 2) - root, fifth: degreeOffset(from, degree + 4) - root });
    const own = inMode(mode);
    if (qualityOf(own.third, own.fifth) === written) {return own;}
    const parallel = parallels[mode];
    const borrowed = inMode(parallel);
    if (degreeOffset(parallel, degree) === root && qualityOf(borrowed.third, borrowed.fifth) === written) {return borrowed;}
    throw new Error(`"${numeral}" is ${written}, but that degree of ${mode} is ${qualityOf(own.third, own.fifth)}`);
}

// What a quality suffix adds above the root: a seventh and tensions.
const suffixes: Readonly<Record<string, { seventh?: number; tensions?: readonly number[] }>> = {
    "7": { seventh: 10 },
    "maj7": { seventh: 11 },
    "9": { seventh: 10, tensions: [14] },
    "add9": { tensions: [14] },
    "add6": { tensions: [21] },
    "m7b5": { seventh: 10 },
};

const chordPattern = /^([b#]?)([ivIV]+)([°o]?)(maj7|m7b5|7|9|add9|add6)?(sus2|sus4)?(6|64)?(?:\/([b#]?)([ivIV]+))?$/;

/**
 * The chord a roman numeral names in a mode, `key` semitones above the tonic after a key change.
 * Upper case is major, lower case minor, "°" (or "o") diminished. A numeral whose case says another
 * quality than its mode gives that degree throws, unless the parallel major or minor has it on the
 * same root (a borrowed "iv" in major, "IV" in minor); "V" is always the major dominant, as harmonic
 * minor has it. An accidental puts the root a semitone off the major scale's degree ("bVI", "bVII"),
 * with the quality its case says. After the numeral: "7" a minor seventh, "maj7" a major seventh,
 * "9" a minor seventh and a ninth, "add9" a ninth, "add6" a sixth, "m7b5" (lower case) the
 * half-diminished seventh, "sus2" or "sus4" (upper case) the 2nd or 4th in place of the third. A
 * figure inverts a triad: "6" puts the third in the bass, "64" the fifth; "/" and a degree puts any
 * note in the bass ("IV/V", "I/iii", "I/bVII").
 */
export function parseChord(numeral: string, mode: Mode, key = 0): Chord
{
    const [, accidental = "", body, diminished, suffix, sus, figure, bassAccidental = "", bassBody] = chordPattern.exec(numeral) ?? [];
    const { degree, root } = rootOf(accidental, body ?? "", mode);
    if (!body || degree === 0) {throw new Error(`bad chord "${numeral}"`);}
    if (figure && (suffix || sus || bassBody)) {throw new Error(`"${numeral}": invert a richer chord with a slash, as "IV/V"`);}
    const upper = body === body.toUpperCase();
    if (diminished && upper) {throw new Error(`"${numeral}" is diminished, so write it in lower case`);}
    if (diminished && suffix && suffix !== "add9" && suffix !== "add6") {throw new Error(`"${numeral}": write a half-diminished seventh as "m7b5" on a lower-case numeral`);}
    if (suffix === "m7b5" && upper) {throw new Error(`"${numeral}": "m7b5" goes on a lower-case numeral`);}
    if (sus && !upper) {throw new Error(`"${numeral}": a sus chord has no third, so write it in upper case`);}
    let third: number;
    let fifth: number;
    if (sus)
    {
        fifth = accidental ? 7 : degreeOffset(mode, degree + 4) - root;
        if (fifth !== 7) {throw new Error(`"${numeral}": that degree of ${mode} has no perfect fifth for a sus chord`);}
        third = sus === "sus2" ? 2 : 5;
    }
    else
    {
        const written: Quality = diminished || suffix === "m7b5" ? "diminished" : upper ? "major" : "minor";
        ({ third, fifth } = body === "V" && !accidental ? { third: 4, fifth: degreeOffset(mode, degree + 4) - root } : triad(numeral, mode, degree, root, written, accidental !== ""));
        if (body === "V" && !accidental && fifth !== 7) {throw new Error(`"${numeral}": that degree of ${mode} has no perfect fifth`);}
    }
    let bass = figure === "6" ? third : figure === "64" ? fifth : 0;
    if (bassBody)
    {
        const below = rootOf(bassAccidental, bassBody, mode);
        if (below.degree === 0) {throw new Error(`bad bass in "${numeral}"`);}
        bass = within(below.root - root);
    }
    const shift = within(key);
    const chord: Chord = { root: within(root + shift), third, fifth, bass, ...suffix ? suffixes[suffix] : {} };
    return shift === 0 ? chord : { ...chord, key: shift };
}

/** A chord's tones (root, third, fifth and seventh) and its tensions as pitch classes above the tonic, and its bass note's. */
export function chordMembers(chord: Chord): { tones: number[]; tensions: number[]; bass: number }
{
    const tones = [0, chord.third, chord.fifth, ...chord.seventh === undefined ? [] : [chord.seventh]];
    return {
        tones: tones.map(tone => within(chord.root + tone)),
        tensions: (chord.tensions ?? []).map(tension => within(chord.root + tension)),
        bass: within(chord.root + chord.bass),
    };
}
