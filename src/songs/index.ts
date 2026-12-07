// The song blocks: song styles and written forms. For now one test style
// and one test form, a few bars per section, so the song compiler, its link, the console and the
// levelling have a song to work on. The synth-pop styles and their reference songs come later.

import { eighties, linnDrum } from "../eighties.ts";
import type { SongBlocks, SongForm, SongRecipe, SongStyle } from "../song.ts";

/** A test style from the 1980s voices: a soft square lead over a voice-led dark pad, a pulsing bass and LinnDrum kick, snare and hats, with a half-time feel for the chorus. */
const testPop: SongStyle = {
    id: "test-pop",
    name: "test pop",
    meter: "4/4",
    tempo: [96, 124],
    roomSeconds: 1.6,
    echo: { steps: 3, feedback: 0.25 },
    lead: { name: "lead", role: "lead", instrument: eighties.squareLead.instrument, room: 0.2, echo: 0.15, plate: 0.15, range: eighties.squareLead.range },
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

/** The song blocks. */
export const songBlocks: SongBlocks = { styles: [testPop], forms: [testSong] };

/** The test song's recipe, in C major. */
export const testSongRecipe: SongRecipe = { style: "test-pop", form: "test-song", key: { tonic: "c", mode: "major" }, tempo: 112 };
