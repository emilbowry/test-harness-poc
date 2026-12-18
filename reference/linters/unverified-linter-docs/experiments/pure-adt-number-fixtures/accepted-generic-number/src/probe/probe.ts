import type { TSame, TIncrement, TBinary, TUnary } from "./probe.types.ts";

const same: TSame = (...args) => args[0];
const increment: TIncrement = (...args) => args[0] + 1;
const divide: TBinary = (...args) => same(args[0]) / same(args[1]);
const build: TUnary = (...args) => same(args[0]);
const advance: TUnary = (...args) => increment(args[0]);

export { same, increment, divide, build, advance };
