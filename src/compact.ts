// The compact Workshop, for phones, short windows and enlarged text: some parts of the console move to
// other places in it, so the page reads and tabs in the order it is seen.

/** The window the compact Workshop is for; `style.css` uses the same query. In em, so enlarged text counts. */
export const compactQuery = "(width <= 62.5em) or (height < 44em)";

/** A part of the console and the place it moves to in the compact arrangement. */
export type Move = readonly [part: HTMLElement, home: HTMLElement];

/** Moves each part into its home while `query` matches and back to where it stood when it stops, then tells `changed`. */
export function wireCompact(query: MediaQueryList, moves: readonly Move[], changed: (compact: boolean) => void): void
{
    // A mark before each part remembers where it stands in the wide arrangement.
    const marks = moves.map(([part]) =>
    {
        const mark = document.createComment("");
        part.before(mark);
        return mark;
    });
    const apply = (): void =>
    {
        const focused = document.activeElement;
        moves.forEach(([part, home], index) =>
        {
            if (query.matches) {home.append(part);}
            else {marks[index]?.after(part);}
        });
        // Moving a part takes the focus from the control in it; give it back.
        if (focused instanceof HTMLElement && focused !== document.activeElement) {focused.focus({ preventScroll: true });}
        changed(query.matches);
    };
    apply();
    query.addEventListener("change", apply);
}
