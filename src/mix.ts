// The listener's mix of a tune: a level and a mute per track, a drum machine in place of the
// tune's drums, and another sound on a track, a drum within the kits or, on a pitched track, a
// modelled or recorded voice made for its role. A mix is data kept per tune; `applyMix` turns a
// score (as a machine plays it) into the score with the mix, which the player plays at the tune's
// own trim, so a mix never relevels a tune.

import type { Kit, KitPiece } from "./eighties.ts";
import { cr78, crossStick, linnDrum } from "./eighties.ts";
import { laneParams } from "./expression.ts";
import { shiftLine } from "./machine.ts";
import { modelled } from "./modelled.ts";
import { compileScore } from "./notation.ts";
import { sampled } from "./sampled.ts";
import type { Instrument, Role, Score, Track } from "./score.ts";
import type { NoteRange } from "./voices.ts";

/** One track's part of a mix: its level in dB against the tune's (0 by default), muted or not, and the id of the sound it plays instead of its own. */
export interface TrackMix {
    level?: number;
    mute?: boolean;
    sound?: string;
}

/** A tune's mix: the drum machine its drum tracks play (as written by default), and each track's part by the track's name. */
export interface Mix {
    kit?: string;
    tracks: Readonly<Record<string, TrackMix>>;
}

/** A sound a track may take instead of its own: a drum or a pitched voice, with the role it is made for and, pitched, the range it plays well. */
export interface Sound {
    id: string;
    name: string;
    /** Where it comes from, for grouping in a list: a drum machine, "Modelled" or "Recorded". */
    group: string;
    role: Role;
    instrument: Instrument;
    range?: NoteRange;
}

/** The mix that changes nothing. */
export const emptyMix: Mix = { tracks: {} };

/** The fader's range in dB. */
export const levelRange: readonly [low: number, high: number] = [-24, 6];

/** The drum machines a mix may put on a tune's drums, by id. */
export const kits: readonly { id: string; name: string; kit: Kit }[] = [
    { id: "linn", name: "LinnDrum", kit: linnDrum },
    { id: "cr78", name: "CR-78", kit: cr78 },
];

const pieceNames: Readonly<Record<KitPiece, string>> = {
    kick: "Kick",
    snare: "Snare",
    clap: "Clap",
    closedHat: "Closed hat",
    openHat: "Open hat",
    lowTom: "Low tom",
    midTom: "Mid tom",
    highTom: "High tom",
    cowbell: "Cowbell",
    rimshot: "Rimshot",
    shaker: "Shaker",
    crash: "Crash",
};

/** Every drum a drum track may take: each piece of each kit, and the cross-stick. */
export const drumSounds: readonly Sound[] = [
    ...kits.flatMap(({ id, name, kit }) => (Object.keys(pieceNames) as KitPiece[]).map(piece => ({ id: `${id}-${piece}`, name: pieceNames[piece], group: name, role: kit[piece].role, instrument: kit[piece].instrument }))),
    { id: "cross-stick", name: "Cross-stick", group: "Extra", role: "snare", instrument: crossStick },
];

/** Every pitched voice a pitched track may take, if it is made for the track's role: the modelled voices and the recorded ones (which play their modelled twin without the pack). */
export const pitchedSounds: readonly Sound[] = [
    ...Object.entries(modelled).map(([key, voice]): Sound => ({ id: `modelled-${key}`, name: voice.name, group: "Modelled", role: voice.role, instrument: voice.instrument, range: voice.range })),
    ...Object.entries(sampled).map(([key, voice]): Sound => ({ id: `sampled-${key}`, name: voice.name, group: "Recorded", role: voice.role, instrument: voice.instrument, range: voice.range })),
];

/** The sounds a track may take: any drum on a drum track, a pitched voice made for its role on a pitched one. */
export function soundsFor(track: Track): readonly Sound[]
{
    return "drum" in track ? drumSounds : pitchedSounds.filter(sound => sound.role === track.role);
}

// The piece each kit's instruments (and the cross-stick, a rimshot) are, so a kit swap keeps the piece.
const pieceOf = new Map<Instrument, KitPiece>([
    ...kits.flatMap(({ kit }) => (Object.keys(pieceNames) as KitPiece[]).map(piece => [kit[piece].instrument, piece] as const)),
    [crossStick, "rimshot"],
]);

// The piece for a drum that isn't from a kit, by its role.
const pieceForRole: Readonly<Partial<Record<Role, KitPiece>>> = { kick: "kick", snare: "snare", hat: "closedHat", perc: "shaker" };

/** The instrument a drum track plays on `kit`: the same piece if the track plays a kit's, else the piece for its role; its own when neither fits. */
export function kitInstrument(track: Track, kit: Kit): Instrument
{
    const piece = pieceOf.get(track.instrument) ?? pieceForRole[track.role];
    return piece ? kit[piece].instrument : track.instrument;
}

/** The octave, -2 to 2, that puts the most of a track's notes inside `range`, the nearest to none on a tie. */
export function bestOctave(score: Score, track: Track, range: NoteRange): number
{
    const notes = compileScore({ ...score, tracks: [track] }).events.flatMap(event => event.notes);
    const outside = (octave: number): number => notes.filter(note => note + 12 * octave < range[0] || note + 12 * octave > range[1]).length;
    return [0, -1, 1, -2, 2].reduce((best, octave) => outside(octave) < outside(best) ? octave : best);
}

/** A fader's gain for a level in dB, 0 when muted. */
export function mixGain(entry: TrackMix): number
{
    return entry.mute ? 0 : 10 ** ((entry.level ?? 0) / 20);
}

// A track on another instrument, keeping only the lanes the instrument can move, as a machine does.
function onInstrument(track: Track, instrument: Instrument): Track
{
    const swapped = { ...track, instrument };
    if (!track.lanes) {return swapped;}
    const allowed = laneParams(swapped);
    return { ...swapped, lanes: track.lanes.filter(lane => allowed.includes(lane.param)) };
}

// A track with its part of the mix: the kit's piece, then its own sound (a pitched one moved by octaves into its range), then its fader.
function mixTrack(score: Score, track: Track, mix: Mix): Track
{
    let mixed = track;
    const kit = kits.find(entry => entry.id === mix.kit)?.kit;
    if (kit && "drum" in track) {mixed = onInstrument(mixed, kitInstrument(track, kit));}
    const entry = mix.tracks[track.name] ?? {};
    const sound = soundsFor(track).find(candidate => candidate.id === entry.sound);
    if (sound)
    {
        mixed = onInstrument(mixed, sound.instrument);
        const octave = "line" in mixed && sound.range ? bestOctave(score, mixed, sound.range) : 0;
        if ("line" in mixed && octave !== 0) {mixed = { ...mixed, line: shiftLine(mixed.line, octave) };}
    }
    const gain = mixGain(entry);
    return gain === 1 ? mixed : { ...mixed, gain };
}

/** True when a mix changes nothing. */
export function isEmptyMix(mix: Mix): boolean
{
    return mix.kit === undefined && Object.values(mix.tracks).every(entry => !entry.mute && !entry.level && entry.sound === undefined);
}

/** A score with a mix: the same score when the mix changes nothing. */
export function applyMix(score: Score, mix: Mix): Score
{
    if (isEmptyMix(mix)) {return score;}
    return { ...score, tracks: score.tracks.map(track => mixTrack(score, track, mix)) };
}

// A track's part of a mix as read from storage, or nothing worth keeping.
function readTrackMix(value: unknown): TrackMix | null
{
    if (typeof value !== "object" || value === null) {return null;}
    const { level, mute, sound } = value as { level?: unknown; mute?: unknown; sound?: unknown };
    const entry: TrackMix = {
        ...typeof level === "number" && Number.isFinite(level) && level !== 0 ? { level: Math.min(levelRange[1], Math.max(levelRange[0], Math.round(level))) } : {},
        ...mute === true ? { mute: true } : {},
        ...typeof sound === "string" && [...drumSounds, ...pitchedSounds].some(candidate => candidate.id === sound) ? { sound } : {},
    };
    return Object.keys(entry).length > 0 ? entry : null;
}

/** A mix as read from storage: unknown kits, sounds and settings are dropped, levels rounded into the fader's range. */
export function readMix(value: unknown): Mix
{
    if (typeof value !== "object" || value === null) {return emptyMix;}
    const { kit, tracks } = value as { kit?: unknown; tracks?: unknown };
    const entries = typeof tracks === "object" && tracks !== null
        ? Object.entries(tracks).flatMap(([name, entry]) =>
        {
            const read = readTrackMix(entry);
            return read ? [[name, read] as const] : [];
        })
        : [];
    return { ...typeof kit === "string" && kits.some(entry => entry.id === kit) ? { kit } : {}, tracks: Object.fromEntries(entries) };
}

/** The mixes by tune id, each changing something. */
export type Mixes = Map<string, Mix>;

const storageKey = "larksong.mixes";

/** The mixes stored in this browser, or none. */
export function loadMixes(): Mixes
{
    const mixes: Mixes = new Map();
    try
    {
        const data: unknown = JSON.parse(localStorage.getItem(storageKey) ?? "{}");
        if (typeof data !== "object" || data === null) {return mixes;}
        for (const [id, value] of Object.entries(data))
        {
            const mix = readMix(value);
            if (!isEmptyMix(mix)) {mixes.set(id, mix);}
        }
    }
    catch
    {
        // A browser that keeps nothing starts with no mixes.
    }
    return mixes;
}

/** Stores the mixes; false when the browser refuses, so they last only the visit. */
export function saveMixes(mixes: Mixes): boolean
{
    try
    {
        localStorage.setItem(storageKey, JSON.stringify(Object.fromEntries(mixes)));
        return true;
    }
    catch
    {
        return false;
    }
}
