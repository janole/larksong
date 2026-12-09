// The mixer dialog: a row per track of the tune in hand with its mute, its level and the sound it
// plays, and the drum machine for the tune's drums above them. Every change is handed on at once.

import type { Mix, Sound, TrackMix } from "./mix.ts";
import { emptyMix, kits, levelRange, soundsFor } from "./mix.ts";
import type { Score, Track } from "./score.ts";

// A select's options for a track's sounds, grouped by where they come from, after "As written".
function soundOptions(select: HTMLSelectElement, sounds: readonly Sound[]): void
{
    select.add(new Option("As written", ""));
    for (const group of [...new Set(sounds.map(sound => sound.group))])
    {
        const optgroup = document.createElement("optgroup");
        optgroup.label = group;
        for (const sound of sounds.filter(entry => entry.group === group)) {optgroup.append(new Option(sound.name, sound.id));}
        select.append(optgroup);
    }
}

// A level in dB as the fader shows it.
function dB(level: number): string
{
    return `${level > 0 ? "+" : ""}${String(level)} dB`;
}

/** The mixer's controls in its dialog, for one tune at a time. */
export class MixerView
{
    private mix: Mix = emptyMix;
    private readonly rows: HTMLElement;
    private readonly kit: HTMLSelectElement;
    private readonly changed: (mix: Mix) => void;

    /** `rows` holds a row per track and `kit` the drum machine list; `changed` takes each new mix. */
    constructor(rows: HTMLElement, kit: HTMLSelectElement, changed: (mix: Mix) => void)
    {
        this.rows = rows;
        this.kit = kit;
        this.changed = changed;
        kit.add(new Option("As written", ""));
        for (const entry of kits) {kit.add(new Option(entry.name, entry.id));}
        kit.addEventListener("change", () =>
        {
            const { kit: _kit, ...rest } = this.mix;
            this.set(kit.value ? { ...rest, kit: kit.value } : rest);
        });
    }

    /** Shows the tracks of `score` (as its machine plays it, before the mix) with `mix`. */
    show(score: Score, mix: Mix): void
    {
        this.mix = mix;
        this.kit.value = mix.kit ?? "";
        this.kit.disabled = !score.tracks.some(track => "drum" in track);
        this.rows.replaceChildren(...score.tracks.map(track => this.row(track)));
    }

    // Takes a new mix and hands it on.
    private set(mix: Mix): void
    {
        this.mix = mix;
        this.changed(mix);
    }

    // Changes one track's part of the mix, dropping settings back at their defaults.
    private setTrack(name: string, change: TrackMix): void
    {
        const merged = { ...this.mix.tracks[name], ...change };
        const entry: TrackMix = {
            ...merged.level ? { level: merged.level } : {},
            ...merged.mute ? { mute: true } : {},
            ...merged.sound ? { sound: merged.sound } : {},
        };
        const { [name]: _old, ...others } = this.mix.tracks;
        this.set({ ...this.mix, tracks: Object.keys(entry).length > 0 ? { ...others, [name]: entry } : others });
    }

    // A track's row: its name and role, mute, fader with its level, and its sound.
    private row(track: Track): HTMLElement
    {
        const entry = this.mix.tracks[track.name] ?? {};
        const row = document.createElement("div");
        row.className = "mixer-row";
        const label = document.createElement("span");
        label.className = "mixer-name";
        label.textContent = track.name;
        const role = document.createElement("small");
        role.textContent = track.role;
        label.append(" ", role);
        const mute = document.createElement("button");
        mute.type = "button";
        mute.className = "toggle mixer-mute";
        mute.textContent = "Mute";
        mute.setAttribute("aria-pressed", String(entry.mute === true));
        mute.setAttribute("aria-label", `Mute ${track.name}`);
        mute.addEventListener("click", () =>
        {
            const muted = mute.getAttribute("aria-pressed") !== "true";
            mute.setAttribute("aria-pressed", String(muted));
            this.setTrack(track.name, { mute: muted });
        });
        const fader = document.createElement("input");
        fader.type = "range";
        fader.min = String(levelRange[0]);
        fader.max = String(levelRange[1]);
        fader.step = "1";
        fader.value = String(entry.level ?? 0);
        fader.setAttribute("aria-label", `Level of ${track.name}`);
        const level = document.createElement("output");
        level.textContent = dB(entry.level ?? 0);
        fader.addEventListener("input", () =>
        {
            level.textContent = dB(Number(fader.value));
            this.setTrack(track.name, { level: Number(fader.value) });
        });
        // A double click puts the fader back at the tune's own level.
        fader.addEventListener("dblclick", () =>
        {
            fader.value = "0";
            fader.dispatchEvent(new Event("input"));
        });
        const sound = document.createElement("select");
        sound.setAttribute("aria-label", `Sound of ${track.name}`);
        const sounds = soundsFor(track);
        soundOptions(sound, sounds);
        sound.value = entry.sound ?? "";
        sound.disabled = sounds.length === 0;
        sound.addEventListener("change", () => { this.setTrack(track.name, { sound: sound.value }); });
        row.append(label, mute, fader, level, sound);
        return row;
    }
}
