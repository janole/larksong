// The console's screen: the tune in hand as a roll drawn crisply at device pixels (a colour per
// pitched part from the skin, the melody brightest and on top, faint bar lines, the drums as ticks
// along the bottom), the bar now sounding lit softly with a playhead through it, and beneath it a
// dot-matrix strip with the tune's meter, tempo and key and the time, beside a small counter of the
// bar now sounding.

import { Dots, textWidth } from "./dots.ts";
import type { CompiledScore } from "./notation.ts";
import { compileScore } from "./notation.ts";
import type { RollColours } from "./roll.ts";
import { paintRoll } from "./roll.ts";
import type { Score } from "./score.ts";

const stripRows = 9;

function clock(seconds: number): string
{
    const whole = Math.floor(seconds);
    return `${String(Math.floor(whole / 60))}:${String(whole % 60).padStart(2, "0")}`;
}

/** The roll and the bar counter on the console's screen, for one score at a time. */
export class ConsoleScreen
{
    private readonly canvas: HTMLCanvasElement;
    private readonly frame: HTMLElement;
    private readonly base = document.createElement("canvas");
    private readonly stripCanvas = document.createElement("canvas");
    private readonly strip: Dots;
    private readonly counter: Dots;
    private score: Score | null = null;
    private compiled: CompiledScore | null = null;
    private progress: number | null = null;
    // The lit bar's, the playhead's and its glow's colours, read from the skin with the roll's.
    private marks = { bar: "", head: "", glow: "" };
    // The canvas in CSS pixels, its device pixels per CSS pixel, and the strip's dot size.
    private width = 0;
    private height = 0;
    private ratio = 1;
    private dot = 4;
    private column = -2;
    private bar = -2;

    constructor(canvas: HTMLCanvasElement, counter: HTMLCanvasElement, frame: HTMLElement)
    {
        this.canvas = canvas;
        this.frame = frame;
        this.strip = new Dots(this.stripCanvas, 90, stripRows, this.dot);
        this.counter = new Dots(counter, 29, 9, 3);
        new ResizeObserver(() => { this.fit(); }).observe(frame);
        this.watchRatio();
    }

    /** Shows a score, or an empty screen; repaints only when the score changes. */
    show(score: Score | null): void
    {
        if (score === this.score) {return;}
        this.score = score;
        this.compiled = score ? compileScore(score) : null;
        this.repaint();
        this.canvas.setAttribute("aria-label", score ? `Notes of ${score.name}, ${String(score.bars)} bars` : "No tune");
    }

    /** Paints everything again in the skin's colours, as after the skin changes. */
    repaint(): void
    {
        this.paintBase();
        this.paint(this.progress, true);
    }

    /** Moves the playhead to `progress` (0 to 1, or null when stopped), repainting when it reaches a new pixel or bar. */
    paint(progress: number | null, force = false): void
    {
        this.progress = progress;
        const column = progress === null ? -1 : Math.floor(progress * this.width);
        const bar = progress === null || !this.score ? -1 : Math.floor(progress * this.score.bars);
        if (force || column !== this.column) {this.paintScreen(column, bar);}
        if (force || bar !== this.bar) {this.paintCounter(bar);}
        this.column = column;
        this.bar = bar;
    }

    // Sizes the canvas to the frame at the screen's pixel ratio, and the strip's dots to its width.
    private fit(): void
    {
        const width = this.frame.clientWidth - 8;
        const height = this.frame.clientHeight - 8;
        const ratio = window.devicePixelRatio || 1;
        if (width <= 0 || height <= 0) {return;}
        if (width === this.width && height === this.height && ratio === this.ratio) {return;}
        this.width = width;
        this.height = height;
        this.ratio = ratio;
        this.canvas.style.width = `${String(width)}px`;
        this.canvas.style.height = `${String(height)}px`;
        this.canvas.width = Math.round(width * ratio);
        this.canvas.height = Math.round(height * ratio);
        this.base.width = this.canvas.width;
        this.base.height = this.canvas.height;
        this.dot = width >= 520 ? 4 : 3;
        this.strip.resize(Math.floor(width / this.dot), stripRows, this.dot);
        this.repaint();
    }

    // Refits when the pixel ratio changes without the frame resizing, as on moving to another display.
    private watchRatio(): void
    {
        matchMedia(`(resolution: ${String(window.devicePixelRatio || 1)}dppx)`).addEventListener("change", () =>
        {
            this.fit();
            this.watchRatio();
        }, { once: true });
    }

    // The roll's height in device pixels: the canvas above the strip and a dot's gap.
    private rollHeight(): number
    {
        return Math.max(1, Math.round((this.height - (stripRows + 1) * this.dot) * this.ratio));
    }

    // Draws the parts that don't move (the roll, and the facts on the strip) and keeps them as the base.
    private paintBase(): void
    {
        const { score, compiled } = this;
        const g = this.base.getContext("2d");
        if (this.width <= 0 || !g) {return;}
        g.clearRect(0, 0, this.base.width, this.base.height);
        const colours = this.colours();
        const d = this.strip;
        d.clear();
        if (!score || !compiled || !score.tracks.some(track => "line" in track)) {d.text("NO TUNE", 1, 1, 2);}
        else
        {
            paintRoll(g, score, compiled, { width: this.canvas.width, height: this.rollHeight(), ratio: this.ratio }, colours, true);
            const facts = `${score.meter} ${String(score.tempo)} BPM ${score.key}`;
            if (textWidth(facts) <= d.width - textWidth("00:00/00:00") - 6) {d.text(facts, 1, 1, 2);}
        }
        d.keep();
    }

    // The base with the bar now sounding lit, the playhead over it and the time on the strip.
    private paintScreen(column: number, bar: number): void
    {
        const g = this.canvas.getContext("2d");
        const score = this.score;
        if (this.width <= 0 || !g) {return;}
        g.clearRect(0, 0, this.canvas.width, this.canvas.height);
        g.drawImage(this.base, 0, 0);
        const d = this.strip;
        d.restore();
        if (score && this.compiled)
        {
            const rollHeight = this.rollHeight();
            if (column >= 0)
            {
                const left = Math.round(bar / score.bars * this.canvas.width);
                g.fillStyle = this.marks.bar;
                g.fillRect(left, 0, Math.round((bar + 1) / score.bars * this.canvas.width) - left, rollHeight);
                g.fillStyle = this.marks.head;
                g.shadowColor = this.marks.glow;
                g.shadowBlur = 3 * this.ratio;
                g.fillRect(Math.round(column * this.ratio), 0, Math.max(1, Math.round(this.ratio)), rollHeight);
                g.shadowBlur = 0;
            }
            const loop = score.bars * score.stepsPerBar * score.stepSeconds;
            const time = `${clock(this.progress === null ? 0 : this.progress * loop)}/${clock(loop)}`;
            d.text(time, d.width - 1 - textWidth(time), 1, 3);
        }
        d.render();
        const stripWidth = d.width * this.dot * this.ratio;
        const stripHeight = stripRows * this.dot * this.ratio;
        g.drawImage(this.stripCanvas, Math.round((this.canvas.width - stripWidth) / 2), this.canvas.height - Math.round(stripHeight), Math.round(stripWidth), Math.round(stripHeight));
    }

    // The roll's colours from the skin's screen tokens, keeping the lit bar's and the playhead's for `paintScreen`.
    private colours(): RollColours
    {
        const style = getComputedStyle(this.canvas);
        const token = (name: string): string => style.getPropertyValue(`--cs-screen-${name}`).trim();
        this.marks = { bar: token("bar"), head: token("ink"), glow: token("glow") };
        return { parts: [1, 2, 3, 4, 5].map(part => token(`part-${String(part)}`)), drum: token("drum"), grid: token("grid") };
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
