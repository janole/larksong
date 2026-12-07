// An amber dot-matrix display drawn on a canvas, as on the workshop's console: a grid of dots at
// four levels (off, dim, mid, lit) and a 5 × 7 font for its text.

const font: Readonly<Record<string, readonly number[]>> = {
    A: [14, 17, 17, 31, 17, 17, 17], B: [30, 17, 17, 30, 17, 17, 30], C: [14, 17, 16, 16, 16, 17, 14], D: [28, 18, 17, 17, 17, 18, 28],
    E: [31, 16, 16, 30, 16, 16, 31], F: [31, 16, 16, 30, 16, 16, 16], G: [14, 17, 16, 23, 17, 17, 15], H: [17, 17, 17, 31, 17, 17, 17],
    I: [14, 4, 4, 4, 4, 4, 14], J: [7, 2, 2, 2, 2, 18, 12], K: [17, 18, 20, 24, 20, 18, 17], L: [16, 16, 16, 16, 16, 16, 31],
    M: [17, 27, 21, 21, 17, 17, 17], N: [17, 17, 25, 21, 19, 17, 17], O: [14, 17, 17, 17, 17, 17, 14], P: [30, 17, 17, 30, 16, 16, 16],
    Q: [14, 17, 17, 17, 21, 18, 13], R: [30, 17, 17, 30, 20, 18, 17], S: [15, 16, 16, 14, 1, 1, 30], T: [31, 4, 4, 4, 4, 4, 4],
    U: [17, 17, 17, 17, 17, 17, 14], V: [17, 17, 17, 17, 17, 10, 4], W: [17, 17, 17, 21, 21, 21, 10], X: [17, 17, 10, 4, 10, 17, 17],
    Y: [17, 17, 10, 4, 4, 4, 4], Z: [31, 1, 2, 4, 8, 16, 31],
    0: [14, 17, 19, 21, 25, 17, 14], 1: [4, 12, 4, 4, 4, 4, 14], 2: [14, 17, 1, 2, 4, 8, 31], 3: [31, 2, 4, 2, 1, 17, 14],
    4: [2, 6, 10, 18, 31, 2, 2], 5: [31, 16, 30, 1, 1, 17, 14], 6: [6, 8, 16, 30, 17, 17, 14], 7: [31, 1, 2, 4, 8, 8, 8],
    8: [14, 17, 17, 14, 17, 17, 14], 9: [14, 17, 17, 15, 1, 2, 12],
    " ": [0, 0, 0, 0, 0, 0, 0], ":": [0, 12, 12, 0, 12, 12, 0], ".": [0, 0, 0, 0, 0, 12, 12], ",": [0, 0, 0, 0, 12, 4, 8],
    "-": [0, 0, 0, 31, 0, 0, 0], "/": [0, 1, 2, 4, 8, 16, 0], "#": [10, 10, 31, 10, 31, 10, 10], "+": [0, 4, 4, 31, 4, 4, 0],
    "'": [4, 4, 8, 0, 0, 0, 0], "(": [2, 4, 8, 8, 8, 4, 2], ")": [8, 4, 2, 2, 2, 4, 8],
};

const levels = ["#2a1507", "#542a0a", "#c97a1a", "#ffb12b"];

/** The width in dots of a line of text in the display's font. */
export function textWidth(text: string): number
{
    return Math.max(0, text.length * 6 - 1);
}

/** A dot-matrix display of `width` × `height` dots on a canvas, each `dot` CSS pixels. */
export class Dots
{
    width: number;
    height: number;
    private cells: Uint8Array;
    private base: Uint8Array | null = null;
    private baseImage: HTMLCanvasElement | null = null;
    private readonly canvas: HTMLCanvasElement;

    constructor(canvas: HTMLCanvasElement, width: number, height: number, dot: number)
    {
        this.canvas = canvas;
        this.width = width;
        this.height = height;
        this.cells = new Uint8Array(width * height);
        this.resize(width, height, dot);
    }

    /** Changes the grid and the dot size, clearing the display. */
    resize(width: number, height: number, dot: number): void
    {
        this.width = width;
        this.height = height;
        this.cells = new Uint8Array(width * height);
        this.base = null;
        this.baseImage = null;
        const ratio = Math.min(2, window.devicePixelRatio || 1);
        this.canvas.width = Math.round(width * dot * ratio);
        this.canvas.height = Math.round(height * dot * ratio);
        this.canvas.style.width = `${String(width * dot)}px`;
        this.canvas.style.height = `${String(height * dot)}px`;
    }

    /** Turns every dot off. */
    clear(): void
    {
        this.cells.fill(0);
    }

    /** The level of one dot (0 when outside the grid). */
    get(x: number, y: number): number
    {
        return x >= 0 && y >= 0 && x < this.width && y < this.height ? this.cells[y * this.width + x] ?? 0 : 0;
    }

    /** Sets one dot to a level from 0 (off) to 3 (lit); dots outside the grid are ignored. */
    set(x: number, y: number, level: number): void
    {
        if (x >= 0 && y >= 0 && x < this.width && y < this.height) {this.cells[y * this.width + x] = level;}
    }

    /** Writes text in capitals with its top left corner at (x, y). */
    text(text: string, x: number, y: number, level: number): void
    {
        let left = x;
        for (const char of text.toUpperCase())
        {
            const glyph = font[char] ?? font[" "] ?? [];
            glyph.forEach((row, r) =>
            {
                for (let c = 0; c < 5; c++)
                {
                    if (row & (16 >> c)) {this.set(left + c, y + r, level);}
                }
            });
            left += 6;
        }
    }

    /** Keeps the dots now set as a base, drawn once: `restore` returns to it, and `render` then draws only the dots that differ from it. */
    keep(): void
    {
        this.base = this.cells.slice();
        const image = document.createElement("canvas");
        image.width = this.canvas.width;
        image.height = this.canvas.height;
        this.paintAll(image);
        this.baseImage = image;
    }

    /** Returns every dot to the kept base, if there is one. */
    restore(): void
    {
        if (this.base) {this.cells.set(this.base);}
    }

    /** Draws the dots onto the canvas, the lit ones with a glow. */
    render(): void
    {
        const { base, baseImage } = this;
        const g = this.canvas.getContext("2d");
        if (!g) {return;}
        if (!base || !baseImage)
        {
            this.paintAll(this.canvas);
            return;
        }
        g.drawImage(baseImage, 0, 0);
        const dot = this.canvas.width / this.width;
        const changed: number[] = [];
        this.cells.forEach((level, index) =>
        {
            if (level === base[index]) {return;}
            changed.push(index);
            g.fillStyle = "#130904";
            g.fillRect(index % this.width * dot, Math.floor(index / this.width) * dot, dot, dot);
        });
        for (const index of changed) {this.plot(g, index % this.width, Math.floor(index / this.width), this.cells[index] ?? 0, dot);}
        g.shadowBlur = 0;
    }

    // Paints every dot onto a canvas: the dark background with the unlit dots as one pattern, then the others.
    private paintAll(target: HTMLCanvasElement): void
    {
        const g = target.getContext("2d");
        if (!g) {return;}
        const dot = target.width / this.width;
        g.shadowBlur = 0;
        g.fillStyle = "#130904";
        g.fillRect(0, 0, target.width, target.height);
        const tile = document.createElement("canvas");
        tile.width = Math.max(1, Math.round(dot));
        tile.height = tile.width;
        const t = tile.getContext("2d");
        if (t)
        {
            t.fillStyle = levels[0] ?? "#2a1507";
            t.fillRect(dot * 0.1, dot * 0.1, dot * 0.8, dot * 0.8);
            const pattern = g.createPattern(tile, "repeat");
            if (pattern)
            {
                g.fillStyle = pattern;
                g.fillRect(0, 0, target.width, target.height);
            }
        }
        for (let y = 0; y < this.height; y++)
        {
            for (let x = 0; x < this.width; x++)
            {
                const level = this.cells[y * this.width + x] ?? 0;
                if (level > 0) {this.plot(g, x, y, level, dot);}
            }
        }
        g.shadowBlur = 0;
    }

    // One dot at a level, lit ones with a glow.
    private plot(g: CanvasRenderingContext2D, x: number, y: number, level: number, dot: number): void
    {
        g.fillStyle = levels[level] ?? "#130904";
        g.shadowColor = "rgba(255, 150, 30, 0.85)";
        g.shadowBlur = level === 3 ? dot * 1.3 : 0;
        g.fillRect(x * dot + dot * 0.1, y * dot + dot * 0.1, dot * 0.8, dot * 0.8);
    }
}
