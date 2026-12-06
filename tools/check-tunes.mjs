import { readFileSync } from "node:fs";
import { openApp, root } from "./page.mjs";

// The tune check, run by `pnpm run ok` and `qa` against the built dist/index.html, offline. For
// every library tune: it compiles, every note is inside its instrument's range, it renders without
// page errors, no bar is silent, its level after the limiter is in the window, its trim is the one
// `pnpm run level` measured, and two renders give the same samples. Every style's reference recipe
// passes the same in its own key and two others (its trim on target only in its own key), its link
// decodes back to it, and one written from a library tune reproduces that tune note for note
// (or differs only in the bars it declares). And every pairing of a style and a progression, in
// three keys, with a stand-in melody of chord tones: compiles, stays in range, is in level.

const rmsWindow = [0.05, 0.08];
const peakLimit = 0.5;
// A bar quieter than this (about -46 dBFS) counts as silent.
const silentBar = 0.005;
// A trim is stale when the tune no longer renders within 1 % of the target RMS.
const trimTolerance = 0.01;
// Chromium's oscillators are not bit-exact from one render to the next: two renders may differ
// by a few float32 steps. Anything above -120 dBFS is a real difference.
const sameSamples = 1e-6;
// A pairing carries a stand-in melody whose notes meet the accompaniment's by chance, and the limiter
// (threshold 0.5, 3 ms attack) lets the odd transient through: allow it that much overshoot.
const pairingPeakLimit = 0.52;
// Renders run in parallel in the page; this many at once.
const parallel = 12;

const trims = JSON.parse(readFileSync(root + "src/library/trims.json", "utf8"));
const styleTrims = JSON.parse(readFileSync(root + "src/blocks/trims.json", "utf8"));
const { browser, page, errors } = await openApp();
const failures = [];
try
{
    const { target, ids, styleIds, reports, recipes } = await page.evaluate(async () =>
    {
        const { library, inspect, targetRms, inspectRecipes, blocks } = window.larksong;
        const reports = [];
        for (const score of library) reports.push(await inspect(score));
        return { target: targetRms, ids: library.map(score => score.id), styleIds: blocks.styles.map(style => style.id), reports, recipes: await inspectRecipes() };
    });
    failures.push(...recipes.problems);
    const pairings = await page.evaluate(async parallel =>
    {
        const { pairings, inspectPairing } = window.larksong;
        const list = pairings();
        const reports = [];
        let next = 0;
        await Promise.all(Array.from({ length: parallel }, async () =>
        {
            while (next < list.length) reports.push(await inspectPairing(list[next++]));
        }));
        return reports;
    }, parallel);
    for (const report of pairings)
    {
        const fail = message => failures.push(`${report.id}: ${message}`);
        report.problems.forEach(fail);
        if (report.problems.some(problem => problem.startsWith("does not compile"))) continue;
        if (report.rms < rmsWindow[0] || report.rms > rmsWindow[1]) fail(`RMS ${report.rms.toFixed(4)} is outside ${rmsWindow.join(" to ")}`);
        if (report.peak > pairingPeakLimit) fail(`peak ${report.peak.toFixed(3)} is above ${pairingPeakLimit}`);
        if (report.quietestRms < silentBar) fail(`bar ${report.quietestBar} is silent (RMS ${report.quietestRms.toFixed(5)})`);
    }
    const span = values => `${Math.min(...values).toFixed(3)} to ${Math.max(...values).toFixed(3)}`;
    const measured = pairings.filter(report => report.rms > 0);
    console.log(`${pairings.length} pairings of style and progression: RMS ${span(measured.map(report => report.rms))}, peak ${span(measured.map(report => report.peak))}, quietest bar from ${Math.min(...measured.map(report => report.quietestRms)).toFixed(4)}`);
    for (const id of styleIds)
    {
        if (!(id in styleTrims)) failures.push(`style ${id}: no trim in src/blocks/trims.json; run pnpm run level`);
    }
    for (const id of Object.keys(styleTrims))
    {
        if (!styleIds.includes(id)) failures.push(`style ${id}: trim for a style that doesn't exist; run pnpm run level`);
    }
    for (const id of ids)
    {
        if (!(id in trims)) failures.push(`${id}: no trim in src/library/trims.json; run pnpm run level`);
    }
    for (const id of Object.keys(trims))
    {
        if (!ids.includes(id)) failures.push(`${id}: trim for a tune not in the library; run pnpm run level`);
    }
    for (const report of [...reports.map(report => ({ ...report, reference: true })), ...recipes.reports])
    {
        const fail = message => failures.push(`${report.id}: ${message}`);
        report.problems.forEach(fail);
        if (report.problems.some(problem => problem.startsWith("does not compile"))) continue;
        if (report.rms < rmsWindow[0] || report.rms > rmsWindow[1]) fail(`RMS ${report.rms.toFixed(4)} is outside ${rmsWindow.join(" to ")}`);
        if (report.peak > peakLimit) fail(`peak ${report.peak.toFixed(3)} is above ${peakLimit}`);
        if (report.quietestRms < silentBar) fail(`bar ${report.quietestBar} is silent (RMS ${report.quietestRms.toFixed(5)})`);
        if (report.reference && Math.abs(report.rms / target - 1) > trimTolerance) fail(`trim is stale: RMS ${report.rms.toFixed(4)}, wants ${target}; run pnpm run level`);
        if (!(report.difference <= sameSamples)) fail(`two renders differ by up to ${report.difference}`);
        console.log(`${report.id.padEnd(22)} peak ${report.peak.toFixed(3)}  RMS ${report.rms.toFixed(4)}  quietest bar ${String(report.quietestBar).padStart(2)} ${report.quietestRms.toFixed(4)}  renders differ ${report.difference.toExponential(1)}`);
    }
    // The verdict export reads back as written, and a line that isn't a verdict is reported, not taken.
    const roundTrip = await page.evaluate(() =>
    {
        const { formatRatings, parseRatings } = window.larksong;
        const ratings = new Map([["mothlight", { verdict: "keep", remark: "the bells" }], ["walled-town", { verdict: "drop", remark: "" }], ["#recipe=abc", { verdict: "maybe", remark: "too busy, ends nowhere" }]]);
        const text = formatRatings(ratings, ["mothlight", "walled-town", "the-aqueduct"], "2026-01-01");
        const read = parseRatings(text + "keeper mothlight nope\n");
        return { same: JSON.stringify([...read.ratings]) === JSON.stringify([...ratings]), rejected: read.rejected };
    });
    if (!roundTrip.same) failures.push("verdicts: the export does not read back as written");
    if (roundTrip.rejected.length !== 1) failures.push(`verdicts: expected one rejected line, got ${roundTrip.rejected.length}`);
    failures.push(...errors.map(error => `page error: ${error}`));
}
finally
{
    await browser.close();
}
if (failures.length)
{
    console.error(`\nTune check failed:\n${failures.map(failure => `  ${failure}`).join("\n")}`);
    process.exit(1);
}
console.log("Tune check passed.");
