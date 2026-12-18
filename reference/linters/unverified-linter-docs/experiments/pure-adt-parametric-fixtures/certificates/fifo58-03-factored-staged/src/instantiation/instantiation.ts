import { enqueue as sourceEntry } from "../generator/generator.ts";
import type { TArgument0, TEntry, TResultProbe } from "./instantiation.types.ts";

const entry: TEntry = (...args) => sourceEntry<TArgument0>(args[0], args[1]);
const resultProbe: TResultProbe = (...args) => args[0];
export { entry, resultProbe };
