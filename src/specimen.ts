// The LS-80 specimen (`#specimen`): every key family in every state it takes, the lamps, faders,
// fields and glass, the self-sizing parts placed in slots of a few widths, and a panel with its own
// accent, the screen's roll for one tune with its playhead part-way, under switches for the skin and
// the text size. It shows the system and is wired to nothing;
// it is the page for checking it by eye.

import { blocks } from "./blocks/index.ts";
import { ConsoleScreen } from "./console-screen.ts";
import { library } from "./library/index.ts";
import { detentAngle } from "./machine-switch.ts";
import { machines } from "./machines/index.ts";
import { styleIcon } from "./style-icons.ts";
import { parts } from "./workshop.ts";
import { lockIcon, partIcons, partNames } from "./workshop-view.ts";

type State = "rest" | "down" | "latched" | "selected" | "disabled" | "focused";

const states: readonly State[] = ["rest", "down", "latched", "selected", "disabled", "focused"];
const stateNames: Readonly<Record<State, string>> = { rest: "Resting", down: "Held down", latched: "Latched", selected: "Selected", disabled: "Disabled", focused: "Focused" };

// A key family: how one of its keys is made, the part it sits in on the console, and the states it can take.
interface Family
{
    name: string;
    context: string;
    states: readonly State[];
    make: () => HTMLButtonElement;
}

const playIcon = "<svg viewBox=\"0 0 24 24\" aria-hidden=\"true\"><path d=\"M7 4l13 8-13 8z\"/></svg>";
const rollIcon = "<svg viewBox=\"0 0 24 24\" aria-hidden=\"true\"><path d=\"M12 3.5a8.5 8.5 0 0 1 7.9 5.3l1.6-.9-.6 5.6-5-2.5 1.8-1A6 6 0 0 0 6.6 9.3L4.3 8.2A8.5 8.5 0 0 1 12 3.5zM12 20.5a8.5 8.5 0 0 1-7.9-5.3l-1.6.9.6-5.6 5 2.5-1.8 1a6 6 0 0 0 11.1.7l2.3 1.1A8.5 8.5 0 0 1 12 20.5z\"/></svg>";
const nextIcon = "<svg viewBox=\"0 0 24 24\" aria-hidden=\"true\"><path d=\"M7 4l11 8-11 8z\"/></svg>";
const diceIcon = "<svg viewBox=\"0 0 24 24\" aria-hidden=\"true\"><rect x=\"2.5\" y=\"2.5\" width=\"19\" height=\"19\" rx=\"4\"/><g class=\"h\"><circle cx=\"7.6\" cy=\"7.6\" r=\"1.9\"/><circle cx=\"16.4\" cy=\"7.6\" r=\"1.9\"/><circle cx=\"12\" cy=\"12\" r=\"1.9\"/><circle cx=\"7.6\" cy=\"16.4\" r=\"1.9\"/><circle cx=\"16.4\" cy=\"16.4\" r=\"1.9\"/></g></svg>";

const textSizes = [100, 125, 150, 200];
const skins: readonly { name: string; className: string }[] = [{ name: "LS-80", className: "" }, { name: "Dark", className: "cs-skin-dark" }];
const slotWidths = [12, 21, 34];

function html<K extends keyof HTMLElementTagNameMap>(tag: K, className: string, inner = ""): HTMLElementTagNameMap[K]
{
    const made = document.createElement(tag);
    made.className = className;
    made.innerHTML = inner;
    return made;
}

function key(className: string, inner: string, label?: string): HTMLButtonElement
{
    const button = html("button", `cs-key ${className}`.trim(), inner);
    button.type = "button";
    if (label) {button.setAttribute("aria-label", label);}
    return button;
}

function partKey(index: number): HTMLButtonElement
{
    const part = parts[index] ?? "style";
    return key("cs-part", `<span class="n" aria-hidden="true">${String(index + 1)}</span><svg viewBox="0 0 24 24" aria-hidden="true">${partIcons[part]}</svg><span>${partNames[part]}</span>`);
}

function lockKey(latched: boolean): HTMLButtonElement
{
    const lock = key("cs-lock", `<span class="cs-led"></span>${lockIcon}<span>lock</span>`);
    lock.setAttribute("aria-pressed", String(latched));
    return lock;
}

function styleKey(index: number, selected: boolean): HTMLButtonElement
{
    const style = blocks.styles[index % blocks.styles.length];
    const button = key("cs-style", `${styleIcon(style?.id ?? "")}<span>${style?.name ?? ""}</span>`);
    button.setAttribute("role", "radio");
    button.setAttribute("aria-checked", String(selected));
    return button;
}

function verdictKey(name: string, latched: boolean): HTMLButtonElement
{
    const verdict = key("", `<span class="cs-led"></span>${name}`);
    verdict.setAttribute("aria-pressed", String(latched));
    return verdict;
}

function playKey(latched: boolean): HTMLButtonElement
{
    const play = key("cs-tkey", playIcon, "Play");
    play.setAttribute("aria-pressed", String(latched));
    return play;
}

const families: readonly Family[] = [
    { name: "Part key", context: "cs-bank cs-parts", states: ["rest", "down", "disabled", "focused"], make: () => partKey(0) },
    { name: "Lock", context: "cs-bank cs-parts", states: ["rest", "down", "latched", "disabled", "focused"], make: () => lockKey(false) },
    { name: "Style key", context: "cs-bank cs-styles", states: ["rest", "down", "selected", "disabled", "focused"], make: () => styleKey(0, false) },
    { name: "Transport", context: "cs-transport", states: ["rest", "down", "latched", "disabled", "focused"], make: () => playKey(false) },
    { name: "Verdict", context: "cs-bank cs-marks", states: ["rest", "down", "latched", "disabled", "focused"], make: () => verdictKey("Keep", false) },
    { name: "Roll all", context: "cs-rollrow", states: ["rest", "down", "disabled", "focused"], make: () => key("cs-go", `${rollIcon}Roll all <kbd>X</kbd>`) },
    { name: "Small key", context: "", states: ["rest", "down", "disabled", "focused"], make: () => key("cs-small", "Verdicts") },
    { name: "Stepper", context: "cs-step", states: ["rest", "down", "disabled", "focused"], make: () => key("", nextIcon, "Next") },
    { name: "Dice", context: "cs-bay", states: ["rest", "down", "disabled", "focused"], make: () => key("cs-dice", diceIcon, "Roll a seed") },
];

// Puts a key into a state the way the console does: a class for held down and focused, ARIA for latched and selected.
function setState(button: HTMLButtonElement, state: State): void
{
    if (state === "down") {button.classList.add("down");}
    if (state === "focused") {button.classList.add("cs-focus");}
    if (state === "disabled") {button.disabled = true;}
    if (state === "latched") {button.setAttribute("aria-pressed", "true");}
    if (state === "selected") {button.setAttribute("aria-checked", "true");}
}

function section(title: string): HTMLElement
{
    const made = html("section", "sp-section");
    made.append(html("h2", "cs-silk sp-title", title));
    return made;
}

function keyStates(): HTMLElement
{
    const table = section("Key states");
    const grid = html("div", "sp-states");
    grid.append(html("span", "sp-head"), ...states.map(state => html("span", "cs-silk sp-head", stateNames[state])));
    for (const family of families)
    {
        grid.append(html("span", "cs-silk sp-row", family.name));
        for (const state of states)
        {
            const cell = html("div", "sp-cell");
            if (family.states.includes(state))
            {
                const button = family.make();
                setState(button, state);
                const context = family.context ? html("div", family.context) : cell;
                context.append(button);
                if (context !== cell) {cell.append(context);}
            }
            else {cell.append(html("span", "sp-none", "—"));}
            grid.append(cell);
        }
    }
    table.append(grid);
    return table;
}

// A fader as the console draws it, its track filled up to the thumb.
function fader(value: number, label: string): HTMLInputElement
{
    const input = html("input", "cs-range");
    input.type = "range";
    input.min = "0";
    input.max = "1";
    input.step = "0.01";
    input.value = String(value);
    input.style.setProperty("--f", String(value));
    input.setAttribute("aria-label", label);
    input.addEventListener("input", () => { input.style.setProperty("--f", input.value); });
    return input;
}

function range(value: number, label: string, state?: "disabled" | "focused"): HTMLElement
{
    const input = fader(value, label);
    input.disabled = state === "disabled";
    if (state === "focused") {input.classList.add("cs-focus");}
    return labelled(label, input);
}

function labelled(label: string, control: HTMLElement): HTMLElement
{
    const item = html("div", "sp-item");
    item.append(control, html("span", "sp-note", label));
    return item;
}

function field(label: string, value: string, state?: "disabled" | "focused"): HTMLElement
{
    const box = html("div", state === "focused" ? "cs-field cs-focus" : "cs-field", "<span class=\"cs-lab\">Seed</span>");
    const input = html("input", "");
    input.type = "text";
    input.value = value;
    input.placeholder = "Remark (R)";
    input.setAttribute("aria-label", label);
    input.disabled = state === "disabled";
    box.append(input);
    return labelled(label, box);
}

// The machine dial as the Workshop draws it, still, pointing at detent `at`.
function machineDial(at: number): HTMLElement
{
    const dial = html("div", "cs-machine");
    const mount = html("span", "cs-dial-mount");
    mount.append(...machines.map((_, index) =>
    {
        const tick = html("i", index === at ? "cs-dial-tick on" : "cs-dial-tick");
        tick.style.setProperty("--a", `${String(detentAngle(index, machines.length))}deg`);
        return tick;
    }));
    const knob = html("span", "cs-dial");
    knob.style.setProperty("--a", `${String(detentAngle(at, machines.length))}deg`);
    mount.append(knob);
    dial.append(mount, html("span", "cs-machine-text", `<span class="cs-silk">Machine</span><b class="cs-machine-name">${machines[at]?.name ?? ""}</b>`));
    return dial;
}

function fittings(): HTMLElement
{
    const panel = section("Lamps, faders, fields and glass");
    const row = html("div", "sp-wrap");
    row.append(
        labelled("Lamp off", html("span", "cs-lamp")),
        labelled("Lamp on", html("span", "cs-lamp on")),
        labelled("Dial mount", html("span", "cs-dial-mount")),
        labelled("Machine dial", machineDial(2)),
    );
    const faders = html("div", "sp-wrap sp-faders");
    faders.append(range(0, "Empty"), range(0.5, "Half"), range(1, "Full"), range(0.3, "Disabled", "disabled"), range(0.6, "Focused", "focused"));
    const fields = html("div", "sp-wrap sp-fields");
    fields.append(field("Empty", ""), field("Filled", "k3x9a"), field("Focused", "k3x9a", "focused"), field("Disabled", "", "disabled"));
    const glass = html("div", "cs-bezel sp-glass", `<div class="cs-glass">
        <span class="cs-h">Glass</span>
        <div class="cs-bar"><span class="cs-tabs"><button type="button" aria-pressed="true">Workshop</button><button type="button" aria-pressed="false">Library</button></span><span class="cs-lamp-play" data-state="play"></span></div>
        <div class="cs-meter"><span>L</span><div class="cs-segs">${"<i class=\"on\"></i>".repeat(14)}${"<i></i>".repeat(2)}</div></div>
        <div class="cs-meter"><span>R</span><div class="cs-segs">${"<i class=\"on\"></i>".repeat(9)}${"<i></i>".repeat(7)}</div></div>
        <div class="cs-soft-row"><button type="button" class="cs-soft">Copy link</button><button type="button" class="cs-soft cs-focus">Focused</button><button type="button" class="cs-soft" disabled>Disabled</button></div>
    </div>`);
    panel.append(row, faders, fields, glass);
    return panel;
}

function slider(name: string, value: number, text: string): HTMLElement
{
    const row = html("div", "cs-srow", `<span class="cs-silk">${name}</span>`);
    row.append(fader(value, name), html("output", "", text));
    return row;
}

// One slot: the self-sizing parts as the console places them, in a space of a given width.
function slot(width: number): HTMLElement
{
    const space = html("div", `cs-slot sp-slot sp-w${String(width)}`);
    space.append(html("span", "cs-silk sp-title", `${String(width)} rem slot`));
    const bank = html("div", "cs-bank cs-parts");
    bank.append(...parts.map((_, index) => partKey(index)), ...parts.map((_, index) => lockKey(index === 1)));
    const marks = html("div", "cs-bank cs-marks");
    marks.append(verdictKey("Keep", true), verdictKey("Maybe", false), verdictKey("Drop", false));
    const styleBank = html("div", "cs-bank cs-styles");
    styleBank.setAttribute("role", "radiogroup");
    styleBank.setAttribute("aria-label", "Style");
    styleBank.append(...[0, 1, 2, 3, 4, 5].map(index => styleKey(index, index === 0)));
    const bay = html("div", "cs-bay cs-slot", `<div class="cs-fields">
        <div class="cs-field cs-select"><span class="cs-lab">Melody</span><select aria-label="Melody"><option>Rolled from a seed</option></select></div>
        <div class="cs-field"><span class="cs-lab">Seed</span><input type="text" value="k3x9a" aria-label="Seed"></div>
    </div>`);
    bay.firstElementChild?.append(key("cs-dice", diceIcon, "Roll a seed"));
    const box = html("div", "cs-box", "<span class=\"cs-silk\">Chords</span><div class=\"cs-step\"><div class=\"cs-field cs-select\"><select aria-label=\"Chords\"><option>Andalusian: minor, 4 bars</option></select></div></div>");
    box.querySelector(".cs-step")?.append(key("", "<svg viewBox=\"0 0 24 24\" aria-hidden=\"true\"><path d=\"M17 4 6 12l11 8z\"/></svg>", "Previous"), key("", nextIcon, "Next"));
    const sliders = html("div", "cs-sliders cs-slot");
    sliders.append(slider("Tempo", 0.4, "112 BPM"), slider("Key", 0.25, "D minor"), slider("Density", 0.5, "medium"), slider("Motif", 0, "none"));
    const listening = html("div", "cs-listening");
    const transport = html("div", "cs-transport");
    transport.append(playKey(true));
    listening.append(transport, html("span", "cs-dial-mount"));
    space.append(bank, marks, styleBank, bay, box, sliders, listening);
    return space;
}

function slots(): HTMLElement
{
    const panel = section("Parts in slots");
    const row = html("div", "sp-slots");
    row.append(...slotWidths.map(slot));
    panel.append(row);
    return panel;
}

// The text size keys: they set the page's root size, as the browser's text size does.
function textSize(): HTMLElement
{
    const bank = html("div", "cs-bank sp-sizes");
    bank.setAttribute("role", "radiogroup");
    bank.setAttribute("aria-label", "Text size");
    const keys = textSizes.map(size =>
    {
        const button = key("cs-small", `${String(size)} %`);
        button.setAttribute("role", "radio");
        button.setAttribute("aria-checked", String(size === 100));
        button.addEventListener("click", () =>
        {
            document.documentElement.style.fontSize = size === 100 ? "" : `${String(size)}%`;
            for (const other of keys) {other.setAttribute("aria-checked", String(other === button));}
        });
        return button;
    });
    bank.append(...keys);
    const panel = html("div", "sp-bar", "<span class=\"cs-silk\">Text size</span>");
    panel.append(bank);
    return panel;
}

// The keys, LEDs, field and readout that follow the accent, as one panel.
function accentPanel(title: string, className: string): HTMLElement
{
    const panel = html("div", `sp-slot ${className}`.trim());
    panel.append(html("span", "cs-silk sp-title", title));
    const marks = html("div", "cs-bank cs-marks");
    marks.append(verdictKey("Keep", true), verdictKey("Maybe", false), lockKey(true));
    const styleBank = html("div", "cs-bank cs-styles");
    styleBank.append(styleKey(0, true), styleKey(1, false), styleKey(2, false));
    const transport = html("div", "cs-transport");
    transport.append(playKey(true));
    const fields = html("div", "sp-wrap sp-fields");
    fields.append(field("Focused", "k3x9a", "focused"));
    const sliders = html("div", "cs-sliders cs-slot");
    sliders.append(slider("Tempo", 0.4, "112 BPM"));
    panel.append(marks, styleBank, transport, fields, sliders);
    return panel;
}

function accents(): HTMLElement
{
    const panel = section("Local accent");
    const row = html("div", "sp-slots");
    row.append(accentPanel("Skin accent", "sp-w21"), accentPanel("Local accent", "sp-w21 sp-accent"));
    panel.append(row);
    return panel;
}

// The screen as on the console: one library tune's roll with the playhead part-way through a bar.
function screenRoll(): { panel: HTMLElement; screen: ConsoleScreen }
{
    const panel = section("Screen roll");
    const glass = html("div", "cs-bezel sp-glass sp-screen", `<div class="cs-glass">
        <div class="cs-bar"><span class="cs-lamp-play" data-state="play"></span><canvas class="cs-counter" aria-hidden="true"></canvas></div>
        <div class="cs-frame"><canvas role="img"></canvas></div>
    </div>`);
    const [counter, roll] = glass.querySelectorAll("canvas");
    const frame = glass.querySelector(".cs-frame");
    panel.append(glass);
    if (!counter || !roll || !(frame instanceof HTMLElement)) {throw new Error("Specimen screen is incomplete");}
    const screen = new ConsoleScreen(roll, counter, frame);
    screen.show(library.find(score => score.id === "cloak-and-lantern") ?? library[0] ?? null);
    screen.paint(0.4, true);
    return { panel, screen };
}

// The skin keys: they put the specimen's chassis into a skin, then call `changed`; the Workshop keeps the LS-80 skin.
function skinSwitch(chassis: HTMLElement, changed: () => void): HTMLElement
{
    const bank = html("div", "cs-bank sp-skins");
    bank.setAttribute("role", "radiogroup");
    bank.setAttribute("aria-label", "Skin");
    const keys = skins.map(skin =>
    {
        const button = key("cs-small", skin.name);
        button.setAttribute("role", "radio");
        button.setAttribute("aria-checked", String(skin.className === ""));
        button.addEventListener("click", () =>
        {
            for (const other of skins) {if (other.className) {chassis.classList.toggle(other.className, other === skin);}}
            for (const other of keys) {other.setAttribute("aria-checked", String(other === button));}
            changed();
        });
        return button;
    });
    bank.append(...keys);
    const panel = html("div", "sp-bar", "<span class=\"cs-silk\">Skin</span>");
    panel.append(bank);
    return panel;
}

function build(root: HTMLElement): void
{
    const face = html("div", "cs-face sp-face", `<header class="cs-top">
        <span class="cs-stripes" aria-hidden="true"><i></i><i></i><i></i></span>
        <span class="cs-name">Larksong</span>
        <span class="cs-vents" aria-hidden="true"></span>
        <span class="cs-badge" aria-hidden="true">LS-80</span>
        <div class="cs-sub"><span>Specimen</span></div>
    </header>`);
    const chassis = html("div", "cs");
    const screen = screenRoll();
    face.append(skinSwitch(chassis, () => { screen.screen.repaint(); }), textSize(), keyStates(), fittings(), screen.panel, slots(), accents());
    chassis.append(face);
    root.append(chassis);
}

/** Shows the specimen in `root`, building it on first use. */
export function showSpecimen(root: HTMLElement): void
{
    if (!root.firstElementChild) {build(root);}
    root.hidden = false;
}

/** Hides the specimen and returns the page to the browser's text size. */
export function hideSpecimen(root: HTMLElement): void
{
    root.hidden = true;
    document.documentElement.style.fontSize = "";
    for (const button of root.querySelectorAll(".sp-sizes [role=radio]")) {button.setAttribute("aria-checked", String(button.textContent === "100 %"));}
}
