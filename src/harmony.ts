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

/** A triad: its root in semitones above the tonic, its third and fifth in semitones above the root, and which of the three is in the bass (0, `third` or `fifth`). */
export interface Chord {
    root: number;
    third: number;
    fifth: number;
    bass: number;
}

const numerals = ["i", "ii", "iii", "iv", "v", "vi", "vii"];

/**
 * The diatonic triad a roman numeral names in a mode: upper case for major, lower case for minor,
 * lower case with "°" (or "o") for diminished. Throws when the numeral's case says another quality
 * than the mode gives that degree, so a progression can't claim a chord its mode doesn't have; the
 * one exception is "V", the major dominant with the raised leading tone, as harmonic minor has it.
 * A figure after it inverts the chord: "6" puts the third in the bass, "64" the fifth.
 */
export function parseChord(numeral: string, mode: Mode): Chord
{
    const [, body, diminished, figure] = /^([ivIV]+)([°o]?)(6|64)?$/.exec(numeral) ?? [];
    const degree = numerals.indexOf((body ?? "").toLowerCase()) + 1;
    if (!body || degree === 0) {throw new Error(`bad chord "${numeral}"`);}
    const root = degreeOffset(mode, degree);
    const third = body === "V" ? 4 : degreeOffset(mode, degree + 2) - root;
    const fifth = degreeOffset(mode, degree + 4) - root;
    const chord = { root, third, fifth, bass: figure === "6" ? third : figure === "64" ? fifth : 0 };
    const upper = body === body.toUpperCase();
    const quality = chord.fifth === 6 ? "diminished" : chord.third === 4 ? "major" : "minor";
    const written = diminished ? "diminished" : upper ? "major" : "minor";
    if ((diminished && upper) || quality !== written) {throw new Error(`"${numeral}" is ${written}, but that degree of ${mode} is ${quality}`);}
    return chord;
}
