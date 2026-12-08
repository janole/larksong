// The workshop's song controls on the console: a key per song part that rolls it, a lock key under
// each, the song style keys, the form stepper, the tempo and key sliders, and the melody and hook
// seed fields. They hold the song recipe being made and report every change; compiling, levelling
// and playing it is the page's business.

import { pitchClass, tonicName } from "./harmony.ts";
import type { SongBlocks, SongForm, SongRecipe, SongStyle } from "./song.ts";
import type { SongPart } from "./song-workshop.ts";
import { maxSongSeed, rollsHook, rollsMelody, rollSong, songParts } from "./song-workshop.ts";
import { styleIcon } from "./style-icons.ts";
import { blink, element, fill, key, lockIcon, options, partIcons, press, setSlider } from "./workshop-view.ts";

/** The name printed on each song part key. */
export const songPartNames: Readonly<Record<SongPart, string>> = { style: "Style", form: "Form", key: "Key", tempo: "Tempo", hook: "Hook", melody: "Melody" };

// A fish hook, for the hook key; the others share the tune's icons (the form the chords').
const hookIcon = "<path d=\"M15 2.5h2.4v11.3a6.2 6.2 0 0 1-12.4 0v-2.3L2.6 13.9 1.2 12.5 6 7.7l1.4 3.6v2.5a3.8 3.8 0 0 0 7.6 0z\"/><circle cx=\"16.2\" cy=\"3.6\" r=\"2.1\"/>";
const icons: Readonly<Record<SongPart, string>> = { style: partIcons.style, form: partIcons.progression, key: partIcons.key, tempo: partIcons.tempo, hook: hookIcon, melody: partIcons.melody };

// A seed as a field reads it, or null when it reads as none.
function readSeed(text: string): number | null
{
    const clean = text.trim().toLowerCase();
    const seed = Number.parseInt(clean, 36);
    return /^[0-9a-z]{1,7}$/.test(clean) && seed <= maxSongSeed ? seed : null;
}

const freshSeed = (): number => Math.floor(Math.random() * (maxSongSeed + 1));

/** The workshop's song part keys, locks and controls on the console, over the song recipe they hold. */
export class SongControls
{
    /** The song recipe the controls show, once there is one. */
    recipe: SongRecipe | null = null;
    /** The parts a roll of the whole song keeps. */
    readonly locks = new Set<SongPart>();

    private readonly ui = {
        parts: element("#ws-song-parts", HTMLElement),
        styles: element("#ws-song-styles", HTMLElement),
        lamp: element("#ws-lamp", HTMLElement),
        form: element("#ws-form", HTMLSelectElement),
        previous: element("#ws-form-prev", HTMLButtonElement),
        next: element("#ws-form-next", HTMLButtonElement),
        tempo: element("#ws-song-tempo", HTMLInputElement),
        tempoOut: element("#ws-song-tempo-out", HTMLOutputElement),
        tonic: element("#ws-song-tonic", HTMLInputElement),
        tonicOut: element("#ws-song-tonic-out", HTMLOutputElement),
        seed: element("#ws-song-seed", HTMLInputElement),
        seedRoll: element("#ws-song-seed-roll", HTMLButtonElement),
        hook: element("#ws-song-hook", HTMLInputElement),
        hookRoll: element("#ws-song-hook-roll", HTMLButtonElement),
    };
    private readonly partKeys = new Map<SongPart, HTMLButtonElement>();
    private readonly lockKeys = new Map<SongPart, HTMLButtonElement>();
    private readonly styleKeys = new Map<string, HTMLButtonElement>();

    private readonly blocks: SongBlocks;
    private readonly offered: readonly string[];
    private readonly onChange: (recipe: SongRecipe) => void;

    constructor(blocks: SongBlocks, offered: readonly string[], onChange: (recipe: SongRecipe) => void)
    {
        this.blocks = blocks;
        this.offered = offered;
        this.onChange = onChange;
        this.makePartKeys();
        this.makeStyleKeys();
        this.ui.form.addEventListener("change", () => { this.edit(recipe => ({ ...recipe, form: this.ui.form.value })); });
        this.ui.previous.addEventListener("click", () => { this.stepForm(-1); });
        this.ui.next.addEventListener("click", () => { this.stepForm(1); });
        this.ui.tempo.addEventListener("input", () => { this.ui.tempoOut.value = `${this.ui.tempo.value} BPM`; });
        this.ui.tempo.addEventListener("change", () => { this.edit(recipe => ({ ...recipe, tempo: Number(this.ui.tempo.value) })); });
        this.ui.tonic.addEventListener("input", () => { this.ui.tonicOut.value = this.keyText(Number(this.ui.tonic.value)); });
        this.ui.tonic.addEventListener("change", () => { this.edit(recipe => ({ ...recipe, key: { ...recipe.key, tonic: tonicName(Number(this.ui.tonic.value)) } })); });
        for (const slider of [this.ui.tempo, this.ui.tonic]) {slider.addEventListener("input", () => { fill(slider); });}
        // A field that doesn't read as a seed takes a fresh one.
        this.ui.seed.addEventListener("change", () => { this.edit(recipe => ({ ...recipe, seed: readSeed(this.ui.seed.value) ?? freshSeed() })); });
        this.ui.hook.addEventListener("change", () => { this.edit(recipe => ({ ...recipe, hook: readSeed(this.ui.hook.value) ?? freshSeed() })); });
        this.ui.seedRoll.addEventListener("click", () => { this.edit(recipe => ({ ...recipe, seed: freshSeed() })); });
        this.ui.hookRoll.addEventListener("click", () => { this.edit(recipe => ({ ...recipe, hook: freshSeed() })); });
    }

    /** Rolls the given parts (a locked part too, when its own key asks) and keeps the rest; with no recipe yet, rolls it whole. */
    roll(which: ReadonlySet<SongPart>): void
    {
        for (const part of which) {press(this.partKeys.get(part));}
        this.show(rollSong(this.recipe, which, this.blocks, this.offered, Math.random));
    }

    /** Rolls every part that isn't locked; with every part locked, blinks the locks instead. */
    rollSong(): void
    {
        const free = songParts.filter(part => !this.locks.has(part));
        if (this.recipe && free.length === 0)
        {
            for (const lock of this.lockKeys.values()) {blink(lock);}
            return;
        }
        this.ui.lamp.classList.remove("flash");
        this.ui.lamp.getBoundingClientRect();
        this.ui.lamp.classList.add("flash");
        this.show(rollSong(this.recipe, new Set(free), this.blocks, this.offered, Math.random));
    }

    /** Shows a song recipe in the controls and reports it. */
    show(recipe: SongRecipe): void
    {
        this.recipe = recipe;
        this.render();
        this.onChange(recipe);
    }

    private makePartKeys(): void
    {
        const locks: HTMLButtonElement[] = [];
        for (const [index, part] of songParts.entries())
        {
            const name = songPartNames[part];
            const roll = key("cs-part", `<span class="n" aria-hidden="true">${String(index + 1)}</span><svg viewBox="0 0 24 24" aria-hidden="true">${icons[part]}</svg><span>${name}</span>`);
            roll.title = `Roll the song's ${name.toLowerCase()} (${String(index + 1)})`;
            roll.setAttribute("aria-label", `Roll the song's ${name.toLowerCase()}`);
            roll.addEventListener("click", () => { this.roll(new Set([part])); });
            const lock = key("cs-lock", `<span class="cs-led"></span>${lockIcon}<span>lock</span>`);
            lock.setAttribute("aria-pressed", "false");
            lock.setAttribute("aria-label", `Lock the song's ${name.toLowerCase()}`);
            lock.title = `Keep the ${name.toLowerCase()} when the song is rolled`;
            lock.addEventListener("click", () => { this.toggleLock(part); });
            this.ui.parts.append(roll);
            locks.push(lock);
            this.partKeys.set(part, roll);
            this.lockKeys.set(part, lock);
        }
        this.ui.parts.append(...locks);
    }

    private styles(): SongStyle[]
    {
        return this.offered.flatMap(id => this.blocks.styles.filter(style => style.id === id));
    }

    private makeStyleKeys(): void
    {
        for (const style of this.styles())
        {
            const label = document.createElement("span");
            label.textContent = style.name;
            const button = key("cs-style", styleIcon(style.id));
            button.append(label);
            button.setAttribute("role", "radio");
            button.title = `${style.name}, ${style.meter}, ${String(style.tempo[0])} to ${String(style.tempo[1])} BPM, ${String(style.forms.length)} forms`;
            button.addEventListener("click", () => { this.edit(recipe => ({ ...recipe, style: style.id })); });
            this.ui.styles.append(button);
            this.styleKeys.set(style.id, button);
        }
        // Arrow keys move through the style keys as through radio buttons, choosing as they go.
        this.ui.styles.addEventListener("keydown", event =>
        {
            const styles = this.styles();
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

    private toggleLock(part: SongPart): void
    {
        if (this.locks.has(part)) {this.locks.delete(part);}
        else {this.locks.add(part);}
        this.render();
    }

    // The forms of the style in hand.
    private forms(): SongForm[]
    {
        const style = this.blocks.styles.find(entry => entry.id === this.recipe?.style);
        return (style?.forms ?? []).flatMap(id => this.blocks.forms.filter(form => form.id === id));
    }

    private stepForm(by: number): void
    {
        const list = this.forms();
        const at = list.findIndex(form => form.id === this.recipe?.form);
        const next = list[(at + by + list.length) % list.length];
        if (next) {this.edit(recipe => ({ ...recipe, form: next.id }));}
    }

    // Applies a change from a control, mending what it leaves unfit the way a roll does (a form the
    // style doesn't list, a tempo outside its range, a seed the form has no use for).
    private edit(change: (recipe: SongRecipe) => SongRecipe): void
    {
        if (!this.recipe) {return;}
        this.show(rollSong(change(this.recipe), new Set(), this.blocks, this.offered, Math.random));
    }

    // The key a tonic slider position names, spelt as the recipe spells it when it is the recipe's tonic.
    private keyText(pc: number): string
    {
        const own = this.recipe && pitchClass(this.recipe.key.tonic) === pc ? this.recipe.key.tonic : null;
        const tonic = own ?? tonicName(pc);
        return `${tonic.charAt(0).toUpperCase()}${tonic.slice(1)} ${this.recipe?.key.mode ?? ""}`;
    }

    // The seed fields, their dice and the hook and melody keys: usable only where the form rolls what they set.
    private renderSeeds(recipe: SongRecipe, form: SongForm | undefined): void
    {
        const melody = form !== undefined && rollsMelody(form);
        const hook = form !== undefined && rollsHook(form);
        for (const control of [this.ui.seed, this.ui.seedRoll]) {control.disabled = !melody;}
        for (const control of [this.ui.hook, this.ui.hookRoll]) {control.disabled = !hook;}
        this.ui.seed.value = recipe.seed?.toString(36) ?? "";
        this.ui.seed.placeholder = melody ? "" : "written";
        this.ui.hook.value = recipe.hook?.toString(36) ?? "";
        this.ui.hook.placeholder = hook ? "from the melody seed" : melody ? "the form's" : "written";
        const melodyKey = this.partKeys.get("melody");
        const hookKey = this.partKeys.get("hook");
        if (melodyKey) {melodyKey.disabled = !melody;}
        if (hookKey) {hookKey.disabled = !hook;}
    }

    /** Shows the recipe and the locks in the controls, and lights the roll lamp while a part is free. */
    render(): void
    {
        for (const part of songParts) {this.lockKeys.get(part)?.setAttribute("aria-pressed", String(this.locks.has(part)));}
        this.ui.lamp.classList.toggle("on", songParts.some(part => !this.locks.has(part)));
        const recipe = this.recipe;
        if (!recipe) {return;}
        for (const [id, button] of this.styleKeys)
        {
            const on = id === recipe.style;
            button.setAttribute("aria-checked", String(on));
            button.tabIndex = on || (!this.styleKeys.has(recipe.style) && id === this.offered[0]) ? 0 : -1;
        }
        const forms = this.forms();
        options(this.ui.form, forms.map(form => [form.id, `${form.name}: ${form.mode}, ${String(form.sections.reduce((bars, section) => bars + section.chords.trim().split(/\s+/).length, 0))} bars`]));
        this.ui.form.value = recipe.form;
        const style = this.blocks.styles.find(entry => entry.id === recipe.style);
        if (style)
        {
            this.ui.tempo.min = String(style.tempo[0]);
            this.ui.tempo.max = String(style.tempo[1]);
        }
        setSlider(this.ui.tempo, this.ui.tempoOut, recipe.tempo, `${String(recipe.tempo)} BPM`);
        const pc = pitchClass(recipe.key.tonic);
        setSlider(this.ui.tonic, this.ui.tonicOut, pc, this.keyText(pc));
        this.renderSeeds(recipe, forms.find(entry => entry.id === recipe.form));
    }
}
