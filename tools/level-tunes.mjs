import { writeFileSync } from "node:fs";
import { openApp, root } from "./page.mjs";

// `pnpm run level`: renders every library tune from the built dist/index.html and writes the trim
// that brings it to the target RMS into src/library/trims.json, and each style's trim, levelled on
// its reference recipe, into src/blocks/trims.json. Rebuild afterwards to hear them.

const { browser, page, errors } = await openApp();
try
{
    const { tunes, styles } = await page.evaluate(async () =>
    {
        const { library, levelTrim, levelStyleTrims } = window.larksong;
        const round = trim => Math.round(trim * 10_000) / 10_000;
        const tunes = {};
        for (const score of library) tunes[score.id] = round(await levelTrim(score));
        const styles = Object.fromEntries(Object.entries(await levelStyleTrims()).map(([id, trim]) => [id, round(trim)]));
        return { tunes, styles };
    });
    if (errors.length) throw new Error(errors.join("\n"));
    writeFileSync(root + "src/library/trims.json", JSON.stringify(tunes, null, 4) + "\n");
    writeFileSync(root + "src/blocks/trims.json", JSON.stringify(styles, null, 4) + "\n");
    for (const [id, trim] of Object.entries(tunes)) console.log(`${id.padEnd(22)} trim ${trim}`);
    for (const [id, trim] of Object.entries(styles)) console.log(`style ${id.padEnd(16)} trim ${trim}`);
}
finally
{
    await browser.close();
}
