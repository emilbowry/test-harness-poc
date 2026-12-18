import { type TThing } from "./empty.ts";

const factory: TThing = (...args) => [args[0]];

export { factory };
