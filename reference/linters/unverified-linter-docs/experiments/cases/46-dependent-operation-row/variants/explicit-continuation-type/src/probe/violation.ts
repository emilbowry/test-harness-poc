import { afterWrite } from "./probe.ts";
import type { TReadResume } from "./probe.types.ts";

const mismatched: TReadResume = afterWrite;

export { mismatched };
