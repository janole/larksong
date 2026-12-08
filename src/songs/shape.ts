import type { Mode } from "../harmony.ts";
import type { Feel, SectionName, SongForm } from "../song.ts";

// A song style's forms are its song progressions poured into its shape: the progressions say
// which chords each kind of section plays, the shape the order of the sections, their energy and
// the key change, so every form of a style is arranged alike and only the chords differ.

/** A song's progressions, written to belong together: each kind of section's chords, as a progression writes them; `middle` serves a bridge and a solo. */
export interface SongProgressions {
    id: string;
    name: string;
    mode: Mode;
    intro: string;
    verse: string;
    pre: string;
    chorus: string;
    middle: string;
    outro: string;
}

/** One section of a style's shape: its name, energy and, if it has them, its key change and feel; the chords come from the progressions. */
export interface ShapeSection {
    name: SectionName;
    energy: number;
    key?: number;
    feel?: Feel;
}

/** A form from a song's progressions in a style's shape, its melody rolled. */
export function shapeForm(progressions: SongProgressions, shape: readonly ShapeSection[]): SongForm
{
    const chordsOf = (name: SectionName): string => name === "bridge" || name === "solo" ? progressions.middle : progressions[name];
    return {
        id: progressions.id,
        name: progressions.name,
        mode: progressions.mode,
        meter: "4/4",
        sections: shape.map(section => ({ ...section, chords: chordsOf(section.name) })),
    };
}
