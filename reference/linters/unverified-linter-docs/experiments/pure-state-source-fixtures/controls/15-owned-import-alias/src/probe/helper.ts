import type { TShift } from "./probe.types.ts";

const shift: TShift = (...units) => units[0] + 3;

export { shift as raised };
