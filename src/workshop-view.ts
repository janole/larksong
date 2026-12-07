// The workshop's controls: one per part of a recipe, each with a die and a lock, and a die for the
// whole tune. They hold the recipe being made and report every change; compiling and playing
// it is the page's business.

import { tonicName } from "./harmony.ts";
import { densities } from "./melody.ts";
import type { Blocks, Melody, Recipe } from "./recipe.ts";
import { currentGenerator } from "./recipe.ts";
import type { Part } from "./workshop.ts";
import { fittingMelodies, fittingMotifs, parts, rollRecipe } from "./workshop.ts";

const dieIcon = "<svg viewBox=\"0 0 24 24\" aria-hidden=\"true\"><rect x=\"3\" y=\"3\" width=\"18\" height=\"18\" rx=\"4\"/><circle cx=\"8\" cy=\"8\" r=\"1.6\"/><circle cx=\"12\" cy=\"12\" r=\"1.6\"/><circle cx=\"16\" cy=\"16\" r=\"1.6\"/></svg>";
const lockIcon = "<svg viewBox=\"0 0 24 24\" aria-hidden=\"true\"><rect x=\"5\" y=\"11\" width=\"14\" height=\"10\" rx=\"2\"/><path class=\"shackle\" d=\"M8 11V8a4 4 0 0 1 8 0v3\"/></svg>";
const maxSeed = 0xFF_FF_FF_FF;

function element<T extends HTMLElement>(selector: string, type: new () => T): T
{
    const found = document.querySelector(selector);
    if (!(found instanceof type)) {throw new Error(`The page has no ${selector}`);}
    return found;
}

function options(select: HTMLSelectElement, entries: readonly (readonly [string, string])[]): void
{
    select.replaceChildren(...entries.map(([value, label]) => new Option(label, value)));
}

/** The workshop's part controls, dice and locks, over the recipe they hold. */
export class WorkshopControls
{
    /** The recipe the controls show, once there is one. */
    recipe: Recipe | null = null;
    /** The parts a roll of the whole tune keeps. */
    readonly locks = new Set<Part>();

    private readonly ui = {
        style: element("#part-style", HTMLSelectElement),
        progression: element("#part-progression", HTMLSelectElement),
        key: element("#part-key", HTMLSelectElement),
        mode: element("#key-mode", HTMLElement),
        tempo: element("#part-tempo", HTMLInputElement),
        tempoValue: element("#tempo-value", HTMLOutputElement),
        melody: element("#part-melody", HTMLSelectElement),
        seedControls: element("#seed-controls", HTMLElement),
        seed: element("#part-seed", HTMLInputElement),
        density: element("#part-density", HTMLSelectElement),
        motif: element("#part-motif", HTMLSelectElement),
    };
    private readonly lockButtons = new Map<Part, HTMLButtonElement>();

    private readonly blocks: Blocks;
    private readonly onChange: (recipe: Recipe) => void;

    constructor(blocks: Blocks, onChange: (recipe: Recipe) => void)
    {
        this.blocks = blocks;
        this.onChange = onChange;
        options(this.ui.style, blocks.styles.map(style => [style.id, `${style.name} (${style.meter})`]));
        options(this.ui.progression, blocks.progressions.map(progression => [progression.id, `${progression.name}: ${progression.mode}, ${String(progression.chords.trim().split(/\s+/).length)} bars, ${progression.mood}`]));
        options(this.ui.key, Array.from({ length: 12 }, (_, pc) => [tonicName(pc), tonicName(pc).toUpperCase()]));
        options(this.ui.density, densities.map(density => [density, density]));
        for (const [index, part] of parts.entries())
        {
            const row = element(`.part[data-part="${part}"]`, HTMLElement);
            const die = document.createElement("button");
            die.type = "button";
            die.className = "die";
            die.innerHTML = dieIcon;
            die.title = `Roll the ${part} (${String(index + 1)})`;
            die.setAttribute("aria-label", `Roll the ${part}`);
            die.addEventListener("click", () => { this.roll(new Set([part])); });
            const lock = document.createElement("button");
            lock.type = "button";
            lock.className = "lock";
            lock.innerHTML = lockIcon;
            lock.setAttribute("aria-pressed", "false");
            lock.setAttribute("aria-label", `Lock the ${part}`);
            lock.title = `Keep the ${part} when the tune is rolled`;
            lock.addEventListener("click", () => { this.toggleLock(part); });
            row.append(die, lock);
            this.lockButtons.set(part, lock);
        }
        this.ui.style.addEventListener("change", () => { this.edit(recipe => ({ ...recipe, style: this.ui.style.value })); });
        this.ui.progression.addEventListener("change", () => { this.edit(recipe => ({ ...recipe, progression: this.ui.progression.value })); });
        this.ui.key.addEventListener("change", () => { this.edit(recipe => ({ ...recipe, key: { ...recipe.key, tonic: this.ui.key.value } })); });
        this.ui.tempo.addEventListener("change", () => { this.edit(recipe => ({ ...recipe, tempo: Number(this.ui.tempo.value) })); });
        this.ui.tempo.addEventListener("input", () => { this.ui.tempoValue.value = `${this.ui.tempo.value} BPM`; });
        this.ui.melody.addEventListener("change", () => { this.edit(recipe => ({ ...recipe, melody: this.chosenMelody() })); });
        this.ui.density.addEventListener("change", () => { this.edit(recipe => ({ ...recipe, melody: this.chosenMelody() })); });
        this.ui.seed.addEventListener("change", () => { this.edit(recipe => ({ ...recipe, melody: this.chosenMelody() })); });
        this.ui.motif.addEventListener("change", () => { this.edit(recipe => ({ ...recipe, melody: this.chosenMelody() })); });
    }

    /** Rolls the given parts (a locked part too, when its own die asks) and keeps the rest; with no recipe yet, rolls it whole. */
    roll(which: ReadonlySet<Part>): void
    {
        this.show(rollRecipe(this.recipe, which, this.blocks, Math.random));
    }

    /** Rolls every part that isn't locked. */
    rollTune(): void
    {
        this.roll(new Set(parts.filter(part => !this.locks.has(part))));
    }

    /** Shows a recipe in the controls and reports it. */
    show(recipe: Recipe): void
    {
        this.recipe = recipe;
        this.render();
        this.onChange(recipe);
    }

    private toggleLock(part: Part): void
    {
        if (this.locks.has(part)) {this.locks.delete(part);}
        else {this.locks.add(part);}
        this.render();
    }

    // Applies a change from a control, mending what it leaves unfit the way a roll does (a tempo
    // into the style's range, a written melody that no longer fits to a rolled one).
    private edit(change: (recipe: Recipe) => Recipe): void
    {
        if (!this.recipe) {return;}
        this.show(rollRecipe(change(this.recipe), new Set(), this.blocks, Math.random));
    }

    // The melody the melody controls name: a written one, or a seed (kept when it reads as one, else
    // rolled), density and motif, by the generator the tune already had, so editing an old link keeps
    // its notes' rules; a motif asks for the current generator, since generator 1 takes none.
    private chosenMelody(): Melody
    {
        const choice = this.ui.melody.value;
        if (choice !== "seed") {return { written: choice };}
        const seed = Number.parseInt(this.ui.seed.value.trim().toLowerCase(), 36);
        const density = densities.find(entry => entry === this.ui.density.value) ?? "medium";
        const motif = this.ui.motif.value === "" ? {} : { motif: this.ui.motif.value };
        const valid = /^[0-9a-z]{1,7}$/i.test(this.ui.seed.value.trim()) && seed <= maxSeed;
        const had = this.recipe && "seed" in this.recipe.melody ? this.recipe.melody.generator : currentGenerator;
        const generator = "motif" in motif ? currentGenerator : had;
        return { seed: valid ? seed : Math.floor(Math.random() * (maxSeed + 1)), density, generator: valid ? generator : currentGenerator, ...motif };
    }

    private render(): void
    {
        for (const part of parts)
        {
            const locked = this.locks.has(part);
            this.lockButtons.get(part)?.setAttribute("aria-pressed", String(locked));
            this.lockButtons.get(part)?.closest(".part")?.classList.toggle("locked", locked);
        }
        const recipe = this.recipe;
        if (!recipe) {return;}
        const style = this.blocks.styles.find(entry => entry.id === recipe.style);
        this.ui.style.value = recipe.style;
        this.ui.progression.value = recipe.progression;
        this.ui.key.value = recipe.key.tonic;
        this.ui.mode.textContent = recipe.key.mode;
        if (style)
        {
            this.ui.tempo.min = String(style.tempo[0]);
            this.ui.tempo.max = String(style.tempo[1]);
        }
        this.ui.tempo.value = String(recipe.tempo);
        this.ui.tempoValue.value = `${String(recipe.tempo)} BPM`;
        const written = fittingMelodies(this.blocks, recipe.style, recipe.progression);
        options(this.ui.melody, [...written.map(melody => [melody.id, `${melody.name} (written)`] as const), ["seed", "Rolled from a seed"]]);
        const { melody } = recipe;
        this.ui.melody.value = "written" in melody ? melody.written : "seed";
        this.ui.seedControls.hidden = "written" in melody;
        options(this.ui.motif, [["", "No motif"], ...fittingMotifs(this.blocks, recipe.style).map(motif => [motif.id, `${motif.name} (${motif.mood})`] as const)]);
        if ("seed" in melody)
        {
            this.ui.seed.value = melody.seed.toString(36);
            this.ui.density.value = melody.density;
            this.ui.motif.value = melody.motif ?? "";
        }
    }
}
