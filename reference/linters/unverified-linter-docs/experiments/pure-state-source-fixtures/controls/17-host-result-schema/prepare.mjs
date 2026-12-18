import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, relative } from "node:path";
import { fileURLToPath } from "node:url";

const directory = dirname(fileURLToPath(import.meta.url));
const controls = dirname(directory);
const root = dirname(controls);
const hash = file => createHash("sha256").update(readFileSync(file)).digest("hex");
const previous = JSON.parse(readFileSync(join(controls, "manifest.json"), "utf8"));
const name = "17-host-result-schema";
const retained = previous.fixtures.filter(row => row.name !== name);
for (const fixture of retained) for (const source of fixture.sourceHashes) {
    assert.equal(hash(join(root, fixture.directory, source.file)), source.sha256, "Existing fixture changed");
}
const files = {
    "CONFIG.pkl": 'amends "modulepath:/CONFIG.types.pkl"\nname = "state-source-17-host-result-schema"\nversion = "1.0.0"\n`project-type` = "node"\n',
    "package.json": '{"private":true,"type":"module"}\n',
    "src/probe/probe.types.ts": `type THostInput = [];
type THost = (...args: THostInput) => number;
type TInput = [THost];
type TFactory = (...args: TInput) => number;

export type { THostInput, THost, TInput, TFactory };
`,
    "src/probe/probe.ts": `import type { TFactory } from "./probe.types.ts";

const factory: TFactory = (...args) => args[0]();

export { factory };
`,
};
for (const [file, text] of Object.entries(files)) {
    mkdirSync(dirname(join(directory, file)), { recursive: true });
    writeFileSync(join(directory, file), text);
}
const fixture = {
    name, expectedAdmission: true,
    purpose: "A source-typed host call directly returns its number result, exposing the protocol boundary between a normal reply that violates the result schema and an explicit host throw.",
    arguments: ["host callback taking zero arguments and returning number"],
    output: "host number result",
    runtimeControl: "A normal primitive number reply returns successfully; a normal string reply is REPLY_DOMAIN unknown, never a modeled source throw; an explicit thrown string is raised. Schema validation establishes membership in number, with no parametric-correlation claim.",
    directory: relative(root, directory), sourceFile: "src/probe/probe.ts", exportName: "factory",
    producer: relative(root, fileURLToPath(import.meta.url)),
    sourceHashes: Object.keys(files).map(file => ({ file, sha256: hash(join(directory, file)) })),
};
writeFileSync(join(controls, "manifest.json"), JSON.stringify({
    ...previous,
    protocolFixtureProducer: relative(root, fileURLToPath(import.meta.url)),
    fixtures: [...retained, fixture],
}, null, 2) + "\n");
console.log(JSON.stringify({ preserved: retained.length, added: name }));
