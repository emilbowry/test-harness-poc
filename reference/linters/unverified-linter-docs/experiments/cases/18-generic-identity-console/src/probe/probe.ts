import { log } from "node:console";
import type { TStep } from "./probe.types.ts";

const identity: TStep = (...args) => {
    log(args[0]);
    return args[0];
};

export { identity };
