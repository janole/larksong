// Voice leading: a chord voiced in a track's register so each voice moves to the nearest tone of
// the next chord, in the shape the style asks for.

/** How a voice-led chord's notes are spread: within an octave, the close voicing's second-highest note dropped an octave, or open with room between the voices. */
export type Voicing = "close" | "drop2" | "spread";

// Whether sorted notes have a shape: close within an octave; drop-2 a close voicing with its
// second-highest note an octave down (so the lowest an octave up lands second from the top); spread
// over an octave with at least a minor third between neighbours.
function hasShape(notes: readonly number[], shape: Voicing): boolean
{
    const span = (notes.at(-1) ?? 0) - (notes[0] ?? 0);
    if (shape === "close") {return span < 12;}
    if (shape === "spread") {return span >= 12 && notes.slice(1).every((note, i) => note - (notes[i] ?? note) >= 3);}
    const lowest = (notes[0] ?? 0) + 12;
    const lifted = [...notes.slice(1), lowest].sort((a, b) => a - b);
    return notes.length >= 3 && (lifted.at(-1) ?? 0) - (lifted[0] ?? 0) < 12 && lifted.at(-2) === lowest;
}

/** How far each voice moves from one sorted voicing to the next: voice by voice when they have as many notes, else each note to the nearest of the other chord, both ways. */
export function voiceMoves(from: readonly number[], to: readonly number[]): number[]
{
    if (from.length === to.length) {return from.map((note, i) => Math.abs((to[i] ?? note) - note));}
    const nearest = (note: number, chord: readonly number[]): number => Math.min(...chord.map(other => Math.abs(other - note)));
    return [...from.map(note => nearest(note, to)), ...to.map(note => nearest(note, from))];
}

// Every way to sound each pitch class once inside the register, sorted.
function candidates(pitchClasses: readonly number[], low: number, high: number): number[][]
{
    let found: number[][] = [[]];
    for (const pc of pitchClasses)
    {
        const notes: number[] = [];
        for (let note = low + ((pc - low) % 12 + 12) % 12; note <= high; note += 12) {notes.push(note);}
        if (notes.length === 0) {throw new Error(`a register from ${String(low)} to ${String(high)} has no room for every tone of a chord`);}
        found = found.flatMap(partial => notes.map(note => [...partial, note]));
    }
    return found.map(notes => notes.sort((a, b) => a - b));
}

/**
 * A chord's pitch classes voiced in a register: the voicing nearest the register's middle in the
 * shape for a first chord, and after `from` the one whose voices move least, none by more than a
 * fifth, with a slight pull towards the middle so a progression doesn't drift to an edge. Without
 * such a voicing it gives up the shape first, then the fifth.
 */
export function leadVoices(pitchClasses: readonly number[], register: readonly [number, number], shape: Voicing, from: readonly number[] | null): number[]
{
    const [low, high] = register;
    const middle = (low + high) / 2;
    const off = (notes: readonly number[]): number => Math.abs(notes.reduce((sum, note) => sum + note, 0) / notes.length - middle);
    const cost = (notes: readonly number[]): number => from === null ? off(notes) : voiceMoves(from, notes).reduce((sum, move) => sum + move, 0) + 0.1 * off(notes);
    const all = candidates([...new Set(pitchClasses)], low, high);
    const near = (notes: readonly number[]): boolean => from === null || Math.max(...voiceMoves(from, notes)) <= 7;
    const tiers = [
        all.filter(notes => hasShape(notes, shape) && near(notes)),
        all.filter(notes => near(notes)),
        all.filter(notes => hasShape(notes, shape)),
        all,
    ];
    const pool = tiers.find(tier => tier.length > 0) ?? all;
    let best = pool[0] ?? [];
    for (const notes of pool) {if (cost(notes) < cost(best)) {best = notes;}}
    return best;
}
