import { ONE } from "./probe.consts.ts";
import { afterWrite } from "./probe.ts";
import type { TProgram, TBit } from "./probe.types.ts";

const wrongCall: TProgram<TBit> = afterWrite(ONE);

export { wrongCall };
