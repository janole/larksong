// The LS-80's machine dial: a detented knob with one detent per machine and the chosen machine's
// name beside it. It turns by dragging round its centre (mouse, pen or touch), a tap steps it one
// detent on (round to the first after the last), and the arrow, Page, Home and End keys step it
// while it has focus. It reports a choice and shows the one the page holds; it never chooses alone.

import { detentAngle, detentsIn, machineIndex } from "./machine-switch.ts";
import { machines } from "./machines/index.ts";

// A press that moves less than this many pixels is a tap.
const tapPixels = 6;

/** The dial in the page, given its knob (with the slider role) and the element that names the machine. */
export class MachineDial
{
    private index = 0;
    private readonly knob: HTMLElement;
    private readonly name: HTMLElement;
    private readonly choose: (id: string) => void;

    constructor(knob: HTMLElement, name: HTMLElement, choose: (id: string) => void)
    {
        this.knob = knob;
        this.name = name;
        this.choose = choose;
        const mount = knob.parentElement;
        knob.setAttribute("aria-valuemin", "0");
        knob.setAttribute("aria-valuemax", String(machines.length - 1));
        mount?.prepend(...machines.map((machine, index) =>
        {
            const tick = document.createElement("i");
            tick.className = "cs-dial-tick";
            tick.style.setProperty("--a", `${String(detentAngle(index, machines.length))}deg`);
            tick.title = machine.name;
            return tick;
        }));
        knob.addEventListener("keydown", event => { this.key(event); });
        // The whole mount takes the press, so the hit area is the dial's full size, not just the knob.
        (mount ?? knob).addEventListener("pointerdown", event => { this.press(event); });
    }

    /** Shows the machine with this id as the chosen one. */
    show(id: string): void
    {
        this.index = Math.max(0, machineIndex(id));
        const machine = machines[this.index];
        this.knob.style.setProperty("--a", `${String(detentAngle(this.index, machines.length))}deg`);
        this.knob.setAttribute("aria-valuenow", String(this.index));
        this.knob.setAttribute("aria-valuetext", machine?.name ?? "");
        this.name.textContent = machine?.name ?? "";
        this.knob.parentElement?.querySelectorAll(".cs-dial-tick").forEach((tick, index) => { tick.classList.toggle("on", index === this.index); });
    }

    /** Marks the choice as waiting for the bar where it starts to sound, or not. */
    pending(waiting: boolean): void
    {
        this.name.classList.toggle("cs-pending", waiting);
    }

    // Asks for the machine at detent `index`, kept within the dial.
    private pick(index: number): void
    {
        const machine = machines[Math.min(machines.length - 1, Math.max(0, index))];
        if (machine && machine.id !== machines[this.index]?.id) {this.choose(machine.id);}
    }

    private key(event: KeyboardEvent): void
    {
        const last = machines.length - 1;
        const to: Readonly<Record<string, number>> = { ArrowRight: this.index + 1, ArrowUp: this.index + 1, PageUp: this.index + 1, ArrowLeft: this.index - 1, ArrowDown: this.index - 1, PageDown: this.index - 1, Home: 0, End: last };
        const index = to[event.key];
        if (index === undefined) {return;}
        event.preventDefault();
        event.stopPropagation();
        this.pick(index);
    }

    // The pointer's angle round the knob's centre in degrees, 0 straight up and clockwise positive.
    private angle(event: PointerEvent): number
    {
        const box = (this.knob.parentElement ?? this.knob).getBoundingClientRect();
        return Math.atan2(event.clientX - (box.left + box.width / 2), (box.top + box.height / 2) - event.clientY) * 180 / Math.PI;
    }

    // A press starts a turn: the dial follows the angle the pointer travels round its centre, one detent at a time.
    private press(event: PointerEvent): void
    {
        if (event.button !== 0) {return;}
        event.preventDefault();
        this.knob.focus();
        const pad = this.knob.parentElement ?? this.knob;
        pad.setPointerCapture(event.pointerId);
        const startIndex = this.index;
        const { clientX, clientY } = event;
        let last = this.angle(event);
        let turned = 0;
        let moved = false;
        const move = (next: PointerEvent): void =>
        {
            moved ||= Math.hypot(next.clientX - clientX, next.clientY - clientY) > tapPixels;
            const angle = this.angle(next);
            // The shorter way round, so crossing the bottom doesn't count as a whole turn.
            turned += ((angle - last + 540) % 360) - 180;
            last = angle;
            if (moved) {this.pick(startIndex + detentsIn(turned, machines.length));}
        };
        const end = (): void =>
        {
            pad.removeEventListener("pointermove", move);
            pad.removeEventListener("pointerup", end);
            pad.removeEventListener("pointercancel", cancel);
            if (!moved) {this.pick(this.index === machines.length - 1 ? 0 : this.index + 1);}
        };
        const cancel = (): void =>
        {
            moved = true;
            end();
        };
        pad.addEventListener("pointermove", move);
        pad.addEventListener("pointerup", end);
        pad.addEventListener("pointercancel", cancel);
    }
}
