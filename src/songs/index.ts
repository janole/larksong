// The song blocks: song styles, forms and hooks. The three synth-pop styles (each in a file of its
// own, with its forms and its reference song), and a test style with one written test form (a few
// bars per section, so the song compiler, its link, the console and the levelling have a song to
// work on) and two forms whose melody song generator 1 rolls. The test style arranges its sections
// by energy, so the test song plays each differently.

import { eighties, gatedTomFill, linnDrum, tomGatedSend } from "../eighties.ts";
import type { RhythmCells } from "../melody.ts";
import type { SongArrangement, SongBlocks, SongForm, SongRecipe, SongStyle } from "../song.ts";
import { aorForms, aorReference, aorShuffle } from "./aor-shuffle.ts";
import { hooks } from "./hooks.ts";
import { nightDrive, nightDriveForms, nightDriveReference } from "./night-drive.ts";
import { thrillerForms, thrillerReference, tvThriller } from "./tv-thriller.ts";

/** The test style's rhythm cells: talky runs with repeated notes and breaths for the verse, held notes for the chorus. */
const testPopCells: RhythmCells = {
    sparse: ["6 10", "8 8", "6 6 4", "4 12", "12 4", "4 4 8", "6 2 8", "8 4 4"],
    medium: ["6 6 4", "4 2 2 8", "3 3 2 8", "6 2 4 4", "2 4 2 8", "4 4 6 2", "-2 2 4 8", "4 =4 4 4"],
    busy: ["2 2 =2 2 4 4", "-2 2 2 2 4 4", "2 2 2 2 2 2 4", "3 3 2 2 2 4", "2 =2 2 2 4 -4", "-2 2 =2 2 2 2 4", "4 2 2 2 2 4", "2 2 4 2 2 4"],
};

const silent = ".".repeat(16);

/** The test style's arrangement: the intro the pad alone, the verse a sparse bass, kick and snare, the pre-chorus adding hats, octave bass and four on the floor with the pad opening, the chorus brass stabs answering the lead and a crash, the last chorus sixteenth hats; fills turn between a snare run and the gated toms; the song ends on a held chord. */
const testPopArrangement: SongArrangement = {
    enters: { bass: 2, kick: 2, snare: 2, hat: 3, stabs: 4 },
    energies: {
        3: {
            bass: { patterns: ["B:2 B':2 B:2 B':2 B:2 B':2 B:2 A:2", "B:2 B':2 B:2 B':2 B:2 B':2 B:2 B:2", "B:16"], split: ["B:2 B':2 B:2 B':2 B:2 B':2 B:2 B':2", "B:8 B:8"] },
            kick: { drum: ["9...9...9...9..."] },
        },
        5: { hat: { drum: ["7575757575757575"] } },
    },
    fills: [
        { kick: "9.......9.......", snare: "....9.....9.7899", hat: "7.5.7.5.7.5....." },
        { kick: gatedTomFill.kick ?? silent, snare: "....9...........", hat: silent, highTom: gatedTomFill.highTom ?? silent, midTom: gatedTomFill.midTom ?? silent, lowTom: gatedTomFill.lowTom ?? silent },
    ],
    crash: "crash",
    answers: ["stabs"],
    lanes: [{ track: "pad", param: "cutoff", values: [-1.2, -1, -1, 0, 0] }],
    ending: "hold",
};

/** A test style from the 1980s voices: a soft square lead over a voice-led dark pad, a pulsing bass, brass stabs and LinnDrum kick, snare, hats, toms for the fills and a crash, with a half-time feel for the chorus, arranged by energy. */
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
    forms: ["test-song", "test-roll", "test-roll-minor"],
    tracks: [
        { name: "pad", role: "pad", instrument: eighties.darkPad.instrument, plate: 0.25, pan: -0.15, gate: 1, register: [48, 67], voicing: "close", patterns: ["V:16"], split: ["V:8 V:8"] },
        { name: "bass", role: "bass", instrument: eighties.pulseBass.instrument, gate: 0.8, register: [28, 52], patterns: ["B:6 B:6 A:4", "B:16"], split: ["B:6 B:2 B:6 A:2", "B:8 B:8"] },
        { name: "stabs", role: "harmony", instrument: eighties.stabs.instrument, plate: 0.2, pan: 0.2, gate: 0.6, register: [55, 79], voicing: "close", patterns: ["_:8 _:4 V:2 V:2", "_:16"], split: ["_:8 _:4 V:2 V:2", "_:16"] },
        { name: "kick", role: "kick", instrument: linnDrum.kick.instrument, drum: ["9.......9......."] },
        { name: "snare", role: "snare", instrument: linnDrum.snare.instrument, room: 0.25, pan: 0.05, drum: ["....9.......9..."] },
        { name: "hat", role: "hat", instrument: linnDrum.closedHat.instrument, pan: 0.25, drum: ["7.5.7.5.7.5.7.5."] },
        { name: "highTom", role: "perc", instrument: linnDrum.highTom.instrument, pan: 0.4, gated: tomGatedSend, drum: [silent] },
        { name: "midTom", role: "perc", instrument: linnDrum.midTom.instrument, gated: tomGatedSend, drum: [silent] },
        { name: "lowTom", role: "perc", instrument: linnDrum.lowTom.instrument, pan: -0.4, gated: tomGatedSend, drum: [silent] },
        { name: "crash", role: "hat", instrument: linnDrum.crash.instrument, room: 0.2, pan: -0.2, drum: [silent] },
    ],
    arrangement: testPopArrangement,
    feels: {
        half: {
            bass: { patterns: ["B:4 B':4 B:4 A:4", "B:16"], split: ["B:4 B':4 B:4 A:4", "B:8 B:8"] },
            kick: { drum: ["9.....9.9......."] },
            snare: { drum: ["........9......."] },
        },
    },
};

/** The test song: every section a few bars long, a half-time chorus that breathes for the stabs to answer, and the last chorus a whole step up. */
const testSong: SongForm = {
    id: "test-song",
    name: "Test song",
    mode: "major",
    meter: "4/4",
    sections: [
        { name: "intro", chords: "Iadd9 IV/V", melody: "_:16 | _:8 5,:4 7,:4", energy: 1 },
        { name: "verse", chords: "I vi IV V", melody: "1:4 1:2 2:2 3:4 1:4 | 6,:4 1:4 3:4 1:4 | 4:4 3:2 2:2 1:4 6,:4 | 7,:4 2:4 5:8", energy: 2 },
        { name: "pre", chords: "ii7 V7sus4", melody: "4:4 4:4 6:4 4:4 | 5:4 4:4 5:8", energy: 3 },
        { name: "chorus", chords: "I V vi IV", melody: "5:6 3:2 1:4 _:4 | 5:6 4:2 2:4 _:4 | 3:6 1:2 6,:4 _:4 | 4:6 3:2 2:8", energy: 4, feel: "half" },
        { name: "chorus", chords: "I V vi IV", melody: "5:6 3:2 1:4 _:4 | 5:6 4:2 2:4 _:4 | 3:6 1:2 6,:4 _:4 | 4:6 3:2 2:8", energy: 5, key: 2, feel: "half" },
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
export const songBlocks: SongBlocks = {
    styles: [aorShuffle, nightDrive, tvThriller, testPop],
    forms: [...aorForms, ...nightDriveForms, ...thrillerForms, testSong, testRoll, testRollMinor],
    hooks,
};

/** The song styles the workshop offers and rolls: the synth-pop ones (a test style's link still opens there). */
export const workshopSongStyles: readonly string[] = [aorShuffle.id, nightDrive.id, tvThriller.id];

/** Each synth-pop style's reference song, the first songs to hear: a written form and progressions, the melody from a seed. */
export const referenceSongs: readonly SongRecipe[] = [aorReference, nightDriveReference, thrillerReference];

/** The test song's recipe, in C major. */
export const testSongRecipe: SongRecipe = { style: "test-pop", form: "test-song", key: { tonic: "c", mode: "major" }, tempo: 112 };

/** A rolled test song's recipe, in C major from seed 1. */
export const testRollRecipe: SongRecipe = { style: "test-pop", form: "test-roll", key: { tonic: "c", mode: "major" }, tempo: 112, seed: 1 };
