import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync, readdirSync, existsSync, mkdirSync, writeFileSync, rmSync, lstatSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { spawnSync } from "node:child_process";
import { inspectAdtProject, verifyBuiltImports } from "./pure-adt-checker.mjs";

// Verification scaffolding only. Applications keep their generic source.
// Each certificate closes one explicit substitution using an ordinary typed
// forwarding entry, then reuses the frozen source checker and JSON interpreter.
const here = dirname(fileURLToPath(import.meta.url));
const rootOfCertificates = join(here, "pure-adt-parametric-fixtures/certificates");
const binary = process.env.PATH.split(":").map(path => join(path, "linter-ts")).find(existsSync);
assert.ok(binary?.startsWith("/nix/store/"), "Enter the experiments Nix shell");
const compilerPath = resolve(dirname(binary), "../lib/node_modules/linter-ts/node_modules/typescript/lib/typescript.js");
const ts = createRequire(import.meta.url)(compilerPath);
const hash = value => createHash("sha256").update(value).digest("hex");
const sha = file => hash(readFileSync(file));
const walk = directory => readdirSync(directory, { withFileTypes: true }).flatMap(item => {
    const path = join(directory, item.name);
    assert.ok(!lstatSync(path).isSymbolicLink(), "Certificate source snapshots exclude symlinks");
    return item.isDirectory() ? walk(path) : [path];
});
const freeze = value => { if (value !== null && typeof value === "object" && !Object.isFrozen(value)) { Object.values(value).forEach(freeze); Object.freeze(value); } return value; };
const identifier = name => typeof name === "string" && /^[$A-Z_a-z][$\w]*$/.test(name);
const relativeImport = (from, to) => { const path = relative(dirname(from), to); return path.startsWith(".") ? path : `./${path}`; };
const literalSyntax = value => {
    assert.ok(value === null || typeof value === "string" || typeof value === "boolean" || (typeof value === "number" && Number.isSafeInteger(value) && !Object.is(value, -0)), "Type literal must be an exact supported scalar");
    return JSON.stringify(value);
};
const gate = (directory, command) => {
    const run = spawnSync(command, [], { cwd: directory, encoding: "utf8", maxBuffer: 10 * 1024 * 1024 });
    return { command, exitCode: run.status, signal: run.signal, stdout: run.stdout, stderr: run.stderr };
};

export function certifyInstantiation(request) {
    assert.ok(/^[a-z][a-z0-9-]*$/.test(request.certificateName), "Certificate name must be a simple owned artifact name");
    assert.ok(identifier(request.exportName), "Source export must be an ordinary identifier");
    const sourceRoot = resolve(request.sourceDirectory);
    const sourceFiles = walk(join(sourceRoot, "src")).sort();
    const sourceFile = resolve(sourceRoot, request.sourceFile);
    assert.ok(sourceFiles.includes(sourceFile) && sourceFile.endsWith(".ts") && !sourceFile.endsWith(".d.ts"), "Entry must be an owned executable source file");
    const original = inspectAdtProject(sourceRoot);
    assert.ok(original.result.accepted, `Original source must pass the frozen ADT gate: ${JSON.stringify(original.result.issues)}`);
    const assertOriginalUnchanged = () => {
        const current = walk(join(sourceRoot, "src")).sort();
        assert.deepEqual(current.map(file => relative(sourceRoot, file)), original.result.sourceHashes.map(item => item.file), "Original file inventory changed during certificate construction");
        for (const item of original.result.sourceHashes) assert.equal(sha(join(sourceRoot, item.file)), item.sha256, "Original source changed during certificate construction");
    };
    assertOriginalUnchanged();
    const program = ts.createProgram(sourceFiles.filter(file => file.endsWith(".ts")), {
        target: ts.ScriptTarget.ESNext, module: ts.ModuleKind.NodeNext, moduleResolution: ts.ModuleResolutionKind.NodeNext,
        strict: true, noUncheckedIndexedAccess: true, allowImportingTsExtensions: true, noEmit: true,
    });
    const checker = program.getTypeChecker();
    function exportSymbol(file, name) {
        const source = program.getSourceFile(file);
        const module = source && checker.getSymbolAtLocation(source);
        const symbol = module && checker.getExportsOfModule(module).find(item => item.name === name);
        assert.ok(symbol, `Owned export ${name} was not found`);
        return symbol.flags & ts.SymbolFlags.Alias ? checker.getAliasedSymbol(symbol) : symbol;
    }
    const entrySymbol = exportSymbol(sourceFile, request.exportName);
    const entryDefinition = entrySymbol.declarations?.find(declaration => ts.isVariableDeclaration(declaration) && ts.isArrowFunction(declaration.initializer));
    assert.ok(entryDefinition && sourceFiles.includes(entryDefinition.getSourceFile().fileName), "Entry export must resolve to an owned named arrow");
    const signatures = checker.getTypeOfSymbolAtLocation(entrySymbol, entryDefinition).getCallSignatures();
    assert.equal(signatures.length, 1, "Exactly one generic source signature is supported");
    const signature = signatures[0];
    const parameters = signature.typeParameters ?? [];
    assert.ok(parameters.length > 0, "Existing closed entries use inspectAdtProject directly; no redundant adapter is required");
    assert.equal(request.typeArguments?.length, parameters.length, "Every generic variable needs one explicit substitution");
    const arrow = entryDefinition.initializer;
    const domain = checker.getTypeAtLocation(arrow.parameters[0]);
    assert.ok(checker.isTupleType(domain), "The original fixed rest domain is required");
    const arity = checker.getTypeArguments(domain).length;
    const target = join(rootOfCertificates, request.certificateName);
    const generatedFile = "src/instantiation/instantiation.ts";
    const generatedTypes = "src/instantiation/instantiation.types.ts";
    assert.ok(!sourceFiles.includes(join(sourceRoot, generatedFile)) && !sourceFiles.includes(join(sourceRoot, generatedTypes)), "Source already owns the reserved verification path");
    const selectedImport = relativeImport(join(target, generatedFile), join(target, request.sourceFile));
    const imports = [`import type { ${request.exportName} as sourceEntry } from ${JSON.stringify(selectedImport)};`];
    const aliases = [];
    const substitutions = request.typeArguments.map((argument, index) => {
        assert.ok(argument !== null && typeof argument === "object" && Object.keys(argument).length === 1, "Each substitution has exactly one literal, union, or type selector");
        const alias = `TArgument${index}`;
        if (Object.hasOwn(argument, "literal")) {
            const syntax = literalSyntax(argument.literal);
            aliases.push(`type ${alias} = ${syntax};`);
            return { parameter: checker.typeToString(parameters[index]), kind: "literal", value: argument.literal, syntax };
        }
        if (Object.hasOwn(argument, "union")) {
            assert.ok(Array.isArray(argument.union) && argument.union.length > 0, "Explicit union must have at least one literal");
            const parts = argument.union.map(literalSyntax);
            assert.equal(new Set(parts).size, parts.length, "Union substitutions cannot hide duplicate alternatives");
            aliases.push(`type ${alias} = ${parts.join(" | ")};`);
            return { parameter: checker.typeToString(parameters[index]), kind: "union", values: [...argument.union], syntax: parts.join(" | "), claim: "Membership in this explicit union, not identity with one runtime input member" };
        }
        assert.ok(Object.hasOwn(argument, "type") && identifier(argument.type?.name), "Named substitution needs an exported source type identifier");
        const file = resolve(sourceRoot, argument.type.file);
        assert.ok(sourceFiles.includes(file) && file.endsWith(".ts"), "Named type substitution must come from owned source");
        const symbol = exportSymbol(file, argument.type.name);
        const declaration = symbol.declarations?.find(declaration => ts.isTypeAliasDeclaration(declaration) || ts.isInterfaceDeclaration(declaration));
        assert.ok(declaration && !declaration.typeParameters?.length, "Named substitution must be a nongeneric type alias/interface; unresolved generic aliases are rejected");
        const specifier = relativeImport(join(target, generatedTypes), join(target, relative(sourceRoot, file)));
        imports.push(`import type { ${argument.type.name} as ${alias} } from ${JSON.stringify(specifier)};`);
        return { parameter: checker.typeToString(parameters[index]), kind: "owned-type", file: relative(sourceRoot, file),
            exportName: argument.type.name, declaration: declaration.getText(), sourceSha256: sha(file) };
    });
    const typeNames = parameters.map((_, index) => `TArgument${index}`);
    const typeSource = [...imports, "", ...aliases,
        `type TEntry = typeof sourceEntry<${typeNames.join(", ")}>;`,
        "type TInstantiatedResult = ReturnType<TEntry>;",
        "type TResultArguments = [TInstantiatedResult];",
        "type TResultProbe = (...args: TResultArguments) => TInstantiatedResult;",
        `export type { ${typeNames.join(", ")}, TEntry, TResultProbe };`, ""].join("\n");
    const entrySource = [`import { ${request.exportName} as sourceEntry } from ${JSON.stringify(selectedImport)};`,
        `import type { ${typeNames.join(", ")}, TEntry, TResultProbe } from "./instantiation.types.ts";`, "",
        `const entry: TEntry = (...args) => sourceEntry<${typeNames.join(", ")}>(${Array.from({ length: arity }, (_, index) => `args[${index}]`).join(", ")});`,
        "const resultProbe: TResultProbe = (...args) => args[0];",
        "export { entry, resultProbe };", ""].join("\n");
    const marker = join(target, "certificate-owner.json");
    assertOriginalUnchanged();
    if (existsSync(target)) {
        assert.ok(existsSync(marker) && JSON.parse(readFileSync(marker, "utf8")).owner === "pure-adt-parametric", "Refusing to overwrite a directory not owned by this verification adapter");
        rmSync(target, { recursive: true });
    }
    mkdirSync(target, { recursive: true });
    writeFileSync(marker, JSON.stringify({ owner: "pure-adt-parametric", certificateName: request.certificateName, sourceRoot }) + "\n");
    for (const file of [...sourceFiles, join(sourceRoot, "CONFIG.pkl"), join(sourceRoot, "package.json")]) {
        const destination = join(target, relative(sourceRoot, file));
        const contents = readFileSync(file);
        const expected = original.result.sourceHashes.find(item => item.file === relative(sourceRoot, file));
        if (expected) assert.equal(hash(contents), expected.sha256, "Snapshot differs from the admitted original source");
        mkdirSync(dirname(destination), { recursive: true }); writeFileSync(destination, contents);
    }
    assertOriginalUnchanged();
    mkdirSync(dirname(join(target, generatedFile)), { recursive: true });
    writeFileSync(join(target, generatedTypes), typeSource); writeFileSync(join(target, generatedFile), entrySource);
    const gates = [gate(target, "check")];
    const provenance = { originalRoot: sourceRoot, sourceFile: relative(sourceRoot, sourceFile), exportName: request.exportName,
        resolvedDefinition: { file: relative(sourceRoot, entryDefinition.getSourceFile().fileName), name: entryDefinition.name.getText() },
        originalSignature: checker.signatureToString(signature),
        typeParameters: parameters.map(parameter => ({ name: checker.typeToString(parameter), constraint: checker.getBaseConstraintOfType(parameter) ? checker.typeToString(checker.getBaseConstraintOfType(parameter)) : null })),
        substitutions, originalSourceHashes: original.result.sourceHashes,
        generatedSources: [{ file: generatedTypes, sha256: sha(join(target, generatedTypes)) }, { file: generatedFile, sha256: sha(join(target, generatedFile)) }] };
    assertOriginalUnchanged();
    if (gates[0].exitCode !== 0) return { result: freeze({ accepted: false, reason: "TYPECHECK_REJECTED_SUBSTITUTION", certificate: relative(here, target), gates, provenance }) };
    gates.push(gate(target, "build"), gate(target, "lint"));
    assert.equal(gates[1].exitCode, 0, `Certificate build failed: ${gates[1].stdout}${gates[1].stderr}`);
    const checked = inspectAdtProject(target);
    assertOriginalUnchanged();
    if (!checked.result.accepted) return { result: freeze({ accepted: false, reason: "DATA_OR_PURITY_REJECTED_SUBSTITUTION", certificate: relative(here, target), gates, provenance, admission: checked.result }) };
    const schema = checked.schema(generatedFile, "entry");
    function closed(id, seen = new Set()) {
        if (seen.has(id)) return true;
        const node = schema.nodes[id], next = new Set(seen).add(id);
        if (["variable", "pending"].includes(node.kind)) return false;
        const children = node.kind === "union" ? node.choices : node.kind === "tuple" ? node.items : node.kind === "record" ? node.fields.map(field => field.schema) : [];
        return children.every(child => closed(child, next));
    }
    assert.ok([...schema.parameters, schema.result].every(id => closed(id)), "Substitution left an unresolved public data schema");
    const builtImports = verifyBuiltImports(target, checked.result);
    const result = freeze({ accepted: true, certificate: relative(here, target), gates, provenance, admission: checked.result, schema, builtImports,
        scope: "One explicit source-derived closed instantiation. This is verification scaffolding, not an application wrapper requirement or a universally quantified parametricity proof." });
    const assertSnapshotUnchanged = () => assert.deepEqual(verifyBuiltImports(target, checked.result), builtImports, "Retained source/build snapshot changed after certification");
    return { result,
        runJson: text => { assertSnapshotUnchanged(); return checked.runJson(generatedFile, "entry", text); },
        validateResultJson: text => {
            if (typeof text !== "string") throw new Error("Result validation requires primitive JSON text");
            assertSnapshotUnchanged();
            return checked.runJson(generatedFile, "resultProbe", `[${text}]`).output;
        },
        compareCompiled: text => {
            assertSnapshotUnchanged();
            const interpreted = checked.runJson(generatedFile, "entry", text);
            const script = "import {readFileSync} from 'node:fs'; import {entry} from './dist/instantiation/instantiation.js'; const freeze=x=>{if(x!==null&&typeof x==='object'){Object.values(x).forEach(freeze);Object.freeze(x);}return x;}; const args=freeze(JSON.parse(readFileSync(0,'utf8'))); console.log(JSON.stringify(entry(...args)));";
            const run = spawnSync(process.execPath, ["--input-type=module", "-e", script], { cwd: target, encoding: "utf8", input: JSON.stringify(interpreted.input), maxBuffer: 10 * 1024 * 1024 });
            assert.equal(run.status, 0, run.stderr);
            const compiled = JSON.parse(run.stdout);
            assert.deepEqual(compiled, interpreted.output);
            return freeze({ input: interpreted.input, output: interpreted.output, compiled, branchTrace: interpreted.branchTrace,
                runtime: { executable: process.execPath, exitCode: run.status, stdout: run.stdout, stderr: run.stderr } });
        },
    };
}
