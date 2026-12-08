// The song generator's checks: over 200 seeds per song style, shared out among its rolled forms,
// in a key that moves with the seed, every song compiles in range and to the same notes twice; every chorus states the
// hook at its start and its middle; a later verse over the first verse's chords keeps its opening
// bar and changes at least one other; the first chorus sits higher on average than the first
// verse; no move is wider than an octave, or than a fifth across a bar line or into a section
// without a rest between, and a leap of a fourth or more turns back by step; and no note clashes
// with its chord: strong beats on chord tones (or tensions where the style allows them), every note
// in the scale over its chord, a weak note outside the chord reached and left by step, and no cross
// relation. A form's written hook is stated as written.

import { instrumentProblems, outOfRange } from "./check.ts";
import type { Chord, Key, Mode } from "./harmony.ts";
import { meters, parseChord, tonicName } from "./harmony.ts";
import { chordAt, isCrossRelation, strongSteps } from "./melody.ts";
import type { SongBlocks, SongRecipe, SongStyle } from "./song.ts";
import { compileSong, melodyBars, songMelodies } from "./song.ts";
import { inSection, isChordTone, isTension, scaleOver } from "./song-melody.ts";
import { songBlocks } from "./songs/index.ts";

/** Seeds checked per song style, shared out among its rolled forms. */
const songSeeds = 200;

// A section's notes as the check reads them: its bars of (offset above the section's tonic or null, length).
type Bars = { offset: number | null; length: number }[][];

interface Section {
    name: string;
    key: number;
    chords: Chord[][];
    bars: Bars;
    text: string[];
}

// The song's sections with their chords (from the section's tonic), notes and bar texts.
function sectionsOf(recipe: SongRecipe, blocks: SongBlocks, melodies: readonly string[], mode: Mode): Section[]
{
    const form = blocks.forms.find(entry => entry.id === recipe.form);
    let key = 0;
    return (form?.sections ?? []).map((section, index) =>
    {
        key += section.key ?? 0;
        const sectionKey = key;
        const chords = section.chords.trim().split(/\s+/).map(bar => bar.split("-"));
        const melody = melodies[index] ?? "";
        return { name: section.name, key: sectionKey, chords: chords.map(bar => bar.map(numeral => inSection(parseChord(numeral, mode, sectionKey), sectionKey))), bars: melodyBars(melody, mode, section.name), text: melody.split("|").map(bar => bar.trim()) };
    });
}

const noteOffsets = (bars: Bars): number[] => bars.flat().flatMap(note => note.offset === null ? [] : [note.offset]);
const mean = (values: readonly number[]): number => values.reduce((sum, value) => sum + value, 0) / Math.max(1, values.length);

// The hook at each chorus's start and middle, the same in every chorus, and stated at least three times.
function hookProblems(sections: readonly Section[], bars: number): string[]
{
    const choruses = sections.filter(section => section.name === "chorus");
    const hook = choruses[0]?.text.slice(0, bars) ?? [];
    const found: string[] = [];
    let statements = 0;
    choruses.forEach((chorus, c) =>
    {
        for (const at of [0, chorus.text.length / 2])
        {
            if (JSON.stringify(chorus.text.slice(at, at + bars)) === JSON.stringify(hook)) {statements++;}
            else {found.push(`chorus ${String(c + 1)} doesn't state its hook at bar ${String(at + 1)}`);}
        }
    });
    if (statements < 3) {found.push(`its hook is stated ${String(statements)} times, wants three or more`);}
    return found;
}

// A later verse over the first verse's chords shares its opening bar and differs in another.
function verseProblems(sections: readonly Section[]): { problems: string[]; pairs: number }
{
    const verses = sections.filter(section => section.name === "verse");
    const first = verses[0];
    const found: string[] = [];
    let pairs = 0;
    for (const [v, verse] of verses.slice(1).entries())
    {
        if (!first || JSON.stringify(verse.chords) !== JSON.stringify(first.chords)) {continue;}
        pairs++;
        if (verse.text[0] !== first.text[0]) {found.push(`verse ${String(v + 2)} doesn't share verse 1's opening bar`);}
        if (JSON.stringify(verse.text) === JSON.stringify(first.text)) {found.push(`verse ${String(v + 2)} is verse 1 again`);}
    }
    return { problems: found, pairs };
}

// Moves between notes across the whole song, by their pitches over the song's tonic.
function motionProblems(sections: readonly Section[], stepsPerBar: number): { problems: string[]; widest: number; span: number }
{
    const notes: { pitch: number; afterRest: boolean; crossesBar: boolean; where: string }[] = [];
    let afterRest = true;
    sections.forEach((section, s) =>
    {
        section.bars.forEach((bar, b) =>
        {
            let crossesBar = true;
            let total = 0;
            for (const note of bar)
            {
                total += note.length;
                if (note.offset === null) {afterRest = true;}
                else
                {
                    notes.push({ pitch: note.offset + section.key, afterRest, crossesBar, where: `section ${String(s + 1)} (${section.name}) bar ${String(b + 1)}` });
                    afterRest = false;
                }
                crossesBar = false;
            }
            if (total !== stepsPerBar) {notes.push({ pitch: Number.NaN, afterRest: true, crossesBar: true, where: `section ${String(s + 1)} bar ${String(b + 1)} has ${String(total)} steps` });}
        });
    });
    const found: string[] = [];
    let widest = 0;
    notes.forEach((note, i) =>
    {
        if (Number.isNaN(note.pitch)) {found.push(note.where);}
        const before = notes[i - 1];
        const after = notes[i + 1];
        if (!before || note.afterRest) {return;}
        const move = note.pitch - before.pitch;
        widest = Math.max(widest, Math.abs(move));
        if (Math.abs(move) > (note.crossesBar ? 7 : 12)) {found.push(`${note.where}: a move of ${String(Math.abs(move))} semitones${note.crossesBar ? " across a bar line" : ""} with no rest before it`);}
        if (Math.abs(move) >= 5 && after && !after.afterRest)
        {
            const back = after.pitch - note.pitch;
            if (!(Math.abs(back) >= 1 && Math.abs(back) <= 2 && Math.sign(back) === -Math.sign(move))) {found.push(`${note.where}: a leap that doesn't turn back by step`);}
        }
    });
    const pitches = notes.map(note => note.pitch);
    return { problems: found, widest, span: Math.max(...pitches) - Math.min(...pitches) };
}

// Each note against its chords, in its section's own key.
function harmonyProblems(sections: readonly Section[], style: SongStyle, mode: Mode): string[]
{
    const { bar: stepsPerBar } = meters[style.meter];
    const found: string[] = [];
    sections.forEach((section, s) =>
    {
        let previous: number | null = null;
        let previousPassing = false;
        let afterRest = true;
        section.bars.forEach((bar, b) =>
        {
            const chords = section.chords[b] ?? [];
            const where = `section ${String(s + 1)} (${section.name}) bar ${String(b + 1)}`;
            let start = 0;
            for (const note of bar)
            {
                const begin = start;
                start += note.length;
                if (note.offset === null)
                {
                    afterRest = true;
                    continue;
                }
                const pc = (note.offset % 12 + 12) % 12;
                const onset = chordAt(chords, begin, stepsPerBar);
                const strong = strongSteps(style.meter, chords.length).filter(step => step >= begin && step < start).map(step => chordAt(chords, step, stepsPerBar));
                if (strong.some(chord => chord && !isChordTone(chord, pc) && !(style.tensions === true && isTension(chord, pc, mode)))) {found.push(`${where} step ${String(begin)}: a strong beat off its chord`);}
                if (onset && !scaleOver(onset, mode).has(pc)) {found.push(`${where} step ${String(begin)}: clashes with its chord`);}
                const passing = strong.length === 0 && onset !== undefined && !isChordTone(onset, pc);
                if (previous !== null)
                {
                    const size = Math.abs(note.offset - previous);
                    if (isCrossRelation(previous, note.offset, 0, mode)) {found.push(`${where} step ${String(begin)}: a cross relation`);}
                    if (!afterRest && size > 2 && (passing || previousPassing)) {found.push(`${where} step ${String(begin)}: a note off its chord not reached or left by step`);}
                }
                previous = note.offset;
                previousPassing = passing;
                afterRest = false;
            }
        });
    });
    return found;
}

// The forms whose melody is rolled.
const rolledForms = (blocks: SongBlocks): string[] => blocks.forms.filter(form => form.sections.every(section => section.melody === undefined)).map(form => form.id);

/** Every song generator check: a line to print and the problems found. */
export function songMelodyCheck(): { line: string; problems: string[] }
{
    const problems: string[] = [];
    const hooks = new Map<string, number>();
    let songs = 0;
    let pairs = 0;
    let widest = 0;
    let span = 0;
    const lift: number[] = [];
    for (const style of songBlocks.styles)
    {
        const own = rolledForms(songBlocks).filter(id => style.forms.includes(id));
        for (const formId of own)
        {
            const form = songBlocks.forms.find(entry => entry.id === formId);
            if (!form) {continue;}
            for (let seed = 0; seed < Math.ceil(songSeeds / own.length); seed++)
            {
                const key: Key = { tonic: tonicName(seed * 7 % 12), mode: form.mode };
                const recipe: SongRecipe = { style: style.id, form: form.id, key, tempo: Math.round((style.tempo[0] + style.tempo[1]) / 2), seed };
                const where = `${style.id} × ${form.id} seed ${String(seed)}`;
                try
                {
                    const score = compileSong(recipe, songBlocks);
                    songs++;
                    const found = [...outOfRange(score), ...instrumentProblems(score)];
                    if (JSON.stringify(compileSong(recipe, songBlocks)) !== JSON.stringify(score)) {found.push("compiles to other notes the second time");}
                    const { melodies, rolled } = songMelodies(recipe, songBlocks);
                    if (!rolled) {throw new Error("its melody isn't rolled");}
                    hooks.set(rolled.hook.from === "rolled" ? "rolled" : "from the list", (hooks.get(rolled.hook.from === "rolled" ? "rolled" : "from the list") ?? 0) + 1);
                    const sections = sectionsOf(recipe, songBlocks, melodies, form.mode);
                    found.push(...hookProblems(sections, rolled.hook.bars));
                    const verses = verseProblems(sections);
                    pairs += verses.pairs;
                    found.push(...verses.problems);
                    const [verse, chorus] = ["verse", "chorus"].map(name => sections.find(section => section.name === name));
                    if (verse && chorus)
                    {
                        const difference = mean(noteOffsets(chorus.bars)) + chorus.key - mean(noteOffsets(verse.bars)) - verse.key;
                        lift.push(difference);
                        if (difference <= 0) {found.push(`its first chorus sits ${difference.toFixed(1)} semitones above its first verse on average, wants higher`);}
                    }
                    const motion = motionProblems(sections, score.stepsPerBar);
                    widest = Math.max(widest, motion.widest);
                    span = Math.max(span, motion.span);
                    found.push(...motion.problems, ...harmonyProblems(sections, style, form.mode));
                    problems.push(...found.slice(0, 3).map(problem => `${where}: ${problem}`));
                }
                catch (error)
                {
                    problems.push(`${where}: ${String(error)}`);
                }
            }
        }
    }
    problems.push(...writtenHookProblems());
    const shares = [...hooks].map(([from, count]) => `${from} ${(count / Math.max(1, songs) * 100).toFixed(0)} %`).join(", ");
    return {
        line: `${String(songs)} rolled songs by song generator 1 (${String(songSeeds)} seeds per song style, shared out among its forms): every chorus states its hook at its start and middle (${shares}), ${String(pairs)} later verses keep verse 1's opening and change a bar, the chorus sits higher than the verse (by ${mean(lift).toFixed(1)} semitones on average, least ${Math.min(...lift).toFixed(1)}), no wide join without a rest, no clash, no cross relation, the same notes twice; widest move ${String(widest)} semitones, widest span ${String(span)}; a written hook is stated as written`,
        problems: problems.map(problem => `song melody: ${problem}`),
    };
}

// A form's written hook is what every chorus starts with, its notes as written up to an octave.
function writtenHookProblems(): string[]
{
    const hook = "3:4 5:4 1':8";
    const blocks: SongBlocks = { ...songBlocks, forms: songBlocks.forms.map(form => form.id === "test-roll" ? { ...form, hook } : form) };
    const wanted = noteOffsets(melodyBars(hook, "major", "hook"));
    const found: string[] = [];
    for (let seed = 0; seed < 20; seed++)
    {
        const recipe: SongRecipe = { style: "test-pop", form: "test-roll", key: { tonic: "c", mode: "major" }, tempo: 112, seed };
        try
        {
            const { melodies, rolled } = songMelodies(recipe, blocks);
            if (rolled?.hook.from !== "written") {found.push(`seed ${String(seed)}: the written hook isn't taken`);}
            for (const index of rolled?.hook.at ?? [])
            {
                const stated = noteOffsets(melodyBars(melodies[index]?.split("|")[0] ?? "", "major", "chorus"));
                const shift = (stated[0] ?? 0) - (wanted[0] ?? 0);
                if (shift % 12 !== 0 || stated.some((offset, i) => offset - shift !== wanted[i])) {found.push(`seed ${String(seed)}: section ${String(index + 1)} doesn't start with the written hook`);}
            }
        }
        catch (error)
        {
            found.push(`seed ${String(seed)} with a written hook: ${String(error)}`);
        }
    }
    return found;
}
