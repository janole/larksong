// One short score per machine voice (a kit counts as one), so each voice can be heard on its own,
// levelled and held to the render check apart from the tunes the machines play with them.

import type { Instrument, Score, Track, WrittenScore } from "../score.ts";
import { c64 } from "./c64.ts";
import { dx7 } from "./dx7.ts";
import { genesis } from "./genesis.ts";
import { juno, junoChorus } from "./juno.ts";
import trimData from "./trims.json" with { type: "json" };

// As `larksong.level()` measures them in the page, never set by hand.
const trims: Readonly<Partial<Record<string, number>>> = trimData;

// The same four bars in C major for every voice, by what the voice is for.
const lines = {
    chords: "[c4 e4 g4]:8 [a3 c4 e4]:8 | [f3 a3 c4]:8 [g3 b3 d4]:8 | [c4 e4 g4]:8 [e3 g3 c4]:8 | [f3 a3 c4]:4 [g3 b3 d4]:4 [c4 e4 g4]:8",
    held: "[c4 e4 g4]:16 | [a3 c4 e4]:16 | [f3 a3 c4]:16 | [g3 b3 d4]:16",
    lead: "e5:2 g5:2 a5:4 g5:2 e5:2 d5:4 | c5:2 d5:2 e5:2 g5:2 a5:6 _:2 | g5:2 e5:2 d5:2 c5:2 d5:4 e5:4 | d5:4 b4:4 c5:6 _:2",
    bells: "c6:8 g5:8 | a5:8 e5:8 | f5:8 c6:8 | b5:8 c6:8",
    bass: "c2:2 c3:2 c2:2 c3:2 a1:2 a2:2 a1:2 a2:2 | f1:2 f2:2 f1:2 f2:2 g1:2 g2:2 g1:2 g2:2 | c2:2 c3:2 c2:2 c3:2 e2:2 e3:2 e2:2 e3:2 | f1:2 f2:2 g1:2 g2:2 c2:4 _:4",
};
type Line = keyof typeof lines;

const sends: Readonly<Record<Line, Pick<Track, "role" | "room" | "echo" | "gate">>> = {
    chords: { role: "harmony", room: 0.25, gate: 0.95 },
    held: { role: "pad", room: 0.3, gate: 0.98 },
    lead: { role: "lead", room: 0.2, echo: 0.2 },
    bells: { role: "lead", room: 0.3, echo: 0.15 },
    bass: { role: "bass", room: 0.05, gate: 0.8 },
};

const kitBars = {
    kick: ["9.......9.6.....", "9.......9...9..."],
    snare: ["....9.......9...", "....9.......9..6"],
    hat: ["6.4.6.4.6.4.6.4."],
};

function audition(id: string, name: string, tracks: readonly Track[]): WrittenScore
{
    return {
        id,
        name,
        style: "machine voice",
        key: "C major",
        tempo: 100,
        meter: "4/4",
        blurb: `${name}, on its own: a voice the machines play tunes with.`,
        bars: 4,
        stepsPerBar: 16,
        stepSeconds: 0.15,
        roomSeconds: 1.6,
        echo: { steps: 3, feedback: 0.25 },
        tracks,
    };
}

const voice = (id: string, name: string, instrument: Instrument, line: Line, extra: Partial<Track> = {}): WrittenScore =>
    audition(id, name, [{ name, instrument, line: lines[line], ...sends[line], ...extra }]);

const kit = (id: string, name: string, drums: Readonly<Record<keyof typeof kitBars, Instrument>>): WrittenScore =>
    audition(id, name, [
        { name: "kick", role: "kick", instrument: drums.kick, drum: kitBars.kick, room: 0.05 },
        { name: "snare", role: "snare", instrument: drums.snare, drum: kitBars.snare, room: 0.15, pan: -0.1 },
        { name: "hat", role: "hat", instrument: drums.hat, drum: kitBars.hat, room: 0.05, pan: 0.25 },
    ]);

const written: readonly WrittenScore[] = [
    voice("dx7-lead", "DX7 · Lead", dx7.lead, "lead"),
    voice("dx7-epiano", "DX7 · E-piano", dx7.epiano, "chords"),
    voice("dx7-bells", "DX7 · Bells", dx7.bells, "bells"),
    voice("dx7-brass", "DX7 · Brass", dx7.brass, "chords"),
    voice("dx7-bass", "DX7 · Bass", dx7.bass, "bass"),
    voice("juno-lead", "Juno-106 · Lead", juno.lead, "lead", { chorus: junoChorus.one }),
    voice("juno-pad", "Juno-106 · Pad", juno.pad, "held", { chorus: junoChorus.two }),
    voice("juno-strings", "Juno-106 · Strings", juno.strings, "held", { chorus: junoChorus.one }),
    voice("juno-bass", "Juno-106 · Bass", juno.bass, "bass"),
    voice("juno-brass", "Juno-106 · Brass", juno.brass, "chords", { chorus: junoChorus.one }),
    voice("genesis-bass", "Genesis · Bass", genesis.bass, "bass"),
    voice("genesis-lead", "Genesis · Lead", genesis.lead, "lead"),
    voice("genesis-piano", "Genesis · Piano", genesis.piano, "chords"),
    kit("genesis-drums", "Genesis · Drums", genesis),
    voice("c64-lead", "C64 · Lead", c64.lead, "lead"),
    voice("c64-bass", "C64 · Bass", c64.bass, "bass"),
    voice("c64-arp", "C64 · Arpeggio", c64.arp, "chords"),
    voice("c64-bell", "C64 · Ring bell", c64.bell, "bells"),
    voice("c64-sync", "C64 · Sync lead", c64.sync, "lead"),
    kit("c64-drums", "C64 · Drums", c64),
];

/** One audition per machine voice, each at its measured trim (1 until levelled). */
export const auditions: readonly Score[] = written.map(score => ({ ...score, trim: trims[score.id] ?? 1 }));

/** The ids in `src/machines/trims.json`, for the data check. */
export const auditionTrimIds: readonly string[] = Object.keys(trims);
