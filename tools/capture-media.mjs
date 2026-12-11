// Captures the README media into docs/media/ from the built page: `pnpm run media`, run by hand.
// `pnpm run media stills`, `... demo` or `... tour` picks one part (stills and demo by default).
//
// - stills: hero.png (the LS-80 console with a song playing), library.png, workshop.png and
//   mixer.png, at 2× device pixel ratio, in a headless Chrome with its sound muted.
// - demo: demo.mp4, about 50 s with sound: three library tunes, then the workshop rolling new
//   tunes. It plays in real time in a visible Chrome window, which records its own tab, with the
//   sound taken straight from the page's Web Audio output (no system audio driver needed). Keep
//   the window in front while it records. Git ignores demo.mp4; it is uploaded to GitHub by hand.
// - tour: the demo's tour in a visible window with the sound on, recording nothing, to record it
//   with a screen recorder of your own.
//
// Every shot is a list of steps below: open a link, press a key, wait, take the picture. They
// drive the page the way a listener does (links and keys), so they outlive a redesign; only the
// `clip` selectors name elements. Uses the installed Google Chrome (`LARKSONG_CHROME=chromium`
// for Playwright's own, after `pnpm exec playwright install chromium`) and ffmpeg with libx264.
import { execFileSync } from "node:child_process";
import { createWriteStream } from "node:fs";
import { mkdir, mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { chromium } from "playwright";
import { references } from "../src/blocks/index.ts";
import { encodeRecipe } from "../src/recipe.ts";
import { encodeSong } from "../src/song.ts";
import { referenceSongs } from "../src/songs/index.ts";

const out = fileURLToPath(new URL("../docs/media/", import.meta.url));
const page = pathToFileURL(fileURLToPath(new URL("../dist/index.html", import.meta.url))).href;
const parts = process.argv.slice(2);
const wanted = part => (parts.length === 0 ? ["stills", "demo"] : parts).includes(part);

// Links to what the shots play, made from the blocks so they stay valid when the notation moves on.
const song = style => `#song=${encodeSong(referenceSongs.find(recipe => recipe.style === style))}`;
const recipe = style => `#recipe=${encodeRecipe(references.find(reference => reference.recipe.style === style).recipe)}`;

const open = hash => ({ open: hash });
const key = name => ({ key: name });
const wait = seconds => ({ wait: seconds });

// The stills: what to do before each picture, and the element to crop to (the viewport if none).
const stills = [
    { name: "hero", clip: "#workshop", steps: [open(song("night-drive")), key("Space"), wait(6)] },
    { name: "library", steps: [open("#tune=mothlight"), key("Space"), wait(4)] },
    { name: "workshop", clip: "#workshop", steps: [open(recipe("synthwave")), key("Space"), wait(4)] },
    { name: "mixer", steps: [open("#tune=walled-town"), key("Space"), wait(2), key("f"), wait(1)] },
];
const stillSize = { width: 1440, height: 900 };

// The demo, in real time: three contrasting library tunes, a seeded workshop tune, two new rolls
// (X rolls at random, so these differ on every run), then a synth-pop song.
const tour = [
    open("#tune=mothlight"), key("Space"), wait(9),
    open("#tune=walled-town"), wait(9),
    open("#tune=the-aqueduct"), wait(9),
    open(recipe("synthwave")), wait(7),
    key("x"), wait(7),
    key("x"), wait(7),
    open(song("night-drive")), wait(10),
];
const demoSize = { width: 1280, height: 720 };

function ffmpeg(args)
{
    execFileSync("ffmpeg", ["-hide_banner", "-loglevel", "error", "-y", ...args], { stdio: "inherit" });
}

// Opens the built page with networking off and autoplay allowed. Each Web Audio context also
// sends what reaches its speakers to `window.speakerTap`, a stream the demo records.
async function openPage({ headless, muted, size, scale })
{
    const args = ["--autoplay-policy=no-user-gesture-required", "--auto-accept-this-tab-capture", ...muted ? ["--mute-audio"] : []];
    const channel = process.env.LARKSONG_CHROME === "chromium" ? undefined : "chrome";
    const browser = await chromium.launch({ channel, headless, args });
    const context = await browser.newContext({ offline: true, viewport: size, deviceScaleFactor: scale });
    await context.route(url => !url.href.startsWith("file:"), route => route.abort());
    const tab = await context.newPage();
    const errors = [];
    tab.on("pageerror", error => errors.push(error));
    tab.on("console", message => { if (message.type() === "error") {errors.push(new Error(message.text()));} });
    await tab.addInitScript(() =>
    {
        const connect = AudioNode.prototype.connect;
        AudioNode.prototype.connect = function (target, ...rest)
        {
            if (target instanceof AudioDestinationNode && this.context instanceof AudioContext)
            {
                window.speakerTap ??= this.context.createMediaStreamDestination();
                connect.call(this, window.speakerTap);
            }
            return connect.call(this, target, ...rest);
        };
    });
    await tab.goto(page);
    await tab.waitForFunction(() => typeof window.larksong?.player === "object");
    return { browser, tab, errors };
}

async function run(tab, steps)
{
    for (const step of steps)
    {
        if ("open" in step) {await tab.evaluate(hash => { location.hash = hash; }, step.open);}
        else if ("key" in step) {await tab.keyboard.press(step.key);}
        else {await tab.waitForTimeout(step.wait * 1000);}
    }
}

async function captureStills()
{
    const { browser, tab, errors } = await openPage({ headless: true, muted: true, size: stillSize, scale: 2 });
    try
    {
        for (const still of stills)
        {
            // A fresh page per still, so nothing from the last one is left playing or open.
            await tab.goto("about:blank");
            await tab.goto(page);
            await run(tab, still.steps);
            const path = join(out, `${still.name}.png`);
            await (still.clip ? tab.locator(still.clip).screenshot({ path }) : tab.screenshot({ path }));
            console.log(`captured ${still.name}.png`);
        }
        if (errors.length) {throw errors[0];}
    }
    finally
    {
        await browser.close();
    }
}

// Records the tab (Chrome accepts its own tab's capture without asking) with the speaker tap's
// sound into one WebM, streamed back in chunks through `saveChunk`.
async function captureDemo(record)
{
    const { browser, tab, errors } = await openPage({ headless: false, muted: false, size: demoSize, scale: 1 });
    const work = await mkdtemp(join(tmpdir(), "larksong-demo-"));
    const raw = join(work, "raw.webm");
    const file = createWriteStream(raw);
    try
    {
        if (!record)
        {
            await run(tab, tour);
            return;
        }
        await tab.exposeFunction("saveChunk", base64 => new Promise(resolve => file.write(Buffer.from(base64, "base64"), resolve)));
        // Play then stop once, so the audio context and its tap exist before recording starts; the
        // key press is also the user gesture tab capture needs.
        await run(tab, [open(tour[0].open), key("Space"), wait(0.5), key("Escape")]);
        await tab.evaluate(async () =>
        {
            const display = await navigator.mediaDevices.getDisplayMedia({ video: { frameRate: 30 }, audio: false, preferCurrentTab: true, selfBrowserSurface: "include" });
            const stream = new MediaStream([...display.getVideoTracks(), ...window.speakerTap.stream.getAudioTracks()]);
            const recorder = new MediaRecorder(stream, { mimeType: "video/webm;codecs=vp9,opus", videoBitsPerSecond: 12_000_000, audioBitsPerSecond: 256_000 });
            let saved = Promise.resolve();
            recorder.ondataavailable = event =>
            {
                const base64 = new Promise(resolve =>
                {
                    const reader = new FileReader();
                    reader.onload = () => resolve(reader.result.slice(reader.result.lastIndexOf(",") + 1));
                    reader.readAsDataURL(event.data);
                });
                saved = saved.then(async () => window.saveChunk(await base64));
            };
            window.stopRecording = async () =>
            {
                await new Promise(resolve => { recorder.onstop = resolve; recorder.stop(); });
                await saved;
                for (const track of display.getTracks()) {track.stop();}
            };
            recorder.start(1000);
        });
        await run(tab, tour.slice(1));
        await tab.evaluate(() => window.stopRecording());
        await new Promise(resolve => file.end(resolve));
        ffmpeg([
            "-i", raw,
            "-fps_mode", "cfr", "-r", "30",
            "-c:v", "libx264", "-preset", "slow", "-crf", "18", "-pix_fmt", "yuv420p",
            "-c:a", "aac", "-b:a", "192k", "-movflags", "+faststart",
            join(out, "demo.mp4"),
        ]);
        const seconds = tour.reduce((sum, step) => sum + (step.wait ?? 0), 0);
        console.log(`captured demo.mp4 (about ${String(Math.round(seconds))} s with sound)`);
        if (errors.length) {throw errors[0];}
    }
    finally
    {
        file.destroy();
        await browser.close();
        await rm(work, { recursive: true, force: true });
    }
}

await mkdir(out, { recursive: true });
if (wanted("stills")) {await captureStills();}
if (wanted("demo")) {await captureDemo(true);}
if (wanted("tour")) {await captureDemo(false);}
