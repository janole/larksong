// A machine plays any tune in its own voices: each track's role (lead, harmony, bass, ...) picks
// one of the machine's instruments, with an octave shift where its range needs one, and the
// machine sets the room. A track keeps only the automation lanes its new voice can move. A machine
// is data, like a score, so it can go into a link later.

import { laneParams } from "./expression.ts";
import type { Chorus, Instrument, LaneParam, Role, Score, Track } from "./score.ts";

/** What a machine plays one role with. */
export interface MachinePart {
    instrument: Instrument;
    /** Moves the track's notes by whole octaves; none by default. Ignored on drum tracks. */
    octave?: number;
    /** Scales the instrument's level, for a voice that plays a quieter role here than the one it was made for; 1 by default. */
    gain?: number;
    /** A chorus on the track; none by default. */
    chorus?: Chorus;
}

/** An iconic synth or console as a way to play any tune: its voice for each role, its room, and how wet it plays. */
export interface Machine {
    /** A stable, URL-safe id. */
    id: string;
    name: string;
    blurb: string;
    /** The voice for each role; a role left out keeps the tune's own instrument (the DX7 and the Juno had no drums). */
    parts: Readonly<Partial<Record<Role, MachinePart>>>;
    /** The room's length in seconds; the tune's by default. */
    roomSeconds?: number;
    /** Scales every track's sends (room, echo, reverbs and delay): below 1 for the consoles, which had no reverb; 1 by default. */
    wet?: number;
}

/** A line with every note moved by whole octaves, e.g. "[c4 e4]:2 bb3:2" up one is "[c5 e5]:2 bb4:2". */
export function shiftLine(line: string, octaves: number): string
{
    return line.replaceAll(/\b([a-g][#b]?)(\d)\b/g, (_, name: string, octave: string) => `${name}${String(Number(octave) + octaves)}`);
}

// The sends a machine's wetness scales, and the lanes that move them.
const wetSends = ["room", "echo", "plate", "hall", "gated", "delay"] as const;
const wetParams = new Set<LaneParam>(wetSends);

// A track's lanes with the sends scaled by `wet` and only those the track can move, or none.
function machineLanes(track: Track, wet: number): Pick<Track, "lanes">
{
    if (!track.lanes) {return {};}
    const allowed = laneParams(track);
    const lanes = track.lanes
        .filter(lane => allowed.includes(lane.param))
        .map(lane => wetParams.has(lane.param) ? { ...lane, points: lane.points.map(([bar, value]) => [bar, value * wet] as const) } : lane);
    return { lanes };
}

// A track as the machine plays it: its role's voice if the machine has one, the sends scaled either way.
function machineTrack(track: Track, part: MachinePart | undefined, wet: number): Track
{
    const sends = Object.fromEntries(wetSends.flatMap(send => track[send] === undefined ? [] : [[send, (track[send] ?? 0) * wet]]));
    if (!part) {return { ...track, ...sends, ...machineLanes(track, wet) };}
    const { chorus: _chorus, ...rest } = track;
    const instrument = { ...part.instrument, level: part.instrument.level * (part.gain ?? 1) };
    const notes = "line" in rest && part.octave ? { line: shiftLine(rest.line, part.octave) } : {};
    const played: Track = { ...rest, ...sends, instrument, ...notes, ...part.chorus ? { chorus: part.chorus } : {} };
    return { ...played, ...machineLanes(played, wet) };
}

/** A score played on a machine at the given trim: every track whose role the machine has a voice for takes it. A machine with no parts (the original) gives the score back as it is. */
export function playOn(score: Score, machine: Machine, trim: number): Score
{
    if (Object.keys(machine.parts).length === 0) {return score;}
    const wet = machine.wet ?? 1;
    return {
        ...score,
        id: `${score.id}@${machine.id}`,
        name: `${score.name} · ${machine.name}`,
        blurb: `${score.blurb} Played on the ${machine.name}: ${machine.blurb}`,
        roomSeconds: machine.roomSeconds ?? score.roomSeconds,
        trim,
        tracks: score.tracks.map(track => machineTrack(track, machine.parts[track.role], wet)),
    };
}
