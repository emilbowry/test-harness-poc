import { helper } from "../helper.js";
const build = (...args: [string]): string => helper(args[0]);
export { build };
