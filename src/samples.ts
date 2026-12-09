// The optional sample pack: a few pinned CC0 recordings beside the page, in `samples/<pack>.js`.
// Each file is a plain script that registers its notes as base64 Ogg Opus on
// `globalThis.larksongSamples`, because Chrome lets a page opened from a file load neighbouring
// scripts but not fetch neighbouring files. A pack loads the first time a score uses it; until it
// has loaded, or when it isn't there at all, a sampled instrument plays its synthesized fallback.
// Where the files come from is in `public/samples/SOURCES.json`, made by tools/fetch-samples.mjs.

import type { SamplePack, Score } from "./score.ts";
import type { NoteRange } from "./voices.ts";

/** Each pack's name and the range it plays well: no note in it lies more than a few semitones from a recording. */
export const samplePacks: Readonly<Record<SamplePack, { name: string; range: NoteRange }>> = {
    piano: { name: "Grand piano (Kawai)", range: [24, 96] }, // c1 to c7
    harp: { name: "Concert harp", range: [36, 93] }, // c2 to a6
    marimba: { name: "Marimba", range: [41, 96] }, // f2 to c7
    vibraphone: { name: "Vibraphone", range: [53, 89] }, // f3 to f6
    kalimba: { name: "Kalimba (Tanzanian mbira)", range: [51, 92] }, // eb3 to g#6
};

// A pack as its script registers it: sounding MIDI notes, each one's offset from equal temperament in cents, and its audio.
interface RegisteredPack {
    notes: readonly number[];
    cents: readonly number[];
    audio: readonly string[];
}

/** A pack decoded and ready to play: its notes, their offsets in cents and a buffer each. */
export interface LoadedPack {
    notes: readonly number[];
    cents: readonly number[];
    buffers: readonly AudioBuffer[];
}

const loaded = new Map<SamplePack, LoadedPack>();
const loading = new Map<SamplePack, Promise<boolean>>();

/** The pack, once it has loaded; undefined while it is loading, missing or never asked for. */
export function loadedPack(pack: SamplePack): LoadedPack | undefined
{
    return loaded.get(pack);
}

/** The recording nearest a note and the playback rate that brings it there. */
export function nearestSample(pack: LoadedPack, note: number): { buffer: AudioBuffer; rate: number }
{
    let best = 0;
    pack.notes.forEach((recorded, index) =>
    {
        if (Math.abs(recorded - note) < Math.abs((pack.notes[best] ?? 0) - note)) {best = index;}
    });
    const buffer = pack.buffers[best];
    if (!buffer) {throw new Error("An empty sample pack");}
    const semitones = note - (pack.notes[best] ?? note) - (pack.cents[best] ?? 0) / 100;
    return { buffer, rate: 2 ** (semitones / 12) };
}

function registered(pack: SamplePack): RegisteredPack | undefined
{
    return (globalThis as { larksongSamples?: Partial<Record<string, RegisteredPack>> }).larksongSamples?.[pack];
}

// Adds the pack's script to the page; settles either way, as a missing pack is not an error.
function addScript(pack: SamplePack): Promise<void>
{
    return new Promise(resolve =>
    {
        const script = document.createElement("script");
        script.src = `samples/${pack}.js`;
        script.addEventListener("load", () => { resolve(); });
        script.addEventListener("error", () => { resolve(); });
        document.head.append(script);
    });
}

function bytes(base64: string): ArrayBuffer
{
    const text = atob(base64);
    const data = new Uint8Array(text.length);
    for (let i = 0; i < text.length; i++) {data[i] = text.codePointAt(i) ?? 0;}
    return data.buffer;
}

// AudioBuffers belong to no context, so one decode serves the page and every offline render.
async function decode(pack: RegisteredPack): Promise<LoadedPack>
{
    const context = new OfflineAudioContext(1, 1, 48_000);
    const buffers = await Promise.all(pack.audio.map(audio => context.decodeAudioData(bytes(audio))));
    return { notes: pack.notes, cents: pack.cents, buffers };
}

/** Loads a pack once; true when it is ready to play, false when it is missing or won't decode (its instruments play their fallbacks). */
export function loadPack(pack: SamplePack): Promise<boolean>
{
    let promise = loading.get(pack);
    if (!promise)
    {
        promise = (async () =>
        {
            if (typeof document === "undefined") {return false;}
            if (!registered(pack)) {await addScript(pack);}
            const found = registered(pack);
            if (!found)
            {
                console.info(`Larksong: no sample pack "${pack}" beside the page; its instruments play their synthesized fallbacks.`);
                return false;
            }
            try
            {
                loaded.set(pack, await decode(found));
                return true;
            }
            catch (error)
            {
                console.warn(`Larksong: the sample pack "${pack}" won't decode; its instruments play their synthesized fallbacks.`, error);
                return false;
            }
        })();
        loading.set(pack, promise);
    }
    return promise;
}

/** The packs a score's tracks play. */
export function scorePacks(score: Score): SamplePack[]
{
    return [...new Set(score.tracks.flatMap(track => track.instrument.kind === "sampled" ? [track.instrument.pack] : []))];
}

/** Loads packs (by default every one); says which are ready, false for those missing or broken. */
export async function loadPacks(packs: readonly SamplePack[] = Object.keys(samplePacks) as SamplePack[]): Promise<Partial<Record<SamplePack, boolean>>>
{
    const ready = await Promise.all(packs.map(loadPack));
    return Object.fromEntries(packs.map((pack, index) => [pack, ready[index] ?? false]));
}
