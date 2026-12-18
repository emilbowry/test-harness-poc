import { readFileSync, writeFileSync } from "node:fs";
const sourcePath = "src/generator/generator.ts";
let source = readFileSync(sourcePath, "utf8");
source = source.replace(/    TRequestId, TFinallyNextArgs, TEnqueueActiveArgs, TDrainConsArgs,\n    TDrainActiveArgs,\n/, "    TPhaseId,\n");
for (const name of ["finallyNext", "enqueueActive", "drainCons", "drainActive"]) {
    const pattern = new RegExp(`const ${name}: (\\w+) = <I extends TRequestId>\\(\\.\\.\\.args:\\s*\\w+<I>\\) => \\{`);
    source = source.replace(pattern, `const ${name}: $1 = (...args) => {`);
}
const regions = [
    ["finallyNext", "(typeof args)[1][0]"],
    ["enqueueActive", "(typeof args)[1][0]"],
    ["drainCons", "(typeof args)[0][1][0]"],
    ["drainActive", "TPhaseId<(typeof args)[0][1]>"],
];
for (const [name, query] of regions) {
    const start = source.indexOf(`const ${name}:`);
    const end = source.indexOf("\n};", start) + 3;
    source = source.slice(0, start) + source.slice(start, end).replaceAll("<I>", `<${query}>`) + source.slice(end);
}
writeFileSync(sourcePath, source);
const typePath = "src/generator/generator.types.ts";
let types = readFileSync(typePath, "utf8");
types = types.replace(/type (\w+) = <I extends TRequestId>\(\.\.\.args:\s*(\w+<I>)\)\s*=>\s*([^;]+);/g,
    (_, name, args, result) => `type ${name} = <I extends TRequestId>(\n    ...args: ${args}\n) => ${result.replace(/\s+/g, " ")};`);
types = types.replace("export type {", `type TPhaseId<P extends TActivePhase<TRequestId>> =
    P extends TActivePhase<infer I> ? I : never;

export type {\n    TPhaseId,`);
writeFileSync(typePath, types);
