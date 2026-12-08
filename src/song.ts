// A song recipe names a song style, a written form, a key and a tempo, and compiles to one
// ordinary score that covers the whole song: every section's bars in order, with no loop inside
// it. The score marks its sections, so the player plays it once and stops, the console shows
// where it is, and the page levels it on its loudest section as it starts to play.
//
// A form is an ordered list of sections, each with its chords (as a progression writes them, see
// recipe.ts), its energy and, if it has one, its feel (a half-time chorus plays the style's
// half-time patterns) and its key change. Either every section writes its melody in scale degrees,
// or none does and the recipe's seed rolls them with song generator 1 (see song-melody.ts), with
// the form's written hook, if it has one, or one from the hook list or the seed.
//
// A style's arrangement makes the sections differ by energy: which tracks play from which energy
// on and what they play there, the fills in a section's last bar and every eighth bar, a crash on
// every chorus's downbeat, counter-lines that answer the lead in its rests, lanes that move with
// the energy (opening across a pre-chorus), and how the song ends.

import { laneParams, laneValue } from "./expression.ts";
import type { Chord, Key, Meter, Mode } from "./harmony.ts";
import { degreeOffset, keyName, meters, noteName, pitchClass } from "./harmony.ts";
import type { RhythmCells } from "./melody.ts";
import type { DrumPart, Leading, LeadPart, PartPatterns, PatternPart } from "./recipe.ts";
import { chordBars, decodeKey, keyField, octaves, patternBar, tokens } from "./recipe.ts";
import type { DrumTrack, Lane, LaneParam, LineTrack, Production, Score, ScoreSection, Track } from "./score.ts";
import type { SongHook, SongMelody } from "./song-melody.ts";
import { composeSongMelody, melodyText } from "./song-melody.ts";

/** The sections a song is made of. */
export type SectionName = "intro" | "verse" | "pre" | "chorus" | "bridge" | "solo" | "outro";

/** Every section name, in the order a song usually takes them. */
export const sectionNames: readonly SectionName[] = ["intro", "verse", "pre", "chorus", "bridge", "solo", "outro"];

/** A feel a section may take in place of the style's own: "half" for half time. */
export type Feel = "half";

/** A section's energy, 1 (quiet) to 5 (full). */
export type Energy = 1 | 2 | 3 | 4 | 5;

/** A lane an arrangement sets by energy: a track's parameter in a section of each energy from 1 to 5; across a pre-chorus it moves to the next section's value. */
export interface EnergyLane {
    track: string;
    param: LaneParam;
    values: readonly [number, number, number, number, number];
}

/** How a song style arranges its sections by their energy. Every part is optional; a style without one plays every track as written in every section. */
export interface SongArrangement {
    /** By track name, the lowest energy the track plays at: it rests in quieter sections. A track not named plays at every energy; the lead always plays. */
    enters?: Readonly<Record<string, Energy>>;
    /** By energy, by track name, the patterns a track plays from that energy on in place of its own (those of the highest energy at or below the section's that names it); a feel's patterns win over them. */
    energies?: Readonly<Partial<Record<Energy, Readonly<Record<string, PartPatterns>>>>>;
    /** Fills in turn, each a bar by drum track name: a section's last bar before another section and every eighth bar of a section play the next one. A drum track plays its part of a fill where it plays, or in a section's last bar where it plays in the next (so drums entering come in on a fill); a drum track a fill doesn't name plays its own bar. */
    fills?: readonly Readonly<Record<string, string>>[];
    /** The drum track that crashes on the downbeat of every chorus (and of a held last bar), on top of its own bars. */
    crash?: string;
    /** Pattern tracks that answer the lead: they sound only in its rests and under its notes held past their first beat, a note cut short where the lead's next one comes in. */
    answers?: readonly string[];
    /** Lanes set by energy. */
    lanes?: readonly EnergyLane[];
    /** How the song ends: "fade" (every track's level falls to nothing across the last section) or "hold" (in the last bar each pattern track holds its first chord or note, each drum keeps only its downbeat); played as written by default. */
    ending?: "fade" | "hold";
}

/** A song style: like a loop style (meter, tempo, mix, a lead and accompanying tracks, rhythm cells for a rolled melody), plus its production, what its lead may do in a rolled melody, and the patterns its tracks play in a section with another feel. */
export interface SongStyle {
    id: string;
    name: string;
    meter: Meter;
    tempo: readonly [number, number];
    swing?: number;
    roomSeconds: number;
    echo: { steps: number; feedback: number };
    production?: Production;
    lead: LeadPart;
    /** The rhythm cells a rolled melody's bars take, by density (see blocks/rhythms.ts). */
    cells: RhythmCells;
    /** A rolled melody may put a chord's tensions on strong beats (an add9, a 9th in the mode); not by default. */
    tensions?: boolean;
    /** A rolled solo bends into notes, glides and holds with vibrato; not by default. */
    bends?: boolean;
    /** The ids of the forms written for it: a song in this style takes one of them. */
    forms: readonly string[];
    tracks: readonly (PatternPart | DrumPart)[];
    /** Per feel, by track name, the patterns a track plays instead in a section with that feel; a track not named plays as written. */
    feels?: Readonly<Partial<Record<Feel, Readonly<Record<string, PartPatterns>>>>>;
    /** How the sections differ by energy; every track as written in every section by default. */
    arrangement?: SongArrangement;
}

/** One section of a written form. */
export interface FormSection {
    name: SectionName;
    /** The bars' chords as a progression writes them (one or two per bar, see recipe.ts), any number of bars; a key changes only at a section's start, with `key`. */
    chords: string;
    /** The melody in scale degrees of the section's key, bars split by "|", one per chord bar; none in a form whose melody is rolled. */
    melody?: string;
    /** How full the section is, 1 (quiet) to 5 (full): the loudest one (the last of the fullest) levels the song. */
    energy: number;
    /** Semitones the key moves at the section's start, kept for the sections after it, e.g. 2 for the last chorus a whole step up; none by default. */
    key?: number;
    /** The style's patterns for this feel in place of its own; none by default. */
    feel?: Feel;
}

/** A song form: its sections in order, in one mode and meter, and for a rolled melody, a written hook if it has one. */
export interface SongForm {
    id: string;
    name: string;
    mode: Mode;
    meter: Meter;
    sections: readonly FormSection[];
    /** The hook every chorus states in a rolled melody: one or two bars in scale degrees, as a melody writes them. */
    hook?: string;
}

/** A song named by its parts. The tempo is whole beats per minute; the seed (0 to 2³² − 1) rolls the melody of a form that writes none, and the hook seed, if there is one, its hook, so either can change and keep the other. */
export interface SongRecipe {
    style: string;
    form: string;
    key: Key;
    tempo: number;
    seed?: number;
    hook?: number;
}

/** The blocks a song recipe is compiled from: song styles, forms and the hand-written hooks a rolled melody may take. A song has no trim file: it is levelled as it plays (see levelSong in check.ts). */
export interface SongBlocks {
    styles: readonly SongStyle[];
    forms: readonly SongForm[];
    hooks: readonly SongHook[];
}

function find<T extends { id: string }>(list: readonly T[], id: string, what: string): T
{
    const found = list.find(item => item.id === id);
    if (!found) {throw new Error(`no ${what} "${id}"`);}
    return found;
}

/** A form in words, e.g. "intro 2 · verse 4 · chorus 4 (+2) · outro 2". */
export function formWords(form: SongForm): string
{
    return form.sections.map(section =>
    {
        const bars = section.chords.trim().split(/\s+/).length;
        const key = section.key ? ` (${section.key > 0 ? "+" : ""}${String(section.key)})` : "";
        return `${section.name} ${String(bars)}${key}`;
    }).join(" · ");
}

// A section ready to compile: its chords bar by bar in the key it sits in (semitones above the song's tonic).
interface Planned {
    section: FormSection;
    bars: Chord[][];
    key: number;
    where: string;
}

// The form's sections with their chords and keys; throws on a section that doesn't fit.
function plan(form: SongForm): Planned[]
{
    if (form.sections.length === 0) {throw new Error(`song form ${form.id} has no sections`);}
    let key = 0;
    return form.sections.map((section, index) =>
    {
        const where = `song form ${form.id}, section ${String(index + 1)} (${section.name})`;
        if (!sectionNames.includes(section.name)) {throw new Error(`${where}: no section is called "${section.name}"`);}
        if (!Number.isInteger(section.energy) || section.energy < 1 || section.energy > 5) {throw new Error(`${where}: energy ${String(section.energy)}, wants a whole number from 1 to 5`);}
        if (section.key !== undefined && (!Number.isInteger(section.key) || section.key === 0 || Math.abs(section.key) > 11)) {throw new Error(`${where}: key change ${String(section.key)}, wants a whole number of semitones from -11 to 11, not 0`);}
        key += section.key ?? 0;
        const { bars, key: after } = chordBars(section.chords, form.mode, key, where);
        if (after !== key) {throw new Error(`${where} changes key inside it; a song changes key at a section's start`);}
        return { section, bars, key, where };
    });
}

// What a track plays instead in a section: its feel's patterns, or else those of the highest energy at or below the section's that names it, or nothing.
function sectionPatterns(style: SongStyle, name: string, section: FormSection): PartPatterns | undefined
{
    const feel = section.feel === undefined ? undefined : style.feels?.[section.feel]?.[name];
    if (feel) {return feel;}
    for (let energy = section.energy; energy >= 1; energy--)
    {
        const patterns = style.arrangement?.energies?.[energy as Energy]?.[name];
        if (patterns) {return patterns;}
    }
    return undefined;
}

// A pattern track's part in a section, by its feel and energy.
function sectionPattern(style: SongStyle, part: PatternPart, section: FormSection): PatternPart
{
    const patterns = sectionPatterns(style, part.name, section);
    if (!patterns) {return part;}
    if ("drum" in patterns) {throw new Error(`song style ${style.id}: ${part.name} gets drum bars in a ${section.name}`);}
    const { patterns: _patterns, split: _split, ends: _ends, ...mix } = part;
    return { ...mix, ...patterns };
}

// A drum track's bars in a section, by its feel and energy.
function sectionDrum(style: SongStyle, part: DrumPart, section: FormSection): readonly string[]
{
    const patterns = sectionPatterns(style, part.name, section);
    if (!patterns) {return part.drum;}
    if (!("drum" in patterns)) {throw new Error(`song style ${style.id}: ${part.name} gets patterns, not drum bars, in a ${section.name}`);}
    return patterns.drum;
}

// Whether a track plays in a section of `energy`.
function plays(style: SongStyle, name: string, energy: number): boolean
{
    return (style.arrangement?.enters?.[name] ?? 1) <= energy;
}

// Checks that every feel names only tracks the style has.
function checkFeels(style: SongStyle): void
{
    const names = style.tracks.map(track => track.name);
    for (const [feel, parts] of Object.entries(style.feels ?? {}))
    {
        const unknown = Object.keys(parts).find(name => !names.includes(name));
        if (unknown !== undefined) {throw new Error(`song style ${style.id}: its ${feel} feel names no track "${unknown}"`);}
    }
}

// Checks a style's arrangement: it names only tracks the style has, of the right kind, energies from 1 to 5, and fills a bar long.
function checkArrangement(style: SongStyle, stepsPerBar: number): void
{
    const arrangement = style.arrangement;
    if (!arrangement) {return;}
    const fail = (what: string): never => {throw new Error(`song style ${style.id}'s arrangement: ${what}`);};
    const track = (name: string): PatternPart | DrumPart => style.tracks.find(entry => entry.name === name) ?? fail(`names no track "${name}"`);
    const energy = (value: number): boolean => Number.isInteger(value) && value >= 1 && value <= 5;
    for (const [name, from] of Object.entries(arrangement.enters ?? {}))
    {
        track(name);
        if (!energy(from)) {fail(`${name} enters at energy ${String(from)}, wants 1 to 5`);}
    }
    for (const [level, parts] of Object.entries(arrangement.energies ?? {}))
    {
        if (!energy(Number(level))) {fail(`patterns for energy ${level}, wants 1 to 5`);}
        for (const [name, patterns] of Object.entries(parts)) {if (("drum" in track(name)) !== ("drum" in patterns)) {fail(`energy ${level} gives ${name} the wrong kind of pattern`);}}
    }
    for (const fill of arrangement.fills ?? [])
    {
        for (const [name, bar] of Object.entries(fill))
        {
            if (!("drum" in track(name))) {fail(`a fill names ${name}, which is no drum track`);}
            if (bar.length !== stepsPerBar || !/^[\d.]+$/.test(bar)) {fail(`a fill gives ${name} "${bar}", wants ${String(stepsPerBar)} steps of digits and dots`);}
        }
    }
    if (arrangement.crash !== undefined && !("drum" in track(arrangement.crash))) {fail(`its crash ${arrangement.crash} is no drum track`);}
    for (const name of arrangement.answers ?? []) {if ("drum" in track(name)) {fail(`its answer ${name} is a drum track`);}}
    for (const lane of arrangement.lanes ?? [])
    {
        if (lane.track !== style.lead.name) {track(lane.track);}
        if ((lane.values as readonly number[]).length !== 5) {fail(`a "${lane.param}" lane on ${lane.track} has ${String(lane.values.length)} values, wants one per energy`);}
    }
}

// A bar of a pattern track with its notes kept to the steps the lead leaves free: a note on a busy step becomes a rest, one running into a busy step is cut short there.
function answerBar(bar: string, busy: readonly boolean[], where: string): string
{
    let at = 0;
    return tokens(bar, where).map(token =>
    {
        const start = at;
        at += token.length;
        if (token.body === "_") {return `_:${String(token.length)}`;}
        if (busy[start]) {return `_:${String(token.length)}`;}
        const free = Array.from({ length: token.length }, (_, i) => busy[start + i] ?? false).indexOf(true);
        if (free === -1) {return `${token.body}:${String(token.length)}${token.marks}`;}
        return `${token.body}:${String(free)}${token.marks} _:${String(token.length - free)}`;
    }).join(" ");
}

// A pattern track's bar held: its first chord or note for the whole bar, or a rest.
function heldBar(bar: string, stepsPerBar: number, where: string): string
{
    const first = tokens(bar, where).find(token => token.body !== "_");
    return `${first?.body ?? "_"}:${String(stepsPerBar)}`;
}

// A pattern track over the whole song, its voice-led chords carried across the sections (and over those it rests in), answering the lead in its rests if it is an answer, holding its last bar if the song ends on a held chord.
function songPatternTrack(style: SongStyle, part: PatternPart, planned: readonly Planned[], tonic: number, stepsPerBar: number, busy: readonly (readonly boolean[])[]): LineTrack
{
    const { register: _register, voicing: _voicing, patterns: _patterns, split: _split, ends: _ends, ...mix } = part;
    const leading: Leading = { register: part.register, shape: part.voicing ?? "close", notes: null };
    const all = planned.flatMap(({ bars }) => bars);
    const answers = style.arrangement?.answers?.includes(part.name) ?? false;
    const hold = style.arrangement?.ending === "hold";
    let at = 0;
    const line = planned.flatMap(({ section, bars, key, where }) =>
    {
        const played = sectionPattern(style, part, section);
        const sounds = plays(style, part.name, section.energy);
        return bars.map((chords, b) =>
        {
            const index = at++;
            if (!sounds) {return `_:${String(stepsPerBar)}`;}
            const choices = (chords.length === 2 ? played.split : undefined) ?? played.patterns;
            for (const pattern of choices)
            {
                let bar = patternBar(pattern, chords, tonic, played, stepsPerBar, leading, all[index + 1]?.[0]);
                if (bar === null) {continue;}
                if (answers) {bar = answerBar(bar, busy[index] ?? [], `${where}: ${part.name}`);}
                if (hold && index === all.length - 1) {bar = heldBar(bar, stepsPerBar, `${where}: ${part.name}`);}
                return bar;
            }
            throw new Error(`${where}: no pattern of ${part.name} fits the register in bar ${String(b + 1)} (key +${String(key)})`);
        });
    });
    return { ...mix, line: line.join(" | ") };
}

/** For each bar of a song (from 0), whether it is a fill bar: a section's last bar before another section, or every eighth bar of a section, but never the song's last bar. */
export function fillBars(sections: readonly { bars: number }[]): boolean[]
{
    return sections.flatMap(({ bars }, s) =>
    {
        const last = s === sections.length - 1;
        return Array.from({ length: bars }, (_, b) => last ? b < bars - 1 && (b + 1) % 8 === 0 : b === bars - 1 || (b + 1) % 8 === 0);
    });
}

// A drum track over the whole song: each section plays its bars from its own first bar where the track plays, a fill where one falls, a crash on every chorus's downbeat, and only downbeats in a held last bar.
function songDrumTrack(style: SongStyle, part: DrumPart, planned: readonly Planned[], stepsPerBar: number): DrumTrack
{
    const { fills = [], crash, ending } = style.arrangement ?? {};
    const silent = ".".repeat(stepsPerBar);
    const filled = fillBars(planned.map(({ bars }) => ({ bars: bars.length })));
    let fill = 0;
    let at = 0;
    const drum = planned.flatMap(({ section, bars }, s) =>
    {
        const own = sectionDrum(style, part, section);
        const here = plays(style, part.name, section.energy);
        const next = planned[s + 1];
        return bars.map((_, b) =>
        {
            const index = at++;
            let bar = here ? own[b % own.length] ?? silent : silent;
            if (filled[index] && fills.length > 0)
            {
                const written = fills[fill % fills.length]?.[part.name];
                fill++;
                const entering = b === bars.length - 1 && next !== undefined && plays(style, part.name, next.section.energy);
                if (written !== undefined && (here || entering)) {bar = written;}
            }
            if (part.name === crash && ((section.name === "chorus" && b === 0) || (ending === "hold" && index === filled.length - 1))) {bar = `9${bar.slice(1)}`;}
            if (ending === "hold" && index === filled.length - 1) {bar = bar.slice(0, 1) + ".".repeat(stepsPerBar - 1);}
            return bar;
        });
    });
    return { ...part, drum };
}

// For each bar of the song, the steps an answer leaves to the lead: each note's first beat (a note held longer leaves the rest of it free).
function leadBusy(planned: readonly Planned[], melodies: readonly string[], mode: Mode, stepsPerBar: number, beat: number): boolean[][]
{
    return planned.flatMap(({ where }, index) => melodyBars(melodies[index] ?? "", mode, where).map(bar =>
    {
        const busy = Array.from({ length: stepsPerBar }, () => false);
        let at = 0;
        for (const token of bar)
        {
            if (token.offset !== null) {busy.fill(true, at, at + Math.min(token.length, beat));}
            at += token.length;
        }
        return busy;
    }));
}

// The points of a lane set by energy over the whole song: each section at its energy's value, a pre-chorus moving to the next section's, a fading last section falling to `fade`; a change between sections lands on the section's first bar, 0.01 bar after the one before.
function energyPoints(values: readonly number[], planned: readonly Planned[], fade: number | null): [number, number][]
{
    const points: [number, number][] = [];
    let bar = 0;
    planned.forEach(({ section, bars }, s) =>
    {
        const start = values[section.energy - 1] ?? 1;
        const next = planned[s + 1];
        const end = fade !== null && !next ? fade : section.name === "pre" && next ? values[next.section.energy - 1] ?? start : start;
        const before = points.at(-1);
        if (before && before[1] !== start) {before[0] = bar - 0.01;}
        if (!before || before[1] !== start) {points.push([bar, start]);}
        bar += bars.length;
        points.push([bar, end]);
    });
    return points;
}

// The tracks with the arrangement's lanes added, and a level lane falling to nothing across the last section on every track of a song that fades.
function arrangedLanes(style: SongStyle, planned: readonly Planned[], tracks: readonly Track[]): Track[]
{
    const { lanes = [], ending } = style.arrangement ?? {};
    return tracks.map(track =>
    {
        const own = lanes.filter(lane => lane.track === track.name);
        if (ending === "fade" && !own.some(lane => lane.param === "level")) {own.push({ track: track.name, param: "level", values: [1, 1, 1, 1, 1] });}
        if (own.length === 0) {return track;}
        const allowed = laneParams(track);
        const added = own.map((lane): Lane =>
        {
            if (!allowed.includes(lane.param) || track.lanes?.some(entry => entry.param === lane.param)) {throw new Error(`song style ${style.id}: ${track.name} can't take a "${lane.param}" lane`);}
            return { param: lane.param, points: energyPoints(lane.values, planned, ending === "fade" && lane.param === "level" ? 0 : null) };
        });
        return { ...track, lanes: [...track.lanes ?? [], ...added] };
    });
}

/** A section's melody bar by bar, each note's offset in semitones above the section's tonic (null for a rest), with its length and marks; throws on a bad degree. */
export function melodyBars(melody: string, mode: Mode, where: string): { offset: number | null; length: number; marks: string }[][]
{
    return melody.split("|").map(bar => tokens(bar, `${where} melody`).map(token =>
    {
        if (token.body === "_") {return { length: token.length, marks: token.marks, offset: null };}
        const [, accidental, degree, marks] = /^([#b]?)([1-7])([',]*)$/.exec(token.body) ?? [];
        if (degree === undefined || marks === undefined) {throw new Error(`${where}: bad degree "${token.body}"`);}
        return { length: token.length, marks: token.marks, offset: degreeOffset(mode, Number(degree)) + (accidental === "#" ? 1 : accidental === "b" ? -1 : 0) + octaves(marks) };
    }));
}

// The melody as the lead plays it: one octave for the whole song, the one that fits its range with every key change, nearest the middle.
function songLeadTrack(lead: LeadPart, planned: readonly Planned[], melodies: readonly string[], mode: Mode, tonic: number): LineTrack
{
    const { range, ...mix } = lead;
    const bars = planned.flatMap(({ bars: chords, key, where }, index) =>
    {
        const lines = melodyBars(melodies[index] ?? "", mode, where);
        if (lines.length !== chords.length) {throw new Error(`${where}: its melody has ${String(lines.length)} bars, wants ${String(chords.length)}`);}
        return lines.map(bar => bar.map(token => ({ ...token, offset: token.offset === null ? null : key + token.offset })));
    });
    const offsets = bars.flat().flatMap(token => token.offset === null ? [] : [token.offset]);
    if (offsets.length === 0) {throw new Error("a song's melody has no note");}
    const [low, high] = [Math.min(...offsets), Math.max(...offsets)];
    const middle = (range[0] + range[1]) / 2;
    let base: number | null = null;
    for (let at = tonic; at < 128; at += 12)
    {
        const fits = at + low >= range[0] && at + high <= range[1];
        if (fits && (base === null || Math.abs(at + (low + high) / 2 - middle) < Math.abs(base + (low + high) / 2 - middle))) {base = at;}
    }
    if (base === null) {throw new Error(`the song's melody doesn't fit ${lead.name}'s range`);}
    const from = base;
    const line = bars.map(bar => bar.map(token => `${token.offset === null ? "_" : noteName(from + token.offset)}:${String(token.length)}${token.marks}`).join(" "));
    return { ...mix, line: line.join(" | ") };
}

/** The melody of each section of a song in scale degrees: as written, or rolled from the recipe's seed by song generator 1 (with how it was rolled); throws when a form writes some melodies but not all, a written song has a seed or a rolled one none. */
export function songMelodies(recipe: SongRecipe, blocks: SongBlocks): { melodies: string[]; rolled: SongMelody | null }
{
    const style = find(blocks.styles, recipe.style, "song style");
    const form = find(blocks.forms, recipe.form, "song form");
    const planned = plan(form);
    const written = form.sections.filter(section => section.melody !== undefined).length;
    if (written === form.sections.length)
    {
        if (recipe.seed !== undefined) {throw new Error(`song form ${form.id} writes its melody, so a seed has nothing to roll`);}
        if (form.hook !== undefined) {throw new Error(`song form ${form.id} writes its melody, so it has no hook to roll it on`);}
        if (recipe.hook !== undefined) {throw new Error(`song form ${form.id} writes its melody, so a hook seed has nothing to roll`);}
        return { melodies: form.sections.map(section => section.melody ?? ""), rolled: null };
    }
    if (written > 0) {throw new Error(`song form ${form.id} writes the melody of ${String(written)} of its ${String(form.sections.length)} sections; write all or none`);}
    if (recipe.seed === undefined) {throw new Error(`song form ${form.id} writes no melody, so it wants a seed`);}
    if (recipe.hook !== undefined && form.hook !== undefined) {throw new Error(`song form ${form.id} writes its hook, so a hook seed has nothing to roll`);}
    const rolled = composeSongMelody({
        sections: planned.map(({ section, bars, key }) => ({ name: section.name, bars, key })),
        mode: form.mode,
        meter: form.meter,
        tonic: pitchClass(recipe.key.tonic),
        range: style.lead.range,
        cells: style.cells,
        tensions: style.tensions ?? false,
        bends: style.bends ?? false,
        seed: recipe.seed,
        hooks: blocks.hooks,
        ...recipe.hook === undefined ? {} : { hookSeed: recipe.hook },
        ...form.hook === undefined ? {} : { hook: form.hook },
    });
    return { melodies: rolled.sections.map(bars => melodyText(bars, form.mode)), rolled };
}

// How a rolled melody was made, in words.
function rolledWords(seed: number, hookSeed: number | undefined, rolled: SongMelody): string
{
    const { from, bars } = rolled.hook;
    const hook = from === "rolled" ? "a rolled hook" : from === "written" ? "the form's hook" : `the hook ${from}`;
    const drawn = hookSeed === undefined ? "" : `, drawn from hook seed ${hookSeed.toString(36)}`;
    return ` Its melody is rolled from seed ${seed.toString(36)} by song generator 1, every chorus on ${hook} (${String(bars)} bar${bars === 1 ? "" : "s"}${drawn}).`;
}

/** Compiles a song recipe from the song blocks to one score over the whole song, its sections marked; throws on anything that doesn't fit together. */
export function compileSong(recipe: SongRecipe, blocks: SongBlocks): Score
{
    const style = find(blocks.styles, recipe.style, "song style");
    const form = find(blocks.forms, recipe.form, "song form");
    if (!style.forms.includes(form.id)) {throw new Error(`song style ${style.id} has no form ${form.id}`);}
    if (recipe.key.mode !== form.mode) {throw new Error(`song form ${form.id} is in ${form.mode}, not ${recipe.key.mode}`);}
    if (form.meter !== style.meter) {throw new Error(`song form ${form.id} is in ${form.meter}, song style ${style.id} in ${style.meter}`);}
    if (recipe.tempo < style.tempo[0] || recipe.tempo > style.tempo[1]) {throw new Error(`song style ${style.id} plays at ${String(style.tempo[0])} to ${String(style.tempo[1])} BPM, not ${String(recipe.tempo)}`);}
    checkFeels(style);
    const meter = meters[style.meter];
    checkArrangement(style, meter.bar);
    const tonic = pitchClass(recipe.key.tonic);
    const planned = plan(form);
    const { melodies, rolled } = songMelodies(recipe, blocks);
    const busy = leadBusy(planned, melodies, form.mode, meter.bar, meter.beat);
    const tracks = arrangedLanes(style, planned, [
        songLeadTrack(style.lead, planned, melodies, form.mode, tonic),
        ...style.tracks.map(part => "drum" in part ? songDrumTrack(style, part, planned, meter.bar) : songPatternTrack(style, part, planned, tonic, meter.bar, busy)),
    ]);
    let bar = 0;
    const sections = planned.map(({ section, bars }) =>
    {
        const marked: ScoreSection = { name: section.name, bar, bars: bars.length, energy: section.energy };
        bar += bars.length;
        return marked;
    });
    return {
        id: encodeSong(recipe),
        name: recipe.seed === undefined ? form.name : `${form.name} · seed ${recipe.seed.toString(36)}${recipe.hook === undefined ? "" : ` · hook ${recipe.hook.toString(36)}`}`,
        style: style.name,
        key: keyName(recipe.key),
        tempo: recipe.tempo,
        meter: style.meter,
        blurb: `A song: the ${style.name} style in the ${form.name} form (${formWords(form)}).${rolled && recipe.seed !== undefined ? rolledWords(recipe.seed, recipe.hook, rolled) : ""}`,
        bars: bar,
        stepsPerBar: meter.bar,
        stepSeconds: 60 / recipe.tempo / meter.beat,
        ...style.swing === undefined ? {} : { swing: style.swing },
        roomSeconds: style.roomSeconds,
        echo: style.echo,
        ...style.production ? { production: style.production } : {},
        sections,
        trim: 1,
        tracks,
    };
}

// Song links have a version of their own, a letter, so they never read as loop recipe links;
// the fields after it are tagged by a letter as in recipe links, a seed as "r" and a hook seed as
// "h", both base 36. Song
// generator 1 has no version field yet: its rules may change until the first song listen.
const songVersion = "a";
const idPattern = /^[a-z0-9-]+$/;
const maxSeed = 0xFF_FF_FF_FF;

/** A song recipe as a short URL-safe string, e.g. "a.stest-pop.ftest-song.kcM.t112", or with a seed and a hook seed, "a.stest-pop.ftest-roll.kcM.t112.r2s8f.h9k". */
export function encodeSong(recipe: SongRecipe): string
{
    for (const id of [recipe.style, recipe.form])
    {
        if (!idPattern.test(id)) {throw new Error(`id "${id}" is not lowercase letters, digits and "-"`);}
    }
    if (!Number.isInteger(recipe.tempo) || recipe.tempo <= 0) {throw new Error(`tempo ${String(recipe.tempo)} is not a whole number of beats`);}
    for (const seed of [recipe.seed, recipe.hook])
    {
        if (seed !== undefined && !(Number.isInteger(seed) && seed >= 0 && seed <= maxSeed)) {throw new Error(`seed ${String(seed)} is not a whole number from 0 to ${String(maxSeed)}`);}
    }
    if (recipe.hook !== undefined && recipe.seed === undefined) {throw new Error("a hook seed wants a melody seed beside it");}
    pitchClass(recipe.key.tonic);
    const seeds = [...recipe.seed === undefined ? [] : [`r${recipe.seed.toString(36)}`], ...recipe.hook === undefined ? [] : [`h${recipe.hook.toString(36)}`]];
    return [songVersion, `s${recipe.style}`, `f${recipe.form}`, `k${keyField(recipe.key)}`, `t${String(recipe.tempo)}`, ...seeds].join(".");
}

// A song link's seed field, base 36, or none; throws on one that isn't a seed.
function decodeSeed(field: string | undefined): number | undefined
{
    if (field === undefined) {return undefined;}
    if (!/^[0-9a-z]{1,7}$/.test(field) || Number.parseInt(field, 36) > maxSeed) {throw new Error(`bad seed "${field}"`);}
    return Number.parseInt(field, 36);
}

// A song link's melody and hook seeds, each only if it has one; throws on a hook seed with no melody seed.
function decodeSeeds(melody: string | undefined, hook: string | undefined): { seed?: number; hook?: number }
{
    const seed = decodeSeed(melody);
    const hookSeed = decodeSeed(hook);
    if (hookSeed !== undefined && seed === undefined) {throw new Error("a song link's hook seed wants a melody seed beside it");}
    return { ...seed === undefined ? {} : { seed }, ...hookSeed === undefined ? {} : { hook: hookSeed } };
}

/** The song recipe a string from `encodeSong` names; throws on a string that isn't one. */
export function decodeSong(text: string): SongRecipe
{
    const [head, ...fields] = text.split(".");
    if (head !== songVersion) {throw new Error(`song link version "${head ?? ""}" is not ${songVersion}`);}
    const values = new Map(fields.map(field => [field.charAt(0), field.slice(1)]));
    if (values.size !== fields.length) {throw new Error("a song link field appears twice");}
    if ([...values.keys()].some(tag => !"sfktrh".includes(tag) || tag === "")) {throw new Error("a song link has an unknown field");}
    const style = values.get("s") ?? "";
    const form = values.get("f") ?? "";
    const tempo = values.get("t") ?? "";
    if (!idPattern.test(style) || !idPattern.test(form)) {throw new Error("a song link needs a style and a form");}
    if (!/^[1-9]\d*$/.test(tempo)) {throw new Error("a song link needs a tempo");}
    return { style, form, key: decodeKey(values.get("k") ?? ""), tempo: Number(tempo), ...decodeSeeds(values.get("r"), values.get("h")) };
}

/** The section of a song a bar (from 0) falls in, and the bar within it (from 0); null for a loop or a bar outside it. */
export function sectionAt(score: Score, bar: number): { section: ScoreSection; index: number; bar: number } | null
{
    const sections = score.sections ?? [];
    const index = sections.findIndex(section => bar >= section.bar && bar < section.bar + section.bars);
    const section = sections[index];
    return section ? { section, index, bar: bar - section.bar } : null;
}

/** The index of a song's loudest section by energy, the last of the fullest (normally the last chorus); throws for a loop. */
export function loudestSection(score: Score): number
{
    const sections = score.sections ?? [];
    if (sections.length === 0) {throw new Error(`${score.name} is no song`);}
    let loudest = 0;
    sections.forEach((section, index) =>
    {
        if (section.energy >= (sections[loudest]?.energy ?? 0)) {loudest = index;}
    });
    return loudest;
}

// A lane over bars `from` to `from + bars` of the song, as a lane over a score of those bars alone.
function sliceLane(lane: Lane, from: number, bars: number): Lane
{
    const inside = lane.points.filter(([bar]) => bar > from && bar < from + bars).map(([bar, level]) => [bar - from, level] as const);
    return { ...lane, points: [[0, laneValue(lane, from)], ...inside, [bars, laneValue(lane, from + bars)]] };
}

/** One section of a song as a score of its own, its bars alone (or only its first `first` bars), for levelling: every track's bars cut out (a glide into its first note dropped, having no note before it), lanes cut to match. */
export function sectionScore(score: Score, index: number, first?: number): Score
{
    const section = score.sections?.[index];
    if (!section) {throw new Error(`${score.name} has no section ${String(index + 1)}`);}
    const { bar } = section;
    const bars = Math.max(1, Math.min(section.bars, first ?? section.bars));
    const tracks = score.tracks.map((track): Track =>
    {
        const lanes = track.lanes ? { lanes: track.lanes.map(lane => sliceLane(lane, bar, bars)) } : {};
        if ("drum" in track) {return { ...track, ...lanes, drum: Array.from({ length: bars }, (_, b) => track.drum[(bar + b) % track.drum.length] ?? "") };}
        const all = track.line.split("|");
        const cut = Array.from({ length: bars }, (_, b) => all[(bar + b) % all.length] ?? "");
        cut[0] = (cut[0] ?? "").replace(/^(\s*\S+?:\d+[^\s~]*)~/, "$1");
        return { ...track, ...lanes, line: cut.join("|") };
    });
    const { sections: _sections, ...loop } = score;
    return { ...loop, id: `${score.id}#${String(index + 1)}`, name: `${score.name} (${section.name})`, bars, tracks };
}
