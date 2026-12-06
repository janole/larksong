// The library page: every tune in a table grouped by style, a filter and a search over it, one
// tune playing at a time with its roll and the bar now sounding, and the tune in the URL
// (`#tune=<id>`), and a verdict per tune (keep, maybe or drop, with a remark) that exports as
// text. The workshop beside it puts a recipe together by hand or by dice, plays it levelled by an
// offline render, and keeps it in the URL (`#recipe=<link>`). A `window.larksong` handle lets
// checks render, inspect and level tunes and recipes.

import { blocks } from "./blocks/index.ts";
import { inspect, levelStyleTrims, levelTrim, renderCheck, rolledTrim, targetRms } from "./check.ts";
import { library } from "./library/index.ts";
import { Player } from "./player.ts";
import type { Rating, Verdict } from "./ratings.ts";
import { formatRatings, loadRatings, oneLine, parseRatings, saveRatings, verdicts } from "./ratings.ts";
import type { Recipe } from "./recipe.ts";
import { compile, decodeRecipe, encodeRecipe } from "./recipe.ts";
import { measure } from "./render.ts";
import { drawRoll } from "./roll.ts";
import type { Score } from "./score.ts";
import type { Part } from "./workshop.ts";
import { libraryEntry, parts, rolledRecipes, rollRecipe } from "./workshop.ts";
import { WorkshopControls } from "./workshop-view.ts";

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
    rate: element("#rate", HTMLElement),
    remark: element("#remark", HTMLInputElement),
    unratedFirst: element("#unrated-first", HTMLButtonElement),
    openVerdicts: element("#open-verdicts", HTMLButtonElement),
    dialog: element("#verdicts-dialog", HTMLDialogElement),
    verdictsText: element("#verdicts-text", HTMLTextAreaElement),
    verdictsStatus: element("#verdicts-status", HTMLElement),
    copyVerdicts: element("#copy-verdicts", HTMLButtonElement),
    importVerdicts: element("#import-verdicts", HTMLButtonElement),
    library: element("#library", HTMLElement),
    workshop: element("#workshop", HTMLElement),
    rollAll: element("#roll-all", HTMLButtonElement),
    recipeLink: element("#recipe-link", HTMLElement),
    copyLink: element("#copy-link", HTMLButtonElement),
    openEntry: element("#open-entry", HTMLButtonElement),
    workshopStatus: element("#workshop-status", HTMLElement),
    entryDialog: element("#entry-dialog", HTMLDialogElement),
    entryPath: element("#entry-path", HTMLElement),
    entryName: element("#entry-name", HTMLInputElement),
    entryText: element("#entry-text", HTMLTextAreaElement),
    entryStatus: element("#entry-status", HTMLElement),
    copyEntry: element("#copy-entry", HTMLButtonElement),
};
const viewButtons = [...document.querySelectorAll<HTMLButtonElement>(".view")];
const verdictButtons = [...ui.rate.querySelectorAll<HTMLButtonElement>(".verdict")];

const styles = [...new Set(library.map(score => score.style))];
let styleFilter: string | null = null;
let selected: Score | null = null;
// The tune in the panel: the one playing, else the one selected.
let shownInPanel: Score | null = null;
const rows = new Map<Score, HTMLTableRowElement>();
const loaded = loadRatings();
const ratings = loaded.ratings;
// False once the browser refuses storage: verdicts then last only the visit, and the dialog says so.
let stored = loaded.stored;
let unratedFirst = false;
let view: "library" | "workshop" = "library";
// The workshop's tune, compiled at its style's trim; it plays at the trim its render measures.
let workshopScore: Score | null = null;
// Measured trims of rolled tunes by recipe link, and the one render under way, if any.
const rolledTrims = new Map<string, number>();
let levelling: Promise<unknown> | null = null;
// The recipe link of the workshop tune that plays once its render is done.
let pendingPlay: string | null = null;
const workshop = new WorkshopControls(blocks, setRecipe);

/** The tune in hand: the one playing, else the one selected in the view on screen. */
function inHand(): Score | null
{
    return player.score ?? (view === "workshop" ? workshopScore : selected);
}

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
    row.append(play, name, rollCell, cell(score.key, "col-key"), cell(String(score.tempo), "col-num"), cell(score.meter, "col-meter"), cell(length(score), "col-num"), cell("", "col-verdict"));
    row.addEventListener("click", () => { toggle(score); });
    return row;
}

/** The tunes the filter and the search let through, in the order on screen: unrated first when asked, then by style, then library order. */
function visible(): Score[]
{
    const query = ui.search.value.trim().toLowerCase();
    return library
        .filter(score =>
            (styleFilter === null || score.style === styleFilter)
            && (!query || `${score.name} ${score.style} ${score.key} ${score.meter}`.toLowerCase().includes(query)))
        .sort((a, b) => (unratedFirst ? Number(ratings.has(a.id)) - Number(ratings.has(b.id)) : 0)
            || styles.indexOf(a.style) - styles.indexOf(b.style));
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

// A heading row per style when every style shows; a filtered or unrated-first view is one plain group.
function renderTunes(): void
{
    const shown = visible();
    const grouped = styleFilter === null && !unratedFirst;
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
            th.colSpan = 8;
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
    pendingPlay = null;
    select(score);
    player.play(score);
    update();
}

/** Plays a tune, or stops it when it is the one playing; a workshop tune is levelled first. */
function toggle(score: Score): void
{
    if (player.score?.id === score.id) {player.stop();}
    else if (score === workshopScore) {void playRolled(score);}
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
        showRating(row, ratings.get(score.id));
    }
    const shown = inHand();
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
    showPanelRating(shown);
    showEntryButton();
    if (pendingPlay !== null && !playing) {ui.bar.textContent = "Levelling…";}
    else if (!playing) {ui.bar.textContent = shown ? `${String(shown.bars)} bars, ${length(shown)}` : "";}
}

// A workshop tune exports as a library entry once it is kept.
function showEntryButton(): void
{
    const kept = workshopScore !== null && ratings.get(workshopScore.id)?.verdict === "keep";
    ui.openEntry.disabled = !kept;
    ui.openEntry.title = kept ? "This tune as a library file" : "Keep this tune (Y) to export it as a library entry";
}

// The verdict buttons and the remark for the tune in the panel.
function showPanelRating(shown: Score | null): void
{
    ui.rate.hidden = shown === null;
    const rating = shown ? ratings.get(shown.id) : undefined;
    for (const button of verdictButtons) {button.setAttribute("aria-pressed", String(button.dataset.verdict === rating?.verdict));}
    ui.remark.disabled = rating === undefined;
    ui.remark.placeholder = rating ? "Remark (R)" : "Pick keep, maybe or drop for a remark";
    if (document.activeElement !== ui.remark) {ui.remark.value = rating?.remark ?? "";}
    ui.unratedFirst.setAttribute("aria-pressed", String(unratedFirst));
}

function showRating(row: HTMLTableRowElement, rating: Rating | undefined): void
{
    const td = row.querySelector(".col-verdict");
    if (!(td instanceof HTMLElement)) {return;}
    td.textContent = rating?.verdict ?? "";
    td.dataset.verdict = rating?.verdict ?? "";
    td.title = rating?.remark ?? "";
}

function store(): void
{
    stored = saveRatings(ratings) && stored;
}

/** Gives the tune in the panel a verdict, or takes it back (with its remark) when it is the verdict it has. */
function rate(verdict: Verdict): void
{
    const score = inHand();
    if (!score) {return;}
    const rating = ratings.get(score.id);
    if (rating?.verdict === verdict) {ratings.delete(score.id);}
    else {ratings.set(score.id, { verdict, remark: rating?.remark ?? "" });}
    store();
    if (unratedFirst) {renderTunes();}
    update();
}

function setRemark(): void
{
    const score = inHand();
    const rating = score ? ratings.get(score.id) : undefined;
    if (!score || !rating) {return;}
    ratings.set(score.id, { ...rating, remark: oneLine(ui.remark.value) });
    store();
    update();
}

function exportText(): string
{
    return formatRatings(ratings, library.map(score => score.id), new Date().toISOString().slice(0, 10));
}

function openVerdicts(): void
{
    ui.verdictsText.value = exportText();
    ui.verdictsStatus.textContent = stored ? "" : "This browser keeps no verdicts for a file page: copy them before closing it.";
    ui.dialog.showModal();
}

async function copyVerdicts(): Promise<void>
{
    ui.verdictsText.value = exportText();
    try
    {
        await navigator.clipboard.writeText(ui.verdictsText.value);
        ui.verdictsStatus.textContent = `Copied ${String(ratings.size)} verdicts.`;
    }
    catch
    {
        ui.verdictsText.select();
        ui.verdictsStatus.textContent = "The browser won't copy from here: the text is selected, press Ctrl+C or ⌘C.";
    }
}

function importVerdicts(): void
{
    const { ratings: read, rejected } = parseRatings(ui.verdictsText.value);
    for (const [ref, rating] of read) {ratings.set(ref, rating);}
    store();
    renderTunes();
    const unknown = [...read.keys()].filter(ref => !library.some(score => score.id === ref)).length;
    const parts = [`Imported ${String(read.size)} verdicts.`];
    if (unknown) {parts.push(`${String(unknown)} name no library tune and are kept as they are.`);}
    if (rejected.length) {parts.push(`Skipped ${String(rejected.length)} lines that aren't a verdict, tune and remark: ${rejected.slice(0, 3).join(" | ")}`);}
    ui.verdictsStatus.textContent = parts.join(" ");
}

// Levels a workshop tune with one offline render, one render at a time; null when `wanted` says
// it is no longer needed before its turn comes.
async function levelled(score: Score, wanted: () => boolean): Promise<Score | null>
{
    for (;;)
    {
        const trim = rolledTrims.get(score.id);
        if (trim !== undefined) {return { ...score, trim };}
        if (!wanted()) {return null;}
        if (levelling)
        {
            await levelling.catch(() => undefined);
            continue;
        }
        const render = rolledTrim(score)
            .then(found => { rolledTrims.set(score.id, found); })
            .finally(() => { levelling = null; });
        levelling = render;
        await render;
    }
}

/** Plays a workshop tune once its render has levelled it; the tune playing before goes on until then. */
async function playRolled(score: Score): Promise<void>
{
    pendingPlay = score.id;
    update();
    try
    {
        const ready = await levelled(score, () => pendingPlay === score.id);
        if (ready && pendingPlay === score.id) {player.play(ready);}
    }
    catch (error)
    {
        ui.workshopStatus.textContent = `This tune wouldn't render: ${String(error)}`;
    }
    if (pendingPlay === score.id) {pendingPlay = null;}
    update();
}

// True while a workshop tune plays or waits to.
function workshopPlaying(): boolean
{
    return pendingPlay !== null || (player.score !== null && !library.includes(player.score));
}

/** Takes the recipe the workshop's controls hold: compiles it, puts its link in the URL, and plays it when a workshop tune was playing, else levels it ahead. */
function setRecipe(recipe: Recipe): void
{
    let score: Score;
    try
    {
        score = compile(recipe, blocks);
    }
    catch (error)
    {
        ui.workshopStatus.textContent = `This recipe doesn't compile: ${String(error)}`;
        return;
    }
    workshopScore = score;
    ui.workshopStatus.textContent = "";
    ui.recipeLink.textContent = score.id;
    if (view === "workshop" && location.hash !== `#recipe=${score.id}`) {history.replaceState(null, "", `#recipe=${score.id}`);}
    if (workshopPlaying()) {void playRolled(score);}
    else {levelled(score, () => workshopScore === score).catch(() => undefined);}
    update();
}

// Opens the recipe a link names in the workshop; it waits for Play unless a tune is playing.
function recipeFromLink(link: string): void
{
    if (workshopScore?.id === link)
    {
        setView("workshop");
        return;
    }
    let recipe: Recipe;
    try
    {
        recipe = decodeRecipe(link);
        compile(recipe, blocks);
    }
    catch (error)
    {
        setView("workshop");
        ui.workshopStatus.textContent = `The link names no tune the blocks can make (${String(error)}).`;
        return;
    }
    const playing = player.score !== null;
    view = "workshop";
    workshop.show(recipe);
    setView("workshop");
    if (playing && !workshopPlaying() && workshopScore) {void playRolled(workshopScore);}
}

/** Shows the library or the workshop, with its tune in the URL; the workshop rolls a tune on its first visit. */
function setView(next: "library" | "workshop"): void
{
    view = next;
    ui.library.hidden = next !== "library";
    ui.workshop.hidden = next !== "workshop";
    for (const button of viewButtons) {button.setAttribute("aria-pressed", String(button.dataset.view === next));}
    if (next === "workshop" && !workshop.recipe) {workshop.rollTune();}
    const shown = next === "workshop" ? workshopScore : selected;
    const hash = shown ? `#${next === "workshop" ? "recipe" : "tune"}=${shown.id}` : "";
    if (location.hash !== hash) {history.replaceState(null, "", hash || `${location.pathname}${location.search}`);}
    shownInPanel = null;
    update();
}

// Copies text, or selects it in `fallback` for the listener to copy; returns what happened, to show.
async function copyText(text: string, fallback: HTMLElement): Promise<string>
{
    try
    {
        await navigator.clipboard.writeText(text);
        return "Copied.";
    }
    catch
    {
        if (fallback instanceof HTMLTextAreaElement) {fallback.select();}
        else {getSelection()?.selectAllChildren(fallback);}
        return "The browser won't copy from here: the text is selected, press Ctrl+C or ⌘C.";
    }
}

async function copyLink(): Promise<void>
{
    if (!workshopScore) {return;}
    const link = `${location.href.split("#")[0] ?? ""}#recipe=${workshopScore.id}`;
    const done = await copyText(link, ui.recipeLink);
    ui.workshopStatus.textContent = done === "Copied." ? "Copied a link that opens this tune." : done;
}

function slug(name: string): string
{
    return name.toLowerCase().normalize("NFKD").replaceAll(/[^a-z0-9]+/g, "-").replaceAll(/^-|-$/g, "") || "rolled-tune";
}

// The library file for the workshop tune under the name in the dialog.
function showEntry(): void
{
    if (!workshopScore) {return;}
    const name = ui.entryName.value.trim() || workshopScore.name;
    const style = blocks.styles.find(entry => entry.name === workshopScore?.style);
    let id = slug(name);
    if (library.some(score => score.id === id)) {id = `${id}-${style?.id ?? "rolled"}`;}
    ui.entryPath.textContent = `src/library/${id}.ts`;
    ui.entryText.value = libraryEntry(workshopScore, id, name);
}

function openEntry(): void
{
    if (!workshopScore) {return;}
    ui.entryName.value = workshopScore.name;
    ui.entryStatus.textContent = "";
    showEntry();
    ui.entryDialog.showModal();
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
    const params = new URLSearchParams(location.hash.slice(1));
    const link = params.get("recipe");
    if (link !== null)
    {
        recipeFromLink(link);
        return;
    }
    const id = params.get("tune");
    if (id !== null && view !== "library") {setView("library");}
    const score = library.find(entry => entry.id === id);
    if (!score || score === selected) {return;}
    if (player.score) {play(score);}
    else {select(score);}
}

ui.play.addEventListener("click", playOrStop);
ui.volume.addEventListener("input", () => { setVolume(Number(ui.volume.value)); });
ui.search.addEventListener("input", renderTunes);
for (const button of verdictButtons)
{
    const verdict = verdicts.find(entry => entry === button.dataset.verdict);
    if (verdict) {button.addEventListener("click", () => { rate(verdict); });}
}
ui.remark.addEventListener("input", setRemark);
ui.remark.addEventListener("keydown", event =>
{
    if (event.key === "Enter" || event.key === "Escape")
    {
        ui.remark.blur();
        event.preventDefault();
    }
});
ui.unratedFirst.addEventListener("click", toggleUnratedFirst);
ui.openVerdicts.addEventListener("click", openVerdicts);
ui.copyVerdicts.addEventListener("click", () => { void copyVerdicts(); });
ui.importVerdicts.addEventListener("click", importVerdicts);
window.addEventListener("hashchange", fromHash);
for (const button of viewButtons) {button.addEventListener("click", () => { setView(button.dataset.view === "workshop" ? "workshop" : "library"); });}
ui.rollAll.addEventListener("click", () => { workshop.rollTune(); });
ui.copyLink.addEventListener("click", () => { void copyLink(); });
ui.openEntry.addEventListener("click", openEntry);
ui.entryName.addEventListener("input", showEntry);
ui.copyEntry.addEventListener("click", () => { void copyText(ui.entryText.value, ui.entryText).then(done => { ui.entryStatus.textContent = done; }); });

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

function toggleUnratedFirst(): void
{
    unratedFirst = !unratedFirst;
    renderTunes();
}

function playOrStop(): void
{
    const score = inHand();
    if (pendingPlay !== null) {stop();}
    else if (score) {toggle(score);}
    else if (view === "library") {step(1, true);}
}

/** Stops the tune playing, and a workshop tune waiting for its render. */
function stop(): void
{
    pendingPlay = null;
    player.stop();
    update();
}

const commonKeys: Readonly<Record<string, () => void>> = {
    " ": playOrStop,
    Escape: stop,
    "-": () => { setVolume(Number(ui.volume.value) - 0.1); },
    "+": () => { setVolume(Number(ui.volume.value) + 0.1); },
    "=": () => { setVolume(Number(ui.volume.value) + 0.1); },
    y: () => { rate("keep"); },
    m: () => { rate("maybe"); },
    d: () => { rate("drop"); },
    r: () => { if (!ui.remark.disabled) {ui.remark.focus();} },
    e: openVerdicts,
    w: () => { setView(view === "library" ? "workshop" : "library"); },
};

const workshopKeys: Readonly<Record<string, () => void>> = {
    x: () => { workshop.rollTune(); },
    c: () => { void copyLink(); },
    ...Object.fromEntries(parts.map((part: Part, index) => [String(index + 1), () => { workshop.roll(new Set([part])); }])),
};

const libraryKeys: Readonly<Record<string, () => void>> = {
    ArrowDown: () => { step(1, false); },
    j: () => { step(1, false); },
    ArrowUp: () => { step(-1, false); },
    k: () => { step(-1, false); },
    n: () => { step(1, true); },
    p: () => { step(-1, true); },
    Enter: () => { if (selected) {play(selected);} },
    "/": () => { ui.search.focus(); },
    u: toggleUnratedFirst,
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

// True when the key belongs to an open dialog or the focused field or control, not to the page.
function ownKey(event: KeyboardEvent): boolean
{
    const target = event.target;
    if (ui.dialog.open || ui.entryDialog.open || target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement) {return true;}
    // A focused button answers Enter with its own click, and a focused select the arrows and letters.
    return (event.key === "Enter" && target instanceof HTMLButtonElement) || (target instanceof HTMLSelectElement && event.key !== "Escape");
}

document.addEventListener("keydown", event =>
{
    if (event.metaKey || event.ctrlKey || event.altKey) {return;}
    if (event.target === ui.search)
    {
        searchKey(event);
        return;
    }
    if (ownKey(event)) {return;}
    const key = event.key.length === 1 ? event.key.toLowerCase() : event.key;
    const action = commonKeys[key] ?? (view === "library" ? libraryKeys[key] : workshopKeys[key]);
    if (action) {action();}
    else if (view !== "library" || !styleKey(event.key)) {return;}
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
        ui.bar.textContent = pendingPlay === null ? `Bar ${String(bar + 1)} of ${String(score.bars)}` : "Levelling the next tune…";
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
        larksong: { library: typeof library; measure: typeof measure; player: Player; inspect: typeof inspect; levelTrim: typeof levelTrim; targetRms: number; renderCheck: typeof renderCheck; levelStyleTrims: typeof levelStyleTrims; blocks: typeof blocks; compile: typeof compile; decodeRecipe: typeof decodeRecipe; encodeRecipe: typeof encodeRecipe; rollRecipe: typeof rollRecipe; rolledRecipes: typeof rolledRecipes };
    }
}
window.larksong = { library, measure, player, inspect, levelTrim, targetRms, renderCheck, levelStyleTrims, blocks, compile, decodeRecipe, encodeRecipe, rollRecipe, rolledRecipes };
