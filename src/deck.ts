// The Workshop's lower deck: at laptop height its Style and Edit keys show one panel at a time (the
// stylesheet decides when they show at all). They act as radio keys: a click or an arrow chooses.

/** Wires a deck's keys to choose the panel it shows, recorded as `data-panel` on the deck. */
export function wireDeck(deck: HTMLElement): void
{
    const keys = [...deck.querySelectorAll<HTMLButtonElement>(".cs-deck-key")];
    const choose = (chosen: HTMLButtonElement): void =>
    {
        deck.dataset.panel = chosen.dataset.panel;
        for (const key of keys)
        {
            key.setAttribute("aria-checked", String(key === chosen));
            key.tabIndex = key === chosen ? 0 : -1;
        }
    };
    for (const key of keys) {key.addEventListener("click", () => { choose(key); });}
    deck.querySelector<HTMLElement>(".cs-deck-keys")?.addEventListener("keydown", event =>
    {
        const by = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[event.key];
        const at = keys.findIndex(key => key.dataset.panel === deck.dataset.panel);
        const next = by === undefined ? undefined : keys[(at + by + keys.length) % keys.length];
        if (!next) {return;}
        event.preventDefault();
        choose(next);
        next.focus();
    });
}
