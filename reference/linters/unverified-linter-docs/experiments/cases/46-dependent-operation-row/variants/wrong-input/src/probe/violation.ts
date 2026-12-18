import { READ, WRITE_INPUT } from "./probe.consts.ts";
import { afterRead } from "./probe.ts";
import type { TRequest, TBit } from "./probe.types.ts";

const wrongInput: TRequest<TBit> = [READ, WRITE_INPUT, afterRead];

export { wrongInput };
