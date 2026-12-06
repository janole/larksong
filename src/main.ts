// The app's entry point: a bare list of the library's tunes that plays one at a time. A
// `window.larksong` handle lets checks render, inspect and level tunes from the console.

import { inspect, levelTrim, targetRms } from "./check.ts";
import { library } from "./library/index.ts";
import { Player } from "./player.ts";
import { measure } from "./render.ts";

const player = new Player();
const list = document.querySelector<HTMLOListElement>("#tunes");
const now = document.querySelector<HTMLElement>("#now");
const volume = document.querySelector<HTMLInputElement>("#volume");

function toggle(index: number): void
{
    const score = library[index];
    if (!score) {return;}
    if (player.score === score) {player.stop();}
    else {player.play(score);}
    update();
}

function update(): void
{
    list?.querySelectorAll("button").forEach((button, i) =>
    {
        const on = player.score === library[i];
        button.textContent = on ? "■" : "▶";
        button.closest("li")?.classList.toggle("on", on);
    });
}

library.forEach((score, i) =>
{
    const item = document.createElement("li");
    const button = document.createElement("button");
    button.type = "button";
    button.textContent = "▶";
    button.setAttribute("aria-label", `Play ${score.name}`);
    button.addEventListener("click", () => { toggle(i); });
    const name = document.createElement("strong");
    name.textContent = score.name;
    const style = document.createElement("small");
    style.textContent = score.style;
    item.append(button, name, style);
    list?.append(item);
});

volume?.addEventListener("input", () => { player.setVolume(Number(volume.value)); });

function frame(): void
{
    const score = player.score;
    const bar = player.bar();
    if (now) {now.textContent = score && bar !== null ? `${score.name} · bar ${String(bar + 1)}/${String(score.bars)}` : "stopped";}
    requestAnimationFrame(frame);
}
frame();

declare global
{
    interface Window {
        /** For checks only. */
        larksong: { library: typeof library; measure: typeof measure; player: Player; inspect: typeof inspect; levelTrim: typeof levelTrim; targetRms: number };
    }
}
window.larksong = { library, measure, player, inspect, levelTrim, targetRms };
