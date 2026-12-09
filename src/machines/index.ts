// Every machine a tune can play on, "Original" (the tune as written) first, and the trim each
// library tune plays at on each machine.

import type { Machine } from "../machine.ts";
import { playOn } from "../machine.ts";
import type { Score } from "../score.ts";
import { c64Machine } from "./c64.ts";
import { dx7Machine } from "./dx7.ts";
import { genesisMachine } from "./genesis.ts";
import { junoMachine } from "./juno.ts";
import { parlourMachine } from "./parlour.ts";
import { recitalMachine } from "./recital.ts";
import trimData from "./tune-trims.json" with { type: "json" };

/** The tune as written: no parts, so every track keeps its own instrument. */
const original: Machine = { id: "original", name: "Original", blurb: "the tune as written.", parts: {} };

/** Every machine, the original first and the default. */
export const machines: readonly Machine[] = [original, dx7Machine, junoMachine, genesisMachine, c64Machine, parlourMachine, recitalMachine];

/** Per machine, per library tune, as `larksong.level()` measures them in the page, never set by hand. */
export const machineTrims: Readonly<Partial<Record<string, Readonly<Partial<Record<string, number>>>>>> = trimData;

/** A score played on the machine with this id, at its measured trim there (1 until levelled); the original gives the score back as it is. */
export function onMachine(score: Score, id: string): Score
{
    const machine = machines.find(entry => entry.id === id);
    if (!machine) {throw new Error(`No machine "${id}"; try one of ${machines.map(entry => entry.id).join(", ")}`);}
    return playOn(score, machine, machineTrims[id]?.[score.id] ?? 1);
}
