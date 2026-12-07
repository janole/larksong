// The song blocks: song styles, forms and hooks. For now one test style, one written test form (a
// few bars per section, so the song compiler, its link, the console and the levelling have a song
// to work on) and two forms whose melody song generator 1 rolls. The synth-pop styles and their
// reference songs come later.

import { eighties, linnDrum } from "../eighties.ts";
import type { RhythmCells } from "../melody.ts";
import type { SongBlocks, SongForm, SongRecipe, SongStyle } from "../song.ts";
import { hooks } from "./hooks.ts";

/** The test style's rhythm cells: talky runs with repeated notes and breaths for the verse, held notes for the chorus. */
const testPopCells: RhythmCells = {
    sparse: ["6 10", "8 8", "6 6 4", "4 12", "12 4", "4 4 8", "6 2 8", "8 4 4"],
    medium: ["6 6 4", "4 2 2 8", "3 3 2 8", "6 2 4 4", "2 4 2 8", "4 4 6 2", "-2 2 4 8", "4 =4 4 4"],
    busy: ["2 2 =2 2 4 4", "-2 2 2 2 4 4", "2 2 2 2 2 2 4", "3 3 2 2 2 4", "2 =2 2 2 4 -4", "-2 2 =2 2 2 2 4", "4 2 2 2 2 4", "2 2 4 2 2 4"],
};

/** A test style from the 1980s voices: a soft square lead over a voice-led dark pad, a pulsing bass and LinnDrum kick, snare and hats, with a half-time feel for the chorus. */
const testPop: SongStyle = {
    id: "test-pop",
    name: "test pop",
    meter: "4/4",
    tempo: [96, 124],
    roomSeconds: 1.6,
    echo: { steps: 3, feedback: 0.25 },
    lead: { name: "lead", role: "lead", instrument: eighties.squareLead.instrument, room: 0.2, echo: 0.15, plate: 0.15, range: eighties.squareLead.range },
    cells: testPopCells,
    tensions: true,
    bends: true,
    tracks: [
        { name: "pad", role: "pad", instrument: eighties.darkPad.instrument, plate: 0.25, pan: -0.15, gate: 1, register: [48, 67], voicing: "close", patterns: ["V:16"], split: ["V:8 V:8"] },
        { name: "bass", role: "bass", instrument: eighties.pulseBass.instrument, gate: 0.8, register: [28, 52], patterns: ["B:2 B':2 B:2 B':2 B:2 B':2 B:2 B':2", "B:16"], split: ["B:2 B':2 B:2 B':2 B:2 B':2 B:2 B':2", "B:8 B:8"] },
        { name: "kick", role: "kick", instrument: linnDrum.kick.instrument, drum: ["9...9...9...9..."] },
        { name: "snare", role: "snare", instrument: linnDrum.snare.instrument, room: 0.25, pan: 0.05, drum: ["....9.......9..."] },
        { name: "hat", role: "hat", instrument: linnDrum.closedHat.instrument, pan: 0.25, drum: ["7.5.7.5.7.5.7.5."] },
    ],
    feels: {
        half: {
            bass: { patterns: ["B:4 B':4 B:4 B':4", "B:16"], split: ["B:4 B':4 B:4 B':4", "B:8 B:8"] },
            kick: { drum: ["9.....9.9......."] },
            snare: { drum: ["........9......."] },
        },
    },
};

/** The test song: every section a few bars long, a half-time chorus and the last chorus a whole step up. */
const testSong: SongForm = {
    id: "test-song",
    name: "Test song",
    mode: "major",
    meter: "4/4",
    sections: [
        { name: "intro", chords: "Iadd9 IV/V", melody: "_:16 | _:8 5,:4 7,:4", energy: 1 },
        { name: "verse", chords: "I vi IV V", melody: "1:4 1:2 2:2 3:4 1:4 | 6,:4 1:4 3:4 1:4 | 4:4 3:2 2:2 1:4 6,:4 | 7,:4 2:4 5:8", energy: 2 },
        { name: "pre", chords: "ii7 V7sus4", melody: "4:4 4:4 6:4 4:4 | 5:4 4:4 5:8", energy: 3 },
        { name: "chorus", chords: "I V vi IV", melody: "5:6 3:2 1:8 | 5:6 4:2 2:8 | 3:6 1:2 6,:8 | 4:6 3:2 2:8", energy: 4, feel: "half" },
        { name: "chorus", chords: "I V vi IV", melody: "5:6 3:2 1:8 | 5:6 4:2 2:8 | 3:6 1:2 6,:8 | 4:6 3:2 2:8", energy: 5, key: 2, feel: "half" },
        { name: "outro", chords: "IVmaj7 I", melody: "3:8 2:8 | 1:16", energy: 2 },
    ],
};

/** A test form for a rolled melody in major: two verses over the same chords, eight-bar choruses, a solo and the last chorus a whole step up. */
const testRoll: SongForm = {
    id: "test-roll",
    name: "Rolled test song",
    mode: "major",
    meter: "4/4",
    sections: [
        { name: "intro", chords: "Iadd9 IV/V", energy: 1 },
        { name: "verse", chords: "I vi IV V I vi IV V", energy: 2 },
        { name: "pre", chords: "ii7 IV V7sus4 V", energy: 3 },
        { name: "chorus", chords: "I Vsus4 vi IV I V IV I", energy: 4 },
        { name: "verse", chords: "I vi IV V I vi IV V", energy: 2 },
        { name: "pre", chords: "ii7 IV V7sus4 V", energy: 3 },
        { name: "chorus", chords: "I Vsus4 vi IV I V IV I", energy: 4, feel: "half" },
        { name: "solo", chords: "vi IV I V", energy: 3 },
        { name: "chorus", chords: "I Vsus4 vi IV I V IV I", energy: 5, key: 2, feel: "half" },
        { name: "outro", chords: "IVmaj7 I", energy: 2 },
    ],
};

/** A test form for a rolled melody in minor: four-bar choruses (so one-bar hooks), a raised seventh over V, a bridge with a two-chord bar, and the last chorus a whole step up. */
const testRollMinor: SongForm = {
    id: "test-roll-minor",
    name: "Rolled test song in minor",
    mode: "minor",
    meter: "4/4",
    sections: [
        { name: "intro", chords: "i VI", energy: 1 },
        { name: "verse", chords: "i VII VI V", energy: 2 },
        { name: "pre", chords: "iv7 VII", energy: 3 },
        { name: "chorus", chords: "i VI III VII", energy: 4 },
        { name: "verse", chords: "i VII VI V", energy: 2 },
        { name: "pre", chords: "iv7 VII", energy: 3 },
        { name: "chorus", chords: "i VI III VII", energy: 4 },
        { name: "bridge", chords: "VI-VII i iv V", energy: 3 },
        { name: "chorus", chords: "i VI III VII", energy: 5, key: 2 },
        { name: "outro", chords: "iv i", energy: 2 },
    ],
};

/** The song blocks. */
export const songBlocks: SongBlocks = { styles: [testPop], forms: [testSong, testRoll, testRollMinor], hooks };

/** The test song's recipe, in C major. */
export const testSongRecipe: SongRecipe = { style: "test-pop", form: "test-song", key: { tonic: "c", mode: "major" }, tempo: 112 };

/** A rolled test song's recipe, in C major from seed 1. */
export const testRollRecipe: SongRecipe = { style: "test-pop", form: "test-roll", key: { tonic: "c", mode: "major" }, tempo: 112, seed: 1 };
