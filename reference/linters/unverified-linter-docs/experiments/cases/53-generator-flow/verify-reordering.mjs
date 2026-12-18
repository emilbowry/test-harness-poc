import { readFileSync, writeFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { dirname, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
const root = dirname(fileURLToPath(import.meta.url));
const out = resolve(root, "../../results/53-generator-flow");
const mutated = resolve(out, "compiler-fixtures/21-in-domain-reordering");
const gates = JSON.parse(readFileSync(resolve(out, "variant-results.json"), "utf8")).variants.find(row => row.name === "21-in-domain-reordering");
if (gates.status !== 0 || gates.extra.some(row => row.status !== 0)) throw new Error("Mutant gate failed");
const good = await import(pathToFileURL(resolve(root, "dist/generator/generator.js")));
const bad = await import(pathToFileURL(resolve(mutated, "dist/generator/generator.js")));
const { nativeScenario } = await import(pathToFileURL(resolve(root, "native-oracle.mjs")));
const candidate = { name: "three-queued-id-association", batches: [[
    ["q0", "next", "undefined"], ["q1", "next", "next-a"], ["q2", "next", "next-b"],
]] };
const freeze = value => {
    if (value !== null && typeof value === "object") { Object.values(value).forEach(freeze); Object.freeze(value); }
    return value;
};
const items = list => list[0] === "nil" ? [] : [list[1], ...items(list[2])];
const model = module => {
    let state = freeze(module.initial);
    const created = items(module.trace(state));
    const batches = [];
    for (const requests of candidate.batches) {
        for (const request of requests) state = freeze(module.enqueue(state, freeze(request)));
        const afterCalls = items(module.trace(state));
        const drained = freeze(module.drain(state, ["nil"]));
        state = drained[0];
        batches.push({ afterCalls, afterDrain: items(module.trace(state)), outcomes: items(drained[1]) });
    }
    return { created, batches };
};
const native = await nativeScenario(candidate);
const original = model(good);
const reordered = model(bad);
const result = {
    scenario: candidate, native, original, reordered,
    originalEqual: JSON.stringify(original) === JSON.stringify(native),
    reorderedEqual: JSON.stringify(reordered) === JSON.stringify(native),
    originalIds: original.batches[0].outcomes.map(row=>row[0]),
    reorderedIds: reordered.batches[0].outcomes.map(row=>row[0]),
    point: "The same universal I signature and full current linter accept in-domain reordering. q1/q2 receive different yielded values; ID-domain membership is weaker than per-request identity/value/order correspondence.",
    files: ["src/generator/generator.ts", "dist/generator/generator.js"].map(path=>({path:resolve(mutated,path),sha256:createHash("sha256").update(readFileSync(resolve(mutated,path))).digest("hex")})),
};
writeFileSync(resolve(out,"reordering-witness.json"),JSON.stringify(result,null,2)+"\n");
console.log(JSON.stringify({originalEqual:result.originalEqual,reorderedEqual:result.reorderedEqual,originalIds:result.originalIds,reorderedIds:result.reorderedIds}));
if (!result.originalEqual || result.reorderedEqual) process.exitCode=1;
