import { helper } from "#helper";
const build = (...args: [string]): string => helper(args[0]);
export { build };
