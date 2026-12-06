import type { RhythmCells } from "../melody.ts";

// Each style's rhythm cells for generated melodies, eight per density, written for its character.
// A cell is a bar of note lengths in sixteenths: "-2" is a rest, "=2" repeats the note before.
// Phrase closes and the tune's ending are the generator's, by meter.

/** Chiptune, 4/4: running sixteenths, off-beat pushes, repeated notes. */
export const chiptuneCells: RhythmCells = {
    sparse: ["4 4 8", "6 2 8", "8 4 4", "4 8 4", "6 6 4", "2 6 8", "8 6 2", "4 -2 2 8"],
    medium: ["4 4 4 4", "2 2 4 4 4", "3 3 2 4 4", "2 4 2 4 4", "4 =4 2 2 4", "6 2 4 2 2", "4 2 2 2 2 4", "2 2 =2 2 8"],
    busy: ["2 2 2 2 2 2 2 2", "1 1 2 2 2 4 4", "2 1 1 2 2 2 2 4", "2 2 =2 2 2 2 4", "3 1 2 2 3 1 4", "1 1 1 1 2 2 4 4", "2 -1 1 2 2 4 4", "2 2 4 1 1 2 4"],
};

/** Medieval folk, 6/8: the jig's running eighths, its long-short lilt and dotted figures. */
export const folkCells: RhythmCells = {
    sparse: ["6 6", "4 2 6", "6 4 2", "2 4 6", "4 8", "8 4", "6 2 4", "3 1 2 6"],
    medium: ["4 2 4 2", "2 2 2 6", "6 2 2 2", "4 2 2 2 2", "2 2 2 4 2", "4 2 =4 2", "3 1 2 4 2", "2 4 2 4"],
    busy: ["2 2 2 2 2 2", "2 2 =2 2 2 2", "1 1 2 2 2 2 2", "3 1 2 3 1 2", "2 1 1 2 2 2 2", "2 2 2 2 1 1 2", "2 2 2 1 1 2 2", "2 2 2 2 4"],
};

/** Music-box waltz, 3/4: the lilt of a long first beat, the odd hemiola and a held bar. */
export const waltzCells: RhythmCells = {
    sparse: ["8 4", "4 8", "12", "6 2 4", "6 6", "10 2", "8 2 2", "4 6 2"],
    medium: ["4 4 4", "4 2 2 4", "4 4 2 2", "2 2 4 4", "4 =4 4", "6 2 2 2", "3 1 4 4", "4 2 4 2"],
    busy: ["2 2 2 2 4", "4 2 2 2 2", "2 2 2 2 2 2", "3 1 2 2 4", "2 2 4 2 2", "1 1 2 4 4", "2 1 1 2 2 4", "2 2 =2 2 4"],
};

/** 16-bit town, 4/4: dotted quarters and eighths, a march-like step. */
export const townCells: RhythmCells = {
    sparse: ["8 8", "4 4 8", "6 2 8", "12 4", "8 4 4", "4 12", "6 10", "8 6 2"],
    medium: ["6 2 4 4", "4 2 2 8", "4 4 6 2", "6 2 6 2", "2 2 4 8", "4 4 4 4", "4 2 2 4 4", "8 2 2 4"],
    busy: ["6 2 2 2 4", "2 2 2 2 4 4", "4 2 2 2 2 4", "3 1 3 1 4 4", "6 2 2 2 2 2", "2 2 4 2 2 4", "3 1 2 2 6 2", "4 =2 2 2 2 4"],
};

/** Ambient, 4/4: long tones, held bars, room between the notes. */
export const ambientCells: RhythmCells = {
    sparse: ["16", "12 4", "8 8", "4 12", "8 -4 4", "10 6", "6 10", "12 -2 2"],
    medium: ["8 4 4", "4 4 8", "8 6 2", "6 2 8", "4 8 4", "8 -2 2 4", "12 2 2", "4 -4 8"],
    busy: ["4 4 4 4", "2 2 4 8", "8 2 2 4", "4 2 2 8", "6 2 4 4", "4 4 2 2 4", "2 2 4 4 4", "8 2 2 2 2"],
};

/** Cosy guitar, 4/4 and swung: laid back, coming in after the beat and pushing across it. */
export const cosyCells: RhythmCells = {
    sparse: ["4 4 8", "2 6 8", "6 2 8", "-2 6 8", "8 2 6", "4 8 4", "6 10", "-4 4 8"],
    medium: ["4 2 2 8", "2 4 2 8", "-2 2 4 4 4", "4 2 4 2 4", "6 2 4 4", "2 2 4 2 6", "4 =2 2 8", "-2 2 2 2 8"],
    busy: ["2 2 2 2 4 4", "2 4 2 2 2 4", "-2 2 2 2 2 2 4", "4 2 2 2 4 2", "2 2 2 4 2 4", "2 2 =2 2 4 4", "3 1 2 2 4 4", "2 4 2 4 2 2"],
};
