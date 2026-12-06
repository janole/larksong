// The library page: every tune in a table grouped by style, a filter and a search over it, one
// tune playing at a time with its roll and the bar now sounding, and the tune in the URL
// (`#tune=<id>`). A `window.larksong` handle lets checks render, inspect and level tunes.

import { inspect, levelTrim, targetRms } from "./check.ts";
import { library } from "./library/index.ts";
import { Player } from "./player.ts";
import { measure } from "./render.ts";
import { drawRoll } from "./roll.ts";
import type { Score } from "./score.ts";

const player = new Player();

function element<T extends HTMLElement>(selector: string, type: new () => T): T
{
    const found = document.querySelector(selector);
    if (!(found instanceof type)) {throw new Error(`The page has no ${selector}`);}
    return found;
}

const ui = {
    stage: element(".stage", HTMLElement),
    play: element("#play", HTMLButtonElement),
    name: element("#now-name", HTMLElement),
    facts: element("#now-facts", HTMLElement),
    bar: element("#now-bar", HTMLElement),
    volume: element("#volume", HTMLInputElement),
    roll: element("#roll", HTMLElement),
    rollCanvas: element("#roll-canvas", HTMLCanvasElement),
    rollBar: element("#roll-bar", HTMLElement),
    rollHead: element("#roll-head", HTMLElement),
    styles: element("#styles", HTMLElement),
    search: element("#search", HTMLInputElement),
    tunes: element("#tunes", HTMLElement),
    empty: element("#empty", HTMLElement),
};

const styles = [...new Set(library.map(score => score.style))];
let styleFilter: string | null = null;
let selected: Score | null = null;
// The tune in the panel: the one playing, else the one selected.
let shownInPanel: Score | null = null;
const rows = new Map<Score, HTMLTableRowElement>();

/** One pass of a tune, as m:ss. */
function length(score: Score): string
{
    const seconds = Math.round(score.bars * score.stepsPerBar * score.stepSeconds);
    return `${String(Math.floor(seconds / 60))}:${String(seconds % 60).padStart(2, "0")}`;
}

function cell(text: string, className?: string): HTMLTableCellElement
{
    const td = document.createElement("td");
    td.textContent = text;
    if (className) {td.className = className;}
    return td;
}

function makeRow(score: Score): HTMLTableRowElement
{
    const row = document.createElement("tr");
    row.className = "tune";
    row.dataset.id = score.id;
    const button = document.createElement("button");
    button.type = "button";
    button.className = "row-play";
    button.setAttribute("aria-label", `Play ${score.name}`);
    button.innerHTML = "<svg viewBox=\"0 0 24 24\" aria-hidden=\"true\"><path class=\"icon-play\" d=\"M7 4.5v15l13-7.5z\"/><rect class=\"icon-stop\" x=\"6\" y=\"6\" width=\"12\" height=\"12\" rx=\"1.5\"/></svg>";
    const play = cell("", "col-play");
    play.append(button);
    const name = document.createElement("td");
    name.className = "name";
    const title = document.createElement("span");
    title.textContent = score.name;
    name.append(title);
    const rollCell = cell("", "col-roll");
    const canvas = document.createElement("canvas");
    canvas.className = "mini-roll";
    rollCell.append(canvas);
    row.append(play, name, rollCell, cell(score.key, "col-key"), cell(String(score.tempo), "col-num"), cell(score.meter, "col-meter"), cell(length(score), "col-num"));
    row.addEventListener("click", () => { toggle(score); });
    return row;
}

/** The tunes the filter and the search let through, in the order on screen: by style, then library order. */
function visible(): Score[]
{
    const query = ui.search.value.trim().toLowerCase();
    return library
        .filter(score =>
            (styleFilter === null || score.style === styleFilter)
            && (!query || `${score.name} ${score.style} ${score.key} ${score.meter}`.toLowerCase().includes(query)))
        .sort((a, b) => styles.indexOf(a.style) - styles.indexOf(b.style));
}

function renderStyles(): void
{
    ui.styles.replaceChildren();
    const choices: (string | null)[] = [null, ...styles];
    choices.forEach((style, index) =>
    {
        const button = document.createElement("button");
        button.type = "button";
        button.className = "style";
        button.setAttribute("aria-pressed", String(style === styleFilter));
        const count = style === null ? library.length : library.filter(score => score.style === style).length;
        button.innerHTML = "<span></span><small></small>";
        const [label, small] = button.children;
        if (label) {label.textContent = style ?? "All styles";}
        if (small) {small.textContent = String(count);}
        if (index < 10) {button.title = `Key ${String(index)}`;}
        button.addEventListener("click", () => { setStyle(style); });
        ui.styles.append(button);
    });
}

function setStyle(style: string | null): void
{
    styleFilter = style;
    renderStyles();
    renderTunes();
}

// A heading row per style when every style shows; a filtered view is one plain group.
function renderTunes(): void
{
    const shown = visible();
    const grouped = styleFilter === null;
    ui.tunes.replaceChildren();
    for (const style of grouped ? styles : [null])
    {
        const members = shown.filter(score => style === null || score.style === style);
        if (members.length === 0) {continue;}
        if (style !== null)
        {
            const heading = document.createElement("tr");
            heading.className = "group";
            const th = document.createElement("th");
            th.scope = "rowgroup";
            th.colSpan = 7;
            th.textContent = style;
            heading.append(th);
            ui.tunes.append(heading);
        }
        for (const score of members)
        {
            const row = rows.get(score) ?? makeRow(score);
            rows.set(score, row);
            ui.tunes.append(row);
            const canvas = row.querySelector("canvas");
            if (canvas && !canvas.dataset.drawn)
            {
                drawRoll(canvas, score, false);
                canvas.dataset.drawn = "1";
            }
        }
    }
    ui.empty.hidden = shown.length > 0;
    update();
}

// Shows a tune in the panel and the URL, playing or not.
function select(score: Score): void
{
    if (selected !== score) {rows.get(score)?.scrollIntoView({ block: "nearest" });}
    selected = score;
    if (location.hash !== `#tune=${score.id}`) {history.replaceState(null, "", `#tune=${score.id}`);}
    update();
}

function play(score: Score): void
{
    select(score);
    player.play(score);
    update();
}

/** Plays a tune, or stops it when it is the one playing. */
function toggle(score: Score): void
{
    if (player.score === score) {player.stop();}
    else {play(score);}
    update();
}

function update(): void
{
    const playing = player.score;
    for (const [score, row] of rows)
    {
        row.classList.toggle("on", score === playing);
        row.classList.toggle("selected", score === selected);
        row.querySelector("button")?.setAttribute("aria-label", `${score === playing ? "Stop" : "Play"} ${score.name}`);
    }
    const shown = playing ?? selected;
    if (shown && shown !== shownInPanel)
    {
        ui.roll.hidden = false;
        drawRoll(ui.rollCanvas, shown, true);
    }
    shownInPanel = shown;
    fitStage();
    document.body.classList.toggle("has-tune", shown !== null);
    document.body.classList.toggle("playing", playing !== null);
    ui.play.disabled = shown === null;
    ui.play.setAttribute("aria-label", playing ? `Stop ${playing.name}` : shown ? `Play ${shown.name}` : "Play");
    if (shown)
    {
        ui.name.textContent = shown.name;
        ui.facts.textContent = `${shown.style}, ${shown.key}, ${String(shown.tempo)} BPM in ${shown.meter}. ${shown.blurb}`;
        document.title = `${shown.name} · Larksong`;
    }
    if (!playing) {ui.bar.textContent = shown ? `${String(shown.bars)} bars, ${length(shown)}` : "";}
}

// Moves the selection through the tunes on screen; with `start`, the newly selected tune plays.
function step(by: number, start: boolean): void
{
    const shown = visible();
    if (shown.length === 0) {return;}
    const at = selected ? shown.indexOf(selected) : -1;
    const next = at === -1 ? (by > 0 ? shown[0] : shown.at(-1)) : shown[(at + by + shown.length) % shown.length];
    if (!next) {return;}
    if (start) {play(next);}
    else {select(next);}
}

function setVolume(value: number): void
{
    const clamped = Math.min(1.5, Math.max(0, value));
    ui.volume.value = String(clamped);
    player.setVolume(clamped);
    try
    {
        localStorage.setItem("larksong.volume", String(clamped));
    }
    catch
    {
        // A file page may not get storage; the volume then lasts the visit.
    }
}

function storedVolume(): number
{
    try
    {
        const value = Number(localStorage.getItem("larksong.volume") ?? "1");
        return Number.isFinite(value) ? value : 1;
    }
    catch
    {
        return 1;
    }
}

// Opens the tune a link names; browsers only start sound after a click or key, so it waits there.
function fromHash(): void
{
    const id = new URLSearchParams(location.hash.slice(1)).get("tune");
    const score = library.find(entry => entry.id === id);
    if (!score || score === selected) {return;}
    if (player.score) {play(score);}
    else {select(score);}
}

ui.play.addEventListener("click", () =>
{
    const score = player.score ?? selected;
    if (score) {toggle(score);}
});
ui.volume.addEventListener("input", () => { setVolume(Number(ui.volume.value)); });
ui.search.addEventListener("input", renderTunes);
window.addEventListener("hashchange", fromHash);

// Keys while the search box has focus: Escape clears it, Down or Enter go to the list.
function searchKey(event: KeyboardEvent): void
{
    if (event.key === "Escape")
    {
        ui.search.value = "";
        renderTunes();
        ui.search.blur();
    }
    else if (event.key === "ArrowDown" || event.key === "Enter")
    {
        ui.search.blur();
        step(1, event.key === "Enter");
        event.preventDefault();
    }
}

function playOrStop(): void
{
    const score = player.score ?? selected;
    if (score) {toggle(score);}
    else {step(1, true);}
}

const keys: Readonly<Record<string, () => void>> = {
    ArrowDown: () => { step(1, false); },
    j: () => { step(1, false); },
    ArrowUp: () => { step(-1, false); },
    k: () => { step(-1, false); },
    n: () => { step(1, true); },
    p: () => { step(-1, true); },
    Enter: () => { if (selected) {play(selected);} },
    " ": playOrStop,
    Escape: () => { player.stop(); },
    "/": () => { ui.search.focus(); },
    "-": () => { setVolume(Number(ui.volume.value) - 0.1); },
    "+": () => { setVolume(Number(ui.volume.value) + 0.1); },
    "=": () => { setVolume(Number(ui.volume.value) + 0.1); },
};

// A digit picks a style: 0 for all, 1 for the first and so on.
function styleKey(key: string): boolean
{
    if (!/^\d$/.test(key)) {return false;}
    const index = Number(key);
    if (index === 0) {setStyle(null);}
    else
    {
        const style = styles[index - 1];
        if (style !== undefined) {setStyle(style);}
    }
    return true;
}

document.addEventListener("keydown", event =>
{
    if (event.metaKey || event.ctrlKey || event.altKey) {return;}
    if (event.target === ui.search)
    {
        searchKey(event);
        return;
    }
    if (event.target instanceof HTMLInputElement) {return;}
    // A focused button answers Enter with its own click.
    if (event.key === "Enter" && event.target instanceof HTMLButtonElement) {return;}
    const action = keys[event.key.length === 1 ? event.key.toLowerCase() : event.key];
    if (action) {action();}
    else if (!styleKey(event.key)) {return;}
    event.preventDefault();
    update();
});

// Rows scrolled into view stop below the sticky stage, whose height changes with the window.
function fitStage(): void
{
    document.documentElement.style.setProperty("--stage", `${String(ui.stage.offsetHeight)}px`);
}

window.addEventListener("resize", () =>
{
    if (shownInPanel) {drawRoll(ui.rollCanvas, shownInPanel, true);}
    fitStage();
});

function frame(): void
{
    const score = player.score;
    const progress = player.progress();
    const bar = player.bar();
    if (score && progress !== null && bar !== null)
    {
        ui.rollHead.style.left = `${String(progress * 100)}%`;
        ui.rollBar.style.left = `${String(bar / score.bars * 100)}%`;
        ui.rollBar.style.width = `${String(100 / score.bars)}%`;
        ui.bar.textContent = `Bar ${String(bar + 1)} of ${String(score.bars)}`;
    }
    requestAnimationFrame(frame);
}

setVolume(storedVolume());
renderStyles();
renderTunes();
fromHash();
frame();

declare global
{
    interface Window {
        /** For checks only. */
        larksong: { library: typeof library; measure: typeof measure; player: Player; inspect: typeof inspect; levelTrim: typeof levelTrim; targetRms: number };
    }
}
window.larksong = { library, measure, player, inspect, levelTrim, targetRms };
