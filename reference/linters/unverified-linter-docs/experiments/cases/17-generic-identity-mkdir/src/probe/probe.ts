import { mkdirSync } from "node:fs";
import type { TStep } from "./probe.types.ts";

const identity: TStep = (...args) => {
    mkdirSync(args[0]);
    return args[0];
};

export { identity };
