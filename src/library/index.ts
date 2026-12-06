import type { Score, WrittenScore } from "../score.ts";
import { cloakAndLantern } from "./cloak-and-lantern.ts";
import { eveningWalk } from "./evening-walk.ts";
import { mothlight } from "./mothlight.ts";
import { overTheLogBridge } from "./over-the-log-bridge.ts";
import { theAqueduct } from "./the-aqueduct.ts";
import trimData from "./trims.json" with { type: "json" };
import { walledTown } from "./walled-town.ts";

// As `larksong.level()` measures them in the page, never set by hand; the render check reports a stale one.
const trims: Readonly<Partial<Record<string, number>>> = trimData;

const written: readonly WrittenScore[] = [cloakAndLantern, overTheLogBridge, mothlight, walledTown, theAqueduct, eveningWalk];

/** Every tune in the library, in the music lab's order, each at its measured trim (1 for a tune not yet levelled). */
export const library: readonly Score[] = written.map(score => ({ ...score, trim: trims[score.id] ?? 1 }));
