import { fileURLToPath, pathToFileURL } from "node:url";
import { chromium } from "playwright";

export const root = fileURLToPath(new URL("../", import.meta.url));

// Opens the built single-file app the way a listener double-clicks it, with networking off, and
// collects page errors and console errors as they come. Run `vite build` first.
export async function openApp()
{
    const browser = await chromium.launch();
    const context = await browser.newContext({ offline: true });
    await context.route(url => !url.href.startsWith("file:"), route => route.abort());
    const page = await context.newPage();
    const errors = [];
    page.on("pageerror", error => errors.push(String(error)));
    page.on("console", message =>
    {
        if (message.type() === "error") errors.push(message.text());
    });
    await page.goto(pathToFileURL(root + "dist/index.html").href);
    await page.waitForFunction(() => typeof window.larksong?.inspect === "function");
    return { browser, page, errors };
}
