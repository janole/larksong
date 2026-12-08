// A small 24 × 24 icon per style for the console's style keys, drawn as SVG in code. A style
// without one shows its name alone.

// Rows of "X" and "." as 2 × 2 squares, for the pixel-art icons.
function pixels(rows: readonly string[]): string
{
    const squares = rows.flatMap((row, y) => Array.from({ length: row.length }, (_, x) => (row.charAt(x) === "X" ? `M${String(1 + x * 2)} ${String(4 + y * 2)}h2v2h-2z` : "")));
    return `<path d="${squares.join("")}"/>`;
}

function line(d: string, width = 2.2): string
{
    return `<path d="${d}" fill="none" stroke="currentColor" stroke-width="${String(width)}" stroke-linecap="round" stroke-linejoin="round"/>`;
}

const icons: Readonly<Record<string, string>> = {
    "chiptune": pixels(["..X.....X..", "...X...X...", "..XXXXXXX..", ".XX.XXX.XX.", "XXXXXXXXXXX", "X.XXXXXXX.X", "X.X.....X.X", "...XX.XX..."]),
    "medieval-folk": "<path d=\"M4.5 2h2.2v20H4.5z\"/><path d=\"M6.7 3.5h13l-3.4 4.3 3.4 4.3h-13z\"/>",
    "music-box-waltz": "<path d=\"M2.5 7.5 9.5 4l7 3.5z\"/><rect x=\"2.5\" y=\"9\" width=\"14\" height=\"11\" rx=\"1.5\"/><path class=\"h\" d=\"M5 12.5h9v1.6H5z\"/><path d=\"M16.5 13.2h3.6v-3.4h1.9v5.3h-5.5z\"/>",
    "16-bit-town": pixels(["....XXX....", "...XXXXX...", "..XXXXXXX..", ".XXXXXXXXX.", ".X.XXXXX.X.", ".XXXX.XXXX.", ".XXXX.XXXX.", ".XXXX.XXXX."]),
    "ambient": line("M2.5 7.5c2.4-2.6 4.8-2.6 7.2 0s4.8 2.6 7.2 0c1.6-1.7 3-2 4.6-1.2M2.5 12.5c2.4-2.6 4.8-2.6 7.2 0s4.8 2.6 7.2 0c1.6-1.7 3-2 4.6-1.2M2.5 17.5c2.4-2.6 4.8-2.6 7.2 0s4.8 2.6 7.2 0c1.6-1.7 3-2 4.6-1.2"),
    "cosy-guitar": "<circle cx=\"8.3\" cy=\"16\" r=\"5.7\"/><circle cx=\"12.6\" cy=\"11.4\" r=\"3.9\"/><path d=\"M13.3 9.3 18.7 3.9l1.5 1.5-5.4 5.4z\"/><path d=\"M18.5 2.2l3.3 3.3-1.6 1.6-3.3-3.3z\"/><circle class=\"h\" cx=\"9.6\" cy=\"14.6\" r=\"1.7\"/>",
    "synthwave": "<path d=\"M3 14.5a9 9 0 0 1 18 0z\"/><rect x=\"4\" y=\"16.2\" width=\"16\" height=\"1.7\"/><rect x=\"6.5\" y=\"19.3\" width=\"11\" height=\"1.5\"/>",
    "lo-fi": "<path fill-rule=\"evenodd\" d=\"M3.5 5h17A1.5 1.5 0 0 1 22 6.5v11a1.5 1.5 0 0 1-1.5 1.5h-17A1.5 1.5 0 0 1 2 17.5v-11A1.5 1.5 0 0 1 3.5 5zm4 4.3a2.7 2.7 0 1 0 0 5.4 2.7 2.7 0 0 0 0-5.4zm9 0a2.7 2.7 0 1 0 0 5.4 2.7 2.7 0 0 0 0-5.4zm-6 1.7v2h3v-2z\"/>",
    "campfire": "<path d=\"M12.3 1.5c.9 3.8 4.7 5.3 4.7 9.8a5 5 0 0 1-10 0c0-1.9.9-3.2 2-4.2.2 1.5.8 2.4 1.7 2.7-.5-2.9.3-5.8 1.6-8.3z\"/><path d=\"M3.6 19.3 19.8 15.8l.5 1.9L4.1 21.2zM4.2 15.8l16.2 3.5-.5 1.9L3.7 17.7z\"/>",
    "lullaby": "<path d=\"M14.5 3A9.3 9.3 0 1 0 21 17.2 7.8 7.8 0 0 1 14.5 3z\"/><path d=\"M18.3 3.2l.9 2 2 .9-2 .9-.9 2-.9-2-2-.9 2-.9z\"/>",
    "sea-shanty": `<circle cx="12" cy="4.8" r="2" fill="none" stroke="currentColor" stroke-width="2.2"/>${line("M12 7v13.5M8 10.8h8M4.3 14c.5 4 3.5 6.5 7.7 6.5s7.2-2.5 7.7-6.5", 2.4)}`,
    "harpsichord-dance": "<rect x=\"2.5\" y=\"4\" width=\"19\" height=\"16\" rx=\"1.8\"/><path class=\"h\" d=\"M4.7 12h4v6h-4zM10 12h4v6h-4zM15.3 12h4v6h-4z\"/><path class=\"h\" d=\"M4.7 6h2.2v4H4.7zM11 6h2v4h-2zM17.1 6h2.2v4h-2.2z\"/>",
    "marimba-island": "<path d=\"M10.8 21c.3-4.2.9-7.3 2.3-10.3l1.9.8c-1.3 2.8-1.8 5.6-2 9.5z\"/><path d=\"M13.5 10C11 7.3 7.3 6.8 3.5 9c3.2-.3 5.8.4 8.4 2.2zM13.6 9.8c-.2-3.6 1.7-6.3 5.4-7.3-2 2.1-3 4.3-3.4 7.3zM14.3 10.2c2.6-1.7 5.5-1.4 7.7.9-2.7-.9-5-.7-7.2.7zM13.2 10.6c-3.1-.2-5.8 1.8-6.4 5.4 1.5-2.6 3.7-4.1 6.8-4.5z\"/><path d=\"M3.5 22c2-1.7 5.1-2.6 8.5-2.6s6.5.9 8.5 2.6z\"/>",
    "winter-bells": "<path d=\"M12 2a1.7 1.7 0 0 1 1.7 1.7v.6c2.8.9 4.5 3.4 4.5 6.7v3.8l2 3.2H3.8l2-3.2V11c0-3.3 1.7-5.8 4.5-6.7v-.6A1.7 1.7 0 0 1 12 2zM9.6 19.5h4.8a2.4 2.4 0 0 1-4.8 0z\"/>",
    "desert": "<path d=\"M9.8 4.2a2.2 2.2 0 0 1 4.4 0V11h1.4V8.6a1.6 1.6 0 0 1 3.2 0V12a2.2 2.2 0 0 1-2.2 2.2h-2.4V20H9.8v-3.2H7.4A2.2 2.2 0 0 1 5.2 14.6V11a1.6 1.6 0 0 1 3.2 0v2.6h1.4z\"/><rect x=\"3.5\" y=\"20\" width=\"17\" height=\"1.8\" rx=\".9\"/>",
    "dungeon": "<path fill-rule=\"evenodd\" d=\"M4 3h3.2v3h2.6V3h4.4v3h2.6V3H20v18H4zm8 9.5a3 3 0 0 0-3 3V21h6v-5.5a3 3 0 0 0-3-3z\"/>",
    "title-fanfare": "<path d=\"M2.5 9.3h8.3L19 4.8v14.4l-8.2-4.5H2.5z\"/><rect x=\"20.3\" y=\"8.5\" width=\"1.9\" height=\"7\" rx=\".95\"/><path d=\"M5 15.7h3.4V20H5z\"/>",
    "boss-fight": "<path fill-rule=\"evenodd\" d=\"M12 2.5c-5 0-8.7 3.4-8.7 8.1 0 2.6 1.2 4.7 3.1 6V21h11.2v-4.4c1.9-1.3 3.1-3.4 3.1-6 0-4.7-3.7-8.1-8.7-8.1zM8.4 9.3a2.4 2.4 0 1 0 0 4.8 2.4 2.4 0 0 0 0-4.8zm7.2 0a2.4 2.4 0 1 0 0 4.8 2.4 2.4 0 0 0 0-4.8zM11 17.5V21h2v-3.5z\"/>",
    // The song styles.
    "aor-shuffle": "<path d=\"M11 2.5v14H3.5z\"/><path d=\"M12.6 5.5c3.6 2.4 5.6 6 5.9 11h-5.9z\"/><path d=\"M2.5 18.3h19l-2.2 3.2H4.7z\"/>",
    "night-drive": `<path d="M14 2.5A6.6 6.6 0 1 0 20.5 9 5.4 5.4 0 0 1 14 2.5z"/>${line("M2.5 21.5 9.5 14h5l7 7.5", 2.2)}`,
    "tv-thriller": "<path d=\"M13.8 1.8 4.5 13.5h6l-1.8 8.7 10.8-12.7h-6.3z\"/>",
};

/** A style's icon as an SVG element's markup, or an empty string when it has none. */
export function styleIcon(id: string): string
{
    const body = icons[id];
    return body ? `<svg viewBox="0 0 24 24" aria-hidden="true">${body}</svg>` : "";
}
