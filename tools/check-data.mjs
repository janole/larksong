import { checkData } from "../src/check-data.ts";

// The data check, run by `pnpm run test` (part of `ok`, `qa` and CI) in Node, with no browser and
// no audio. What it covers is listed in src/check-data.ts. Levels need a render, a manual step:
// `await larksong.renderCheck()` in the console of the built page.

// Seeds the generator's rules are checked over, on every style and progression: 40 over 18 styles
// and 56 progressions keeps the whole check near a minute.
const melodySeeds = 40;

const { lines, failures } = checkData(melodySeeds);
for (const line of lines) console.log(line);
if (failures.length)
{
    console.error(`\nData check failed:\n${failures.map(failure => `  ${failure}`).join("\n")}`);
    process.exit(1);
}
console.log("Data check passed.");
