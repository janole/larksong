// A tune's notes drawn as a roll: time across, pitch up, one colour per pitched track (the melody
// first and drawn on top) and the drums as ticks along the bottom. The library page shows a small
// one on every row and a large one with the playhead for the tune now selected; the workshop's
// screen paints the same roll in its skin's colours.

import type { CompiledScore } from "./notation.ts";
import { compileScore } from "./notation.ts";
import type { Score } from "./score.ts";

/** The colours a roll is painted in: one per pitched track (the melody takes the first), the drums and the bar lines. */
export interface RollColours
{
    parts: readonly string[];
    drum: string;
    grid: string;
}

const libraryColours: RollColours = {
    parts: ["#e9b44c", "#8fb573", "#d98aa0", "#7fb0d6", "#c7a4e0"],
    drum: "#7d7392",
    grid: "rgba(239, 230, 216, 0.08)",
};

/** Draws a score's whole loop onto a canvas, sized to its CSS box at the screen's pixel ratio; `grid` adds a line per bar. */
export function drawRoll(canvas: HTMLCanvasElement, score: Score, grid: boolean): void
{
    const ratio = window.devicePixelRatio || 1;
    const width = Math.max(1, Math.round(canvas.clientWidth * ratio));
    const height = Math.max(1, Math.round(canvas.clientHeight * ratio));
    canvas.width = width;
    canvas.height = height;
    const g = canvas.getContext("2d");
    if (!g) {return;}
    g.clearRect(0, 0, width, height);
    paintRoll(g, score, compileScore(score), { width, height, ratio }, libraryColours, grid);
}

/** Paints a compiled score's roll into the top left `width` × `height` device pixels of `g`, at `ratio` device pixels per CSS pixel. */
export function paintRoll(g: CanvasRenderingContext2D, score: Score, compiled: CompiledScore, box: { width: number; height: number; ratio: number }, colours: RollColours, grid: boolean): void
{
    const { width, height, ratio } = box;
    const { events, loopSteps } = compiled;
    const pitched = events.filter(event => "line" in (score.tracks[event.track] ?? {}));
    const notes = pitched.flatMap(event => event.notes);
    if (notes.length === 0) {return;}
    const low = Math.min(...notes) - 1;
    const high = Math.max(...notes) + 1;
    const drumBand = events.length > pitched.length ? Math.max(2, height * 0.12) : 0;
    const noteBand = height - drumBand;
    const rowHeight = Math.max(1, noteBand / (high - low + 1));
    const x = (step: number): number => step / loopSteps * width;

    if (grid)
    {
        g.fillStyle = colours.grid;
        for (let bar = 1; bar < score.bars; bar++) {g.fillRect(Math.round(x(bar * score.stepsPerBar)), 0, Math.max(1, Math.round(ratio)), height);}
    }

    // Pitched tracks colour by their order among pitched tracks, the melody first, so a drum track doesn't use up a colour.
    const leads = score.tracks.flatMap((track, index) => "line" in track && track.role === "lead" ? [index] : []);
    const others = score.tracks.flatMap((track, index) => "line" in track && track.role !== "lead" ? [index] : []);
    const colourOf = new Map<number, string>();
    for (const index of [...leads, ...others]) {colourOf.set(index, colours.parts[colourOf.size % colours.parts.length] ?? colours.drum);}

    g.fillStyle = colours.drum;
    for (const event of events)
    {
        if (colourOf.has(event.track)) {continue;}
        g.globalAlpha = 0.35 + 0.65 * event.velocity;
        g.fillRect(x(event.step), height - drumBand, Math.max(ratio, x(1) * 0.6), drumBand);
    }
    g.globalAlpha = 1;
    // The other parts first, so the melody draws over them where they cross.
    for (const lead of [false, true])
    {
        for (const event of pitched)
        {
            if (leads.includes(event.track) !== lead) {continue;}
            g.fillStyle = colourOf.get(event.track) ?? colours.drum;
            for (const note of event.notes)
            {
                const y = (high - note) / (high - low + 1) * noteBand;
                g.fillRect(x(event.step), y, Math.max(ratio, x(event.length) - ratio), Math.max(ratio, rowHeight * 0.8));
            }
        }
    }
}
