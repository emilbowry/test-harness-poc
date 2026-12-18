import { READ, READ_INPUT } from "./probe.consts.ts";
import { afterWrite } from "./probe.ts";
import type { TRequest, TBit } from "./probe.types.ts";

const wrongContinuation: TRequest<TBit> = [READ, READ_INPUT, afterWrite];

export { wrongContinuation };
