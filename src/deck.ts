// The Workshop's lower deck: at laptop height its Style and Edit keys show one panel at a time, and the
// compact Workshop adds a More key (the stylesheet decides which keys show). They act as radio keys: a
// click or an arrow chooses, and the arrows skip a key that isn't shown.

/** Wires a deck's keys to choose the panel it shows, recorded as `data-panel` on the deck; returns a way to choose one by name. */
export function wireDeck(deck: HTMLElement): (panel: string) => void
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
        const shown = keys.filter(key => key.checkVisibility());
        const at = shown.findIndex(key => key.dataset.panel === deck.dataset.panel);
        const next = by === undefined ? undefined : shown[(at + by + shown.length) % shown.length];
        if (!next) {return;}
        event.preventDefault();
        choose(next);
        next.focus();
    });
    return panel =>
    {
        const key = keys.find(candidate => candidate.dataset.panel === panel);
        if (key) {choose(key);}
    };
}
