import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { existsSync, readFileSync, readdirSync, writeFileSync, mkdirSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join, relative, resolve } from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath, pathToFileURL } from "node:url";

// Research admission checker, not a new production lint rule. It never runs
// source code while admitting/translating it. All executable source functions,
// including unused definitions, are checked in the supplied owned src tree.
const here = dirname(fileURLToPath(import.meta.url));
const binary = process.env.PATH.split(":").map(path => join(path, "linter-ts")).find(existsSync);
assert.ok(binary?.startsWith("/nix/store/"), "Enter the experiments Nix shell");
const compilerPath = resolve(dirname(binary), "../lib/node_modules/linter-ts/node_modules/typescript/lib/typescript.js");
const ts = createRequire(import.meta.url)(compilerPath);
const hash = value => createHash("sha256").update(value).digest("hex");
const walkFiles = directory => readdirSync(directory, { withFileTypes: true }).flatMap(item => {
    const path = join(directory, item.name);
    return item.isDirectory() ? walkFiles(path) : [path];
});
const scalar = value => ({ category: "scalar", value });
const symbolic = Object.freeze({ category: "scalar", symbolic: true });
const problem = (code, node, detail) => {
    const error = new Error(detail);
    error.code = code;
    error.node = node;
    throw error;
};

export function inspectProject(directory) {
    const root = resolve(directory);
    const inventory = walkFiles(join(root, "src")).sort();
    const files = inventory.filter(file => file.endsWith(".ts"));
    const owned = new Set(files);
    // The official check/build commands supply compilation evidence. The
    // compiler API here supplies parsing, binding and type/provenance queries;
    // it is not used as a replacement typecheck entry point.
    const program = ts.createProgram(files, {
        target: ts.ScriptTarget.ESNext, module: ts.ModuleKind.NodeNext,
        moduleResolution: ts.ModuleResolutionKind.NodeNext, strict: true,
        noUncheckedIndexedAccess: true, allowImportingTsExtensions: true, noEmit: true,
    });
    const checker = program.getTypeChecker();
    const sources = program.getSourceFiles().filter(file => owned.has(file.fileName));
    const definitions = new Map();
    const issues = inventory.filter(file => /\.(tsx|mts|cts|js|jsx|mjs|cjs)$/.test(file)).map(file => ({
        code: "UNSUPPORTED_SOURCE_FILE", owner: "module", file: relative(root, file), line: null, column: null,
        detail: "The owned source tree contains an implementation suffix this research checker does not parse; whole-tree admission is refused",
    }));
    for (const source of sources) for (const diagnostic of source.parseDiagnostics) {
        const at = source.getLineAndCharacterOfPosition(diagnostic.start ?? 0);
        issues.push({ code: "SYNTAX_ERROR", owner: "module", file: relative(root, source.fileName),
            line: at.line + 1, column: at.character + 1,
            detail: ts.flattenDiagnosticMessageText(diagnostic.messageText, "\n") });
    }
    for (const source of sources) {
        const scanner = ts.createScanner(ts.ScriptTarget.ESNext, false, ts.LanguageVariant.Standard, source.text);
        for (let token = scanner.scan(); token !== ts.SyntaxKind.EndOfFileToken; token = scanner.scan()) {
            if ([ts.SyntaxKind.SingleLineCommentTrivia, ts.SyntaxKind.MultiLineCommentTrivia].includes(token) && /@ts-(ignore|expect-error|nocheck)\b/.test(scanner.getTokenText())) {
                const at = source.getLineAndCharacterOfPosition(scanner.getTokenPos());
                issues.push({ code: "COMPILER_SUPPRESSION", owner: "module", file: relative(root, source.fileName),
                    line: at.line + 1, column: at.character + 1,
                    detail: "Compiler diagnostic suppressions cannot establish this bridge's source type-correctness precondition" });
            }
        }
    }
    const functionResults = [];
    const moduleCache = new Map();
    const active = new Set();
    const symbolAt = node => {
        const symbol = checker.getSymbolAtLocation(node);
        return symbol && (symbol.flags & ts.SymbolFlags.Alias) ? checker.getAliasedSymbol(symbol) : symbol;
    };
    const record = (error, owner = "module") => {
        const source = error.node?.getSourceFile();
        const location = source && source.getLineAndCharacterOfPosition(error.node.getStart());
        issues.push({ code: error.code ?? "CHECKER_ERROR", owner, detail: error.message,
            file: source ? relative(root, source.fileName) : null,
            line: location ? location.line + 1 : null, column: location ? location.character + 1 : null });
    };
    const attempt = (action, owner) => {
        try { return { ok: true, value: action() }; }
        catch (error) { record(error, owner); return { ok: false }; }
    };
    function scalarKinds(type, node, seen = new Set()) {
        if (!type || seen.has(type)) problem("NON_SCALAR_INPUT", node, "Only primitive scalar inputs are admitted");
        const next = new Set(seen).add(type);
        if (type.flags & ts.TypeFlags.TypeParameter) return scalarKinds(checker.getBaseConstraintOfType(type), node, next);
        if (type.isUnion()) return type.types.flatMap(part => scalarKinds(part, node, next));
        if (type.flags & ts.TypeFlags.StringLiteral) return [{ kind: "string", exact: true, value: type.value }];
        if (type.flags & ts.TypeFlags.NumberLiteral) return [{ kind: "number", exact: true, value: type.value }];
        if (type.flags & ts.TypeFlags.BooleanLiteral) return [{ kind: "boolean", exact: true, value: type.intrinsicName === "true" }];
        if (type.flags & ts.TypeFlags.String) return [{ kind: "string", exact: false }];
        if (type.flags & ts.TypeFlags.Number) return [{ kind: "number", exact: false }];
        if (type.flags & ts.TypeFlags.Boolean) return [{ kind: "boolean", exact: false }];
        if (type.flags & ts.TypeFlags.Null) return [{ kind: "null", exact: true, value: null }];
        problem("NON_SCALAR_INPUT", node, "Functions, objects, unknown, any, promises and mutable handles are excluded from inputs");
    }
    function tupleSlots(definition) {
        const arrow = definition.initializer;
        if (arrow.parameters.length !== 1 || !arrow.parameters[0].dotDotDotToken || !ts.isIdentifier(arrow.parameters[0].name)) {
            problem("PARAMETER_GRAMMAR", arrow, "A builder/helper takes one fixed rest tuple of primitive scalar inputs");
        }
        const parameter = arrow.parameters[0];
        if (parameter.initializer) problem("PARAMETER_GRAMMAR", parameter, "Default parameters are not admitted");
        const type = checker.getTypeAtLocation(parameter);
        if (!checker.isTupleType(type)) problem("PARAMETER_GRAMMAR", parameter, "Rest inputs must resolve to a fixed tuple");
        if (type.target.elementFlags.some(flag => flag !== ts.ElementFlags.Required)) {
            problem("PARAMETER_GRAMMAR", parameter, "Optional and variadic tuple slots are not admitted");
        }
        return checker.getTypeArguments(type).map(slot => scalarKinds(slot, parameter));
    }
    function data(value, node) {
        if (value.category === "function") problem("HOST_CALLABLE_PAYLOAD", node, "Callable values cannot occur in data descriptors; use first-order operation/continuation syntax");
        if (value.category === "rest") problem("REST_ESCAPE", node, "The mutable rest array cannot escape; project its scalar slots");
        return value;
    }
    function moduleValue(symbol, node) {
        if (moduleCache.has(symbol)) return moduleCache.get(symbol);
        const definition = definitions.get(symbol);
        if (!definition) problem("UNOWNED_SYMBOL", node, "This value is not an owned, source-checked const binding");
        if (ts.isArrowFunction(definition.initializer)) return { category: "function", symbol };
        if (active.has(symbol)) problem("CYCLIC_VALUE", node, "Recursive or cyclic construction is outside this terminating slice");
        active.add(symbol);
        try {
            const value = expression(definition.initializer, new Map(), false);
            moduleCache.set(symbol, data(value, definition));
            return value;
        } finally { active.delete(symbol); }
    }
    function expression(node, environment, inFunction) {
        if (ts.isParenthesizedExpression(node)) return expression(node.expression, environment, inFunction);
        if (ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node)) return scalar(node.text);
        if (ts.isNumericLiteral(node)) {
            const value = Number(node.text);
            if (!Number.isSafeInteger(value)) problem("NUMBER_REPRESENTATION", node, "Numeric literals must be safe integers; no TS number arithmetic is translated");
            return scalar(value);
        }
        if (node.kind === ts.SyntaxKind.TrueKeyword) return scalar(true);
        if (node.kind === ts.SyntaxKind.FalseKeyword) return scalar(false);
        if (node.kind === ts.SyntaxKind.NullKeyword) return scalar(null);
        if (ts.isIdentifier(node)) {
            if (!inFunction) problem("TOP_LEVEL_REFERENCE", node, "Module initializers must be ground inert data; runtime references and forward initialization dependencies are excluded");
            const symbol = symbolAt(node);
            if (environment.has(symbol)) return environment.get(symbol);
            const value = moduleValue(symbol, node);
            if (inFunction && !["scalar", "function"].includes(value.category)) {
                problem("AMBIENT_MUTABLE_DATA", node, "Module arrays/objects cannot be captured or returned as pure data");
            }
            return value;
        }
        if (ts.isArrayLiteralExpression(node)) return { category: "array", items: node.elements.map(item => data(expression(item, environment, inFunction), item)) };
        if (ts.isObjectLiteralExpression(node)) {
            const entries = [];
            for (const property of node.properties) {
                if (!ts.isPropertyAssignment(property) || !(ts.isIdentifier(property.name) || ts.isStringLiteral(property.name))) {
                    problem("OBJECT_MEMBER_GRAMMAR", property, "Only explicit ordinary data properties are admitted; no getters, methods, shorthand, spread or computed keys");
                }
                const key = property.name.text;
                if (["__proto__", "constructor", "prototype"].includes(key) || entries.some(([prior]) => prior === key)) {
                    problem("OBJECT_KEY_GRAMMAR", property, "Prototype-sensitive or duplicate keys are not admitted");
                }
                entries.push([key, data(expression(property.initializer, environment, inFunction), property)]);
            }
            return { category: "record", entries };
        }
        if (ts.isElementAccessExpression(node)) {
            if (!ts.isIdentifier(node.expression) || !ts.isNumericLiteral(node.argumentExpression)) {
                problem("ACCESS_GRAMMAR", node, "Only literal-index projection of the current fixed rest tuple is admitted");
            }
            const value = environment.get(symbolAt(node.expression));
            const index = Number(node.argumentExpression.text);
            if (value?.category !== "rest" || !Number.isSafeInteger(index) || index < 0 || index >= value.items.length) {
                problem("ACCESS_GRAMMAR", node, "Access is not an in-range projection of an owned rest tuple");
            }
            return value.items[index];
        }
        if (ts.isCallExpression(node)) {
            if (!inFunction) problem("TOP_LEVEL_CALL", node, "Module initializer calls are excluded, including calls that hide a temporal-dead-zone read");
            if (!ts.isIdentifier(node.expression)) problem("UNKNOWN_CALL", node, "Calls require a directly resolved owned helper; property/dynamic calls are rejected");
            const symbol = symbolAt(node.expression);
            const definition = definitions.get(symbol);
            if (!definition || !ts.isArrowFunction(definition.initializer)) problem("UNKNOWN_CALL", node, "Callee is not an owned source-checked helper");
            const arguments_ = node.arguments.map(argument => data(expression(argument, environment, inFunction), argument));
            if (arguments_.some(value => value.category !== "scalar")) problem("NON_SCALAR_INPUT", node, "Helpers only receive primitive scalar values");
            return invoke(definition, arguments_);
        }
        if (ts.isArrowFunction(node) || ts.isFunctionExpression(node)) problem("HOST_CALLABLE_PAYLOAD", node, "Host functions cannot be embedded in data");
        if (ts.isAsExpression(node) || ts.isTypeAssertionExpression(node) || ts.isNonNullExpression(node) || ts.isSatisfiesExpression(node)) {
            problem("UNCHECKED_ASSERTION", node, "Assertions and unchecked annotation shortcuts are outside the admitted construction grammar");
        }
        if (ts.isNewExpression(node)) problem("HOST_ALLOCATION", node, "Native promises, classes and host object construction are not data syntax");
        if (ts.isBinaryExpression(node) && node.operatorToken.kind >= ts.SyntaxKind.FirstAssignment && node.operatorToken.kind <= ts.SyntaxKind.LastAssignment) {
            problem("CONSTRUCTION_MUTATION", node, "Construction cannot assign to an existing location");
        }
        problem("UNSUPPORTED_EXPRESSION", node, `Expression ${ts.SyntaxKind[node.kind]} is outside the checked subset; rejection is not a semantic impurity claim`);
    }
    function invoke(definition, arguments_) {
        const symbol = symbolAt(definition.name);
        const slots = tupleSlots(definition);
        if (arguments_.length !== slots.length) problem("CALL_ARITY", definition, "Helper arity must match its fixed tuple");
        arguments_.forEach((value, index) => {
            const kind = value.value === null ? "null" : typeof value.value;
            const accepted = slots[index].some(domain => domain.kind === kind && (!domain.exact || Object.is(domain.value, value.value)));
            if (value.category !== "scalar" || (!value.symbolic && !accepted)) {
                problem("INPUT_TYPE", definition, "Concrete extraction arguments must match parameter literal/union domains, including generic constraints");
            }
            if (!value.symbolic && kind === "number" && !Number.isSafeInteger(value.value)) problem("NUMBER_REPRESENTATION", definition, "Numeric inputs must be safe integers");
        });
        if (active.has(symbol)) problem("RECURSIVE_CALL", definition, "Recursive helper calls are outside this terminating subset");
        active.add(symbol);
        try {
            const arrow = definition.initializer;
            if (arrow.modifiers?.some(modifier => modifier.kind === ts.SyntaxKind.AsyncKeyword)) problem("NATIVE_ASYNC", arrow, "Native async evaluation is not a pure data builder");
            const environment = new Map([[symbolAt(arrow.parameters[0].name), { category: "rest", items: arguments_ }]]);
            if (!ts.isBlock(arrow.body)) return data(expression(arrow.body, environment, true), arrow.body);
            const statements = arrow.body.statements;
            if (!statements.length || !ts.isReturnStatement(statements.at(-1))) problem("BODY_GRAMMAR", arrow.body, "A body is const bindings followed by exactly one final return");
            for (const statement of statements.slice(0, -1)) {
                if (ts.isExpressionStatement(statement) && ts.isBinaryExpression(statement.expression) &&
                    statement.expression.operatorToken.kind >= ts.SyntaxKind.FirstAssignment && statement.expression.operatorToken.kind <= ts.SyntaxKind.LastAssignment) {
                    problem("CONSTRUCTION_MUTATION", statement, "Construction writes are forbidden regardless of the declared result type");
                }
                if (!ts.isVariableStatement(statement) || (statement.declarationList.flags & ts.NodeFlags.BlockScoped) !== ts.NodeFlags.Const) {
                    problem("BODY_GRAMMAR", statement, "Only immutable local const construction precedes the final return");
                }
                for (const declaration of statement.declarationList.declarations) {
                    if (!ts.isIdentifier(declaration.name) || !declaration.initializer) problem("BINDING_GRAMMAR", declaration, "Bindings require a name and checked initializer");
                    environment.set(symbolAt(declaration.name), data(expression(declaration.initializer, environment, true), declaration));
                }
            }
            const final = statements.at(-1);
            if (!final.expression) problem("BODY_GRAMMAR", final, "Return must carry explicit data");
            return data(expression(final.expression, environment, true), final);
        } finally { active.delete(symbol); }
    }
    for (const source of sources) for (const statement of source.statements) {
        attempt(() => {
            if (ts.isImportDeclaration(statement)) {
                const clause = statement.importClause;
                const typeOnly = clause?.isTypeOnly;
                if (typeOnly) return;
                if (!clause) problem("SIDE_EFFECT_IMPORT", statement, "Side-effect imports are not admitted");
                const module = checker.getSymbolAtLocation(statement.moduleSpecifier);
                if (!module?.declarations?.some(declaration => owned.has(declaration.getSourceFile().fileName) && !declaration.getSourceFile().isDeclarationFile)) problem("EXTERNAL_VALUE_IMPORT", statement, "Value imports must resolve to executable owned source, not an external or declaration-only contract");
                return;
            }
            if (ts.isExportDeclaration(statement)) {
                if (statement.moduleSpecifier && !statement.isTypeOnly) problem("VALUE_REEXPORT", statement, "Value reexports can evaluate another module and are outside the admitted grammar; use an explicit checked local import");
                return;
            }
            if (ts.isTypeAliasDeclaration(statement) || ts.isInterfaceDeclaration(statement)) return;
            if (!ts.isVariableStatement(statement) || (statement.declarationList.flags & ts.NodeFlags.BlockScoped) !== ts.NodeFlags.Const) problem("TOP_LEVEL_GRAMMAR", statement, "Only owned const definitions, type declarations and explicit imports/exports are admitted; using/await-using are not const");
            if (source.isDeclarationFile || statement.modifiers?.some(modifier => modifier.kind === ts.SyntaxKind.DeclareKeyword)) problem("AMBIENT_RUNTIME_BINDING", statement, "Ambient/declare bindings have no executable initializer and cannot supply runtime values");
            for (const declaration of statement.declarationList.declarations) {
                if (!ts.isIdentifier(declaration.name) || !declaration.initializer) problem("BINDING_GRAMMAR", declaration, "Top-level const requires a named initializer");
                definitions.set(symbolAt(declaration.name), declaration);
            }
        }, "module");
    }
    for (const [symbol, definition] of definitions) {
        if (ts.isArrowFunction(definition.initializer)) {
            const result = attempt(() => invoke(definition, tupleSlots(definition).map(() => symbolic)), definition.name.text);
            functionResults.push({ name: definition.name.text, file: relative(root, definition.getSourceFile().fileName), accepted: result.ok });
        } else attempt(() => moduleValue(symbol, definition), definition.name.text);
    }
    function jsonData(value) {
        if (value.category === "scalar") {
            assert.ok(!value.symbolic, "Uninstantiated source argument");
            return value.value;
        }
        if (value.category === "array") return value.items.map(jsonData);
        if (value.category === "record") return Object.fromEntries(value.entries.map(([key, item]) => [key, jsonData(item)]));
        throw new Error("Non-data escaped admission");
    }
    const result = { accepted: issues.length === 0, issues, functions: functionResults,
        sourceHashes: inventory.map(file => ({ file: relative(root, file), sha256: hash(readFileSync(file)) })) };
    return { result, extract(file, name, arguments_) {
        assert.ok(result.accepted, "Extraction requires whole-owned-tree admission");
        const source = program.getSourceFile(resolve(root, file));
        const definition = [...definitions.values()].find(item => item.getSourceFile() === source && item.name.text === name);
        assert.ok(definition && ts.isArrowFunction(definition.initializer), "Owned entry definition required");
        return jsonData(invoke(definition, arguments_.map(scalar)));
    } };
}

async function main() {
    const model = await import("./pure-programs.mjs");
    const selections = [
        { name: "accepted-text-plan", directory: join(here, "pure-ts-fixtures/accepted-text-plan"), accepted: true, extract: "text" },
        { name: "accepted-tuple", directory: join(here, "pure-ts-fixtures/accepted-tuple"), accepted: true },
        { name: "accepted-state-plan", directory: join(here, "pure-ts-fixtures/accepted-state-plan"), accepted: true, extract: "state" },
        { name: "accepted-literal-domain", directory: join(here, "pure-ts-fixtures/accepted-literal-domain"), accepted: true, domain: true },
        { name: "40-program-builder-write", directory: join(here, "cases/40-program-builder-write"), accepted: false, code: "CONSTRUCTION_MUTATION" },
        { name: "44-program-executable-callback", directory: join(here, "cases/44-program-executable-callback"), accepted: false, code: "HOST_CALLABLE_PAYLOAD" },
        ...[
            ["negative-value-reexport", "VALUE_REEXPORT"],
            ["negative-empty-import", "EXTERNAL_VALUE_IMPORT"],
            ["negative-inline-type-import", "EXTERNAL_VALUE_IMPORT"],
            ["negative-owned-tsx", "UNSUPPORTED_SOURCE_FILE"],
            ["negative-tdz-call", "TOP_LEVEL_CALL"],
            ["negative-ambient", "AMBIENT_RUNTIME_BINDING"],
            ["negative-property-call", "UNKNOWN_CALL"],
            ["negative-arithmetic", "UNSUPPORTED_EXPRESSION"],
            ["negative-assertion", "UNCHECKED_ASSERTION"],
            ["negative-async", "NATIVE_ASYNC"],
            ["negative-recursion", "RECURSIVE_CALL"],
            ["negative-template-domain", "NON_SCALAR_INPUT"],
            ["negative-await-using", "TOP_LEVEL_GRAMMAR"],
            ["negative-suppression", "COMPILER_SUPPRESSION"],
        ].map(([name, code]) => ({ name, code, directory: join(here, "pure-ts-fixtures", name), accepted: false })),
        { name: "negative-parse", directory: join(here, "pure-ts-fixtures/negative-parse"), accepted: false, code: "SYNTAX_ERROR", compiles: false },
    ];
    const cases = [];
    for (const test of selections) {
        const compilation = ["check", "build"].map(command => {
            const run = spawnSync(command, [], { cwd: test.directory, encoding: "utf8", maxBuffer: 10 * 1024 * 1024 });
            if (test.compiles === false) assert.notEqual(run.status, 0, `${test.name} malformed syntax unexpectedly compiled`);
            else assert.equal(run.status, 0, `${test.name} ${command} failed: ${run.stdout}\n${run.stderr}`);
            return { command, exitCode: run.status, stdout: run.stdout, stderr: run.stderr };
        });
        const checked = inspectProject(test.directory);
        assert.equal(checked.result.accepted, test.accepted, test.name);
        if (test.code) assert.ok(checked.result.issues.some(issue => issue.code === test.code), `${test.name} needs ${test.code}`);
        const observation = { name: test.name, directory: relative(here, test.directory), compilation, ...checked.result };
        if (test.accepted) {
            const lint = spawnSync("lint", [], { cwd: test.directory, encoding: "utf8", maxBuffer: 10 * 1024 * 1024 });
            observation.currentProductionLint = { command: "lint", exitCode: lint.status, signal: lint.signal, stdout: lint.stdout, stderr: lint.stderr };
        }
        if (test.extract) {
            const input = test.extract === "state" ? "7" : "hello";
            const expected = test.extract === "state" ? { tag: "Int", value: "7" } : { tag: "Text", value: "hello" };
            const plan = checked.extract("src/probe/probe.ts", "build", [input]);
            const compiled = await import(pathToFileURL(join(test.directory, "dist/probe/probe.js")).href);
            const runtime = compiled.build(input);
            assert.equal(JSON.stringify(plan), JSON.stringify(runtime), "AST extraction must agree with built TypeScript at the JSON data boundary");
            const planSource = JSON.stringify(plan);
            const contract = JSON.stringify({ allowed: test.extract === "state" ? ["counter.write", "counter.read"] : [], result: expected.tag, inputs: {} });
            const admitted = model.admit(planSource, contract);
            const normalized = model.normalize(planSource, contract, JSON.stringify({ counter: { tag: "Int", value: "0" } }));
            assert.deepEqual(normalized.result, expected);
            assert.deepEqual(normalized.externalTrace, []);
            if (test.extract === "state") assert.deepEqual(normalized.finalState.counter, expected);
            observation.pipeline = { extracted: plan, builtRuntime: runtime, admitted: admitted.plan, normalized };
        }
        if (test.domain) {
            const extract = (name, value) => checked.extract("src/probe/probe.ts", name, [value]);
            assert.deepEqual(extract("build", "read"), ["pure", "read"]);
            assert.deepEqual(extract("build", "write"), ["pure", "write"]);
            assert.throws(() => extract("build", "erase"), error => error.code === "INPUT_TYPE");
            assert.deepEqual(extract("onlyRead", "read"), ["pure", "read"]);
            assert.throws(() => extract("onlyRead", "write"), error => error.code === "INPUT_TYPE");
            observation.literalDomainChecks = { genericAllowed: ["read", "write"], genericRejected: "erase", literalAllowed: "read", literalRejected: "write" };
        }
        cases.push(observation);
    }
    const output = { schemaVersion: 1, source: "pure-ts-checker.mjs", sourceSha256: hash(readFileSync(fileURLToPath(import.meta.url))),
        modelSourceSha256: hash(readFileSync(join(here, "pure-programs.mjs"))), compilerVersion: ts.version, compilerPath,
        nodeVersion: process.version, command: "nix develop path:. --command node pure-ts-checker.mjs",
        scope: "AST/binder-based admission and concrete extraction of a finite pure TypeScript data-builder subset; a research checker, not installed production lint.",
        supported: ["All owned const-arrow functions checked, including unused functions", "One fixed rest tuple of primitive scalars; literal slot access", "Scalar literals and identity helpers with source-resolved owned callee symbols", "Fresh arrays and ordinary explicit data objects", "Exact const binding kind followed by one final return; using/await-using excluded", "Module data initializers are ground literals/arrays/records without calls or runtime references", "Local executable-source imports and outer import-type declarations; value reexports are excluded", "Owned implementation suffixes other than .ts and compiler suppression comments fail closed", "No TypeScript arithmetic is translated to mathematical Int arithmetic"],
        limits: ["No arbitrary TypeScript purity theorem", "Recursive calls, callback inputs/payloads, classes, getters, dynamic/property calls, assertions, mutation and native async/promises fail closed", "No heap alias/private-state optimization: structured inputs and ambient structured captures are rejected", "Checking assumes the official check command passed and source/import files remain unchanged until extraction/build", "Runtime parity is equality of JSON data observations for the concrete admitted entry, not JavaScript reference identity or contextual equivalence; inert local sharing is erased by serialization", "Primitive input domains preserve literals/unions and generic constraints; template-literal, string-mapping, intersection and other refinements are rejected rather than widened", "The Nix bundled TypeScript5 compiler API supplies AST/symbol queries while the official platform check/build compiler remains the compilation gate; no cross-version compiler equivalence is proved", "TypeScript compiler API, source traversal, this extractor and the fixed JSON model remain trusted implementations", "No hostile same-process global/prototype tampering or resource-exhaustion model"],
        passed: cases.length, failed: 0, cases };
    writeFileSync(join(here, "pure-ts-checker-results.json"), JSON.stringify(output, null, 2) + "\n");
    console.log(JSON.stringify({ passed: output.passed, failed: 0, sources: cases.map(item => ({ name: item.name, admitted: item.accepted })) }));
}
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) await main();
