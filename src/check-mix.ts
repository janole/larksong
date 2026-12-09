// The mix checks: an empty mix leaves a score as it is; every library tune, reference recipe and
// reference song, on every machine, plays in range and soundly set up with each drum machine on its
// drums and with every sound each track may take; a swap keeps the tune's timing and notes (a pitched
// voice moved by whole octaves); a fader mutes and levels as it says; and a stored mix reads back,
// dropping what it doesn't know.

import { blocks, references } from "./blocks/index.ts";
import { instrumentProblems, outOfRange } from "./check.ts";
import { crossStick, linnDrum } from "./eighties.ts";
import { library } from "./library/index.ts";
import { machines, onMachine } from "./machines/index.ts";
import type { Mix } from "./mix.ts";
import { applyMix, drumSounds, emptyMix, isEmptyMix, kits, mixGain, pitchedSounds, readMix, soundsFor } from "./mix.ts";
import { compileScore } from "./notation.ts";
import { compile } from "./recipe.ts";
import type { Score } from "./score.ts";
import { compileSong } from "./song.ts";
import { referenceSongs, songBlocks } from "./songs/index.ts";

// Every step and length of a score's events, track by track, and its notes up to whole octaves.
function timing(score: Score): string
{
    return JSON.stringify(compileScore(score).events.map(event => [event.track, event.step, event.length, event.notes.map(note => ((note % 12) + 12) % 12)]));
}

// The mixes to try on a score: each kit, and each track with each of its sounds (the rest muted and levelled, to cover faders too).
function trialMixes(score: Score): { name: string; mix: Mix }[]
{
    const trials: { name: string; mix: Mix }[] = kits.map(({ id }) => ({ name: `kit ${id}`, mix: { kit: id, tracks: {} } }));
    for (const track of score.tracks)
    {
        for (const sound of soundsFor(track)) {trials.push({ name: `${track.name} as ${sound.id}`, mix: { tracks: { [track.name]: { sound: sound.id, level: -6 } } } });}
    }
    return trials;
}

// A score with every trial mix: in range, sound, with its timing kept.
function scoreProblems(score: Score, where: string): { problems: string[]; mixes: number }
{
    const problems: string[] = [];
    if (applyMix(score, emptyMix) !== score) {problems.push(`${where}: the empty mix changes it`);}
    const kept = timing(score);
    const trials = trialMixes(score);
    for (const { name, mix } of trials)
    {
        const mixed = applyMix(score, mix);
        problems.push(...[...outOfRange(mixed), ...instrumentProblems(mixed)].map(problem => `${where} with ${name}: ${problem}`));
        if (timing(mixed) !== kept) {problems.push(`${where} with ${name}: its timing or notes changed`);}
    }
    return { problems, mixes: trials.length };
}

// Every score a mix may play on: library tunes, reference recipes and reference songs, on every machine.
function mixedScores(): { score: Score; where: string }[]
{
    const tunes = [
        ...library,
        ...references.map(reference => compile(reference.recipe, blocks)),
        ...referenceSongs.map(recipe => compileSong(recipe, songBlocks)),
    ];
    return tunes.flatMap(tune => machines.map(machine => ({ score: onMachine(tune, machine.id), where: `${tune.id} on ${machine.id}` })));
}

// The kit swap keeps each piece, the fader mutes and levels, and a stored mix reads back.
function unitProblems(): string[]
{
    const problems: string[] = [];
    const recipe = referenceSongs.find(entry => entry.style === "night-drive");
    if (!recipe) {return ["kit swap: no night drive reference song"];}
    const night = compileSong(recipe, songBlocks);
    const onLinn = applyMix(night, { kit: "linn", tracks: {} });
    const rim = onLinn.tracks.find(track => track.name === "rim");
    if (rim?.instrument !== linnDrum.rimshot.instrument) {problems.push("kit swap: the night drive's cross-stick doesn't become the LinnDrum's rimshot");}
    if (!night.tracks.some(track => track.instrument === crossStick)) {problems.push("kit swap: the night drive no longer plays the cross-stick");}
    for (const [index, track] of onLinn.tracks.entries())
    {
        const before = night.tracks[index];
        if ("drum" in track && before && !Object.values(linnDrum).some(piece => piece.instrument === track.instrument)) {problems.push(`kit swap: the night drive's ${track.name} plays no LinnDrum piece`);}
        if (!("drum" in track) && track.instrument !== before?.instrument) {problems.push(`kit swap: the night drive's pitched ${track.name} changed`);}
    }
    if (mixGain({ mute: true, level: 6 }) !== 0) {problems.push("fader: a muted track isn't silent");}
    if (Math.abs(mixGain({ level: -6 }) - 0.501) > 0.001 || mixGain({}) !== 1) {problems.push("fader: -6 dB isn't a gain of 0.501, or 0 dB isn't 1");}
    const tune = library[0];
    if (tune)
    {
        const name = tune.tracks[0]?.name ?? "";
        const muted = applyMix(tune, { tracks: { [name]: { mute: true } } });
        if (muted.tracks[0]?.gain !== 0 || muted.tracks.slice(1).some(track => track.gain !== undefined)) {problems.push("fader: muting one track sets another's gain or not its own");}
    }
    const mix: Mix = { kit: "cr78", tracks: { bass: { level: -3 }, rim: { mute: true, sound: "cross-stick" }, lead: { sound: pitchedSounds[0]?.id ?? "" } } };
    if (JSON.stringify(readMix(JSON.parse(JSON.stringify(mix)))) !== JSON.stringify(mix)) {problems.push("storage: a mix doesn't read back as stored");}
    const odd = readMix({ kit: "tr808", tracks: { a: { level: 40 }, b: { sound: "nope" }, c: { mute: "yes" }, d: 3 } });
    if (JSON.stringify(odd) !== JSON.stringify({ tracks: { a: { level: 6 } } })) {problems.push(`storage: an odd mix reads as ${JSON.stringify(odd)}`);}
    if (!isEmptyMix(readMix(null)) || !isEmptyMix({ tracks: { a: { level: 0 } } })) {problems.push("storage: nothing, or a fader at 0 dB, isn't the empty mix");}
    return problems;
}

/** The mix checks as messages, and a line to print. */
export function mixCheck(): { problems: string[]; line: string }
{
    const problems = unitProblems();
    const scores = mixedScores();
    let mixes = 0;
    for (const { score, where } of scores)
    {
        const found = scoreProblems(score, where);
        problems.push(...found.problems);
        mixes += found.mixes;
    }
    const line = `Mixer: ${String(scores.length)} library tunes, reference recipes and songs on every machine compile in range, with their timing kept, under ${String(mixes)} mixes (${String(kits.length)} drum machines, ${String(drumSounds.length)} drums and ${String(pitchedSounds.length)} pitched voices on the tracks they suit); the kit swap keeps each piece, faders mute and level, and stored mixes read back`;
    return { problems: problems.map(problem => `mix: ${problem}`), line };
}
