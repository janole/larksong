import { openApp } from "./page.mjs";

// The render check, run by hand (`pnpm run test:render`, add `-- --pairings` for every pairing of
// style and progression) against the built dist/index.html, offline, one render at a time. It
// runs `larksong.renderCheck()` in the page, which can as well be run from the console of
// dist/index.html in any Chromium browser: levels after the limiter, silent bars, stale trims and
// whether two renders give the same samples. What it covers is listed in src/check.ts.

const pairings = process.argv.includes("--pairings");
// `--rolled` checks 200 recipes rolled whole at the trim the workshop measures for each.
const rolled = process.argv.includes("--rolled") ? 200 : 0;
const { browser, page, errors } = await openApp();
let failures;
try
{
    const result = await page.evaluate(options => window.larksong.renderCheck(options), { pairings, rolled });
    for (const line of result.lines) console.log(line);
    failures = [...result.failures, ...errors.map(error => `page error: ${error}`)];
}
finally
{
    await browser.close();
}
if (failures.length)
{
    console.error(`\nRender check failed:\n${failures.map(failure => `  ${failure}`).join("\n")}`);
    process.exit(1);
}
console.log("Render check passed.");
