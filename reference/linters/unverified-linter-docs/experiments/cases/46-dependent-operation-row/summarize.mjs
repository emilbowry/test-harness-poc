import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { readFileSync, readdirSync, writeFileSync, existsSync } from "node:fs";
import { dirname, resolve, relative } from "node:path";
import { fileURLToPath } from "node:url";

const fixtureRoot = dirname(fileURLToPath(import.meta.url));
const experimentsRoot = resolve(fixtureRoot, "../..");
const resultsRoot = resolve(experimentsRoot, "results/46-dependent-operation-row");
const initial = JSON.parse(readFileSync(resolve(resultsRoot, "report.json"), "utf8"));
const compiler = "/nix/store/x32xharq6w20ln6jzmpwf7gqh8vxwbx7-typescript-go-0-unstable-2026-06-07/bin/tsgo";
const typeRoots = "/nix/store/4mngc09nm3rja12mj2ib7ilrbq1ssi1n-ts-types-node";
const hash = value => createHash("sha256").update(value).digest("hex");
const text = path => readFileSync(path, "utf8");
const snapshots = {};
const reference = path => ({
    path: relative(experimentsRoot, path),
    sha256: hash(readFileSync(path)),
});
const snapshot = path => {
    const content = text(path);
    const sha256 = hash(content);
    snapshots[sha256] ??= content;
    return { path: relative(experimentsRoot, path), sha256 };
};
const metadataCommand = (name, args) => {
    const result = spawnSync(compiler, args, { cwd: fixtureRoot, encoding: "utf8" });
    writeFileSync(resolve(resultsRoot, `${name}.stdout.txt`), result.stdout ?? "");
    writeFileSync(resolve(resultsRoot, `${name}.stderr.txt`), result.stderr ?? "");
    if (result.status !== 0) throw new Error(`${name}: ${result.stderr}`);
    return {
        executable: compiler, arguments: args, status: result.status,
        stdout: result.stdout.trim(), stderr: result.stderr.trim(),
    };
};
const version = metadataCommand("compiler-version", ["--version"]);
const showConfig = metadataCommand("compiler-show-config", [
    "--showConfig", "-p", "tsconfig.json", "--typeRoots", typeRoots,
]);
const showBuildConfig = metadataCommand("compiler-show-build-config", [
    "--showConfig", "-p", "tsconfig.build.json", "--typeRoots", typeRoots,
]);
const outcomes = readdirSync(resultsRoot).sort().flatMap(name => {
    const resultRoot = resolve(resultsRoot, name);
    const statusPath = resolve(resultRoot, "status.json");
    if (!existsSync(statusPath)) return [];
    const status = JSON.parse(text(statusPath));
    const projectRoot = status.commands[0].cwd;
    const sources = status.sourceFiles.map(source => {
        const current = snapshot(resolve(projectRoot, source.path));
        if (current.sha256 !== source.sha256) throw new Error(`Source changed since measurement: ${current.path}`);
        return current;
    });
    const commands = status.commands.map(command => {
        const stdout = snapshot(resolve(resultRoot, `${command.command}.stdout.txt`));
        const stderr = snapshot(resolve(resultRoot, `${command.command}.stderr.txt`));
        const crashed = command.command === "lint"
            && snapshots[stderr.sha256].includes("TypeError: Cannot read properties of undefined (reading 'forEachChild')");
        return {
            command: command.command, exit: command.status,
            classification: crashed ? "tool-crash" : command.status === 0 ? "accepted" : "diagnostic-rejection",
            stdoutSha256: stdout.sha256, stderrSha256: stderr.sha256,
        };
    });
    return [{
        name, projectRoot: relative(experimentsRoot, projectRoot),
        rawOutputDirectory: relative(experimentsRoot, resultRoot),
        measuredAt: status.commands[0].started,
        historicalExpectation: {
            checkExit: status.expectedCheckExit,
            met: status.expectationMet,
            description: status.description,
            note: "An original expectation is preserved as experiment history, not a claim about the observed outcome.",
        },
        sources, commands, rawStatus: reference(statusPath),
    }];
});
const report = {
    title: "Case 46: operation/input/reply/continuation correlation under the pinned compiler",
    generatedAt: new Date().toISOString(),
    pathsRelativeTo: experimentsRoot,
    scope: "Concrete TypeScript candidate encodings; no production linter changes, no host read/write execution, no claim of source-lint compliance.",
    compiler: {
        path: compiler,
        binarySha256: hash(readFileSync(compiler)),
        version,
        generatedConfig: snapshot(resolve(fixtureRoot, "tsconfig.json")),
        generatedBuildConfig: snapshot(resolve(fixtureRoot, "tsconfig.build.json")),
        resolvedCheckConfig: JSON.parse(showConfig.stdout),
        resolvedBuildConfig: JSON.parse(showBuildConfig.stdout),
        metadataCommands: [showConfig, showBuildConfig],
        strictFunctionTypes: {
            explicitOverride: null,
            strict: true,
            interpretation: "strictFunctionTypes is enabled by strict, with no per-flag override in generated or resolved configuration. The monomorphic callback control rejects the incompatible parameter types.",
        },
        checkerEntrypoint: "Official check uses tsgo -p tsconfig.json --typeRoots NODE_TYPE_ROOTS; build uses tsgo -p tsconfig.build.json with the same type roots. Metadata-only --version and --showConfig queries do not replace these entrypoints.",
    },
    runtimeIdentity: initial.runtimeIdentity,
    reproduction: {
        cwd: fixtureRoot,
        allVariants: `nix develop path:${experimentsRoot} --command node run.mjs`,
        summarize: `nix develop path:${experimentsRoot} --command node summarize.mjs`,
        runner: reference(resolve(fixtureRoot, "run.mjs")),
        summaryRunner: reference(resolve(fixtureRoot, "summarize.mjs")),
    },
    observations: [
        "Baseline distributed request/reply constructors pass official check and build. Wrong operation/input and operation/reply pairs fail TS2322. A raw union-instantiated case admits mixed input, but cannot be assigned to the distributed request union.",
        "Without a variance annotation, TResume<write,A> is accepted where the read branch expects TResume<read,A>. The same write continuation rejects a direct bit argument, and a monomorphic read-arrow target rejects assignment of that continuation.",
        "A nonrecursive scalar-return TFlatResume alias reproduces the mismatched generic-alias acceptance. Recursion is therefore unnecessary for this observed comparison difference.",
        "The used-write-reply variant actually reads its structured write receipt. Its mismatched read request still passes check/build; calling the selected continuation with a read bit returns [done,undefined], outside declared TProgram<TBit>. The additional used-write-reply-typed-call variant places that invocation and a TProgram<TBit> result annotation inside the checked TypeScript source; it also passes check/build and exports the same undefined-valued result. Its Node script only observes the exported result. Both witnesses use only pure tuple operations.",
        "Both explicit in K and in out K annotations are accepted declarations, preserve the baseline positive cases, and reject the mismatched continuation with TS2322. This establishes their effect on this encoding under this compiler; it is not a proof of all encodings or semantic purity.",
        "A bounded first-order comparison stores a selected continuation code plus environment in each operation row. Its positive data requests pass check/build, and the mismatched write code/environment in a read request fails TS2322. This fixture does not implement or certify the code registry or interpreter.",
        "Every recorded full lint invocation exits 1 with the preserved constructive-elimination/refine forEachChild TypeError. This is a tool crash, not ordinary rule rejection and not a completed lint pass.",
    ],
    cause: {
        known: "The admitted mismatch depends on whether the generic callback alias is compared without an explicit variance annotation: monomorphic expansion and either measured annotation reject it. The same issue occurs with a nonrecursive return type.",
        unknown: "The compiler-internal reason for the unannotated alias comparison has not been established. No claim is made about other compiler versions or about TypeScript as a whole.",
    },
    limits: [
        "Compiler type compatibility does not certify implementation purity, immutability, totality, or the meaning of an operation name.",
        "The operation family needs a truthful finite case-analysis production in the proposed grammar; current full lint cannot be assessed past its crash.",
        "No assertions, any, unknown, expected-error comments, fake inference wrappers, dummy dependency carriers, or dummy type parameters were added to make these fixtures pass.",
        "The first-order comparison permits one chosen continuation code per operation only; it is a correlation control, not a complete continuation representation.",
        "Initial failed expectations remain in raw reports. The observed exit codes and diagnostics in this report take precedence over historical descriptions.",
    ],
    outcomes,
    sourceAndOutputSnapshotsBySha256: snapshots,
};
const reportPath = resolve(experimentsRoot, "operation-family-results.json");
writeFileSync(reportPath, JSON.stringify(report, null, 2) + "\n");
console.log(JSON.stringify({ reportPath, variants: outcomes.length, snapshots: Object.keys(snapshots).length }));
