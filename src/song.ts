// A song recipe names a song style, a written form, a key and a tempo, and compiles to one
// ordinary score that covers the whole song: every section's bars in order, with no loop inside
// it. The score marks its sections, so the player plays it once and stops, the console shows
// where it is, and the page levels it on its loudest section before it plays.
//
// A form is an ordered list of sections, each with its chords (as a progression writes them, see
// recipe.ts), its energy and, if it has one, its feel (a half-time chorus plays the style's
// half-time patterns) and its key change. Either every section writes its melody in scale degrees,
// or none does and the recipe's seed rolls them with song generator 1 (see song-melody.ts), with
// the form's written hook, if it has one, or one from the hook list or the seed.

import { laneValue } from "./expression.ts";
import type { Chord, Key, Meter, Mode } from "./harmony.ts";
import { degreeOffset, keyName, meters, noteName, pitchClass } from "./harmony.ts";
import type { RhythmCells } from "./melody.ts";
import type { DrumPart, Leading, LeadPart, PartPatterns, PatternPart } from "./recipe.ts";
import { chordBars, decodeKey, keyField, octaves, patternBar, tokens } from "./recipe.ts";
import type { DrumTrack, Lane, LineTrack, Production, Score, ScoreSection, Track } from "./score.ts";
import type { SongHook, SongMelody } from "./song-melody.ts";
import { composeSongMelody, melodyText } from "./song-melody.ts";

/** The sections a song is made of. */
export type SectionName = "intro" | "verse" | "pre" | "chorus" | "bridge" | "solo" | "outro";

/** Every section name, in the order a song usually takes them. */
export const sectionNames: readonly SectionName[] = ["intro", "verse", "pre", "chorus", "bridge", "solo", "outro"];

/** A feel a section may take in place of the style's own: "half" for half time. */
export type Feel = "half";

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
    tracks: readonly (PatternPart | DrumPart)[];
    /** Per feel, by track name, the patterns a track plays instead in a section with that feel; a track not named plays as written. */
    feels?: Readonly<Partial<Record<Feel, Readonly<Record<string, PartPatterns>>>>>;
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

/** A song named by its parts. The tempo is whole beats per minute; the seed (0 to 2³² − 1) rolls the melody of a form that writes none. */
export interface SongRecipe {
    style: string;
    form: string;
    key: Key;
    tempo: number;
    seed?: number;
}

/** The blocks a song recipe is compiled from: song styles, forms and the hand-written hooks a rolled melody may take. A song has no trim file: it is levelled before it plays (see levelSong in check.ts). */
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

// What a feel gives a track to play instead, by its name, or nothing.
function feelPatterns(style: SongStyle, name: string, feel: Feel | undefined): PartPatterns | undefined
{
    return feel === undefined ? undefined : style.feels?.[feel]?.[name];
}

// A pattern track's part in a section with `feel`: the style's patterns for that feel in place of its own.
function feelPattern(style: SongStyle, part: PatternPart, feel: Feel | undefined): PatternPart
{
    const patterns = feelPatterns(style, part.name, feel);
    if (!patterns) {return part;}
    if ("drum" in patterns) {throw new Error(`song style ${style.id}: its ${String(feel)} feel gives ${part.name} drum bars`);}
    const { patterns: _patterns, split: _split, ends: _ends, ...mix } = part;
    return { ...mix, ...patterns };
}

// A drum track's part in a section with `feel`.
function feelDrum(style: SongStyle, part: DrumPart, feel: Feel | undefined): DrumPart
{
    const patterns = feelPatterns(style, part.name, feel);
    if (!patterns) {return part;}
    if (!("drum" in patterns)) {throw new Error(`song style ${style.id}: its ${String(feel)} feel gives ${part.name} patterns, not drum bars`);}
    return { ...part, drum: patterns.drum };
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

// A pattern track over the whole song, its voice-led chords carried across the sections.
function songPatternTrack(style: SongStyle, part: PatternPart, planned: readonly Planned[], tonic: number, stepsPerBar: number): LineTrack
{
    const { register: _register, voicing: _voicing, patterns: _patterns, split: _split, ends: _ends, ...mix } = part;
    const leading: Leading = { register: part.register, shape: part.voicing ?? "close", notes: null };
    const line = planned.flatMap(({ section, bars, key, where }) =>
    {
        const played = feelPattern(style, part, section.feel);
        return bars.map((chords, b) =>
        {
            const choices = (chords.length === 2 ? played.split : undefined) ?? played.patterns;
            for (const pattern of choices)
            {
                const bar = patternBar(pattern, chords, tonic, played, stepsPerBar, leading);
                if (bar !== null) {return bar;}
            }
            throw new Error(`${where}: no pattern of ${part.name} fits the register in bar ${String(b + 1)} (key +${String(key)})`);
        });
    });
    return { ...mix, line: line.join(" | ") };
}

// A drum track over the whole song: each section plays its bars from its own first bar.
function songDrumTrack(style: SongStyle, part: DrumPart, planned: readonly Planned[]): DrumTrack
{
    const drum = planned.flatMap(({ section, bars }) =>
    {
        const played = feelDrum(style, part, section.feel);
        return bars.map((_, b) => played.drum[b % played.drum.length] ?? "");
    });
    return { ...part, drum };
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
        return { melodies: form.sections.map(section => section.melody ?? ""), rolled: null };
    }
    if (written > 0) {throw new Error(`song form ${form.id} writes the melody of ${String(written)} of its ${String(form.sections.length)} sections; write all or none`);}
    if (recipe.seed === undefined) {throw new Error(`song form ${form.id} writes no melody, so it wants a seed`);}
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
        ...form.hook === undefined ? {} : { hook: form.hook },
    });
    return { melodies: rolled.sections.map(bars => melodyText(bars, form.mode)), rolled };
}

// How a rolled melody was made, in words.
function rolledWords(seed: number, rolled: SongMelody): string
{
    const { from, bars } = rolled.hook;
    const hook = from === "rolled" ? "a rolled hook" : from === "written" ? "the form's hook" : `the hook ${from}`;
    return ` Its melody is rolled from seed ${seed.toString(36)} by song generator 1, every chorus on ${hook} (${String(bars)} bar${bars === 1 ? "" : "s"}).`;
}

/** Compiles a song recipe from the song blocks to one score over the whole song, its sections marked; throws on anything that doesn't fit together. */
export function compileSong(recipe: SongRecipe, blocks: SongBlocks): Score
{
    const style = find(blocks.styles, recipe.style, "song style");
    const form = find(blocks.forms, recipe.form, "song form");
    if (recipe.key.mode !== form.mode) {throw new Error(`song form ${form.id} is in ${form.mode}, not ${recipe.key.mode}`);}
    if (form.meter !== style.meter) {throw new Error(`song form ${form.id} is in ${form.meter}, song style ${style.id} in ${style.meter}`);}
    if (recipe.tempo < style.tempo[0] || recipe.tempo > style.tempo[1]) {throw new Error(`song style ${style.id} plays at ${String(style.tempo[0])} to ${String(style.tempo[1])} BPM, not ${String(recipe.tempo)}`);}
    checkFeels(style);
    const meter = meters[style.meter];
    const tonic = pitchClass(recipe.key.tonic);
    const planned = plan(form);
    const { melodies, rolled } = songMelodies(recipe, blocks);
    const tracks: Track[] = [
        songLeadTrack(style.lead, planned, melodies, form.mode, tonic),
        ...style.tracks.map(part => "drum" in part ? songDrumTrack(style, part, planned) : songPatternTrack(style, part, planned, tonic, meter.bar)),
    ];
    let bar = 0;
    const sections = planned.map(({ section, bars }) =>
    {
        const marked: ScoreSection = { name: section.name, bar, bars: bars.length, energy: section.energy };
        bar += bars.length;
        return marked;
    });
    return {
        id: encodeSong(recipe),
        name: recipe.seed === undefined ? form.name : `${form.name} · seed ${recipe.seed.toString(36)}`,
        style: style.name,
        key: keyName(recipe.key),
        tempo: recipe.tempo,
        meter: style.meter,
        blurb: `A song: the ${style.name} style in the ${form.name} form (${formWords(form)}).${rolled && recipe.seed !== undefined ? rolledWords(recipe.seed, rolled) : ""}`,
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
// the fields after it are tagged by a letter as in recipe links, a seed as "r" and base 36. Song
// generator 1 has no version field yet: its rules may change until the first song listen.
const songVersion = "a";
const idPattern = /^[a-z0-9-]+$/;
const maxSeed = 0xFF_FF_FF_FF;

/** A song recipe as a short URL-safe string, e.g. "a.stest-pop.ftest-song.kcM.t112", or with a seed, "a.stest-pop.ftest-roll.kcM.t112.r2s8f". */
export function encodeSong(recipe: SongRecipe): string
{
    for (const id of [recipe.style, recipe.form])
    {
        if (!idPattern.test(id)) {throw new Error(`id "${id}" is not lowercase letters, digits and "-"`);}
    }
    if (!Number.isInteger(recipe.tempo) || recipe.tempo <= 0) {throw new Error(`tempo ${String(recipe.tempo)} is not a whole number of beats`);}
    if (recipe.seed !== undefined && !(Number.isInteger(recipe.seed) && recipe.seed >= 0 && recipe.seed <= maxSeed)) {throw new Error(`seed ${String(recipe.seed)} is not a whole number from 0 to ${String(maxSeed)}`);}
    pitchClass(recipe.key.tonic);
    return [songVersion, `s${recipe.style}`, `f${recipe.form}`, `k${keyField(recipe.key)}`, `t${String(recipe.tempo)}`, ...recipe.seed === undefined ? [] : [`r${recipe.seed.toString(36)}`]].join(".");
}

// A song link's seed field, base 36, or none; throws on one that isn't a seed.
function decodeSeed(field: string | undefined): number | undefined
{
    if (field === undefined) {return undefined;}
    if (!/^[0-9a-z]{1,7}$/.test(field) || Number.parseInt(field, 36) > maxSeed) {throw new Error(`bad seed "${field}"`);}
    return Number.parseInt(field, 36);
}

/** The song recipe a string from `encodeSong` names; throws on a string that isn't one. */
export function decodeSong(text: string): SongRecipe
{
    const [head, ...fields] = text.split(".");
    if (head !== songVersion) {throw new Error(`song link version "${head ?? ""}" is not ${songVersion}`);}
    const values = new Map(fields.map(field => [field.charAt(0), field.slice(1)]));
    if (values.size !== fields.length) {throw new Error("a song link field appears twice");}
    if ([...values.keys()].some(tag => !"sfktr".includes(tag) || tag === "")) {throw new Error("a song link has an unknown field");}
    const style = values.get("s") ?? "";
    const form = values.get("f") ?? "";
    const tempo = values.get("t") ?? "";
    if (!idPattern.test(style) || !idPattern.test(form)) {throw new Error("a song link needs a style and a form");}
    if (!/^[1-9]\d*$/.test(tempo)) {throw new Error("a song link needs a tempo");}
    const seed = decodeSeed(values.get("r"));
    return { style, form, key: decodeKey(values.get("k") ?? ""), tempo: Number(tempo), ...seed === undefined ? {} : { seed } };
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

/** One section of a song as a score of its own, its bars alone, for levelling: every track's bars cut out (a glide into its first note dropped, having no note before it), lanes cut to match. */
export function sectionScore(score: Score, index: number): Score
{
    const section = score.sections?.[index];
    if (!section) {throw new Error(`${score.name} has no section ${String(index + 1)}`);}
    const { bar, bars } = section;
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
