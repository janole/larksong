// One short score per machine voice and per 1980s voice (a kit counts as one), so each voice can be
// heard on its own, levelled and held to the render check apart from the tunes played with it.

import type { EightiesVoice, Kit, KitPiece } from "../eighties.ts";
import { cr78, eighties, gatedTomFill, linnDrum, tomGatedSend } from "../eighties.ts";
import type { ModelledVoice } from "../modelled.ts";
import { modelled } from "../modelled.ts";
import { sampled } from "../sampled.ts";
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
    stabs: "_:2 [e4 g4 c5]:2! _:2 [e4 g4 c5]:1? _:5 [d4 f4 a4]:2! _:2 | _:2 [f4 a4 c5]:2! _:2 [f4 a4 c5]:1? _:5 [e4 a4 c5]:2! _:2 | _:2 [e4 a4 c5]:2! _:2 [e4 a4 c5]:1? _:5 [d4 g4 b4]:2! _:2 | [d4 g4 b4]:2! _:2 [d4 f4 g4]:2! _:2 [e4 g4 c5]:8",
    bend: "e5:4/2! g5:2 a5:10~* | g5:2 a5:2~ c6:6/1* a5:2 g5:4-2 | e5:2 g5:2 a5:2~ g5:2~ e5:4 d5:4* | c5:2 d5:2~ e5:8/2* _:4",
    slap: "c2:2! _:1 c3:1? c2:2 c3:2! a1:2 a2:1? a1:1 _:2 a2:2 | f1:2! _:1 f2:1? f1:2 f2:2! g1:2 g2:1? g1:1 _:2 g2:2 | c2:2! _:1 c3:1? c2:2 c3:2! e2:2 e3:1? e2:1 _:2 e3:2 | f1:2! f2:1? f1:1 g1:2! g2:1? g1:1 c2:4! _:4",
    mallet: "c5:1! g5:1 e5:1? g5:1 c5:1! g5:1 e5:1? g5:1 c5:1! g5:1 e5:1? g5:1 c5:1! g5:1 e5:1? g5:1 | c5:1! a5:1 f5:1? a5:1 c5:1! a5:1 f5:1? a5:1 c5:1! a5:1 f5:1? a5:1 c5:1! a5:1 f5:1? a5:1 | c5:1! a5:1 e5:1? a5:1 c5:1! a5:1 e5:1? a5:1 c5:1! a5:1 e5:1? a5:1 c5:1! a5:1 e5:1? a5:1 | b4:1! g5:1 d5:1? g5:1 b4:1! g5:1 d5:1? g5:1 c5:1! g5:1 e5:1? g5:1 c5:4",
};
type Line = keyof typeof lines;

const sends: Readonly<Record<Line, Pick<Track, "role" | "room" | "echo" | "gate">>> = {
    chords: { role: "harmony", room: 0.25, gate: 0.95 },
    held: { role: "pad", room: 0.3, gate: 0.98 },
    lead: { role: "lead", room: 0.2, echo: 0.2 },
    bells: { role: "lead", room: 0.3, echo: 0.15 },
    bass: { role: "bass", room: 0.05, gate: 0.8 },
    stabs: { role: "harmony", room: 0.2, gate: 0.9 },
    bend: { role: "lead", room: 0.2, echo: 0.25 },
    slap: { role: "bass", room: 0.05, gate: 0.9 },
    mallet: { role: "arp", room: 0.25, echo: 0.15 },
};

const kitBars = {
    kick: ["9.......9.6.....", "9.......9...9..."],
    snare: ["....9.......9...", "....9.......9..6"],
    hat: ["6.4.6.4.6.4.6.4."],
};

// What an audition's voice is: its style on the library page and the end of its blurb.
const voiceKinds = {
    machine: { style: "machine voice", blurb: "a voice the machines play tunes with" },
    eighties: { style: "1980s voice", blurb: "a 1980s voice for the song styles" },
    modelled: { style: "modelled voice", blurb: "a modelled acoustic voice, made with no recordings" },
    sampled: { style: "sampled voice", blurb: "a recorded acoustic voice from the optional sample pack, played on its modelled voice when the pack is missing" },
};

function audition(id: string, name: string, tracks: readonly Track[], kind: keyof typeof voiceKinds = "machine"): WrittenScore
{
    return {
        id,
        name,
        style: voiceKinds[kind].style,
        key: "C major",
        tempo: 100,
        meter: "4/4",
        blurb: `${name}, on its own: ${voiceKinds[kind].blurb}.`,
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

// A 1980s voice on the line it is made for, on its own role, with the chorus and glide it wants.
const eightiesVoice = (id: string, entry: EightiesVoice, line: Line): WrittenScore =>
    audition(id, entry.name, [{
        name: entry.name,
        instrument: entry.instrument,
        line: lines[line],
        ...sends[line],
        role: entry.role,
        ...entry.chorus ? { chorus: entry.chorus } : {},
        ...entry.glide === undefined ? {} : { glide: entry.glide },
    }], "eighties");

// A modelled or sampled voice on a line in its range, on its own role.
const acousticVoice = (id: string, entry: ModelledVoice, line: Line, kind: "modelled" | "sampled"): WrittenScore =>
    audition(id, entry.name, [{ name: entry.name, instrument: entry.instrument, line: lines[line], ...sends[line], role: entry.role }], kind);

// Three bars of a groove per drum machine and the gated tom fill in the fourth.
const grooves: Readonly<Record<"linn" | "cr78", Readonly<Partial<Record<KitPiece, string>>>>> = {
    linn: {
        kick: "9.....7.9.......",
        crash: "9...............",
        snare: "....9.......9...",
        clap: "............6...",
        closedHat: "7575757575757575",
        openHat: "..............6.",
        cowbell: "......5.......5.",
        rimshot: "..........5.....",
        shaker: "4.4.4.4.4.4.4.4.",
    },
    cr78: {
        kick: "9.......7.9.....",
        crash: "9...............",
        snare: "........9.......",
        clap: "............6...",
        closedHat: "6.4.6.4.6.4.6.4.",
        openHat: "......5.........",
        cowbell: "..............5.",
        rimshot: "...5........5...",
        shaker: ".3.3.3.3.3.3.3.3",
        highTom: "..........6.....",
        lowTom: ".............6..",
    },
};

const pieces: readonly KitPiece[] = ["kick", "snare", "clap", "closedHat", "openHat", "lowTom", "midTom", "highTom", "cowbell", "rimshot", "shaker", "crash"];
const silent = ".".repeat(16);
const panned: Readonly<Partial<Record<KitPiece, number>>> = { snare: -0.1, clap: -0.15, closedHat: 0.25, openHat: 0.25, lowTom: -0.4, midTom: 0, highTom: 0.4, cowbell: 0.3, rimshot: -0.2, shaker: -0.3, crash: -0.2 };

// A drum machine with every piece on its own track: the groove three times, then the fill, the toms sent to the gated reverb.
const drumMachine = (id: string, name: string, drums: Kit, groove: Readonly<Partial<Record<KitPiece, string>>>): WrittenScore =>
    audition(id, name, pieces.map(piece =>
    {
        const bar = groove[piece] ?? silent;
        const tomPiece = piece === "lowTom" || piece === "midTom" || piece === "highTom";
        return {
            name: piece,
            role: drums[piece].role,
            instrument: drums[piece].instrument,
            drum: [bar, bar, bar, gatedTomFill[piece] ?? silent],
            room: piece === "kick" ? 0.05 : 0.12,
            ...panned[piece] === undefined ? {} : { pan: panned[piece] },
            ...tomPiece ? { gated: tomGatedSend } : {},
        };
    }), "eighties");

/** The audition id of each 1980s voice and drum machine. */
export const eightiesAuditions = {
    brass: "eighties-brass",
    stabs: "eighties-stabs",
    darkPad: "eighties-dark-pad",
    strings: "eighties-strings",
    epiano: "eighties-epiano",
    mallet: "eighties-mallet",
    synthPiano: "eighties-synth-piano",
    pulseBass: "eighties-pulse-bass",
    slapBass: "eighties-slap-bass",
    bendLead: "eighties-bend-lead",
    squareLead: "eighties-square-lead",
    linnDrum: "linn-drums",
    cr78: "cr78-drums",
} as const satisfies Readonly<Record<keyof typeof eighties | "linnDrum" | "cr78", string>>;

/** The audition id of each modelled voice, and the line it plays there. */
export const modelledAuditions = {
    harp: { id: "modelled-harp", line: "mallet" },
    nylon: { id: "modelled-nylon", line: "chords" },
    steel: { id: "modelled-steel", line: "chords" },
    koto: { id: "modelled-koto", line: "lead" },
    harpsichord: { id: "modelled-harpsichord", line: "chords" },
    upright: { id: "modelled-upright", line: "bass" },
    marimba: { id: "modelled-marimba", line: "mallet" },
    vibraphone: { id: "modelled-vibraphone", line: "lead" },
    kalimba: { id: "modelled-kalimba", line: "mallet" },
    glockenspiel: { id: "modelled-glockenspiel", line: "bells" },
    tubularBells: { id: "modelled-tubular-bells", line: "bells" },
    musicBox: { id: "modelled-music-box", line: "lead" },
    piano: { id: "modelled-piano", line: "chords" },
    choirAh: { id: "modelled-choir-ah", line: "held" },
    choirOh: { id: "modelled-choir-oh", line: "held" },
    choirOo: { id: "modelled-choir-oo", line: "held" },
    breathyFlute: { id: "modelled-breathy-flute", line: "lead" },
} as const satisfies Readonly<Record<keyof typeof modelled, { id: string; line: Line }>>;

/** The audition id of each sampled voice, and the line it plays there: the same as its modelled voice's, to hear them side by side. */
export const sampledAuditions = {
    piano: { id: "sampled-piano", line: "chords" },
    harp: { id: "sampled-harp", line: "mallet" },
    marimba: { id: "sampled-marimba", line: "mallet" },
    vibraphone: { id: "sampled-vibraphone", line: "lead" },
    kalimba: { id: "sampled-kalimba", line: "mallet" },
} as const satisfies Readonly<Record<keyof typeof sampled, { id: string; line: Line }>>;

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
    eightiesVoice(eightiesAuditions.brass, eighties.brass, "chords"),
    eightiesVoice(eightiesAuditions.stabs, eighties.stabs, "stabs"),
    eightiesVoice(eightiesAuditions.darkPad, eighties.darkPad, "held"),
    eightiesVoice(eightiesAuditions.strings, eighties.strings, "held"),
    eightiesVoice(eightiesAuditions.epiano, eighties.epiano, "chords"),
    eightiesVoice(eightiesAuditions.mallet, eighties.mallet, "mallet"),
    eightiesVoice(eightiesAuditions.synthPiano, eighties.synthPiano, "chords"),
    eightiesVoice(eightiesAuditions.pulseBass, eighties.pulseBass, "bass"),
    eightiesVoice(eightiesAuditions.slapBass, eighties.slapBass, "slap"),
    eightiesVoice(eightiesAuditions.bendLead, eighties.bendLead, "bend"),
    eightiesVoice(eightiesAuditions.squareLead, eighties.squareLead, "lead"),
    drumMachine(eightiesAuditions.linnDrum, "LinnDrum-style kit", linnDrum, grooves.linn),
    drumMachine(eightiesAuditions.cr78, "CR-78-style kit", cr78, grooves.cr78),
    ...(Object.keys(modelled) as (keyof typeof modelled)[]).map(key => acousticVoice(modelledAuditions[key].id, modelled[key], modelledAuditions[key].line, "modelled")),
    ...(Object.keys(sampled) as (keyof typeof sampled)[]).map(key => acousticVoice(sampledAuditions[key].id, sampled[key], sampledAuditions[key].line, "sampled")),
];

/** One audition per machine voice, each at its measured trim (1 until levelled). */
export const auditions: readonly Score[] = written.map(score => ({ ...score, trim: trims[score.id] ?? 1 }));

/** The ids in `src/machines/trims.json`, for the data check. */
export const auditionTrimIds: readonly string[] = Object.keys(trims);
