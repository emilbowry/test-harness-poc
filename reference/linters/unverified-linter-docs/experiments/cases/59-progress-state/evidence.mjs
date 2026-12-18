import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { join, relative } from "node:path";
import { encodeWire, parseWire } from "../../pure-number-wire.mjs";
import { hash, baseline } from "./standalone.mjs";

const decode = wire => parseWire(JSON.stringify(wire));
export function independentAssertions(standalone, pipelines) {
    const records = [];
    const row = name => { const found = standalone.find(value => value.name === name); assert.ok(found); return found; };
    const state = name => decode(row(name).worldWire);
    const payloads = name => row(name).requests.map(decode).filter(value => value.operation[0] === "listener").map(value => value.operation[3]);
    function check(name, actual, expected) {
        assert.deepEqual(encodeWire(actual), encodeWire(expected), name);
        records.push({ name, expectedWire: encodeWire(expected), observedWire: encodeWire(actual) });
    }
    check("ordinary counters and timestamp", state("ordinary-shared-state")[0], [2, 5, 10, 11, 20, 1000, 3500, 500]);
    check("ordinary snapshot", payloads("ordinary-shared-state")[0], [2, "transferring", 5, 10, 11, 20, null, 4.4, 9 / 4.4, 3]);
    check("clock throw retains counters and old timestamp", state("clock-throws-after-counter-writes")[0], [2, 5, 10, 11, 20, 1000, 2000, 500]);
    check("listener throw retains timestamp", state("listener-throws-after-timestamp-write")[0], [2, 5, 10, 11, 20, 1000, 3500, 500]);
    check("distinct reporter location leaves completion timestamp", state("distinct-reporter-location")[0][6], 2000);
    check("distinct reporter location writes its own timestamp", state("distinct-reporter-location")[1][6], 3500);
    check("clock reentry is visible to outer snapshot", payloads("clock-reentry-same-location").map(value => [value[2], value[4]]), [[6, 14], [6, 14]]);
    check("listener reentry retains outer fresh payload", payloads("listener-reentry-same-location").map(value => [value[2], value[4]]), [[5, 11], [6, 14]]);
    check("listener reentry does not roll state back", state("listener-reentry-same-location")[0], [2, 6, 10, 14, 20, 1000, 4000, 500]);
    check("outer listener throw does not roll nested state back", state("listener-reentry-then-throw")[0], [2, 6, 10, 14, 20, 1000, 4000, 500]);
    check("outer clock throw retains nested timestamp", state("clock-reentry-then-throw")[0], [2, 6, 10, 14, 20, 1000, 3000, 500]);
    check("unforced below interval has no snapshot delivery", payloads("unforced-below-interval"), []);
    check("unforced at interval delivers", payloads("unforced-at-interval").length, 1);
    check("old timestamp retained across reentry decides outer due", payloads("clock-reentry-retains-old-due-time").length, 2);
    check("file size is read at invocation", state("file-size-read-after-factory")[0][3], 20);
    check("binary64 increment may not grow", state("binary64-no-integer-growth")[0][1], 2 ** 53);
    check("NaN remains a numeric payload", payloads("nan-propagation")[0][4], NaN);
    check("negative zero survives clock assignment", state("signed-zero-state-and-payload")[0][6], -0);
    const pipeline = name => { const found = pipelines.observations.find(value => value.name === name); assert.ok(found); return found; };
    check("pipeline start failure leaves state unchanged", decode(pipeline("pipeline-start-clock-throw").finalWorldWire), baseline());
    check("pipeline start failure precedes download and cleanup", pipeline("pipeline-start-clock-throw").events.filter(value => value[0] === "event").map(value => value[1]), ["constructed", "transfer", "clock:request"]);
    check("pipeline completion clock failure retains start timestamp", decode(pipeline("pipeline-complete-clock-throw").finalWorldWire)[0], [2, 5, 10, 11, 20, 1000, 2100, 500]);
    check("normal count is preserved until increment", decode(pipeline("pipeline-normal").flowsWire), [["prior", 2], ["retain", 2], ["gate", 2], ["complete", 2], ["select", 2], ["increment-input", 2], ["increment-output", 3], ["output", 3]]);
    check("fractional count uses actual Number addition", decode(pipeline("pipeline-count-fraction").resultWire), { status: "fulfilled", value: 1.1 });
    check("large count uses actual Number addition", decode(pipeline("pipeline-count-large").resultWire), { status: "fulfilled", value: 2 ** 53 });
    check("negative zero count increments to one", decode(pipeline("pipeline-count-negative-zero").resultWire), { status: "fulfilled", value: 1 });
    check("count mutant is rejected", pipelines.controls[0].verdict, "rejected");
    return records;
}

export function lintEvidence(commands) {
    const findings = commands.map(command => {
        if (command.command !== "lint") return null;
        const rows = command.stdout.split("\n").flatMap(line => {
            const match = /^(\S+\.tsx?):(\d+) (.+)$/.exec(line);
            return match ? [{ path: match[1], line: Number(match[2]), message: match[3] }] : [];
        });
        const groups = {};
        for (const row of rows) {
            const group = row.path.startsWith("src/progress/") ? "newPureProgress" : row.path.startsWith("src/scheduling/") ? "schedulerCopiedFrom57AndIntegrated" : row.path.startsWith("oracle/") ? "nestedNativeOracle" : row.path.startsWith("migration/") ? "nestedSourceMigrationOracle" : "thisExtractedOracle";
            (groups[group] ??= []).push(row);
        }
        return { directory: command.directory, exitCode: command.exitCode, totalRetainedFindings: rows.length, groups };
    }).filter(Boolean);
    return { findings, interpretation: "Official lint remains failing and is separate from check/build, Number source admission and source-migration admission. The parent lint walks nested oracle directories; diagnostics are partitioned by path, not summed as independent defects. The copied scheduler retains its inherited grammar/style conflicts; no claim that those conflicts are all inherently necessary. New pure progress has no remaining routine nested-call, nested-binary, inferred-binding, early-return or complexity diagnostic after staging. Remaining broad scalar/flow/literal diagnostics are retained rather than adding unproved narrow invariants or generic carriers." };
}

export function artifactHashes(root) {
    const files = directory => readdirSync(directory, { withFileTypes: true }).flatMap(entry => {
        if (["node_modules", ".git", ".direnv"].includes(entry.name)) return [];
        const path = join(directory, entry.name);
        return entry.isDirectory() ? files(path) : [path];
    });
    return Object.fromEntries(files(root).filter(path => /\.(?:mjs|ts|js|json|pkl)$/.test(path)).map(path => [relative(root, path), hash(readFileSync(path))]));
}

export function schedulerLineage(root) {
    const before = join(root, "../57-promise-scheduling/src/scheduling/scheduling.ts");
    const after = join(root, "src/scheduling/scheduling.ts");
    const text = path => readFileSync(path, "utf8");
    const definitions = source => new Map(source.split(/(?=^const )/m).filter(value => value.startsWith("const ")).map(value => [value.slice(6, value.indexOf(":")), value.split(/\nexport /)[0].trim()]));
    const original = definitions(text(before));
    const current = definitions(text(after));
    const declarations = [...current].map(([name, body]) => ({ name, previousSha256: original.has(name) ? hash(original.get(name)) : null, currentSha256: hash(body), disposition: !original.has(name) ? "new" : original.get(name) === body ? "verbatim" : "adapted" }));
    return { before, beforeSha256: hash(text(before)), after, afterSha256: hash(text(after)), method: "Top-level const declaration slices (actual retained text, split at column-zero const); source history evidence, not a semantic equivalence test.", declarations, changes: ["Thread immutable progress/file location store and real numeric count through the existing control graph.", "Replace transfer-start and completion tokens with beginReport/beginComplete and explicit request continuations; no scheduler job executes while synchronous source stage is suspended.", "Preserve Promise settlement/subscription/adoption/all/finally control and FIFO jobs; actual source stage throws settle the appropriate target Promise.", "Project this closed chain's count payload to one live Number register. Prior/retained/gate/completion/selector preserve it; increment changes it after the old count's last declared consumer. Retain all numeric producer/consumer observations."] };
}
