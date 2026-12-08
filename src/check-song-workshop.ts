// The song workshop checks: rolling any set of a song's parts keeps the others (unless they no
// longer fit), never brings a part rolled alone back the same, rolls styles only from those the
// workshop offers, and always makes a song that compiles in range and reads back from its link; a
// hook seed keeps its hook while the melody seed changes; song verdicts per link and machine export
// and import as written; and a kept song's library entry reads back as its score.

import { outOfRange } from "./check.ts";
import { ratingRef } from "./machine-switch.ts";
import { sequence } from "./random.ts";
import type { Rating } from "./ratings.ts";
import { formatRatings, parseRatings } from "./ratings.ts";
import type { Score } from "./score.ts";
import type { SongRecipe } from "./song.ts";
import { compileSong, decodeSong, encodeSong, songMelodies } from "./song.ts";
import type { SongPart } from "./song-workshop.ts";
import { rollsHook, rollsMelody, rollSong, songParts } from "./song-workshop.ts";
import { referenceSongs, songBlocks, workshopSongStyles } from "./songs/index.ts";
import { libraryEntry } from "./workshop.ts";

// Rolls songs from the last one, a random set of parts each time, and lists what went wrong.
function rollProblems(count: number): string[]
{
    const found: string[] = [];
    const random = sequence(11);
    let song = rollSong(null, new Set(), songBlocks, workshopSongStyles, random);
    for (let i = 0; i < count && found.length < 20; i++)
    {
        const rolled = new Set(songParts.filter(() => random() < 0.35));
        const next = rollSong(song, rolled, songBlocks, workshopSongStyles, random);
        const link = encodeSong(next);
        const style = songBlocks.styles.find(entry => entry.id === next.style);
        const form = songBlocks.forms.find(entry => entry.id === next.form);
        if (!style || !form)
        {
            found.push(`roll ${String(i)}: ${link} names no style or form`);
            continue;
        }
        const kept = (part: SongPart, same: boolean, excused = false): void =>
        {
            if (!rolled.has(part) && !same && !excused) {found.push(`roll ${String(i)}: ${link} changed the kept ${part}`);}
            if (rolled.size === 1 && rolled.has(part) && same) {found.push(`roll ${String(i)}: rolling the ${part} alone kept it`);}
        };
        kept("style", next.style === song.style);
        kept("form", next.form === song.form, !style.forms.includes(song.form));
        kept("key", next.key.tonic === song.key.tonic);
        kept("tempo", next.tempo === song.tempo, song.tempo < style.tempo[0] || song.tempo > style.tempo[1]);
        kept("melody", next.seed === song.seed, song.seed === undefined);
        kept("hook", next.hook === song.hook, song.hook === undefined);
        if (rolled.has("style") && !workshopSongStyles.includes(next.style)) {found.push(`roll ${String(i)}: rolled the style ${next.style}, which the workshop doesn't offer`);}
        if (next.key.mode !== form.mode) {found.push(`roll ${String(i)}: ${link} is in ${next.key.mode}, its form in ${form.mode}`);}
        if ((next.seed !== undefined) !== rollsMelody(form) || (next.hook !== undefined && !rollsHook(form))) {found.push(`roll ${String(i)}: ${link} has seeds its form doesn't roll, or lacks one it does`);}
        try
        {
            found.push(...outOfRange(compileSong(next, songBlocks)).map(problem => `${link}: ${problem}`));
            if (JSON.stringify(decodeSong(link)) !== JSON.stringify(next)) {found.push(`${link}: its link does not read back as the same song`);}
        }
        catch (error)
        {
            found.push(`${link} does not compile: ${String(error)}`);
        }
        song = next;
    }
    return found;
}

// The bars of the first chorus that state its hook, as written in scale degrees.
function hookOf(recipe: SongRecipe): string
{
    const { melodies, rolled } = songMelodies(recipe, songBlocks);
    const form = songBlocks.forms.find(entry => entry.id === recipe.form);
    const chorus = form?.sections.findIndex(section => section.name === "chorus") ?? -1;
    const bars = (melodies[chorus] ?? "").split("|").slice(0, rolled?.hook.bars ?? 0);
    return `${rolled?.hook.from ?? ""}: ${bars.join("|")}`;
}

// For each reference song, one hook seed under several melody seeds states one hook; several hook seeds under one melody seed mostly differ.
function hookProblems(seeds: number): { problems: string[]; distinct: number[] }
{
    const found: string[] = [];
    const distinct: number[] = [];
    for (const reference of referenceSongs)
    {
        const hooks = new Set(Array.from({ length: seeds }, (_, i) => hookOf({ ...reference, seed: 100 + i, hook: 7 })));
        if (hooks.size !== 1) {found.push(`${reference.style}: hook seed 7 states ${String(hooks.size)} hooks under ${String(seeds)} melody seeds, wants one`);}
        distinct.push(new Set(Array.from({ length: seeds }, (_, i) => hookOf({ ...reference, seed: 100, hook: 200 + i }))).size);
    }
    return { problems: found, distinct };
}

// Song links with a hook seed read back; a hook seed without a melody seed, or on a form that writes its melody, is refused.
function linkProblems(): string[]
{
    const found: string[] = [];
    const reference = referenceSongs[0];
    if (!reference) {return ["no reference song"];}
    const recipe: SongRecipe = { ...reference, seed: 1, hook: 0x1_23_45 };
    const link = encodeSong(recipe);
    if (!link.endsWith(".r1.h" + (0x1_23_45).toString(36))) {found.push(`link ${link} doesn't end in its seeds`);}
    if (JSON.stringify(decodeSong(link)) !== JSON.stringify(recipe)) {found.push(`link ${link} reads back as ${JSON.stringify(decodeSong(link))}`);}
    if (compileSong(recipe, songBlocks).id !== link) {found.push(`a song with a hook seed has another id than its link ${link}`);}
    const refused: [string, () => unknown][] = [
        ["a hook seed with no melody seed, read", () => decodeSong("a.saor-shuffle.fharbour-lights.keM.t88.h1")],
        ["a hook seed with no melody seed, written", () => encodeSong({ style: reference.style, form: reference.form, key: reference.key, tempo: reference.tempo, hook: 1 })],
        ["a hook seed on the written test song", () => compileSong({ style: "test-pop", form: "test-song", key: { tonic: "c", mode: "major" }, tempo: 112, hook: 1 }, songBlocks)],
        ["a bad hook seed", () => decodeSong("a.saor-shuffle.fharbour-lights.keM.t88.r1.hZ")],
    ];
    for (const [what, attempt] of refused)
    {
        try
        {
            attempt();
            found.push(`${what} is not refused`);
        }
        catch
        {
            // Refused, as it should be.
        }
    }
    return found;
}

// Song verdicts are kept by link and machine, and export and import that way.
function ratingProblems(): string[]
{
    const links = referenceSongs.map(recipe => encodeSong(recipe));
    const ratings = new Map<string, Rating>(links.flatMap((link, i) => [[ratingRef(link, "original"), { verdict: "keep", remark: `song ${String(i)}` }], [ratingRef(link, "dx7"), { verdict: "drop", remark: "" }]] as const));
    const back = parseRatings(formatRatings(ratings, [], "2026-01-01"));
    return JSON.stringify([...back.ratings].sort()) === JSON.stringify([...ratings].sort()) && back.rejected.length === 0 ? [] : ["song verdicts per link and machine don't export and import as written"];
}

// A kept song's library entry, its object read back, is the song's score as written under its new id, name and blurb.
function entryProblems(): string[]
{
    const reference = referenceSongs[0];
    if (!reference) {return ["no reference song"];}
    const score = compileSong({ ...reference, hook: 5 }, songBlocks);
    const entry = libraryEntry(score, "harbour-song", "Harbour song");
    const body = /: WrittenScore = (\{[\s\S]*\});\n$/.exec(entry)?.[1];
    if (body === undefined) {return ["a song's library entry has no score in it"];}
    // The entry is TypeScript in the house style; its object is plain JavaScript, read back here as the module would.
    // eslint-disable-next-line @typescript-eslint/no-implied-eval
    const evaluate = new Function(`return ${body};`) as () => unknown;
    const read = evaluate();
    const { trim: _trim, ...written } = score;
    const wanted: Omit<Score, "trim"> = { ...written, id: "harbour-song", name: "Harbour song", blurb: written.blurb.replace(/^A song: /, "A song rolled in the workshop: ") };
    const found: string[] = [];
    if (JSON.stringify(read) !== JSON.stringify(wanted)) {found.push("a song's library entry doesn't read back as its score");}
    if (!written.blurb.startsWith("A song: ")) {found.push("a song's blurb doesn't start \"A song: \"");}
    return found;
}

/** Every song workshop check: the problems found, and a line saying what was checked. */
export function songWorkshopCheck(): { problems: string[]; line: string }
{
    const rolls = 150;
    const seeds = 6;
    const hooks = hookProblems(seeds);
    const problems = [...rollProblems(rolls), ...hooks.problems, ...linkProblems(), ...ratingProblems(), ...entryProblems()].map(problem => `song workshop: ${problem}`);
    return {
        problems,
        line: `Song workshop: ${String(rolls)} rolls keep their locks, roll styles from the ${String(workshopSongStyles.length)} it offers and compile in range; a hook seed keeps its hook under ${String(seeds)} melody seeds on each reference song (${String(seeds)} hook seeds give ${hooks.distinct.join("/")} hooks); hook seed links read back, 4 refused; song verdicts keep per link and machine; a kept song's library entry reads back as its score`,
    };
}
