// The arrangement checks: every song style compiles over each of its forms in three keys, in range, soundly, on every
// machine's roles; in each such song the drums enter at their energy, every fill bar plays the
// style's fill, the crash falls on every chorus downbeat, the answers keep out of the lead's way and
// a held ending holds; the test song plays each section of another energy or feel differently; a
// bass's approach notes lead into the next chord; a fading song fades; and unfit arrangements are
// refused.

import { instrumentProblems, outOfRange } from "./check.ts";
import { laneValue } from "./expression.ts";
import type { Chord } from "./harmony.ts";
import { meters } from "./harmony.ts";
import { machines, onMachine } from "./machines/index.ts";
import type { NoteEvent } from "./notation.ts";
import { compileScore } from "./notation.ts";
import type { PatternPart } from "./recipe.ts";
import { chordBars, patternBar } from "./recipe.ts";
import type { Score } from "./score.ts";
import type { SongArrangement, SongBlocks, SongRecipe, SongStyle } from "./song.ts";
import { compileSong, fillBars } from "./song.ts";
import { songBlocks, testSongRecipe } from "./songs/index.ts";

// Seeds a rolled form is arranged over, per style, each in its own key (a written form in the first).
const seeds = [1, 2, 3];
const keys = ["c", "f#", "a"];

// The bars (from 0) a track's events start in.
function soundingBars(events: readonly NoteEvent[], track: number, stepsPerBar: number): Set<number>
{
    return new Set(events.filter(event => event.track === track).map(event => Math.floor(event.step / stepsPerBar)));
}

// What the arrangement promises, checked on a compiled song.
function promiseProblems(score: Score, style: SongStyle): string[]
{
    const arrangement = style.arrangement;
    if (!arrangement) {return [];}
    const found: string[] = [];
    const sections = score.sections ?? [];
    const steps = score.stepsPerBar;
    const filled = fillBars(sections);
    const { events } = compileScore(score);
    const index = (name: string): number => score.tracks.findIndex(track => track.name === name);
    const sectionOf = (bar: number): number => sections.findIndex(section => bar >= section.bar && bar < section.bar + section.bars);
    const playsIn = (name: string, s: number): boolean => (arrangement.enters?.[name] ?? 1) <= (sections[s]?.energy ?? 0);
    // Entering: below its energy a track is silent outside fills, from it on it sounds (an answer may rest).
    for (const name of Object.keys(arrangement.enters ?? {}))
    {
        const at = index(name);
        const heard = soundingBars(events, at, steps);
        sections.forEach((section, s) =>
        {
            const own = Array.from({ length: section.bars }, (_, b) => section.bar + b).filter(bar => !filled[bar]);
            const sounds = own.some(bar => heard.has(bar));
            if (!playsIn(name, s) && sounds) {found.push(`${name} sounds in ${section.name} (bar ${String(section.bar + 1)}), below its energy`);}
            if (playsIn(name, s) && own.length > 0 && !sounds && !arrangement.answers?.includes(name)) {found.push(`${name} is silent in ${section.name} (bar ${String(section.bar + 1)}), at its energy`);}
        });
    }
    // Fills: in every fill bar, each drum track a fill names plays it where it plays, or where it enters next.
    const fills = arrangement.fills ?? [];
    let turn = 0;
    filled.forEach((isFill, bar) =>
    {
        if (!isFill || fills.length === 0) {return;}
        const fill = fills[turn % fills.length] ?? {};
        turn++;
        const s = sectionOf(bar);
        const end = bar === (sections[s]?.bar ?? 0) + (sections[s]?.bars ?? 0) - 1;
        for (const [name, written] of Object.entries(fill))
        {
            const track = score.tracks[index(name)];
            if (!track || !("drum" in track)) {continue;}
            if (!playsIn(name, s) && !(end && playsIn(name, s + 1))) {continue;}
            const played = track.drum[bar] ?? "";
            if (played !== written && !(name === arrangement.crash && played.slice(1) === written.slice(1))) {found.push(`${name} doesn't play its fill in bar ${String(bar + 1)}`);}
        }
    });
    // The crash: on every chorus downbeat and a held last bar.
    const crash = arrangement.crash === undefined ? undefined : score.tracks[index(arrangement.crash)];
    if (crash && "drum" in crash)
    {
        for (const section of sections.filter(entry => entry.name === "chorus")) {if (crash.drum[section.bar]?.[0] !== "9") {found.push(`no crash on the chorus downbeat in bar ${String(section.bar + 1)}`);}}
        if (arrangement.ending === "hold" && crash.drum[score.bars - 1]?.[0] !== "9") {found.push("no crash on the held last bar");}
    }
    // Answers: no note of theirs on the first beat of a lead note.
    const beat = meters[score.meter as keyof typeof meters].beat;
    const lead = events.filter(event => event.track === 0);
    for (const name of arrangement.answers ?? [])
    {
        const at = index(name);
        const clash = events.find(event => event.track === at && lead.some(note => event.step < note.step + Math.min(note.length, beat) && note.step < event.step + event.length));
        if (clash) {found.push(`${name} plays over the lead at step ${String(clash.step)}`);}
    }
    // A held ending: one held chord or note per pattern track, one downbeat per drum track.
    if (arrangement.ending === "hold")
    {
        const from = (score.bars - 1) * steps;
        score.tracks.forEach((track, at) =>
        {
            if (at === 0) {return;}
            const last = events.filter(event => event.track === at && event.step >= from);
            if (last.some(event => event.step !== from || ("line" in track && event.length !== steps))) {found.push(`${track.name} doesn't hold the last bar`);}
        });
    }
    return found;
}

// Every song style over each of its forms (a rolled form over a few seeds, each in another key) compiles in range, soundly, on its own and keeps its arrangement's promises.
function pairingProblems(blocks: SongBlocks): { songs: number; problems: string[] }
{
    const problems: string[] = [];
    let songs = 0;
    for (const style of blocks.styles)
    {
        for (const form of blocks.forms.filter(entry => style.forms.includes(entry.id)))
        {
            const rolled = form.sections.every(section => section.melody === undefined);
            for (const [turn, seed] of (rolled ? seeds : [undefined]).entries())
            {
                const tonic = keys[turn] ?? "c";
                const recipe: SongRecipe = { style: style.id, form: form.id, key: { tonic, mode: form.mode }, tempo: style.tempo[0], ...seed === undefined ? {} : { seed } };
                const where = `${style.id} over ${form.id} in ${tonic}${seed === undefined ? "" : ` (seed ${String(seed)})`}`;
                try
                {
                    const score = compileSong(recipe, blocks);
                    songs++;
                    problems.push(...[...outOfRange(score), ...instrumentProblems(score), ...promiseProblems(score, style)].map(problem => `${where}: ${problem}`));
                    for (const machine of machines)
                    {
                        const played = onMachine(score, machine.id);
                        compileScore(played);
                        problems.push(...[...outOfRange(played), ...instrumentProblems(played)].map(problem => `${where} on ${machine.id}: ${problem}`));
                    }
                }
                catch (error)
                {
                    problems.push(`${where} doesn't compile: ${String(error)}`);
                }
            }
        }
    }
    return { songs, problems };
}

// The test song plays each pair of sections that differ in energy or feel differently: some accompanying track's rhythm outside the fills differs.
function differenceProblems(score: Score): string[]
{
    const sections = score.sections ?? [];
    const form = songBlocks.forms.find(entry => entry.id === testSongRecipe.form);
    const filled = fillBars(sections);
    const { events } = compileScore(score);
    const steps = score.stepsPerBar;
    const rhythm = (s: number): string =>
    {
        const section = sections[s];
        if (!section) {return "";}
        return JSON.stringify(score.tracks.slice(1).map((_, t) =>
        {
            const bars = Array.from({ length: section.bars }, (_, b) => section.bar + b).filter(bar => !filled[bar]);
            return [...new Set(bars.map(bar => events.filter(event => event.track === t + 1 && Math.floor(event.step / steps) === bar).map(event => event.step % steps).join(",")))].sort();
        }));
    };
    const found: string[] = [];
    sections.forEach((a, i) =>
    {
        sections.forEach((b, j) =>
        {
            if (j <= i || (a.energy === b.energy && form?.sections[i]?.feel === form?.sections[j]?.feel)) {return;}
            if (rhythm(i) === rhythm(j)) {found.push(`the test song's ${a.name} (bar ${String(a.bar + 1)}) and ${b.name} (bar ${String(b.bar + 1)}) are arranged alike`);}
        });
    });
    return found;
}

// An approach note leads into the next chord's bass by the nearest step that moves: I to vi through g, I to IV through e, V to I through b, IV to V through a.
function approachProblems(): string[]
{
    const { bars } = chordBars("I vi IV V", "major", 0, "approach check");
    const chord = (b: number): Chord => bars[b]?.[0] ?? (() => {throw new Error("no chord");})();
    const part: PatternPart = { name: "bass", role: "bass", instrument: { kind: "sub", level: 0.3 }, register: [28, 52], patterns: [] };
    const cases: [Chord, Chord, string][] = [[chord(0), chord(1), "c2:12 g1:4"], [chord(0), chord(2), "c2:12 e1:4"], [chord(3), chord(0), "g1:12 b1:4"], [chord(2), chord(3), "f1:12 a1:4"]];
    return cases.flatMap(([from, to, wanted]) =>
    {
        const bar = patternBar("B:12 A:4", [from], 0, part, 16, { register: part.register, shape: "close", notes: null }, to);
        return bar === wanted ? [] : [`approach: "B:12 A:4" plays ${String(bar)}, wants ${wanted}`];
    });
}

// The test song arranged to fade: every track's level falls from 1 to nothing across the outro, and the pad keeps its cutoff lane.
function fadeProblems(): string[]
{
    const style = songBlocks.styles.find(entry => entry.id === testSongRecipe.style);
    if (!style?.arrangement) {return ["no test style arrangement"];}
    const faded: SongBlocks = { ...songBlocks, styles: [{ ...style, arrangement: { ...style.arrangement, ending: "fade" } }] };
    const score = compileSong(testSongRecipe, faded);
    compileScore(score);
    const outro = score.sections?.at(-1);
    if (!outro) {return ["the test song has no sections"];}
    return score.tracks.flatMap(track =>
    {
        const level = track.lanes?.find(lane => lane.param === "level");
        const found = !level || laneValue(level, outro.bar) !== 1 || laneValue(level, score.bars) !== 0 ? [`fade: ${track.name} doesn't fade across the outro`] : [];
        if (track.name === "pad" && !track.lanes?.some(lane => lane.param === "cutoff")) {found.push("fade: the pad loses its cutoff lane");}
        return found;
    });
}

// Arrangements that don't fit are refused.
function refusalProblems(): string[]
{
    const style = songBlocks.styles.find(entry => entry.id === testSongRecipe.style);
    if (!style?.arrangement) {return ["no test style arrangement"];}
    const own = style.arrangement;
    const cases: [string, SongArrangement][] = [
        ["a track that enters but isn't there", { ...own, enters: { cowbell: 2 } }],
        ["a track entering at energy 6", { ...own, enters: { kick: 6 as 5 } }],
        ["patterns for energy 6", { ...own, energies: { 6: { kick: { drum: ["9..............."] } } } as SongArrangement["energies"] }],
        ["patterns for a drum track", { ...own, energies: { 3: { kick: { patterns: ["R:16"] } } } }],
        ["a fill of 15 steps", { ...own, fills: [{ snare: "....9.....9.789" }] }],
        ["a fill for a pattern track", { ...own, fills: [{ pad: "9..............." }] }],
        ["a crash on a pattern track", { ...own, crash: "pad" }],
        ["a drum track answering", { ...own, answers: ["kick"] }],
        ["a cutoff lane on a hat", { ...own, lanes: [{ track: "hat", param: "cutoff", values: [0, 0, 0, 0, 0] }] }],
        ["a lane of four values", { ...own, lanes: [{ track: "pad", param: "cutoff", values: [0, 0, 0, 0] as unknown as readonly [number, number, number, number, number] }] }],
        ["a lane on no track", { ...own, lanes: [{ track: "organ", param: "level", values: [1, 1, 1, 1, 1] }] }],
    ];
    const found: string[] = [];
    for (const [what, arrangement] of cases)
    {
        try
        {
            compileScore(compileSong(testSongRecipe, { ...songBlocks, styles: [{ ...style, arrangement }] }));
            found.push(`an arrangement with ${what} compiles, wants refused`);
        }
        catch
        {
            // Refused, as it should be.
        }
    }
    return found;
}

/** Every arrangement check: a line to print and the problems found. */
export function arrangementCheck(): { line: string; problems: string[] }
{
    const pairings = pairingProblems(songBlocks);
    let song: Score | null = null;
    try
    {
        song = compileSong(testSongRecipe, songBlocks);
    }
    catch (error)
    {
        pairings.problems.push(`the test song doesn't compile: ${String(error)}`);
    }
    const problems = [
        ...pairings.problems,
        ...song ? differenceProblems(song) : [],
        ...approachProblems(),
        ...fadeProblems(),
        ...refusalProblems(),
    ].map(problem => `arrangement: ${problem}`);
    return {
        line: `Arrangement: ${String(pairings.songs)} songs (every song style over each of its forms, ${String(seeds.length)} seeds per rolled form, each in another key) compile in range on each of ${String(machines.length)} machines, with drums entering at their energy, every fill bar playing its fill, a crash on every chorus downbeat, answers clear of the lead and a held last bar; the test song plays each section of another energy or feel differently; 4 approach notes step into the next chord; a fading song fades; 11 unfit arrangements are refused`,
        problems,
    };
}
