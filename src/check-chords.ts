// The chord checks: every chord symbol the progression notation knows parses to the tones it
// names, voice leading keeps every voice within a fifth over many random progressions, a key change
// moves the chords, and every loop compiles to the same events as before the richer chords came.

import { blocks, references } from "./blocks/index.ts";
import { guideMelody, keyVariants, pairings } from "./check.ts";
import type { Mode } from "./harmony.ts";
import { chordMembers, meters, parseChord } from "./harmony.ts";
import { library } from "./library/index.ts";
import { densities } from "./melody.ts";
import { compileScore } from "./notation.ts";
import { sequence } from "./random.ts";
import type { Progression, Recipe } from "./recipe.ts";
import { compile, currentGenerator, progressionBars } from "./recipe.ts";
import type { Score } from "./score.ts";
import type { Voicing } from "./voicing.ts";
import { leadVoices, voiceMoves } from "./voicing.ts";

// FNV-1a over a running state, as 8 hex digits.
function fold(value: number, text: string): number
{
    let state = value;
    for (const char of text) {state = Math.imul(state ^ char.charCodeAt(0), 0x01_00_01_93) >>> 0;}
    return state;
}

/** A hash of the events of every library tune, every reference recipe in its three keys and every pairing with a stand-in melody and with a seeded one by the current generator: the loops' notes in one value. */
export function loopFingerprint(): string
{
    let state = 0x81_1C_9D_C5;
    const add = (events: unknown): void => { state = fold(state, JSON.stringify(events)); };
    for (const tune of library) {add(compileScore(tune).events);}
    for (const { recipe } of references) {for (const variant of keyVariants(recipe)) {add(compileScore(compile(variant, blocks)).events);}}
    for (const [index, pairing] of pairings().entries())
    {
        const style = blocks.styles.find(entry => entry.id === pairing.style);
        const progression = blocks.progressions.find(entry => entry.id === pairing.progression);
        const tempo = references.find(entry => entry.recipe.style === pairing.style)?.recipe.tempo;
        if (!style || !progression || tempo === undefined) {continue;}
        const key = { tonic: pairing.tonic, mode: progression.mode };
        const guided: Recipe = { style: style.id, progression: progression.id, key, tempo, melody: { written: "guide" } };
        add(compileScore(compile(guided, { ...blocks, melodies: [guideMelody(progression, style.meter)] })).events);
        const density = densities[index % densities.length] ?? "medium";
        add(compileScore(compile({ ...guided, melody: { seed: index + 1, density, generator: currentGenerator } }, blocks)).events);
    }
    return state.toString(16).padStart(8, "0");
}

// Every new chord symbol, as tones, tensions and bass above the tonic, in its mode and key.
const symbols: readonly (readonly [Mode, string, number, readonly number[], readonly number[], number])[] = [
    ["major", "I", 0, [0, 4, 7], [], 0],
    ["major", "V7", 0, [7, 11, 2, 5], [], 7],
    ["major", "Imaj7", 0, [0, 4, 7, 11], [], 0],
    ["major", "ii7", 0, [2, 5, 9, 0], [], 2],
    ["major", "V9", 0, [7, 11, 2, 5], [9], 7],
    ["major", "Iadd9", 0, [0, 4, 7], [2], 0],
    ["major", "IVadd6", 0, [5, 9, 0], [2], 5],
    ["major", "Isus2", 0, [0, 2, 7], [], 0],
    ["major", "Vsus4", 0, [7, 0, 2], [], 7],
    ["major", "V7sus4", 0, [7, 0, 2, 5], [], 7],
    ["major", "viim7b5", 0, [11, 2, 5, 9], [], 11],
    ["major", "IV/V", 0, [5, 9, 0], [], 7],
    ["major", "I/iii", 0, [0, 4, 7], [], 4],
    ["major", "I/bVII", 0, [0, 4, 7], [], 10],
    ["major", "Iadd9/V", 0, [0, 4, 7], [2], 7],
    ["major", "bVI", 0, [8, 0, 3], [], 8],
    ["major", "bVII", 0, [10, 2, 5], [], 10],
    ["major", "bIIImaj7", 0, [3, 7, 10, 2], [], 3],
    ["major", "iv", 0, [5, 8, 0], [], 5],
    ["major", "V6", 0, [7, 11, 2], [], 11],
    ["major", "I64", 0, [0, 4, 7], [], 7],
    ["minor", "V7", 0, [7, 11, 2, 5], [], 7],
    ["minor", "iim7b5", 0, [2, 5, 8, 0], [], 2],
    ["minor", "IV", 0, [5, 9, 0], [], 5],
    ["minor", "i9", 0, [0, 3, 7, 10], [2], 0],
    ["minor", "VImaj7", 0, [8, 0, 3, 7], [], 8],
    ["minor", "bII", 0, [1, 5, 8], [], 1],
    ["mixolydian", "bVII", 0, [10, 2, 5], [], 10],
    ["dorian", "IV7", 0, [5, 9, 0, 3], [], 5],
    ["major", "I", 2, [2, 6, 9], [], 2],
    ["major", "IV/V", 2, [7, 11, 2], [], 9],
    ["minor", "V7", 11, [6, 10, 1, 4], [], 6],
];

// Symbols that must not parse: a root outside the mode without an accidental, a sus chord in lower
// case or without a perfect fifth, a seventh on "°", "m7b5" in upper case, and an inverted seventh.
const refused: readonly (readonly [Mode, string])[] = [["major", "III"], ["major", "viisus4"], ["major", "VIIsus4"], ["major", "vii°7"], ["major", "Im7b5"], ["major", "V76"], ["major", "I/viii"]];

function symbolProblems(): string[]
{
    const same = (a: readonly number[], b: readonly number[]): boolean => a.length === b.length && a.every((value, i) => value === b[i]);
    const problems = symbols.flatMap(([mode, symbol, key, tones, tensions, bass]) =>
    {
        try
        {
            const found = chordMembers(parseChord(symbol, mode, key));
            return same(found.tones, tones) && same(found.tensions, tensions) && found.bass === bass ? [] : [`"${symbol}" in ${mode} (key +${String(key)}) is ${JSON.stringify(found)}`];
        }
        catch (error)
        {
            return [`"${symbol}" in ${mode} does not parse: ${String(error)}`];
        }
    });
    for (const [mode, symbol] of refused)
    {
        try
        {
            parseChord(symbol, mode);
            problems.push(`"${symbol}" in ${mode} parses, but should not`);
        }
        catch
        {
            // refused, as it should be
        }
    }
    return problems;
}

// Symbols random progressions draw from, kept to those that parse in their mode.
function vocabulary(mode: Mode): string[]
{
    const bodies = ["I", "II", "III", "IV", "V", "VI", "VII"].flatMap(body => [body, body.toLowerCase()]);
    const symbolsIn = ["", "b"].flatMap(accidental => bodies.flatMap(body => ["", "7", "maj7", "9", "add9", "add6", "sus2", "sus4", "7sus4", "m7b5"].map(suffix => `${accidental}${body}${suffix}`)));
    const slashes = ["IV/V", "I/iii", "I/V", "ii7/V", "IVadd9/I", "bVII/I", "V/vi"];
    return [...symbolsIn, ...slashes].filter(symbol =>
    {
        try
        {
            parseChord(symbol, mode);
            return true;
        }
        catch
        {
            return false;
        }
    });
}

// Registers and shapes the random progressions are voiced in, in turn: a pad's, a keyboard's and a low string section's.
const registers: readonly (readonly [number, number])[] = [[52, 76], [55, 79], [48, 72]];
const shapes: readonly Voicing[] = ["close", "drop2", "spread"];

/** Voices `count` random progressions (8 bars of the new chords, some with two chords a bar or a key change) in a register and shape each: every chord sounds all its tones and tensions in the register, and no voice moves more than a fifth. */
export function voiceLeadingProblems(count: number): { problems: string[]; widest: number; chords: number }
{
    const random = sequence(2026);
    const pick = <T>(list: readonly T[]): T => list[Math.floor(random() * list.length)] as T;
    const modeList: readonly Mode[] = ["major", "minor", "dorian", "mixolydian"];
    const pools = new Map(modeList.map(mode => [mode, vocabulary(mode)]));
    const problems: string[] = [];
    let widest = 0;
    let chords = 0;
    for (let n = 0; n < count; n++)
    {
        const mode = pick(modeList);
        const pool = pools.get(mode) ?? [];
        const bars = Array.from({ length: 8 }, () => random() < 0.25 ? `${pick(pool)}-${pick(pool)}` : pick(pool));
        if (random() < 0.3) {bars.splice(4, 0, `${random() < 0.7 ? "+" : "-"}${String(1 + Math.floor(random() * 5))}`);}
        const progression: Progression = { id: `random-${String(n)}`, name: "random", mode, chords: bars.join(" "), sections: [{ name: "A", bars: 4 }, { name: "B", bars: 4 }], mood: "random" };
        const register = registers[n % registers.length] ?? [52, 76];
        const shape = shapes[n % shapes.length] ?? "close";
        const tonic = n % 12;
        let from: number[] | null = null;
        for (const chord of progressionBars(progression).flat())
        {
            const members = chordMembers(chord);
            const wanted = [...new Set([...members.tones, ...members.tensions].map(pc => (pc + tonic) % 12))].sort((a, b) => a - b);
            const notes = leadVoices(wanted, register, shape, from);
            const sounding = [...new Set(notes.map(note => note % 12))].sort((a, b) => a - b);
            const where = `random progression "${progression.chords}" in ${mode}, ${shape} in ${String(register[0])}-${String(register[1])}`;
            if (notes.some(note => note < register[0] || note > register[1])) {problems.push(`${where}: a note leaves the register`);}
            if (sounding.join() !== wanted.join()) {problems.push(`${where}: sounds ${sounding.join()}, wants ${wanted.join()}`);}
            if (from)
            {
                const move = Math.max(...voiceMoves(from, notes));
                widest = Math.max(widest, move);
                if (move > 7) {problems.push(`${where}: a voice moves ${String(move)} semitones`);}
            }
            from = notes;
            chords++;
        }
    }
    return { problems, widest, chords };
}

// A pad's pitch classes in one bar of a compiled score.
function barPitchClasses(score: Score, track: number, bar: number): number[]
{
    const events = compileScore(score).events.filter(event => event.track === track && Math.floor(event.step / score.stepsPerBar) === bar);
    return [...new Set(events.flatMap(event => event.notes.map(note => note % 12)))].sort((a, b) => a - b);
}

/** A tune over a progression that changes key up a whole step halfway, with a voice-led drop-2 pad added to a style: it compiles, and its second half sounds its first a whole step up, with no pad voice moving more than a fifth. */
export function keyChangeProblems(): string[]
{
    const style = blocks.styles.find(entry => entry.id === "chiptune");
    const arp = style?.tracks.find(track => track.name === "arp");
    if (!style || !arp || "drum" in arp) {return ["the key change check wants the chiptune style's arp"];}
    const pad = { ...arp, name: "voiced", register: [52, 76] as const, voicing: "drop2" as const, patterns: ["V:8 V:8"], split: undefined, ends: undefined };
    const progression: Progression = { id: "key-change", name: "Key change", mode: "major", chords: "I vi IVadd9 V7sus4 +2 I vi IVadd9 V7sus4", sections: [{ name: "A", bars: 4 }, { name: "B", bars: 4 }], mood: "lifting" };
    const melody = { id: "key-change", name: "Key change", progression: progression.id, meter: style.meter, line: Array.from({ length: 8 }, () => `1:${String(meters[style.meter].bar)}`).join(" | ") };
    const recipe: Recipe = { style: style.id, progression: progression.id, key: { tonic: "c", mode: "major" }, tempo: style.tempo[0], melody: { written: melody.id } };
    try
    {
        const score = compile(recipe, { ...blocks, styles: [{ ...style, tracks: [...style.tracks, pad] }], progressions: [progression], melodies: [melody] });
        const track = score.tracks.findIndex(entry => entry.name === "voiced");
        const problems: string[] = [];
        for (let bar = 0; bar < 4; bar++)
        {
            const before = barPitchClasses(score, track, bar).map(pc => (pc + 2) % 12).sort((a, b) => a - b);
            const after = barPitchClasses(score, track, bar + 4);
            if (before.join() !== after.join()) {problems.push(`key change: bar ${String(bar + 5)} sounds ${after.join()}, wants bar ${String(bar + 1)} a whole step up (${before.join()})`);}
        }
        const chords = compileScore(score).events.filter(event => event.track === track).map(event => event.notes);
        const move = Math.max(...chords.slice(1).map((notes, i) => Math.max(...voiceMoves(chords[i] ?? notes, notes))));
        if (move > 7) {problems.push(`key change: a pad voice moves ${String(move)} semitones`);}
        return problems;
    }
    catch (error)
    {
        return [`key change: does not compile: ${String(error)}`];
    }
}

// The loops' events as on main before richer chords, voice leading and key changes came, plus the five chiptunes after Cloak & Lantern: none of them may move.
const loopsOnMain = "25659ee3";

/** The chord checks as messages: new symbols, voice leading over `progressions` random progressions, a key change and the loops unchanged; and a line to print. */
export function chordProblems(progressions: number): { problems: string[]; line: string }
{
    const leading = voiceLeadingProblems(progressions);
    const loops = loopFingerprint();
    const problems = [
        ...symbolProblems(),
        ...leading.problems.slice(0, 20),
        ...keyChangeProblems(),
        ...loops === loopsOnMain ? [] : [`loops: their events hash to ${loops}, not ${loopsOnMain} as before richer chords; a loop's notes changed`],
    ];
    const line = `Chords: ${String(symbols.length)} chord symbols parse as written and ${String(refused.length)} wrong ones throw; ${String(progressions)} random progressions (${String(leading.chords)} chords) voice-led in three shapes, widest voice move ${String(leading.widest)} semitones; a key change up a whole step moves a drop-2 pad with it; every loop's events as before`;
    return { problems: problems.map(problem => `chords: ${problem}`), line };
}
