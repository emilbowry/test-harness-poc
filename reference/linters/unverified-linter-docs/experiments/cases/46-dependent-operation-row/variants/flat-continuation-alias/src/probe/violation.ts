import { ONE } from "./probe.consts.ts";
import type { TFlatResume, TRead, TWrite } from "./probe.types.ts";

const flatWrite: TFlatResume<TWrite> = (...input) => ONE;

const mismatched: TFlatResume<TRead> = flatWrite;

export { mismatched };
