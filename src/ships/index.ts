import { createFighter } from "./fighter";
import { createShuttle } from "./shuttle";

export type { ShipModel } from "./parts";

/**
 * Every ship you can fly. The rest of the game only knows their names, so a
 * new ship means one new file plus one line here.
 */
export const SHIPS = { shuttle: createShuttle, fighter: createFighter };
export type ShipName = keyof typeof SHIPS;
