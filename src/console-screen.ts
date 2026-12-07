// The console's amber screen: the tune in hand as a dot-matrix roll (the melody lit, the other
// pitched parts dim beneath it) with a playhead and a tick per bar, its length along the bottom,
// and a small counter of the bar now sounding.

import { Dots, textWidth } from "./dots.ts";
import { compileScore } from "./notation.ts";
import type { Score } from "./score.ts";

interface Note
{
    step: number;
    length: number;
    pitch: number;
    lead: boolean;
}

function clock(seconds: number): string
{
    const whole = Math.floor(seconds);
    return `${String(Math.floor(whole / 60))}:${String(whole % 60).padStart(2, "0")}`;
}

/** The roll and the bar counter on the console's screen, for one score at a time. */
export class ConsoleScreen
{
    private readonly roll: Dots;
    private readonly counter: Dots;
    private readonly frame: HTMLElement;
    private readonly canvas: HTMLCanvasElement;
    private score: Score | null = null;
    private notes: Note[] = [];
    private loopSteps = 1;
    private column = -2;
    private bar = -2;

    constructor(canvas: HTMLCanvasElement, counter: HTMLCanvasElement, frame: HTMLElement)
    {
        this.canvas = canvas;
        this.frame = frame;
        this.roll = new Dots(canvas, 160, 46, 4);
        this.counter = new Dots(counter, 29, 9, 3);
        new ResizeObserver(() => { this.fit(); }).observe(frame);
    }

    /** Shows a score, or an empty screen; repaints only when the score changes. */
    show(score: Score | null): void
    {
        if (score === this.score) {return;}
        this.score = score;
        this.notes = [];
        if (score)
        {
            const { events, loopSteps } = compileScore(score);
            this.loopSteps = loopSteps;
            for (const event of events)
            {
                const track = score.tracks[event.track];
                if (!track || !("line" in track)) {continue;}
                for (const pitch of event.notes) {this.notes.push({ step: event.step, length: event.length, pitch, lead: track.role === "lead" });}
            }
        }
        this.paintBase();
        this.paint(null, true);
        this.canvas.setAttribute("aria-label", score ? `Notes of ${score.name}, ${String(score.bars)} bars` : "No tune");
    }

    /** Moves the playhead to `progress` (0 to 1, or null when stopped), repainting when it reaches a new column or bar. */
    paint(progress: number | null, force = false): void
    {
        const column = progress === null ? -1 : Math.floor(progress * this.roll.width);
        const bar = progress === null || !this.score ? -1 : Math.floor(progress * this.score.bars);
        if (force || column !== this.column) {this.paintRoll(progress);}
        if (force || bar !== this.bar) {this.paintCounter(bar);}
        this.column = column;
        this.bar = bar;
    }

    // Sizes the grid to the frame: as many columns as fit, at 4 px a dot or 3 on a narrow screen.
    private fit(): void
    {
        const width = this.frame.clientWidth - 8;
        const height = this.frame.clientHeight - 8;
        if (width <= 0 || height <= 0) {return;}
        const dot = width >= 520 ? 4 : 3;
        const columns = Math.max(90, Math.floor(width / dot));
        const rows = Math.max(30, Math.floor(height / dot));
        if (columns === this.roll.width && rows === this.roll.height) {return;}
        this.roll.resize(columns, rows, dot);
        this.paintBase();
        this.paint(null, true);
    }

    // Draws the parts of the roll that don't move (the notes, the bar ticks, the facts) and keeps them as the base.
    private paintBase(): void
    {
        const d = this.roll;
        const score = this.score;
        d.clear();
        if (!score || this.notes.length === 0) {d.text("NO TUNE", 2, 2, 2);}
        else
        {
            const rows = d.height - 13;
            this.paintNotes(rows);
            for (let bar = 0; bar <= score.bars; bar++)
            {
                const column = Math.min(d.width - 1, Math.round(bar / score.bars * d.width));
                d.set(column, rows + 2, bar % 4 === 0 ? 2 : 1);
                if (bar % 4 === 0) {d.set(column, rows + 1, 2);}
            }
            const facts = `${score.meter} ${String(score.tempo)} BPM ${score.key}`;
            if (textWidth(facts) <= d.width - textWidth("00:00/00:00") - 8) {d.text(facts, 2, d.height - 8, 2);}
        }
        d.keep();
    }

    // The base with the playhead and the time over it.
    private paintRoll(progress: number | null): void
    {
        const d = this.roll;
        const score = this.score;
        d.restore();
        if (score && this.notes.length > 0)
        {
            const rows = d.height - 13;
            if (progress !== null)
            {
                const head = Math.floor(progress * d.width);
                for (let y = 0; y < rows + 3; y++) {d.set(head, y, 3);}
            }
            const loop = score.bars * score.stepsPerBar * score.stepSeconds;
            const time = `${clock(progress === null ? 0 : progress * loop)}/${clock(loop)}`;
            d.text(time, d.width - 2 - textWidth(time), d.height - 8, 3);
        }
        d.render();
    }

    // The pitched parts dim and the melody lit over them, each melody note on a dim stem so the roll reads like a waveform.
    private paintNotes(rows: number): void
    {
        const d = this.roll;
        const pitches = this.notes.map(note => note.pitch);
        const low = Math.min(...pitches);
        const high = Math.max(...pitches);
        const span = Math.max(1, high - low);
        const x = (step: number): number => Math.floor(step / this.loopSteps * d.width);
        // The dim parts first, so the melody draws over them where they cross.
        for (const lead of [false, true])
        {
            for (const note of this.notes)
            {
                if (note.lead !== lead) {continue;}
                const y = 1 + Math.round((high - note.pitch) / span * (rows - 2));
                const end = Math.max(x(note.step) + 1, x(note.step + note.length) - 1);
                for (let column = x(note.step); column < end; column++) {d.set(column, y, lead ? 3 : 1);}
            }
        }
        for (let column = 0; column < d.width; column++)
        {
            let lit = false;
            for (let y = 1; y < rows; y++)
            {
                if (d.get(column, y) === 3) {lit = true;}
                else if (lit && d.get(column, y) === 0) {d.set(column, y, 1);}
            }
        }
    }

    private paintCounter(bar: number): void
    {
        const d = this.counter;
        d.clear();
        const bars = this.score?.bars ?? 0;
        d.text(`${String(Math.max(1, bar + 1)).padStart(2, "0")}/${String(bars).padStart(2, "0")}`, 0, 1, bar < 0 ? 2 : 3);
        d.render();
    }
}
