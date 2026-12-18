import { helper } from "../helper.ts";
const build = (...args: [string]): string => helper(args[0]);
export { build };
