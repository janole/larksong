// The workshop's controls on the console: a key per part that rolls it, a lock key under each, the
// style keys, the chords stepper, the sliders for tempo, key, density and motif, and the melody and
// seed fields. They hold the recipe being made and report every change; compiling and playing it is
// the page's business.

import { pitchClass, tonicName } from "./harmony.ts";
import { densities } from "./melody.ts";
import type { Blocks, Melody, Recipe } from "./recipe.ts";
import { currentGenerator } from "./recipe.ts";
import { styleIcon } from "./style-icons.ts";
import type { Part } from "./workshop.ts";
import { fittingMelodies, fittingMotifs, parts, rollRecipe } from "./workshop.ts";

const maxSeed = 0xFF_FF_FF_FF;

/** The name printed on each part key. */
export const partNames: Readonly<Record<Part, string>> = { style: "Style", progression: "Chords", key: "Key", tempo: "Tempo", melody: "Melody" };

/** The icon on each part key, as SVG paths in a 24-unit box. */
export const partIcons: Readonly<Record<Part, string>> = {
    style: "<path d=\"M12 2.5l2.9 6 6.6.9-4.8 4.6 1.2 6.5L12 17.4l-5.9 3.1 1.2-6.5L2.5 9.4l6.6-.9z\"/>",
    progression: "<rect x=\"3\" y=\"4.5\" width=\"18\" height=\"3.6\" rx=\"1\"/><rect x=\"3\" y=\"10.2\" width=\"13\" height=\"3.6\" rx=\"1\"/><rect x=\"3\" y=\"15.9\" width=\"18\" height=\"3.6\" rx=\"1\"/>",
    key: "<path d=\"M9 3.5v17M15 3.5v17M4.5 10l15-2.5M4.5 16.5l15-2.5\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2.4\" stroke-linecap=\"round\"/>",
    tempo: "<path fill-rule=\"evenodd\" d=\"M8.5 2.5h7L20 21.5H4zm1.9 2.4L8 15h8L13.6 4.9z\"/><path d=\"M10.9 15 16.3 4.8l1.7.9L13.1 15z\"/>",
    melody: "<path d=\"M9 5.2 20 3v12.3a3.3 2.7 0 1 1-2.2-2.55V7.1L11.2 8.4v9.1A3.3 2.7 0 1 1 9 14.95z\"/>",
};

/** The padlock on a lock key. */
export const lockIcon = "<svg viewBox=\"0 0 24 24\" aria-hidden=\"true\"><path fill-rule=\"evenodd\" d=\"M6.5 10V7.5a5.5 5.5 0 0 1 11 0V10H20v11H4V10zm2.6 0h5.8V7.5a2.9 2.9 0 0 0-5.8 0z\"/></svg>";

/** The page's element for a selector, of a type; throws when there is none. */
export function element<T extends HTMLElement>(selector: string, type: new () => T): T
{
    const found = document.querySelector(selector);
    if (!(found instanceof type)) {throw new Error(`The page has no ${selector}`);}
    return found;
}

/** Fills a select with options, each a value and its label. */
export function options(select: HTMLSelectElement, entries: readonly (readonly [string, string])[]): void
{
    select.replaceChildren(...entries.map(([value, label]) => new Option(label, value)));
}

/** A console key of a family (its class) with the markup on its cap. */
export function key(className: string, html: string): HTMLButtonElement
{
    const button = document.createElement("button");
    button.type = "button";
    button.className = `cs-key ${className}`;
    button.innerHTML = html;
    return button;
}

/** Fills a slider's track up to its thumb. */
export function fill(input: HTMLInputElement): void
{
    const min = Number(input.min);
    const max = Number(input.max);
    input.style.setProperty("--f", String(max > min ? (Number(input.value) - min) / (max - min) : 0));
}

/** Sets a slider's value and the fill of its track, and the text it reads as. */
export function setSlider(input: HTMLInputElement, output: HTMLOutputElement, value: number, text: string): void
{
    input.value = String(value);
    fill(input);
    input.setAttribute("aria-valuetext", text);
    output.value = text;
    output.title = text;
}

/** The workshop's part keys, locks and controls on the console, over the recipe they hold. */
export class WorkshopControls
{
    /** The recipe the controls show, once there is one. */
    recipe: Recipe | null = null;
    /** The parts a roll of the whole tune keeps. */
    readonly locks = new Set<Part>();

    private readonly ui = {
        parts: element("#ws-parts", HTMLElement),
        styles: element("#ws-styles", HTMLElement),
        lamp: element("#ws-lamp", HTMLElement),
        progression: element("#ws-progression", HTMLSelectElement),
        previous: element("#ws-progression-prev", HTMLButtonElement),
        next: element("#ws-progression-next", HTMLButtonElement),
        tempo: element("#ws-tempo", HTMLInputElement),
        tempoOut: element("#ws-tempo-out", HTMLOutputElement),
        tonic: element("#ws-tonic", HTMLInputElement),
        tonicOut: element("#ws-tonic-out", HTMLOutputElement),
        density: element("#ws-density", HTMLInputElement),
        densityOut: element("#ws-density-out", HTMLOutputElement),
        motif: element("#ws-motif", HTMLInputElement),
        motifOut: element("#ws-motif-out", HTMLOutputElement),
        melody: element("#ws-melody", HTMLSelectElement),
        seed: element("#ws-seed", HTMLInputElement),
        seedRoll: element("#ws-seed-roll", HTMLButtonElement),
    };
    private readonly partKeys = new Map<Part, HTMLButtonElement>();
    private readonly lockKeys = new Map<Part, HTMLButtonElement>();
    private readonly styleKeys = new Map<string, HTMLButtonElement>();

    private readonly blocks: Blocks;
    private readonly onChange: (recipe: Recipe) => void;

    constructor(blocks: Blocks, onChange: (recipe: Recipe) => void)
    {
        this.blocks = blocks;
        this.onChange = onChange;
        options(this.ui.progression, blocks.progressions.map(progression => [progression.id, `${progression.name}: ${progression.mode}, ${String(progression.chords.trim().split(/\s+/).length)} bars, ${progression.mood}`]));
        this.makePartKeys();
        this.makeStyleKeys();
        this.ui.progression.addEventListener("change", () => { this.setProgression(this.ui.progression.value); });
        this.ui.previous.addEventListener("click", () => { this.stepProgression(-1); });
        this.ui.next.addEventListener("click", () => { this.stepProgression(1); });
        this.ui.tempo.addEventListener("input", () => { this.ui.tempoOut.value = `${this.ui.tempo.value} BPM`; });
        this.ui.tempo.addEventListener("change", () => { this.edit(recipe => ({ ...recipe, tempo: Number(this.ui.tempo.value) })); });
        this.ui.tonic.addEventListener("input", () => { this.ui.tonicOut.value = this.keyText(Number(this.ui.tonic.value)); });
        this.ui.tonic.addEventListener("change", () => { this.edit(recipe => ({ ...recipe, key: { ...recipe.key, tonic: tonicName(Number(this.ui.tonic.value)) } })); });
        this.ui.density.addEventListener("input", () => { this.ui.densityOut.value = densities[Number(this.ui.density.value)] ?? ""; });
        this.ui.motif.addEventListener("input", () => { this.ui.motifOut.value = this.motifText(Number(this.ui.motif.value)); });
        for (const slider of [this.ui.tempo, this.ui.tonic, this.ui.density, this.ui.motif])
        {
            slider.addEventListener("input", () => { fill(slider); });
        }
        for (const control of [this.ui.melody, this.ui.seed, this.ui.density, this.ui.motif])
        {
            control.addEventListener("change", () => { this.edit(recipe => ({ ...recipe, melody: this.chosenMelody() })); });
        }
        this.ui.seedRoll.addEventListener("click", () =>
        {
            this.ui.melody.value = "seed";
            this.ui.seed.value = Math.floor(Math.random() * (maxSeed + 1)).toString(36);
            this.edit(recipe => ({ ...recipe, melody: this.chosenMelody() }));
        });
    }

    /** Rolls the given parts (a locked part too, when its own key asks) and keeps the rest; with no recipe yet, rolls it whole. */
    roll(which: ReadonlySet<Part>): void
    {
        for (const part of which) {press(this.partKeys.get(part));}
        this.show(rollRecipe(this.recipe, which, this.blocks, Math.random));
    }

    /** Rolls every part that isn't locked; with every part locked, blinks the locks instead. */
    rollTune(): void
    {
        const free = parts.filter(part => !this.locks.has(part));
        if (this.recipe && free.length === 0)
        {
            for (const lock of this.lockKeys.values()) {blink(lock);}
            return;
        }
        this.ui.lamp.classList.remove("flash");
        this.ui.lamp.getBoundingClientRect();
        this.ui.lamp.classList.add("flash");
        this.show(rollRecipe(this.recipe, new Set(free), this.blocks, Math.random));
    }

    /** Shows a recipe in the controls and reports it. */
    show(recipe: Recipe): void
    {
        this.recipe = recipe;
        this.render();
        this.onChange(recipe);
    }

    private makePartKeys(): void
    {
        const locks: HTMLButtonElement[] = [];
        for (const [index, part] of parts.entries())
        {
            const name = partNames[part];
            const roll = key("cs-part", `<span class="n" aria-hidden="true">${String(index + 1)}</span><svg viewBox="0 0 24 24" aria-hidden="true">${partIcons[part]}</svg><span>${name}</span>`);
            roll.title = `Roll the ${name.toLowerCase()} (${String(index + 1)})`;
            roll.setAttribute("aria-label", `Roll the ${name.toLowerCase()}`);
            roll.addEventListener("click", () => { this.roll(new Set([part])); });
            const lock = key("cs-lock", `<span class="cs-led"></span>${lockIcon}<span>lock</span>`);
            lock.setAttribute("aria-pressed", "false");
            lock.setAttribute("aria-label", `Lock the ${name.toLowerCase()}`);
            lock.title = `Keep the ${name.toLowerCase()} when the tune is rolled`;
            lock.addEventListener("click", () => { this.toggleLock(part); });
            this.ui.parts.append(roll);
            locks.push(lock);
            this.partKeys.set(part, roll);
            this.lockKeys.set(part, lock);
        }
        this.ui.parts.append(...locks);
    }

    private makeStyleKeys(): void
    {
        for (const style of this.blocks.styles)
        {
            const label = document.createElement("span");
            label.textContent = style.name;
            const button = key("cs-style", styleIcon(style.id));
            button.append(label);
            button.setAttribute("role", "radio");
            button.title = `${style.name}, ${style.meter}, ${String(style.tempo[0])} to ${String(style.tempo[1])} BPM`;
            button.addEventListener("click", () => { this.edit(recipe => ({ ...recipe, style: style.id })); });
            this.ui.styles.append(button);
            this.styleKeys.set(style.id, button);
        }
        // Arrow keys move through the style keys as through radio buttons, choosing as they go.
        this.ui.styles.addEventListener("keydown", event =>
        {
            const styles = this.blocks.styles;
            const at = styles.findIndex(style => style.id === this.recipe?.style);
            const to = { ArrowRight: at + 1, ArrowDown: at + 1, ArrowLeft: at - 1, ArrowUp: at - 1, Home: 0, End: styles.length - 1 }[event.key];
            if (to === undefined || !this.recipe) {return;}
            event.preventDefault();
            const next = styles[(to + styles.length) % styles.length];
            if (!next) {return;}
            this.edit(recipe => ({ ...recipe, style: next.id }));
            this.styleKeys.get(next.id)?.focus();
        });
    }

    private toggleLock(part: Part): void
    {
        if (this.locks.has(part)) {this.locks.delete(part);}
        else {this.locks.add(part);}
        this.render();
    }

    private setProgression(id: string): void
    {
        this.edit(recipe => ({ ...recipe, progression: id }));
    }

    private stepProgression(by: number): void
    {
        const list = this.blocks.progressions;
        const at = list.findIndex(progression => progression.id === this.recipe?.progression);
        const next = list[(at + by + list.length) % list.length];
        if (next) {this.setProgression(next.id);}
    }

    // Applies a change from a control, mending what it leaves unfit the way a roll does (a tempo
    // into the style's range, a written melody that no longer fits to a rolled one).
    private edit(change: (recipe: Recipe) => Recipe): void
    {
        if (!this.recipe) {return;}
        this.show(rollRecipe(change(this.recipe), new Set(), this.blocks, Math.random));
    }

    // The key a tonic slider position names, spelt as the recipe spells it when it is the recipe's tonic.
    private keyText(pc: number): string
    {
        const own = this.recipe && pitchClass(this.recipe.key.tonic) === pc ? this.recipe.key.tonic : null;
        const tonic = own ?? tonicName(pc);
        return `${tonic.charAt(0).toUpperCase()}${tonic.slice(1)} ${this.recipe?.key.mode ?? ""}`;
    }

    private motifText(index: number): string
    {
        if (!this.recipe || index === 0) {return "none";}
        const motif = fittingMotifs(this.blocks, this.recipe.style)[index - 1];
        return motif ? `${motif.name}, ${motif.mood}` : "none";
    }

    // The melody the melody controls name: a written one, or a seed (kept when it reads as one, else
    // rolled), density and motif, by the generator the tune already had, so editing an old link keeps
    // its notes' rules; a motif asks for the current generator, since generator 1 takes none.
    private chosenMelody(): Melody
    {
        const choice = this.ui.melody.value;
        if (choice !== "seed") {return { written: choice };}
        const text = this.ui.seed.value.trim().toLowerCase();
        const seed = Number.parseInt(text, 36);
        const density = densities[Number(this.ui.density.value)] ?? "medium";
        const style = this.recipe?.style ?? "";
        const chosen = fittingMotifs(this.blocks, style)[Number(this.ui.motif.value) - 1];
        const motif = chosen ? { motif: chosen.id } : {};
        const valid = /^[0-9a-z]{1,7}$/.test(text) && seed <= maxSeed;
        const had = this.recipe && "seed" in this.recipe.melody ? this.recipe.melody.generator : currentGenerator;
        const generator = "motif" in motif ? currentGenerator : had;
        return { seed: valid ? seed : Math.floor(Math.random() * (maxSeed + 1)), density, generator: valid ? generator : currentGenerator, ...motif };
    }

    /** Shows the recipe and the locks in the controls, and lights the roll lamp while a part is free. */
    render(): void
    {
        for (const part of parts)
        {
            this.lockKeys.get(part)?.setAttribute("aria-pressed", String(this.locks.has(part)));
        }
        this.ui.lamp.classList.toggle("on", parts.some(part => !this.locks.has(part)));
        const recipe = this.recipe;
        if (!recipe) {return;}
        for (const [id, button] of this.styleKeys)
        {
            const on = id === recipe.style;
            button.setAttribute("aria-checked", String(on));
            button.tabIndex = on ? 0 : -1;
        }
        this.ui.progression.value = recipe.progression;
        const style = this.blocks.styles.find(entry => entry.id === recipe.style);
        if (style)
        {
            this.ui.tempo.min = String(style.tempo[0]);
            this.ui.tempo.max = String(style.tempo[1]);
        }
        setSlider(this.ui.tempo, this.ui.tempoOut, recipe.tempo, `${String(recipe.tempo)} BPM`);
        const pc = pitchClass(recipe.key.tonic);
        setSlider(this.ui.tonic, this.ui.tonicOut, pc, this.keyText(pc));
        this.renderMelody(recipe);
    }

    private renderMelody(recipe: Recipe): void
    {
        const written = fittingMelodies(this.blocks, recipe.style, recipe.progression);
        options(this.ui.melody, [...written.map(melody => [melody.id, `${melody.name} (written)`] as const), ["seed", "Rolled from a seed"]]);
        const { melody } = recipe;
        this.ui.melody.value = "written" in melody ? melody.written : "seed";
        const motifs = fittingMotifs(this.blocks, recipe.style);
        this.ui.motif.max = String(motifs.length);
        const seeded = "seed" in melody;
        for (const control of [this.ui.seed, this.ui.density, this.ui.motif, this.ui.seedRoll]) {control.disabled = !seeded;}
        const density = seeded ? melody.density : "medium";
        setSlider(this.ui.density, this.ui.densityOut, densities.indexOf(density), seeded ? density : "as written");
        const motifIndex = seeded && melody.motif ? motifs.findIndex(motif => motif.id === melody.motif) + 1 : 0;
        setSlider(this.ui.motif, this.ui.motifOut, motifIndex, seeded ? this.motifText(motifIndex) : "as written");
        this.ui.seed.value = seeded ? melody.seed.toString(36) : "";
    }
}

/** Shows a key going down for a moment, as when its keyboard shortcut is pressed. */
export function press(button: HTMLButtonElement | undefined): void
{
    if (!button) {return;}
    button.classList.add("down");
    setTimeout(() => { button.classList.remove("down"); }, 140);
}

/** Blinks a lock's lamp, to show it is what kept a roll from happening. */
export function blink(button: HTMLButtonElement): void
{
    button.classList.remove("cs-blink");
    button.getBoundingClientRect();
    button.classList.add("cs-blink");
}
