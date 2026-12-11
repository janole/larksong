// The library page: every tune in a table grouped by style, a filter and a search over it, one
// tune playing at a time with its roll and the bar now sounding, and the tune in the URL
// (`#tune=<id>`), and a verdict per tune (keep, maybe or drop, with a remark) that exports as
// text. The workshop beside it puts a recipe together by hand or by dice, plays it at its style's
// trim, and keeps it in the URL (`#recipe=<link>`). Switched to songs, it rolls, locks and edits a
// song recipe the same way and keeps it in the URL (`#song=<link>`), levelled as it starts to play; songs
// are rated by their link and kept as library entries like tunes. A `window.larksong` handle lets
// checks render, inspect and level tunes and recipes.

import { blocks } from "./blocks/index.ts";
import { inspect, level, levelSong, levelStyleTrims, levelTrim, renderCheck, targetRms } from "./check.ts";
import { compactQuery, wireCompact } from "./compact.ts";
import { ConsoleScreen } from "./console-screen.ts";
import { wireDeck } from "./deck.ts";
import { library } from "./library/index.ts";
import { MachineDial } from "./machine-dial.ts";
import { defaultMachine, linkHash, machineFromParams, ratingRef, splitRatingRef, stepMachine } from "./machine-switch.ts";
import { auditions } from "./machines/auditions.ts";
import { machines, onMachine } from "./machines/index.ts";
import type { Mix } from "./mix.ts";
import { applyMix, emptyMix, isEmptyMix, loadMixes, saveMixes } from "./mix.ts";
import { MixerView } from "./mixer-view.ts";
import { Player } from "./player.ts";
import type { Rating, Verdict } from "./ratings.ts";
import { formatRatings, loadRatings, oneLine, parseRatings, saveRatings, verdicts } from "./ratings.ts";
import type { Recipe } from "./recipe.ts";
import { compile, decodeRecipe, encodeRecipe } from "./recipe.ts";
import { measure } from "./render.ts";
import { drawRoll } from "./roll.ts";
import { loadPacks } from "./samples.ts";
import type { Score } from "./score.ts";
import type { SongRecipe } from "./song.ts";
import { compileSong, decodeSong, encodeSong } from "./song.ts";
import type { SongPart } from "./song-workshop.ts";
import { songParts } from "./song-workshop.ts";
import { SongControls } from "./song-workshop-view.ts";
import { songBlocks, testSongRecipe, workshopSongStyles } from "./songs/index.ts";
import { hideSpecimen, showSpecimen } from "./specimen.ts";
import type { Part } from "./workshop.ts";
import { libraryEntry, parts, rollRecipe } from "./workshop.ts";
import { WorkshopControls } from "./workshop-view.ts";

const player = new Player();
// A song played once stops by itself: the page shows it stopped.
player.onEnd = () => { update(); };

function element<T extends HTMLElement>(selector: string, type: new () => T): T
{
    const found = document.querySelector(selector);
    if (!(found instanceof type)) {throw new Error(`The page has no ${selector}`);}
    return found;
}

const ui = {
    stage: element(".stage", HTMLElement),
    openMixer: element("#open-mixer", HTMLButtonElement),
    wsMixer: element("#ws-mixer", HTMLButtonElement),
    mixerDialog: element("#mixer-dialog", HTMLDialogElement),
    mixerTune: element("#mixer-tune", HTMLElement),
    mixerKit: element("#mixer-kit", HTMLSelectElement),
    mixerRows: element("#mixer-rows", HTMLElement),
    resetMixer: element("#reset-mixer", HTMLButtonElement),
    play: element("#play", HTMLButtonElement),
    name: element("#now-name", HTMLElement),
    facts: element("#now-facts", HTMLElement),
    hint: element("#now-hint", HTMLElement),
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
    specimen: element("#specimen", HTMLElement),
    rollAll: element("#roll-all", HTMLButtonElement),
    wsPlay: element("#ws-play", HTMLButtonElement),
    wsName: element("#ws-name", HTMLElement),
    wsFacts: element("#ws-facts", HTMLElement),
    wsState: element("#ws-state", HTMLElement),
    wsVolume: element("#ws-volume", HTMLInputElement),
    wsRemark: element("#ws-remark", HTMLInputElement),
    wsVerdicts: element("#ws-verdicts", HTMLButtonElement),
    meterLeft: element("#ws-meter-l", HTMLElement),
    meterRight: element("#ws-meter-r", HTMLElement),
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
    machine: element("#machine", HTMLSelectElement),
    dial: element("#ws-dial", HTMLElement),
    machineName: element("#ws-machine-name", HTMLElement),
    sub: element("#ws-sub", HTMLElement),
    entryKind: element("#entry-kind", HTMLElement),
    entryLevel: element("#entry-level", HTMLElement),
};
// The workshop's Tune and Song keys, and what the entry dialog says about levelling a tune, to put back after a song.
const modeButtons = [...document.querySelectorAll<HTMLButtonElement>(".ws-mode")];
const tuneLevelling = ui.entryLevel.innerHTML;
const viewButtons = [...document.querySelectorAll<HTMLButtonElement>(".view")];
// The library's panel and the workshop's console each have verdict keys, a remark and a volume, kept in step.
const verdictButtons = [...document.querySelectorAll<HTMLButtonElement>("button[data-verdict]")];
const remarks = [ui.remark, ui.wsRemark];
const volumes = [ui.volume, ui.wsVolume];
const meterSegments = [ui.meterLeft, ui.meterRight].map(meter =>
{
    const segments = Array.from({ length: 16 }, () => document.createElement("i"));
    meter.append(...segments);
    return segments;
});

const styles = [...new Set(library.map(score => score.style))];
let styleFilter: string | null = null;
let selected: Score | null = null;
// The tune in the panel: the one playing, else the one selected.
let shownInPanel: Score | null = null;
// Browsers start sound only after a click or key, so a tune opened from a link says how to hear it until the first sound.
let soundStarted = false;
const rows = new Map<Score, HTMLTableRowElement>();
const loaded = loadRatings();
const ratings = loaded.ratings;
// False once the browser refuses storage: verdicts then last only the visit, and the dialog says so.
let stored = loaded.stored;
let unratedFirst = false;
let view: "library" | "workshop" = "library";
// The workshop's tune, compiled at its style's trim.
let workshopScore: Score | null = null;
// What the workshop makes, and its song, compiled at trim 1 (it is levelled as it plays).
let mode: "tune" | "song" = "tune";
let songScore: Score | null = null;
// Each song's trim on each machine once levelled, and its levelling, under way or done. A song
// starts at once, at the trim last levelled in its style on that machine (or a cautious guess), and
// glides to its own trim when its levelling is done. Levellings run one at a time, each starting
// from that same trim, and the workshop's song is levelled ahead, while nothing plays.
const songTrims = new WeakMap<Score, number>();
const songLevels = new WeakMap<Score, Promise<number>>();
const styleTrims = new Map<string, number>();
// The trim a song starts at before it is levelled: the one last levelled in its style on the chosen
// machine, or else a little under any tune's, so a song is never loud before its levelling is done.
const songTrimGuess = 0.35;
let levelQueue: Promise<unknown> = Promise.resolve();
let levelsUnderWay = 0;
const workshop = new WorkshopControls(blocks, setRecipe);
const songControls = new SongControls(songBlocks, workshopSongStyles, setSong);
const deck = element("#ws-deck", HTMLElement);
const chooseDeckPanel = wireDeck(deck);
// The compact Workshop puts Roll all and the verdicts in the listening strip under the screen, and the
// recipe, volume, remark, verdict export and shortcuts in the deck's More panel, which only it shows.
wireCompact(matchMedia(compactQuery), [
    [element("#workshop .cs-rollrow", HTMLElement), element("#workshop .cs-listening", HTMLElement)],
    [element("#workshop .cs-marks", HTMLElement), element("#workshop .cs-listening", HTMLElement)],
    [element("#workshop .cs-left", HTMLElement), element("#workshop .cs-more-recipe", HTMLElement)],
    [element("#workshop .cs-remark", HTMLElement), element("#workshop .cs-more-mark", HTMLElement)],
    [element("#ws-mixer", HTMLElement), element("#workshop .cs-more-mark", HTMLElement)],
    [element("#ws-verdicts", HTMLElement), element("#workshop .cs-more-mark", HTMLElement)],
    [element("#workshop .cs-keys", HTMLElement), element("#workshop .cs-more-keys", HTMLElement)],
], compact =>
{
    if (!compact && deck.dataset.panel === "more") {chooseDeckPanel("style");}
});
// The machine every tune plays on, chosen with the Workshop's dial or the Library's list, and named in links.
let machine = defaultMachine;
const dial = new MachineDial(ui.dial, ui.machineName, id => { setMachine(id); });
for (const entry of machines) {ui.machine.add(new Option(entry.name, entry.id));}
// Each tune on each machine is made once, so the page can tell the one playing by identity.
const onMachines = new WeakMap<Score, Map<string, Score>>();
const screen = new ConsoleScreen(element("#ws-roll", HTMLCanvasElement), element("#ws-counter", HTMLCanvasElement), element("#ws-frame", HTMLElement));

// The listener's mix of each tune, by the tune's id, and the tune the mixer shows.
const mixes = loadMixes();
let mixing: Score | null = null;
const mixer = new MixerView(ui.mixerRows, ui.mixerKit, setMix);

/** The workshop's tune or song, whichever it makes now. */
function workshopTune(): Score | null
{
    return mode === "song" ? songScore : workshopScore;
}

/** The tune in hand, as written: the one playing, else the one selected in the view on screen. */
function inHand(): Score | null
{
    return player.source ?? (view === "workshop" ? workshopTune() : selected);
}

/** The URL hash for the view on screen: its tune, recipe or song on the chosen machine, or "" when it has none. */
function viewHash(): string
{
    if (view === "library") {return selected ? linkHash("tune", selected.id, machine) : "";}
    const tune = workshopTune();
    return tune ? linkHash(mode === "song" ? "song" : "recipe", tune.id, machine) : "";
}

/** A tune as the chosen machine plays it. */
function sounding(score: Score): Score
{
    let byMachine = onMachines.get(score);
    if (!byMachine)
    {
        byMachine = new Map();
        onMachines.set(score, byMachine);
    }
    let played = byMachine.get(machine);
    if (!played)
    {
        played = onMachine(score, machine);
        byMachine.set(machine, played);
    }
    return played;
}

/** A tune's mix, or the empty one. */
function mixOf(score: Score): Mix
{
    return mixes.get(score.id) ?? emptyMix;
}

/** A tune as the chosen machine plays it (`played`, at the trim it plays at) with the listener's mix. */
function heard(score: Score, played: Score): Score
{
    return applyMix(played, mixOf(score));
}

/** The reference a tune's verdict is kept under on the chosen machine. */
function refOf(score: Score): string
{
    return ratingRef(score.id, machine);
}

/** Plays a tune on the chosen machine, from the start; a song is levelled while it plays. */
function startTune(score: Score): void
{
    if (score.sections) {startSong(score);}
    else {player.play(heard(score, sounding(score)), score);}
}

/** Levels a song as the chosen machine plays it, once: its levelling, under way or done, queued after any other. */
function levelPlayed(played: Score): Promise<number>
{
    const known = songLevels.get(played);
    if (known) {return known;}
    const style = `${played.style}@${machine}`;
    levelsUnderWay++;
    const promise = levelQueue.then(() => levelSong({ ...played, trim: styleTrims.get(style) ?? songTrimGuess })).then(levelled =>
    {
        songTrims.set(played, levelled.trim);
        styleTrims.set(style, levelled.trim);
        const { section, bars, renders, seconds } = levelled;
        console.log(`Levelled ${played.name} on bars ${String(section.bar + 1)} to ${String(section.bar + bars)} of its ${section.name} in ${String(renders)} render${renders === 1 ? "" : "s"}, ${seconds.toFixed(2)} s: trim ${levelled.trim.toFixed(4)}`);
        return levelled.trim;
    });
    songLevels.set(played, promise);
    // A levelling that failed is tried again at the next play.
    levelQueue = promise.catch(() => { songLevels.delete(played); }).finally(() =>
    {
        levelsUnderWay--;
        levelAhead();
    });
    return promise;
}

// Levels the workshop's song on the chosen machine in the background, while nothing plays and no other levelling is under way.
function levelAhead(): void
{
    if (view !== "workshop" || mode !== "song" || !songScore || player.score !== null || levelsUnderWay > 0) {return;}
    const played = sounding(songScore);
    if (!songLevels.has(played)) {levelPlayed(played).catch(() => undefined);}
}

// Levels a song as the chosen machine plays it in the background, and glides it to the measured trim if it is still the one playing.
function levelWhilePlaying(score: Score, played: Score): void
{
    if (songTrims.has(played)) {return;}
    levelPlayed(played).then(trim =>
    {
        if (player.source === score && player.score?.id === played.id) {player.retrim(trim);}
    }).catch((error: unknown) =>
    {
        ui.workshopStatus.textContent = `The song couldn't be levelled: ${String(error)}`;
    });
}

// Plays a song on the chosen machine from the start, at once: at its levelled trim once it has one, else at a guess while it is levelled.
function startSong(score: Score): void
{
    const played = sounding(score);
    const trim = songTrims.get(played) ?? styleTrims.get(`${played.style}@${machine}`) ?? songTrimGuess;
    player.play(heard(score, { ...played, trim }), score);
    levelWhilePlaying(score, played);
}

// Takes the machine: the dial and the list follow, and a tune playing changes over at its next bar (silent when stopped). False when it was the machine already.
function applyMachine(id: string): boolean
{
    if (id === machine) {return false;}
    machine = id;
    showMachine();
    const source = player.source;
    if (source?.sections)
    {
        // A song keeps the trim it plays at until it is levelled on this machine, in the background.
        const played = sounding(source);
        player.switchTo(heard(source, { ...played, trim: songTrims.get(played) ?? player.score?.trim ?? songTrimGuess }), source);
        levelWhilePlaying(source, played);
    }
    else if (source && (library.includes(source) || source === workshopScore)) {player.switchTo(heard(source, sounding(source)), source);}
    shownInPanel = null;
    if (unratedFirst) {renderTunes();}
    return true;
}

/** Chooses the machine, with the tune on screen and the machine in the URL. */
function setMachine(id: string): void
{
    if (!applyMachine(id)) {return;}
    const hash = viewHash();
    if (hash && location.hash !== hash) {history.replaceState(null, "", hash);}
    update();
}

// The dial and the Library's list show the chosen machine.
function showMachine(): void
{
    dial.show(machine);
    ui.machine.value = machine;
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
        .sort((a, b) => (unratedFirst ? Number(ratings.has(refOf(a))) - Number(ratings.has(refOf(b))) : 0)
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
    const hash = linkHash("tune", score.id, machine);
    if (location.hash !== hash) {history.replaceState(null, "", hash);}
    update();
}

function play(score: Score): void
{
    select(score);
    startTune(score);
    update();
}

/** Plays a tune, or stops it when it is the one playing. */
function toggle(score: Score): void
{
    if (player.source === score) {player.stop();}
    else if (score === workshopScore || score === songScore) {startTune(score);}
    else {play(score);}
    update();
}

function update(): void
{
    const playing = player.score;
    if (playing) {soundStarted = true;}
    for (const [score, row] of rows)
    {
        row.classList.toggle("on", score === player.source);
        row.classList.toggle("selected", score === selected);
        row.querySelector("button")?.setAttribute("aria-label", `${score === player.source ? "Stop" : "Play"} ${score.name}`);
        showRating(row, ratings.get(refOf(score)));
    }
    const tune = inHand();
    const shown = tune ? sounding(tune) : null;
    if (shown && shown !== shownInPanel && view === "library")
    {
        ui.roll.hidden = false;
        drawRoll(ui.rollCanvas, shown, true);
    }
    shownInPanel = shown;
    fitStage();
    document.body.classList.toggle("has-tune", shown !== null);
    document.body.classList.toggle("playing", playing !== null);
    ui.play.disabled = shown === null;
    ui.openMixer.disabled = shown === null;
    ui.wsMixer.disabled = shown === null;
    ui.play.setAttribute("aria-label", playing ? `Stop ${playing.name}` : shown ? `Play ${shown.name}` : "Play");
    if (shown)
    {
        ui.name.textContent = shown.name;
        ui.facts.textContent = `${shown.style}, ${shown.key}, ${String(shown.tempo)} BPM in ${shown.meter}. ${shown.blurb}`;
        document.title = `${shown.name} · Larksong`;
    }
    ui.hint.hidden = soundStarted || shown === null;
    if (view === "workshop") {showConsole(shown, playing);}
    showPanelRating(tune);
    showEntryButton();
    if (!playing) {ui.bar.textContent = shown ? `${String(shown.bars)} bars, ${length(shown)}` : "";}
    levelAhead();
}

// The console's screen and transport, for the tune in hand.
function showConsole(shown: Score | null, playing: Score | null): void
{
    screen.show(shown);
    ui.wsPlay.disabled = shown === null;
    ui.wsPlay.setAttribute("aria-label", shown ? `Play ${shown.name}` : "Play");
    ui.wsPlay.setAttribute("aria-pressed", String(playing !== null));
    ui.wsState.dataset.state = playing ? "play" : "stop";
    ui.wsName.textContent = shown?.name ?? "No tune yet";
    ui.wsFacts.textContent = shown ? `${shown.style}, ${shown.key}, ${String(shown.tempo)} BPM in ${shown.meter}${soundStarted ? "" : ". Press Play or Space to listen"}` : "";
    ui.wsFacts.title = shown?.blurb ?? "";
    if (!playing)
    {
        screen.paint(null);
        showMeters([]);
    }
}

// Lights the output meters' segments for the left and right peak levels.
function showMeters(peaks: readonly number[]): void
{
    meterSegments.forEach((segments, channel) =>
    {
        const lit = Math.round(Math.min(1, (peaks[channel] ?? 0) / 0.6) * segments.length);
        segments.forEach((segment, index) => { segment.classList.toggle("on", index < lit); });
    });
}

// A workshop tune or song exports as a library entry once it is kept.
function showEntryButton(): void
{
    const tune = workshopTune();
    const kept = tune !== null && ratings.get(refOf(tune))?.verdict === "keep";
    ui.openEntry.disabled = !kept;
    ui.openEntry.title = kept ? `This ${mode} as a library file` : `Keep this ${mode} (Y) to export it as a library entry`;
}

// The verdict buttons and the remark for the tune in the panel.
function showPanelRating(shown: Score | null): void
{
    ui.rate.hidden = shown === null;
    const rating = shown ? ratings.get(refOf(shown)) : undefined;
    for (const button of verdictButtons)
    {
        button.setAttribute("aria-pressed", String(button.dataset.verdict === rating?.verdict));
        button.disabled = shown === null;
    }
    for (const remark of remarks)
    {
        remark.disabled = rating === undefined;
        remark.placeholder = rating ? "Remark (R)" : "Pick keep, maybe or drop for a remark";
        if (document.activeElement !== remark) {remark.value = rating?.remark ?? "";}
    }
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
    const ref = refOf(score);
    const rating = ratings.get(ref);
    if (rating?.verdict === verdict) {ratings.delete(ref);}
    else {ratings.set(ref, { verdict, remark: rating?.remark ?? "" });}
    store();
    if (unratedFirst) {renderTunes();}
    update();
}

function setRemark(remark: HTMLInputElement): void
{
    const score = inHand();
    const rating = score ? ratings.get(refOf(score)) : undefined;
    if (!score || !rating) {return;}
    ratings.set(refOf(score), { ...rating, remark: oneLine(remark.value) });
    store();
    update();
}

function exportText(): string
{
    return formatRatings(ratings, library.map(score => score.id), new Date().toISOString().slice(0, 10));
}

/** Opens the mixer on the tune in hand, as the chosen machine plays it. */
function openMixer(): void
{
    const tune = inHand();
    if (!tune) {return;}
    mixing = tune;
    ui.mixerTune.textContent = `${sounding(tune).name}.`;
    mixer.show(sounding(tune), mixOf(tune));
    ui.mixerDialog.showModal();
}

// Keeps the mixer's tune's new mix and puts it on the tune if it is the one playing.
function setMix(mix: Mix): void
{
    const tune = mixing;
    if (!tune) {return;}
    if (isEmptyMix(mix)) {mixes.delete(tune.id);}
    else {mixes.set(tune.id, mix);}
    saveMixes(mixes);
    if (player.source === tune) {player.remix(heard(tune, sounding(tune)));}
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
    const unknown = [...read.keys()].filter(ref => !library.some(score => score.id === splitRatingRef(ref).ref)).length;
    const parts = [`Imported ${String(read.size)} verdicts.`];
    if (unknown) {parts.push(`${String(unknown)} name no library tune and are kept as they are.`);}
    if (rejected.length) {parts.push(`Skipped ${String(rejected.length)} lines that aren't a verdict, tune and remark: ${rejected.slice(0, 3).join(" | ")}`);}
    ui.verdictsStatus.textContent = parts.join(" ");
}

// True while a workshop tune plays.
function workshopPlaying(): boolean
{
    return player.source !== null && !library.includes(player.source);
}

/** Takes the recipe the workshop's controls hold: compiles it, puts its link in the URL, and plays it when a workshop tune was playing. */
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
    if (mode === "tune") {takeWorkshopTune(workshopPlaying());}
    update();
}

/** Takes the song recipe the song controls hold: compiles it, puts its link in the URL, and plays it when a workshop tune or song was playing. */
function setSong(recipe: SongRecipe): void
{
    let score: Score;
    try
    {
        score = compileSong(recipe, songBlocks);
    }
    catch (error)
    {
        ui.workshopStatus.textContent = `This song doesn't compile: ${String(error)}`;
        return;
    }
    songScore = score;
    ui.workshopStatus.textContent = "";
    if (mode === "song") {takeWorkshopTune(workshopPlaying());}
    update();
}

// Shows the workshop's tune or song in the recipe glass and the URL, and plays it when asked.
function takeWorkshopTune(play: boolean): void
{
    const tune = workshopTune();
    ui.recipeLink.textContent = tune?.id ?? "";
    const hash = viewHash();
    if (view === "workshop" && hash && location.hash !== hash) {history.replaceState(null, "", hash);}
    if (play && tune) {startTune(tune);}
}

// Makes the workshop show its tune or its song controls, without rolling or playing anything.
function showMode(next: "tune" | "song"): void
{
    mode = next;
    ui.workshop.dataset.mode = next;
    for (const button of modeButtons) {button.setAttribute("aria-pressed", String(button.dataset.mode === next));}
    ui.sub.textContent = next === "song" ? "Song workshop" : "Tune workshop";
    ui.copyLink.title = `Copy a link that opens this ${next} (C)`;
    if (next === "song") {songControls.render();}
    else {workshop.render();}
}

/** Switches the workshop between tunes and songs: the other one's tune or song is taken (rolled on its first visit), and it plays if the workshop was playing. */
function setMode(next: "tune" | "song"): void
{
    if (next === mode) {return;}
    const playing = workshopPlaying();
    showMode(next);
    ui.workshopStatus.textContent = "";
    if (!rollFirst()) {takeWorkshopTune(playing);}
    update();
}

// Rolls the workshop's first tune or song when it has none yet; false when it had one.
function rollFirst(): boolean
{
    if (mode === "song" ? songControls.recipe : workshop.recipe) {return false;}
    rollWhole();
    return true;
}

// Rolls every free part of the tune or the song, whichever the workshop makes.
function rollWhole(): void
{
    if (mode === "song") {songControls.rollSong();}
    else {workshop.rollTune();}
}

// Opens the recipe a link names in the workshop; it waits for Play unless a tune is playing.
function recipeFromLink(link: string): void
{
    if (workshopScore?.id === link)
    {
        showMode("tune");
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
    showMode("tune");
    workshop.show(recipe);
    setView("workshop");
    if (playing && !workshopPlaying() && workshopScore) {startTune(workshopScore);}
}

// Opens the song a link names in the song workshop; it waits for Play unless a tune is playing.
function songFromLink(link: string): void
{
    let recipe: SongRecipe;
    try
    {
        recipe = decodeSong(link);
        compileSong(recipe, songBlocks);
    }
    catch (error)
    {
        showMode("song");
        setView("workshop");
        ui.workshopStatus.textContent = `The link names no song the song blocks can make (${String(error)}).`;
        return;
    }
    const playing = player.score !== null;
    view = "workshop";
    showMode("song");
    songControls.show(recipe);
    setView("workshop");
    if (playing && songScore && player.source !== songScore) {startTune(songScore);}
    update();
}

/** Shows the library or the workshop, with its tune in the URL; the workshop rolls a tune on its first visit. */
function setView(next: "library" | "workshop"): void
{
    view = next;
    showView();
    const hash = viewHash();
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
    const hash = viewHash();
    if (!hash) {return;}
    const link = `${location.href.split("#")[0] ?? ""}${hash}`;
    const done = await copyText(link, ui.recipeLink);
    ui.workshopStatus.textContent = done === "Copied." ? `Copied a link that opens this ${mode}.` : done;
}

function slug(name: string): string
{
    return name.toLowerCase().normalize("NFKD").replaceAll(/[^a-z0-9]+/g, "-").replaceAll(/^-|-$/g, "") || `rolled-${mode}`;
}

// The library file for the workshop tune or song under the name in the dialog.
function showEntry(): void
{
    const tune = workshopTune();
    if (!tune) {return;}
    const name = ui.entryName.value.trim() || tune.name;
    const style = [...blocks.styles, ...songBlocks.styles].find(entry => entry.name === tune.style);
    let id = slug(name);
    if (library.some(score => score.id === id)) {id = `${id}-${style?.id ?? "rolled"}`;}
    ui.entryPath.textContent = `src/library/${id}.ts`;
    ui.entryText.value = libraryEntry(tune, id, name);
}

function openEntry(): void
{
    const tune = workshopTune();
    if (!tune) {return;}
    ui.entryName.value = tune.name;
    ui.entryStatus.textContent = "";
    ui.entryKind.textContent = mode;
    // A song needs no trim: it is levelled on its loudest section as it starts to play.
    if (mode === "song") {ui.entryLevel.textContent = "and play it: as a song it is levelled on its loudest section as it starts to play, so it needs no trim";}
    else {ui.entryLevel.innerHTML = tuneLevelling;}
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
    for (const volume of volumes)
    {
        volume.value = String(clamped);
        volume.style.setProperty("--f", String(clamped / 1.5));
    }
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

// Shows the current view in place of the other and of the specimen.
function showView(): void
{
    hideSpecimen(ui.specimen);
    document.body.classList.toggle("console", view === "workshop");
    ui.library.hidden = view !== "library";
    ui.workshop.hidden = view !== "workshop";
    for (const button of viewButtons) {button.setAttribute("aria-pressed", String(button.dataset.view === view));}
    if (view === "workshop") {rollFirst();}
}

// Shows the LS-80 specimen in place of both views; the page's keys rest while it shows.
function openSpecimen(): void
{
    document.body.classList.add("console");
    ui.library.hidden = true;
    ui.workshop.hidden = true;
    showSpecimen(ui.specimen);
}

// Opens the tune a link names; browsers only start sound after a click or key, so it waits there.
function fromHash(): void
{
    if (location.hash === "#specimen")
    {
        openSpecimen();
        return;
    }
    if (!ui.specimen.hidden)
    {
        showView();
        update();
    }
    const params = new URLSearchParams(location.hash.slice(1));
    if (applyMachine(machineFromParams(params))) {update();}
    const song = params.get("song");
    if (song !== null)
    {
        if (songScore?.id === song)
        {
            showMode("song");
            setView("workshop");
        }
        else {songFromLink(song);}
        return;
    }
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
for (const volume of volumes) {volume.addEventListener("input", () => { setVolume(Number(volume.value)); });}
ui.wsPlay.addEventListener("click", playOrStop);
ui.wsVerdicts.addEventListener("click", openVerdicts);
ui.openMixer.addEventListener("click", openMixer);
ui.wsMixer.addEventListener("click", openMixer);
ui.resetMixer.addEventListener("click", () =>
{
    if (!mixing) {return;}
    setMix(emptyMix);
    mixer.show(sounding(mixing), emptyMix);
});
ui.search.addEventListener("input", renderTunes);
for (const button of verdictButtons)
{
    const verdict = verdicts.find(entry => entry === button.dataset.verdict);
    if (verdict) {button.addEventListener("click", () => { rate(verdict); });}
}
for (const remark of remarks)
{
    remark.addEventListener("input", () => { setRemark(remark); });
    remark.addEventListener("keydown", event =>
    {
        if (event.key === "Enter" || event.key === "Escape")
        {
            remark.blur();
            event.preventDefault();
        }
    });
}
ui.unratedFirst.addEventListener("click", toggleUnratedFirst);
ui.openVerdicts.addEventListener("click", openVerdicts);
ui.copyVerdicts.addEventListener("click", () => { void copyVerdicts(); });
ui.importVerdicts.addEventListener("click", importVerdicts);
window.addEventListener("hashchange", fromHash);
for (const button of viewButtons) {button.addEventListener("click", () => { setView(button.dataset.view === "workshop" ? "workshop" : "library"); });}
ui.rollAll.addEventListener("click", rollWhole);
for (const button of modeButtons) {button.addEventListener("click", () => { setMode(button.dataset.mode === "song" ? "song" : "tune"); });}
ui.copyLink.addEventListener("click", () => { void copyLink(); });
ui.openEntry.addEventListener("click", openEntry);
ui.entryName.addEventListener("input", showEntry);
ui.machine.addEventListener("change", () => { setMachine(ui.machine.value); });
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
    if (score) {toggle(score);}
    else if (view === "library") {step(1, true);}
}

function stop(): void
{
    player.stop();
    update();
}

// Switches between playing a song once and round and round, and says which.
function toggleSongLoop(): void
{
    player.setSongLoop(!player.loopsSongs);
    ui.workshopStatus.textContent = player.loopsSongs ? "Songs play round and round (L to play them once)." : "Songs play once and stop (L to loop them).";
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
    r: () =>
    {
        const remark = view === "workshop" ? ui.wsRemark : ui.remark;
        if (!remark.disabled) {remark.focus();}
    },
    e: openVerdicts,
    f: openMixer,
    w: () => { setView(view === "library" ? "workshop" : "library"); },
    l: toggleSongLoop,
    "[": () => { setMachine(stepMachine(machine, -1)); },
    "]": () => { setMachine(stepMachine(machine, 1)); },
    // The same on a layout where the brackets need Alt (German, for one).
    ",": () => { setMachine(stepMachine(machine, -1)); },
    ".": () => { setMachine(stepMachine(machine, 1)); },
};

// A digit rolls one part of the tune or the song, by its place among the part keys.
function rollPart(index: number): void
{
    const songPart: SongPart | undefined = songParts[index];
    const part: Part | undefined = parts[index];
    if (mode === "song" && songPart) {songControls.roll(new Set([songPart]));}
    else if (mode === "tune" && part) {workshop.roll(new Set([part]));}
}

const workshopKeys: Readonly<Record<string, () => void>> = {
    x: rollWhole,
    c: () => { void copyLink(); },
    s: () => { setMode(mode === "song" ? "tune" : "song"); },
    ...Object.fromEntries(Array.from({ length: Math.max(parts.length, songParts.length) }, (_, index) => [String(index + 1), () => { rollPart(index); }])),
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
    if (ui.dialog.open || ui.entryDialog.open || ui.mixerDialog.open || target instanceof HTMLTextAreaElement) {return true;}
    // A focused slider keeps the keys that move it; the page's letters and digits still work.
    if (target instanceof HTMLInputElement) {return target.type !== "range" || /^(Arrow|Page|Home|End)/.test(event.key);}
    // A focused button answers Enter with its own click (a style key Space too), and a focused select the arrows and letters.
    const radio = target instanceof HTMLElement && target.getAttribute("role") === "radio";
    return (event.key === "Enter" && target instanceof HTMLButtonElement) || (event.key === " " && radio) || (target instanceof HTMLSelectElement && event.key !== "Escape");
}

document.addEventListener("keydown", event =>
{
    if (event.metaKey || event.ctrlKey || event.altKey || !ui.specimen.hidden) {return;}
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
    if (shownInPanel && view === "library") {drawRoll(ui.rollCanvas, shownInPanel, true);}
    fitStage();
});

function frame(): void
{
    const score = player.score;
    const progress = player.progress();
    const bar = player.bar();
    dial.pending(player.pending());
    if (score && progress !== null && bar !== null)
    {
        ui.rollHead.style.left = `${String(progress * 100)}%`;
        ui.rollBar.style.left = `${String(bar / score.bars * 100)}%`;
        ui.rollBar.style.width = `${String(100 / score.bars)}%`;
        ui.bar.textContent = `Bar ${String(bar + 1)} of ${String(score.bars)}`;
        if (view === "workshop")
        {
            screen.paint(progress);
            showMeters(player.levels());
        }
    }
    requestAnimationFrame(frame);
}

setVolume(storedVolume());
showMachine();
renderStyles();
renderTunes();
fromHash();
frame();

/** Opens a song by its link on the console, the test song by default; Play (or Space) starts it. */
function openSong(link = encodeSong(testSongRecipe)): void
{
    location.hash = linkHash("song", link, machine);
}

/** Plays a machine voice's audition by id, from the console; the panel shows it like a tune. */
function audition(id: string): void
{
    const score = auditions.find(entry => entry.id === id);
    if (!score) {throw new Error(`No audition "${id}"; try one of ${auditions.map(entry => entry.id).join(", ")}`);}
    player.play(score);
    update();
}

/** Plays a library tune on a machine by their ids, from the console; the panel shows it like a tune. */
function onMachineById(tune: string, machine: string): void
{
    const score = library.find(entry => entry.id === tune);
    if (!score) {throw new Error(`No tune "${tune}"; try one of ${library.map(entry => entry.id).join(", ")}`);}
    player.play(onMachine(score, machine));
    update();
}

declare global
{
    interface Window {
        /** For checks only. */
        larksong: { library: typeof library; measure: typeof measure; player: Player; inspect: typeof inspect; levelTrim: typeof levelTrim; targetRms: number; renderCheck: typeof renderCheck; levelStyleTrims: typeof levelStyleTrims; level: typeof level; blocks: typeof blocks; compile: typeof compile; decodeRecipe: typeof decodeRecipe; encodeRecipe: typeof encodeRecipe; rollRecipe: typeof rollRecipe; auditions: typeof auditions; audition: typeof audition; machines: typeof machines; onMachine: typeof onMachine; playOn: typeof onMachineById; songBlocks: typeof songBlocks; compileSong: typeof compileSong; encodeSong: typeof encodeSong; decodeSong: typeof decodeSong; levelSong: typeof levelSong; song: typeof openSong; loadSamples: typeof loadPacks };
    }
}
window.larksong = { library, measure, player, inspect, levelTrim, targetRms, renderCheck, levelStyleTrims, level, blocks, compile, decodeRecipe, encodeRecipe, rollRecipe, auditions, audition, machines, onMachine, playOn: onMachineById, songBlocks, compileSong, encodeSong, decodeSong, levelSong, song: openSong, loadSamples: loadPacks };
