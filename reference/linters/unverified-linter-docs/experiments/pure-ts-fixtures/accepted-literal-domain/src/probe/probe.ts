type TInput<V extends "read" | "write"> = [V];
type TBuild = <V extends "read" | "write">(...args: TInput<V>) => ["pure", V];
const build: TBuild = (...args) => ["pure", args[0]];
const onlyRead = (...args: ["read"]): ["pure", "read"] => ["pure", args[0]];
export { build, onlyRead };
