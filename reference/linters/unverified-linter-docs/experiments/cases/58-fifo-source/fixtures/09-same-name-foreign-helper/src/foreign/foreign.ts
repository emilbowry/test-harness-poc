import type { TAppend } from "../generator/generator.types.ts";
const append: TAppend = (...args) => ["cons", args[1], args[0]];
export { append };
