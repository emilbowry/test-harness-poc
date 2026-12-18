import { existsSync, readFileSync, writeFileSync, readdirSync } from "node:fs";
import { createHash } from "node:crypto";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
const root = dirname(fileURLToPath(import.meta.url));
const resolveCommand = name => process.env.PATH.split(":").map(dir => resolve(dir, name)).find(existsSync);
const commandPaths = Object.fromEntries(["check", "build", "lint", "linter-ts"].map(name => [name, resolveCommand(name)]));
const packageRoot = resolve(dirname(commandPaths["linter-ts"]), "../lib/node_modules/linter-ts");
const manifest = JSON.parse(readFileSync(resolve(root, "source-manifest.json"), "utf8"));
const sourceFiles = manifest.files.filter(item => item.path.startsWith("linters/linter-ts/src/"));
const hashes = sourceFiles.map(item => {
    const installed = resolve(packageRoot, item.path.slice("linters/linter-ts/".length));
    const present = existsSync(installed);
    const sha256 = present ? createHash("sha256").update(readFileSync(installed)).digest("hex") : null;
    return { path: item.path, installed, present, sha256, matchesSnapshot: sha256 === item.sha256 };
});
const metadata = {
    capturedAt: new Date().toISOString(),
    nodeVersion: process.version,
    nodeExecutable: process.execPath,
    platform: process.platform,
    architecture: process.arch,
    commandPaths,
    packageRoot,
    package: JSON.parse(readFileSync(resolve(packageRoot, "package.json"), "utf8")),
    sourceHead: manifest.head,
    snapshotSourceFileCount: sourceFiles.length,
    installedSourcesAllMatch: hashes.every(item => item.matchesSnapshot),
    sourceVerification: hashes,
};
writeFileSync(resolve(root, "results/runtime-identity.json"), JSON.stringify(metadata, null, 2) + "\n");
console.log(JSON.stringify({ ...metadata, sourceVerification: undefined }, null, 2));
const entries = readdirSync(resolve(root, "results")).filter(name => existsSync(resolve(root, "results", name, "status.json"))).sort();
const statuses = entries.map(name => JSON.parse(readFileSync(resolve(root, "results", name, "status.json"), "utf8")));
writeFileSync(resolve(root, "results/all-results.json"), JSON.stringify(statuses, null, 2) + "\n");
