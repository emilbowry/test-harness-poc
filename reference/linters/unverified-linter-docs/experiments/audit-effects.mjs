import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const experiments = dirname(fileURLToPath(import.meta.url));
const docs = resolve(experiments, "..");
const read = path => readFileSync(path, "utf8");
const json = path => JSON.parse(read(path));
const hash = path => createHash("sha256").update(readFileSync(path)).digest("hex");
const checks = [];
const record = (claim, evidence) => checks.push({ claim, status: "verified", evidence });

const report = json(resolve(experiments, "effects-local-experiment-report.json"));
assert.equal(report.cases.length, 9);
for (const entry of report.cases) {
    const resultDir = resolve(experiments, entry.result_directory);
    const sourceDir = resolve(experiments, entry.source_directory);
    const status = json(resolve(resultDir, "status.json"));
    assert.equal(status.name, entry.case);
    assert.equal(status.commands.length, 4);
    for (const [index, label] of ["check", "lint", "build", "runtime"].entries()) {
        assert.equal(status.commands[index].status, entry[`${label}_exit`]);
        assert.equal(status.commands[index].signal, null);
        assert.equal(status.commands[index].error, null);
    }
    assert.equal(read(resolve(resultDir, "lint.stdout.txt")), entry.lint_stdout);
    assert.equal(read(resolve(resultDir, "lint.stderr.txt")), entry.lint_stderr);
    assert.deepEqual(json(resolve(resultDir, "runtime.stdout.txt")), entry.runtime_witness);
    for (const file of status.sourceFiles) {
        const source = resolve(sourceDir, file.path);
        assert.equal(hash(source), file.sha256, `${source}: source changed since execution`);
        for (const match of read(source).matchAll(/\bfrom\s+["']([^"']+)["']/g)) {
            assert.ok(match[1].startsWith("."), `${source}: nonlocal fixture import`);
        }
    }
}
assert.equal(report.cases.filter(entry => entry.admitted).length, 6);
assert.equal(report.cases.filter(entry => entry.lint_exit === 1).length, 3);
record("Nine fixture reports agree with raw process records, runtime output and current source hashes", {
    report: "experiments/effects-local-experiment-report.json",
    passes: { check: 9, lint: 6, build: 9, runtime: 9 },
    lintRejections: 3,
});

const manifest = json(resolve(experiments, "source-manifest.json"));
const linterSources = manifest.files.filter(file => file.path.startsWith("linters/linter-ts/src/") && file.path.endsWith(".ts"));
assert.equal(linterSources.length, 104);
for (const file of linterSources) {
    assert.equal(hash(resolve(manifest.source_root, file.path)), file.sha256, `Live linter changed: ${file.path}`);
    assert.equal(hash(resolve(experiments, "platform-source", file.path)), file.sha256, `Snapshot changed: ${file.path}`);
}
record("Current linter source matches the retained tested source snapshot", { files: linterSources.length, manifest: "experiments/source-manifest.json" });

const proofPath = resolve(docs, "proofs/EffectGrammar.lean");
const proof = read(proofPath);
const proofLog = read(resolve(docs, "proofs/effect-verification.txt"));
assert.ok(proofLog.includes(hash(proofPath)));
const declarations = [...proof.matchAll(/^theorem\s+(\w+)/gm)].map(match => match[1]);
const audits = [...proof.matchAll(/^#print axioms\s+(\w+)/gm)].map(match => match[1]);
assert.equal(declarations.length, 16);
assert.deepEqual(audits, declarations);
assert.ok(!/^\s*(axiom|sorry)\b/m.test(proof));
record("Lean source matches its successful compilation log and all theorem axiom audits", {
    source: "proofs/EffectGrammar.lean", sha256: hash(proofPath), theorems: declarations.length,
    scope: "Explicit finite event calculus, not TypeScript or the entire proposed grammar",
});

const modelPath = resolve(experiments, "effect-equations.mjs");
const modelResults = json(resolve(experiments, "effect-equations-results.json"));
const modelText = JSON.stringify(modelResults);
assert.ok(modelText.includes(hash(modelPath)), "Model result does not identify current source");
const allPassed = [...modelText.matchAll(/"status":"passed"/g)].length;
assert.equal(allPassed, 15);
record("Equation-model results identify current source and fifteen passing cases", {
    source: "experiments/effect-equations.mjs", sha256: hash(modelPath), cases: allPassed,
    scope: "Supplied finite graph; source extraction and alias inference are not tested",
});

const documentNames = ["EFFECT-GRAMMAR.md", "THESIS.md", "PROOFS.md", "EXPERIMENTS.md"];
let linksChecked = 0;
const documentHashes = {};
for (const filename of documentNames) {
    const path = resolve(docs, filename);
    const text = read(path);
    documentHashes[filename] = hash(path);
    const stack = [];
    let roots = 0;
    let fence = null;
    for (const line of text.split("\n")) {
        const marker = line.match(/^\s*(`{3,})(.*)$/);
        if (marker) {
            if (fence === null) fence = marker[1].length;
            else if (marker[1].length === fence && marker[2].trim() === "") fence = null;
            continue;
        }
        if (fence !== null) continue;
        const tag = line.match(/^<(\/?)([a-z][a-z0-9-]*)(?:\s[^>]*)?>$/);
        if (!tag) continue;
        if (tag[1]) assert.equal(stack.pop(), tag[2], `${filename}: mismatched closing tag`);
        else {
            if (stack.length === 0) roots += 1;
            stack.push(tag[2]);
        }
    }
    assert.equal(fence, null, `${filename}: unclosed code fence`);
    assert.equal(stack.length, 0, `${filename}: unclosed XML tag`);
    assert.equal(roots, 1, `${filename}: expected one document root`);
    for (const match of text.matchAll(/\]\(([^)]+)\)/g)) {
        const href = match[1];
        if (/^https?:/.test(href)) continue;
        if (href.startsWith("#")) {
            assert.ok(text.includes(`id="${href.slice(1)}"`), `${filename}: missing anchor ${href}`);
        } else {
            const target = href.replace(/:\d+$/, "");
            const absolute = resolve(dirname(path), target);
            assert.ok(existsSync(absolute), `${filename}: missing target ${href}`);
            const line = href.match(/:(\d+)$/);
            if (line) assert.ok(Number(line[1]) <= read(absolute).split("\n").length, `${filename}: invalid line ${href}`);
        }
        linksChecked += 1;
    }
}
record("Linked evidence exists and edited Markdown has balanced single-root structure", { documents: documentHashes, linksChecked });

const audit = {
    objective: "Derive a coherent grammar for effectual functions inside the owned codebase; imported implementations are out of scope",
    recordedAt: new Date().toISOString(),
    scope: "Evidence-integrity audit. Specification coherence is reviewed separately; this script does not prove the grammar or re-run Lean/lint.",
    checks,
};
writeFileSync(resolve(docs, "EFFECT-AUDIT.json"), JSON.stringify(audit, null, 2) + "\n");
console.log(JSON.stringify({ checks: checks.length, localCases: 9, leanTheorems: 16, modelCases: 15, linksChecked }));
