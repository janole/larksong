// Small helpers the hand-written scores use to spell accompaniments out from chord names. They run
// once when a score is defined: the score itself holds only the resulting strings.

/** One bar per chord name of a progression, from a table of bars by chord name, as a track line. */
export function seq(progression: string, table: Readonly<Record<string, string>>): string
{
    return progression.trim().split(/\s+/).map(name =>
    {
        const bar = table[name];
        if (bar === undefined) {throw new Error(`no bar for ${name}`);}
        return bar;
    }).join(" | ");
}

/** `count` notes of `length` steps each, cycling through a space-separated list of notes. */
export function cyc(notes: string, count: number, length: number): string
{
    const list = notes.split(" ");
    return Array.from({ length: count }, (_, i) => `${list[i % list.length] ?? ""}:${String(length)}`).join(" ");
}

/** A table with `make` applied to every entry. */
export function each(table: Readonly<Record<string, string>>, make: (value: string) => string): Record<string, string>
{
    return Object.fromEntries(Object.entries(table).map(([name, value]) => [name, make(value)]));
}
