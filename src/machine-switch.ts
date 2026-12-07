// The machine the page plays its tunes on: which one is chosen, the dial's detents, the links
// that carry the choice and the references verdicts are kept under, per tune and machine. Plain
// data and functions, so the data check can hold them in Node.

import { machines } from "./machines/index.ts";

/** The machine a tune plays on unless a link or the listener picks another: the tune as written. */
export const defaultMachine = "original";

/** Degrees the dial turns from its first detent to its last, centred on straight up. */
export const dialSweep = 270;

/** The position of a machine on the dial, or -1 for an id that names none. */
export function machineIndex(id: string): number
{
    return machines.findIndex(machine => machine.id === id);
}

/** The machine a link's hash parameters name, or the default when they name none or one that doesn't exist. */
export function machineFromParams(params: URLSearchParams): string
{
    const id = params.get("machine");
    return id !== null && machineIndex(id) !== -1 ? id : defaultMachine;
}

/** The id of the machine `by` detents from `id`, stopping at either end as a detented dial does. */
export function stepMachine(id: string, by: number): string
{
    const at = Math.max(0, machineIndex(id));
    const next = Math.min(machines.length - 1, Math.max(0, at + by));
    return machines[next]?.id ?? defaultMachine;
}

/** The URL hash that opens a library tune (`tune`), a recipe link (`recipe`) or a song link (`song`) on a machine. The default isn't written, so a link without a machine means the tune as written, as links always did. */
export function linkHash(kind: "tune" | "recipe" | "song", ref: string, machine: string): string
{
    return `#${kind}=${ref}${machine === defaultMachine ? "" : `&machine=${machine}`}`;
}

/** The reference a verdict is kept under: the tune's own on the default machine, so earlier verdicts keep their meaning, else `<ref>@<machine>`, the id the tune has on that machine. */
export function ratingRef(ref: string, machine: string): string
{
    return machine === defaultMachine ? ref : `${ref}@${machine}`;
}

/** The tune and machine a verdict's reference names; a reference without `@` is the tune as written. */
export function splitRatingRef(ref: string): { ref: string; machine: string }
{
    const at = ref.lastIndexOf("@");
    return at === -1 ? { ref, machine: defaultMachine } : { ref: ref.slice(0, at), machine: ref.slice(at + 1) };
}

/** The dial's angle in degrees, 0 straight up and clockwise positive, at detent `index` of `count`. */
export function detentAngle(index: number, count: number): number
{
    return count < 2 ? 0 : -dialSweep / 2 + index * dialSweep / (count - 1);
}

/** How many detents a turn of `degrees` passes on a dial with `count` detents, rounded to the nearest. */
export function detentsIn(degrees: number, count: number): number
{
    return count < 2 ? 0 : Math.round(degrees / (dialSweep / (count - 1)));
}
