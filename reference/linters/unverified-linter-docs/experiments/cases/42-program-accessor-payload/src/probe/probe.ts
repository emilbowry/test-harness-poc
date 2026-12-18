import { STATE } from "./probe.consts.ts";
import type { TProgram } from "./probe.types.ts";

class CSource {
    get tag(): "pure" {
        return "pure";
    }

    get value(): number {
        STATE[0] = 1;
        return STATE[0];
    }
}

const program: TProgram = new CSource();

export { program, STATE };
