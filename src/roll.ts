// A tune's notes drawn as a roll: time across, pitch up, one colour per pitched track and the
// drums as ticks along the bottom. The library page shows a small one on every row and a large one
// with the playhead for the tune now selected.

import { compileScore } from "./notation.ts";
import type { Score } from "./score.ts";

const trackColours = ["#e9b44c", "#8fb573", "#d98aa0", "#7fb0d6", "#c7a4e0"];
const drumColour = "#7d7392";
const gridColour = "rgba(239, 230, 216, 0.08)";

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

    const { events, loopSteps } = compileScore(score);
    const pitched = events.filter(event => "line" in (score.tracks[event.track] ?? {}));
    const notes = pitched.flatMap(event => event.notes);
    const low = Math.min(...notes) - 1;
    const high = Math.max(...notes) + 1;
    const drumBand = events.length > pitched.length ? Math.max(2, height * 0.12) : 0;
    const noteBand = height - drumBand;
    const rowHeight = Math.max(1, noteBand / (high - low + 1));
    const x = (step: number): number => step / loopSteps * width;

    if (grid)
    {
        g.fillStyle = gridColour;
        for (let bar = 1; bar < score.bars; bar++) {g.fillRect(Math.round(x(bar * score.stepsPerBar)), 0, Math.max(1, ratio), height);}
    }

    // Pitched tracks colour by their order among pitched tracks, so a drum track doesn't use up a colour.
    const colourOf = new Map<number, string>();
    score.tracks.forEach((track, index) =>
    {
        if ("line" in track) {colourOf.set(index, trackColours[colourOf.size % trackColours.length] ?? drumColour);}
    });
    for (const event of events)
    {
        const colour = colourOf.get(event.track);
        if (colour)
        {
            g.fillStyle = colour;
            for (const note of event.notes)
            {
                const y = (high - note) / (high - low + 1) * noteBand;
                g.fillRect(x(event.step), y, Math.max(ratio, x(event.length) - ratio), Math.max(ratio, rowHeight * 0.8));
            }
        }
        else
        {
            g.globalAlpha = 0.35 + 0.65 * event.velocity;
            g.fillStyle = drumColour;
            g.fillRect(x(event.step), height - drumBand, Math.max(ratio, x(1) * 0.6), drumBand);
            g.globalAlpha = 1;
        }
    }
}
