import type { Score } from "../score.ts";
import { cloakAndLantern } from "./cloak-and-lantern.ts";
import { eveningWalk } from "./evening-walk.ts";
import { mothlight } from "./mothlight.ts";
import { overTheLogBridge } from "./over-the-log-bridge.ts";
import { theAqueduct } from "./the-aqueduct.ts";
import { walledTown } from "./walled-town.ts";

/** Every tune in the library, in the music lab's order. */
export const library: readonly Score[] = [cloakAndLantern, overTheLogBridge, mothlight, walledTown, theAqueduct, eveningWalk];
