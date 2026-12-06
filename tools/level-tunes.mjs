import { writeFileSync } from "node:fs";
import { openApp, root } from "./page.mjs";

// `pnpm run level`: renders every library tune from the built dist/index.html and writes the trim
// that brings it to the target RMS into src/library/trims.json. Rebuild afterwards to hear them.

const { browser, page, errors } = await openApp();
try
{
    const trims = await page.evaluate(async () =>
    {
        const { library, levelTrim } = window.larksong;
        const trims = {};
        for (const score of library) trims[score.id] = Math.round(await levelTrim(score) * 10_000) / 10_000;
        return trims;
    });
    if (errors.length) throw new Error(errors.join("\n"));
    writeFileSync(root + "src/library/trims.json", JSON.stringify(trims, null, 4) + "\n");
    for (const [id, trim] of Object.entries(trims)) console.log(`${id.padEnd(22)} trim ${trim}`);
}
finally
{
    await browser.close();
}
