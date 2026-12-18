import { type Stats } from "node:fs";
const build = (...args: [string]): string => args[0];
export type { Stats };
export { build };
