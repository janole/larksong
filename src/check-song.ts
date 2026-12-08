// The song checks: the written test song compiles in range on every machine, the same every time,
// with its sections covering its bars; its link and a rolled song's read back and bad links are refused; its key
// change moves the last chorus up as written; its half-time chorus plays the style's half-time
// drums outside its fills; its loudest section is the last chorus and each section cut out on its own compiles to
// the song's own notes in those bars (its first two bars alone too, as the levelling cuts them);
// and forms that don't fit are refused.

import { instrumentProblems, outOfRange } from "./check.ts";
import { library } from "./library/index.ts";
import { machines, onMachine } from "./machines/index.ts";
import type { NoteEvent } from "./notation.ts";
import { compileScore } from "./notation.ts";
import type { LineTrack, Score } from "./score.ts";
import type { FormSection, SongBlocks, SongRecipe } from "./song.ts";
import { compileSong, decodeSong, encodeSong, fillBars, loudestSection, sectionAt, sectionScore } from "./song.ts";
import { songBlocks, testRollRecipe, testSongRecipe } from "./songs/index.ts";

// A track's events from step `from` for `steps` steps, moved to start at 0, without human timing.
function window(events: readonly NoteEvent[], track: number, from: number, steps: number): string
{
    return JSON.stringify(events.filter(event => event.track === track && event.step >= from && event.step < from + steps).map(({ nudge: _nudge, ...event }) => ({ ...event, step: event.step - from })));
}

// The song compiles in range and soundly, the same twice, on every machine, its sections in order over every bar.
function compileProblems(score: Score, recipe: SongRecipe, blocks: SongBlocks): string[]
{
    const found = [...outOfRange(score), ...instrumentProblems(score)];
    if (JSON.stringify(compileSong(recipe, blocks)) !== JSON.stringify(score)) {found.push("compiles differently the second time");}
    let bar = 0;
    for (const section of score.sections ?? [])
    {
        if (section.bar !== bar || section.bars < 1) {found.push(`section ${section.name} starts at bar ${String(section.bar + 1)}, wants ${String(bar + 1)}`);}
        bar += section.bars;
    }
    if (bar !== score.bars) {found.push(`its sections cover ${String(bar)} bars of ${String(score.bars)}`);}
    compileScore(score);
    for (const machine of machines)
    {
        const played = onMachine(score, machine.id);
        found.push(...[...outOfRange(played), ...instrumentProblems(played)].map(problem => `on ${machine.id}: ${problem}`));
        if (played.sections !== score.sections) {found.push(`on ${machine.id}: loses its sections`);}
    }
    return found;
}

// The link reads back, and links that aren't song links are refused.
function linkProblems(score: Score, recipe: SongRecipe): string[]
{
    const found: string[] = [];
    const link = encodeSong(recipe);
    if (score.id !== link) {found.push(`its id ${score.id} is not its link ${link}`);}
    if (JSON.stringify(decodeSong(link)) !== JSON.stringify(recipe)) {found.push(`link ${link} reads back as ${JSON.stringify(decodeSong(link))}`);}
    if (JSON.stringify(compileSong(decodeSong(link), songBlocks)) !== JSON.stringify(score)) {found.push(`link ${link} compiles to another song`);}
    const rolled = encodeSong(testRollRecipe);
    if (JSON.stringify(decodeSong(rolled)) !== JSON.stringify(testRollRecipe)) {found.push(`link ${rolled} reads back as ${JSON.stringify(decodeSong(rolled))}`);}
    if (compileSong(testRollRecipe, songBlocks).id !== rolled) {found.push(`the rolled test song's id is not its link ${rolled}`);}
    const bad = ["a.stest-pop.ftest-roll.kcM.t112.rZ", "a.stest-pop.ftest-roll.kcM.t112.r1z141z4", "1.stest-pop.ftest-song.kcM.t112", "a.stest-pop.kcM.t112", "a.stest-pop.ftest-song.t112", "a.stest-pop.ftest-song.kcM", "a.stest-pop.ftest-song.kcM.t112.x1", "a.stest-pop.ftest-song.kcM.t112.t96", "a.sTest.ftest-song.kcM.t112", "a.stest-pop.ftest-song.khM.t112", "a.stest-pop.ftest-song.kcM.t0"];
    for (const text of bad)
    {
        try
        {
            decodeSong(text);
            found.push(`link "${text}" is read, wants refused`);
        }
        catch
        {
            // Refused, as it should be.
        }
    }
    return found;
}

// The test song's last chorus is its first a whole step up: the lead exactly, every other pitched track by pitch class but for its last bar, which leads into what follows.
function keyChangeProblems(score: Score): string[]
{
    const found: string[] = [];
    const [first, last] = (score.sections ?? []).filter(section => section.name === "chorus");
    if (!first || !last || first.bars !== last.bars) {return ["the test song wants two choruses of one length"];}
    const { events } = compileScore(score);
    score.tracks.forEach((track, index) =>
    {
        if (!("line" in track)) {return;}
        const steps = (index === 0 ? first.bars : first.bars - 1) * score.stepsPerBar;
        const a = JSON.parse(window(events, index, first.bar * score.stepsPerBar, steps)) as NoteEvent[];
        const b = JSON.parse(window(events, index, last.bar * score.stepsPerBar, steps)) as NoteEvent[];
        const moved = (event: NoteEvent): number[] => event.notes.map(note => index === 0 ? note + 2 : (note + 2) % 12);
        const own = (event: NoteEvent): number[] => event.notes.map(note => index === 0 ? note : note % 12);
        const same = a.length === b.length && a.every((event, i) => JSON.stringify([...moved(event)].sort()) === JSON.stringify([...own(b[i] ?? event)].sort()) && event.step === b[i]?.step);
        if (!same) {found.push(`${track.name}: the last chorus is not the first a whole step up`);}
    });
    return found;
}

// The half-time choruses play the style's half-time drums outside their fill bars, and no other section does.
function feelProblems(score: Score): string[]
{
    const found: string[] = [];
    const style = songBlocks.styles.find(entry => entry.id === testSongRecipe.style);
    const form = songBlocks.forms.find(entry => entry.id === testSongRecipe.form);
    if (!style || !form) {return ["no test style or form"];}
    const filled = fillBars(score.sections ?? []);
    score.tracks.forEach(track =>
    {
        const half = style.feels?.half?.[track.name];
        if (!("drum" in track) || !half || !("drum" in half)) {return;}
        (score.sections ?? []).forEach((section, s) =>
        {
            const feel = form.sections[s]?.feel;
            const played = track.drum.slice(section.bar, section.bar + section.bars).filter((_, b) => !filled[section.bar + b]);
            const halfTime = played.length > 0 && played.every((bar, b) => bar === half.drum[b % half.drum.length]);
            if (halfTime !== (feel === "half")) {found.push(`${track.name} in ${section.name} (bar ${String(section.bar + 1)}) ${feel === "half" ? "doesn't play" : "plays"} the half-time feel`);}
        });
    });
    return found;
}

// The loudest section is the last chorus; every section on its own compiles in range to the song's own notes in its bars, with no glide into its first note.
function sectionProblems(score: Score): string[]
{
    const found: string[] = [];
    const loudest = loudestSection(score);
    const sections = score.sections ?? [];
    if (loudest !== sections.length - 2 || sections[loudest]?.name !== "chorus") {found.push(`the loudest section is ${String(loudest + 1)} (${sections[loudest]?.name ?? "?"}), wants the last chorus`);}
    const at = sectionAt(score, 13);
    if (at?.index !== 4 || at.bar !== 1) {found.push(`bar 14 falls in section ${String((at?.index ?? -2) + 1)} at its bar ${String((at?.bar ?? -2) + 1)}, wants section 5 at bar 2`);}
    // A glide into the last chorus, which its section on its own drops.
    const lead = score.tracks[0];
    const glided: Score = lead && "line" in lead ? { ...score, tracks: [{ ...lead, line: lead.line.split("|").map((bar, b) => b === 12 ? bar.replace(/^(\s*\S+?:\d+)/, "$1~") : bar).join("|") } satisfies LineTrack, ...score.tracks.slice(1)] } : score;
    const events = compileScore(glided).events;
    sections.forEach((section, index) =>
    {
        const cut = sectionScore(glided, index);
        const where = `section ${String(index + 1)} (${section.name}) on its own`;
        if (cut.bars !== section.bars || cut.sections) {found.push(`${where} has ${String(cut.bars)} bars${cut.sections ? " and sections" : ""}`);}
        found.push(...[...outOfRange(cut), ...instrumentProblems(cut)].map(problem => `${where}: ${problem}`));
        const own = compileScore(cut).events;
        cut.tracks.forEach((_, track) =>
        {
            const wanted = (JSON.parse(window(events, track, section.bar * score.stepsPerBar, section.bars * score.stepsPerBar)) as NoteEvent[]).map((event, i) =>
            {
                if (i > 0) {return event;}
                const { glide: _glide, ...first } = event;
                return first;
            });
            if (window(own, track, 0, cut.bars * score.stepsPerBar) !== JSON.stringify(wanted)) {found.push(`${where}: track ${String(track + 1)} doesn't play the song's notes`);}
        });
        // Its first two bars alone, as the levelling cuts them, play those bars of it.
        const two = sectionScore(glided, index, 2);
        const first = compileScore(two).events;
        const bars = Math.min(2, section.bars);
        if (two.bars !== bars) {found.push(`${where}: its first two bars make ${String(two.bars)} bars`);}
        cut.tracks.forEach((_, track) =>
        {
            if (window(first, track, 0, bars * score.stepsPerBar) !== window(own, track, 0, bars * score.stepsPerBar)) {found.push(`${where}: track ${String(track + 1)} doesn't play the same notes in its first two bars alone`);}
        });
    });
    return found;
}

// Forms and recipes that don't fit are refused.
function refusalProblems(): string[]
{
    const form = songBlocks.forms.find(entry => entry.id === testSongRecipe.form);
    if (!form) {return ["no test form"];}
    const verse = form.sections[1];
    if (!verse) {return ["the test form has no verse"];}
    const withSection = (change: Partial<FormSection>): SongBlocks => ({ ...songBlocks, forms: [{ ...form, sections: [{ ...verse, ...change }] }] });
    const cases: [string, SongRecipe, SongBlocks][] = [
        ["an energy of 6", testSongRecipe, withSection({ energy: 6 })],
        ["a key change inside a section", testSongRecipe, withSection({ chords: "I vi +2 IV V" })],
        ["a key change of 0", testSongRecipe, withSection({ key: 0 })],
        ["a melody a bar short", testSongRecipe, withSection({ melody: "1:16 | 1:16 | 1:16" })],
        ["a bar of the melody a step short", testSongRecipe, withSection({ melody: "1:15 | 1:16 | 1:16 | 1:16" })],
        ["no such section", testSongRecipe, withSection({ name: "middle" as FormSection["name"] })],
        ["a minor key for a major form", { ...testSongRecipe, key: { tonic: "a", mode: "minor" } }, songBlocks],
        ["a tempo outside the style's", { ...testSongRecipe, tempo: 200 }, songBlocks],
        ["no such form", { ...testSongRecipe, form: "none" }, songBlocks],
        ["a form its style doesn't list", { ...testRollRecipe, form: "harbour-lights" }, songBlocks],
        ["a feel naming no track", testSongRecipe, { ...songBlocks, styles: songBlocks.styles.map(style => ({ ...style, feels: { half: { cowbell: { drum: ["9..............."] } } } })) }],
        ["a feel giving a drum track patterns", testSongRecipe, { ...songBlocks, styles: songBlocks.styles.map(style => ({ ...style, feels: { half: { kick: { patterns: ["R:16"] } } } })) }],
        ["a seed for a written melody", { ...testSongRecipe, seed: 1 }, songBlocks],
        ["a hook for a written melody", testSongRecipe, { ...songBlocks, forms: [{ ...form, hook: "5:16" }] }],
        ["the melody of some sections written", testRollRecipe, { ...songBlocks, forms: songBlocks.forms.map(entry => entry.id === testRollRecipe.form ? { ...entry, sections: entry.sections.map((section, i) => i === 1 ? { ...section, melody: "1:16 | 1:16 | 1:16 | 1:16 | 1:16 | 1:16 | 1:16 | 1:16" } : section) } : entry) }],
        ["no seed for a rolled melody", { ...testRollRecipe, seed: undefined }, songBlocks],
        ["a rolled chorus of three bars", testRollRecipe, { ...songBlocks, forms: songBlocks.forms.map(entry => entry.id === testRollRecipe.form ? { ...entry, sections: entry.sections.map(section => section.name === "chorus" ? { ...section, chords: "I V vi" } : section) } : entry) }],
        ["a hook off the chorus's chords", testRollRecipe, { ...songBlocks, forms: songBlocks.forms.map(entry => entry.id === testRollRecipe.form ? { ...entry, hook: "7:16" } : entry) }],
    ];
    const found: string[] = [];
    for (const [what, recipe, blocks] of cases)
    {
        try
        {
            const score = compileSong(recipe, blocks);
            compileScore(score);
            found.push(`a song with ${what} compiles, wants refused`);
        }
        catch
        {
            // Refused, as it should be.
        }
    }
    return found;
}

/** Every song check: a line to print and the problems found. */
export function songCheck(): { line: string; problems: string[] }
{
    let score: Score;
    try
    {
        score = compileSong(testSongRecipe, songBlocks);
    }
    catch (error)
    {
        return { line: "", problems: [`song: the test song does not compile: ${String(error)}`] };
    }
    const problems = [
        ...compileProblems(score, testSongRecipe, songBlocks),
        ...linkProblems(score, testSongRecipe),
        ...keyChangeProblems(score),
        ...feelProblems(score),
        ...sectionProblems(score),
        ...refusalProblems(),
        ...library.filter(tune => tune.sections).map(tune => `library tune ${tune.id} has sections, so it would play once`),
    ].map(problem => `song: ${problem}`);
    const sections = score.sections ?? [];
    return {
        line: `Test song ${score.id}: ${String(score.bars)} bars in ${String(sections.length)} sections compile in range on each of ${String(machines.length)} machines, the same twice; its link (and a rolled song's, with its seed) reads back and 11 bad links are refused; the last chorus is the first a whole step up; the half-time choruses play their own drums outside their fills; the loudest section is the last chorus and every section on its own plays the song's notes; 18 unfit songs are refused`,
        problems,
    };
}
