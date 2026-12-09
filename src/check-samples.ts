// The sample pack's manifest (public/samples/SOURCES.json) against the packs the code declares:
// every pack has its pinned source files, each with a SHA-256 and a sounding note, under a clear
// licence at a pinned commit, and no note in a pack's declared range lies more than a few
// semitones from a recording. tools/check-data.mjs also holds each pack's script to the hash the
// manifest records for it.

import sources from "../public/samples/SOURCES.json" with { type: "json" };
import { samplePacks } from "./samples.ts";
import type { SamplePack } from "./score.ts";

// The most semitones a note in a pack's range may be pitched from its nearest recording.
const farthest = 4;

interface SourceFile {
    note: number;
    file: string;
    sha256?: string;
    cents?: number;
}

interface SourcePack {
    name: string;
    folder: string;
    files: readonly SourceFile[];
    script?: { bytes: number; sha256: string };
}

const packs: Readonly<Partial<Record<string, SourcePack>>> = sources.packs;
const hex = (length: number): RegExp => new RegExp(`^[0-9a-f]{${String(length)}}$`);

// One pack's files: pinned, in order, near enough every note of its declared range.
function packProblems(id: SamplePack, pack: SourcePack): string[]
{
    const problems: string[] = [];
    const notes = pack.files.map(entry => entry.note);
    for (const entry of pack.files)
    {
        if (!entry.sha256 || !hex(64).test(entry.sha256)) {problems.push(`${id}: ${entry.file} has no SHA-256 pinned`);}
        if (Math.abs(entry.cents ?? 0) >= 100) {problems.push(`${id}: ${entry.file} is ${String(entry.cents)} cents off, wants less than a semitone`);}
    }
    if (notes.some((note, index) => index > 0 && note <= (notes[index - 1] ?? -Infinity))) {problems.push(`${id}: its notes don't rise`);}
    if (!pack.script || !hex(64).test(pack.script.sha256)) {problems.push(`${id}: no script hash; run node tools/fetch-samples.mjs`);}
    const [low, high] = samplePacks[id].range;
    for (let note = low; note <= high; note++)
    {
        const nearest = Math.min(...notes.map(recorded => Math.abs(recorded - note)));
        if (nearest > farthest) {problems.push(`${id}: MIDI ${String(note)} lies ${String(nearest)} semitones from a recording, wants ${String(farthest)} at most`);}
    }
    return problems;
}

/** The sample pack checks as messages, and a line to print. */
export function samplesCheck(): { problems: string[]; line: string }
{
    const problems: string[] = [];
    if (sources.source.licence !== "CC0-1.0") {problems.push(`the source's licence is ${sources.source.licence}, wants CC0-1.0`);}
    if (!hex(40).test(sources.source.commit)) {problems.push("the source's commit isn't pinned");}
    const declared = Object.keys(samplePacks) as SamplePack[];
    for (const id of declared)
    {
        const pack = packs[id];
        if (!pack) {problems.push(`${id}: not in SOURCES.json`); continue;}
        problems.push(...packProblems(id, pack));
    }
    for (const id of Object.keys(packs)) {if (!declared.includes(id as SamplePack)) {problems.push(`${id}: in SOURCES.json but no pack in samples.ts`);}}
    const files = Object.values(packs).reduce((sum, pack) => sum + (pack?.files.length ?? 0), 0);
    const line = `Samples: ${String(declared.length)} packs, ${String(files)} recordings pinned by SHA-256 at one ${sources.source.licence} commit; every note in a pack's range lies within ${String(farthest)} semitones of a recording`;
    return { problems: problems.map(problem => `samples: ${problem}`), line };
}

/** Each pack's script hash as the manifest records it, for tools/check-data.mjs to compare with the file. */
export const packScripts: Readonly<Record<string, string>> = Object.fromEntries(Object.entries(packs).map(([id, pack]) => [id, pack?.script?.sha256 ?? ""]));
