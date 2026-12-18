import { READ, READ_INPUT, ONE } from "./probe.consts.ts";
import { afterWrite } from "./probe.ts";
import type { TRequest, TBit, TProgram } from "./probe.types.ts";

const wrongContinuation: TRequest<TBit> = [READ, READ_INPUT, afterWrite];

const returned: TProgram<TBit> = wrongContinuation[2](ONE);

export { wrongContinuation, returned };
