import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync, readdirSync, existsSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join, relative, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { spawnSync } from "node:child_process";
import { verifyBuiltImports } from "./pure-ts-checker.mjs";
export { verifyBuiltImports };

// Restricted source admission and an interpreter over freshly decoded data.
// Official `check` remains the source typing gate. This is not a TypeScript
// soundness proof or an admission of arbitrary structural JavaScript inputs.
const binary = process.env.PATH.split(":").map(path => join(path, "linter-ts")).find(existsSync);
assert.ok(binary?.startsWith("/nix/store/"), "Enter the experiments Nix shell");
const compilerPath = resolve(dirname(binary), "../lib/node_modules/linter-ts/node_modules/typescript/lib/typescript.js");
const ts = createRequire(import.meta.url)(compilerPath);
const hash = value => createHash("sha256").update(value).digest("hex");
const walk = directory => readdirSync(directory, { withFileTypes: true }).flatMap(item => item.isDirectory() ? walk(join(directory, item.name)) : [join(directory, item.name)]);
const badKeys = new Set(["__proto__", "constructor", "prototype"]);
const fail = (code, node, message) => { const error = new Error(message); Object.assign(error, { code, node }); throw error; };
const scalarValue = value => value === null || ["string", "boolean"].includes(typeof value) || (typeof value === "number" && Number.isSafeInteger(value));
const freezeData = value => {
    if (value !== null && typeof value === "object" && !Object.isFrozen(value)) {
        for (const item of Object.values(value)) freezeData(item);
        Object.freeze(value);
    }
    return value;
};
const samePath = (a, b) => a.slot === b.slot && JSON.stringify(a.path) === JSON.stringify(b.path);
const extendsPath = (a, b) => a.slot === b.slot && b.path.every((part, index) => a.path[index] === part);

export function inspectAdtProject(directory) {
    const root = resolve(directory);
    const inventory = walk(join(root, "src")).sort();
    const files = inventory.filter(file => file.endsWith(".ts"));
    const owned = new Set(files);
    const program = ts.createProgram(files, { target: ts.ScriptTarget.ESNext, module: ts.ModuleKind.NodeNext,
        moduleResolution: ts.ModuleResolutionKind.NodeNext, strict: true, noUncheckedIndexedAccess: true,
        allowImportingTsExtensions: true, noEmit: true });
    const checker = program.getTypeChecker();
    const sources = program.getSourceFiles().filter(source => owned.has(source.fileName));
    const definitions = new Map();
    const issues = [];
    const importEdges = [];
    const nodes = [];
    const typeIds = new Map();
    const functions = new Map();
    const location = node => {
        const source = node.getSourceFile();
        const at = source.getLineAndCharacterOfPosition(node.getStart());
        return { file: relative(root, source.fileName), line: at.line + 1, column: at.character + 1 };
    };
    const record = (error, owner = "module") => issues.push({ code: error.code ?? "CHECKER_ERROR", owner,
        detail: error.message, ...(error.node ? location(error.node) : {}) });
    const attempt = (action, owner) => { try { return action(); } catch (error) { record(error, owner); return undefined; } };
    const symbolAt = node => { const symbol = checker.getSymbolAtLocation(node); return symbol?.flags & ts.SymbolFlags.Alias ? checker.getAliasedSymbol(symbol) : symbol; };
    function schemaOf(type, at) {
        if (typeIds.has(type)) return typeIds.get(type);
        const id = nodes.length;
        typeIds.set(type, id);
        nodes.push({ kind: "pending" });
        let schema;
        if (type.flags & ts.TypeFlags.TypeParameter) schema = { kind: "variable", name: checker.typeToString(type) };
        else if (type.isUnion()) schema = { kind: "union", choices: type.types.map(part => schemaOf(part, at)) };
        else if (type.flags & ts.TypeFlags.StringLiteral) schema = { kind: "literal", value: type.value };
        else if (type.flags & ts.TypeFlags.NumberLiteral) {
            if (!Number.isSafeInteger(type.value)) fail("NUMBER_DOMAIN", at, "Only safe integer numeric literals are in the data domain");
            schema = { kind: "literal", value: type.value };
        } else if (type.flags & ts.TypeFlags.BooleanLiteral) schema = { kind: "literal", value: type.intrinsicName === "true" };
        else if (type.flags & ts.TypeFlags.Null) schema = { kind: "literal", value: null };
        else if (type.flags & ts.TypeFlags.String) schema = { kind: "scalar", name: "string" };
        else if (type.flags & ts.TypeFlags.Number) schema = { kind: "scalar", name: "integer" };
        else if (type.flags & ts.TypeFlags.Boolean) schema = { kind: "scalar", name: "boolean" };
        else if (type.flags & ts.TypeFlags.Never) schema = { kind: "never" };
        else if (checker.isTupleType(type)) {
            if (type.target.elementFlags.some(flag => flag !== ts.ElementFlags.Required)) fail("DATA_SCHEMA", at, "Only fixed required tuple fields are admitted");
            schema = { kind: "tuple", items: checker.getTypeArguments(type).map(part => schemaOf(part, at)) };
        } else if (type.flags & ts.TypeFlags.Object) {
            if (type.getCallSignatures().length || type.getConstructSignatures().length) fail("CALLABLE_DATA", at, "Function-shaped values cannot enter a data schema");
            if (checker.getIndexInfosOfType(type).length) fail("OPEN_DATA", at, "Open index signatures and arrays are not finite products");
            const fields = checker.getPropertiesOfType(type).map(property => {
                if (property.flags & ts.SymbolFlags.Optional || badKeys.has(property.name) || property.name.startsWith("__@")) fail("DATA_SCHEMA", at, "Optional, symbolic and prototype-sensitive fields are excluded");
                if (property.declarations?.some(declaration => ts.isMethodSignature(declaration) || ts.isMethodDeclaration(declaration) || ts.isGetAccessorDeclaration(declaration) || ts.isSetAccessorDeclaration(declaration))) fail("CALLABLE_DATA", at, "Methods and accessors are not plain data");
                return { key: property.name, schema: schemaOf(checker.getTypeOfSymbolAtLocation(property, at), at) };
            });
            schema = { kind: "record", fields };
        } else fail("DATA_SCHEMA", at, `Type ${checker.typeToString(type)} is outside the closed data grammar`);
        nodes[id] = schema;
        return id;
    }
    const variants = (id, seen = new Set()) => {
        if (seen.has(id)) return [];
        const schema = nodes[id];
        return schema.kind === "union" ? schema.choices.flatMap(choice => variants(choice, new Set(seen).add(id))) : [id];
    };
    const acceptsLiteral = (id, value) => variants(id).some(part => {
        const schema = nodes[part];
        return schema.kind === "literal" ? Object.is(schema.value, value) : schema.kind === "scalar" &&
            (schema.name === "integer" ? Number.isSafeInteger(value) : typeof value === schema.name);
    });
    function sameSchema(left, right, seen = new Set()) {
        if (left === right) return true;
        const pair = `${left}:${right}`;
        if (seen.has(pair)) return true;
        const next = new Set(seen).add(pair);
        const a = nodes[left], b = nodes[right];
        if (a.kind === "union" || b.kind === "union") {
            const as = variants(left), bs = variants(right);
            return as.every(x => bs.some(y => sameSchema(x, y, next))) && bs.every(y => as.some(x => sameSchema(x, y, next)));
        }
        if (a.kind !== b.kind) return false;
        if (a.kind === "literal") return Object.is(a.value, b.value);
        if (a.kind === "scalar") return a.name === b.name;
        if (a.kind === "tuple") return a.items.length === b.items.length && a.items.every((id, index) => sameSchema(id, b.items[index], next));
        if (a.kind === "record") return a.fields.length === b.fields.length && a.fields.every(field => {
            const other = b.fields.find(item => item.key === field.key);
            return other && sameSchema(field.schema, other.schema, next);
        });
        return a.kind === "never"; // Distinct generic variables never become equal by their printed name.
    }
    function field(id, key) {
        const schema = nodes[id];
        if (schema.kind === "tuple" && Number.isSafeInteger(key) && key >= 0 && key < schema.items.length) return schema.items[key];
        if (schema.kind === "record" && typeof key === "string") return schema.fields.find(item => item.key === key)?.schema;
        return undefined;
    }
    function atOrigin(info, origin, guards) {
        let current = [info.parameters[origin.slot]];
        for (let depth = 0; depth <= origin.path.length; depth++) {
            const prefix = { slot: origin.slot, path: origin.path.slice(0, depth) };
            current = current.flatMap(id => variants(id)).filter(id => guards.every(guard => {
                if (guard.origin.slot !== prefix.slot || guard.origin.path.length !== depth + 1 || !extendsPath(guard.origin, prefix)) return true;
                const child = field(id, guard.origin.path.at(-1));
                if (child === undefined) return false;
                const matches = acceptsLiteral(child, guard.value);
                if (guard.equal) return matches;
                // A broad scalar can still differ; only singleton literals are eliminated.
                return variants(child).some(part => nodes[part].kind !== "literal" || !Object.is(nodes[part].value, guard.value));
            }));
            if (depth < origin.path.length) {
                const projected = current.map(id => field(id, origin.path[depth]));
                if (!current.length || projected.some(id => id === undefined)) return [];
                current = projected;
            }
        }
        return current;
    }
    function grammarData(type, at) { return schemaOf(type, at); }
    function scalarSchema(id) { return variants(id).every(part => ["literal", "scalar", "never"].includes(nodes[part].kind)); }
    function booleanCondition(node) {
        const id = schemaOf(checker.getTypeAtLocation(node), node);
        if (!variants(id).every(part => nodes[part].kind === "never" || (nodes[part].kind === "literal" && typeof nodes[part].value === "boolean") || (nodes[part].kind === "scalar" && nodes[part].name === "boolean"))) fail("CONDITION_GRAMMAR", node, "Conditions must be boolean data; implicit truthiness is excluded");
    }
    function parseGuard(node, env, equal = true) {
        if (ts.isParenthesizedExpression(node)) return parseGuard(node.expression, env, equal);
        if (!ts.isBinaryExpression(node) || ![ts.SyntaxKind.EqualsEqualsEqualsToken, ts.SyntaxKind.ExclamationEqualsEqualsToken].includes(node.operatorToken.kind)) return [];
        const literal = expression => ts.isStringLiteral(expression) ? expression.text : ts.isNumericLiteral(expression) ? Number(expression.text) : expression.kind === ts.SyntaxKind.TrueKeyword ? true : expression.kind === ts.SyntaxKind.FalseKeyword ? false : expression.kind === ts.SyntaxKind.NullKeyword ? null : undefined;
        for (const [pathNode, valueNode] of [[node.left, node.right], [node.right, node.left]]) {
            const value = literal(valueNode);
            const origin = originOf(pathNode, env);
            if (value !== undefined && origin) return [{ origin, value, equal: equal === (node.operatorToken.kind === ts.SyntaxKind.EqualsEqualsEqualsToken) }];
        }
        return [];
    }
    function projection(node) {
        if (ts.isElementAccessExpression(node) && (ts.isNumericLiteral(node.argumentExpression) || ts.isStringLiteral(node.argumentExpression))) return { base: node.expression, key: ts.isNumericLiteral(node.argumentExpression) ? Number(node.argumentExpression.text) : node.argumentExpression.text };
        if (ts.isPropertyAccessExpression(node)) return { base: node.expression, key: node.name.text };
        return undefined;
    }
    function originOf(node, env) {
        if (ts.isParenthesizedExpression(node)) return originOf(node.expression, env);
        if (ts.isIdentifier(node)) return env.get(symbolAt(node))?.origin;
        const access = projection(node);
        if (!access) return undefined;
        if (ts.isIdentifier(access.base) && env.get(symbolAt(access.base))?.rest) return { slot: access.key, path: [] };
        const parent = originOf(access.base, env);
        return parent ? { slot: parent.slot, path: [...parent.path, access.key] } : undefined;
    }
    function inspectExpression(node, info, env, guards, top = false) {
        if (ts.isParenthesizedExpression(node)) return inspectExpression(node.expression, info, env, guards, top);
        if (ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node) || ts.isNumericLiteral(node) || [ts.SyntaxKind.TrueKeyword, ts.SyntaxKind.FalseKeyword, ts.SyntaxKind.NullKeyword].includes(node.kind)) {
            if (ts.isNumericLiteral(node) && !Number.isSafeInteger(Number(node.text))) fail("NUMBER_DOMAIN", node, "Numeric literal must be a safe integer");
            return {};
        }
        if (ts.isIdentifier(node)) {
            if (top) fail("TOP_LEVEL_REFERENCE", node, "Module data initializers must be ground values");
            const symbol = symbolAt(node);
            const local = env.get(symbol);
            if (local?.rest) fail("REST_ESCAPE", node, "Project fixed rest-tuple slots instead of returning its mutable container");
            if (local) return local;
            const definition = definitions.get(symbol);
            if (!definition) fail("UNOWNED_SYMBOL", node, "No ambient or external runtime values are admitted");
            if (ts.isArrowFunction(definition.initializer)) fail("CALLABLE_DATA", node, "Named helpers cannot be stored as data");
            if (!scalarSchema(schemaOf(checker.getTypeAtLocation(definition.name), definition))) fail("AMBIENT_STRUCTURED_CAPTURE", node, "Structured module values cannot be captured; use explicit decoded inputs");
            return {};
        }
        if (ts.isArrayLiteralExpression(node)) { for (const item of node.elements) inspectExpression(item, info, env, guards, top); return {}; }
        if (ts.isObjectLiteralExpression(node)) {
            const keys = new Set();
            for (const property of node.properties) {
                if (!ts.isPropertyAssignment(property) || !(ts.isIdentifier(property.name) || ts.isStringLiteral(property.name))) fail("OBJECT_GRAMMAR", property, "Only explicit plain data fields are admitted");
                if (badKeys.has(property.name.text) || keys.has(property.name.text)) fail("OBJECT_GRAMMAR", property, "Duplicate or prototype-sensitive fields are excluded");
                keys.add(property.name.text);
                inspectExpression(property.initializer, info, env, guards, top);
            }
            return {};
        }
        if (top) fail("TOP_LEVEL_GRAMMAR", node, "Module data must contain literals and plain constructors only");
        const access = projection(node);
        if (access) {
            if (node.questionDotToken || badKeys.has(access.key)) fail("PROJECTION_GRAMMAR", node, "Only total ordinary literal data projections are admitted");
            if (ts.isIdentifier(access.base) && env.get(symbolAt(access.base))?.rest) {
                if (!Number.isSafeInteger(access.key) || access.key < 0 || access.key >= info.parameters.length) fail("PROJECTION_GRAMMAR", node, "Rest projection must be an in-range literal index");
                return { origin: { slot: access.key, path: [] } };
            }
            inspectExpression(access.base, info, env, guards);
            const schema = schemaOf(checker.getTypeAtLocation(access.base), access.base);
            if (!variants(schema).length || variants(schema).some(id => field(id, access.key) === undefined)) fail("PROJECTION_GRAMMAR", node, "Projection must exist in every current data constructor");
            return { origin: originOf(node, env) };
        }
        if (ts.isBinaryExpression(node) && [ts.SyntaxKind.EqualsEqualsEqualsToken, ts.SyntaxKind.ExclamationEqualsEqualsToken].includes(node.operatorToken.kind)) {
            inspectExpression(node.left, info, env, guards); inspectExpression(node.right, info, env, guards);
            if (![node.left, node.right].every(operand => scalarSchema(grammarData(checker.getTypeAtLocation(operand), operand)))) fail("COMPARISON_GRAMMAR", node, "Strict comparisons are restricted to scalar data, not reference identity");
            return {};
        }
        if (ts.isConditionalExpression(node)) {
            inspectExpression(node.condition, info, env, guards);
            booleanCondition(node.condition);
            inspectExpression(node.whenTrue, info, env, [...guards, ...parseGuard(node.condition, env)]);
            inspectExpression(node.whenFalse, info, env, [...guards, ...parseGuard(node.condition, env, false)]);
            return {};
        }
        if (ts.isCallExpression(node)) {
            if (!ts.isIdentifier(node.expression) || node.questionDotToken) fail("UNKNOWN_CALL", node, "Only direct owned named arrows may be called");
            const callee = functions.get(symbolAt(node.expression));
            if (!callee) fail("UNKNOWN_CALL", node, "Callee is not an owned arrow definition");
            const args = node.arguments.map(argument => inspectExpression(argument, info, env, guards));
            if (args.length !== callee.parameters.length) fail("CALL_ARITY", node, "Call must match the fixed source domain");
            info.calls.add(callee.symbol);
            if (callee === info) {
                const candidates = args.flatMap((value, slot) => {
                    if (!value.origin || value.origin.slot !== slot || !value.origin.path.length) return [];
                    const guarded = guards.some(guard => {
                        if (!guard.origin.path.length || guard.origin.slot !== slot ||
                            !(extendsPath(guard.origin, value.origin) || extendsPath(value.origin, { slot, path: guard.origin.path.slice(0, -1) }))) return false;
                        const parent = { slot, path: guard.origin.path.slice(0, -1) };
                        const constructors = atOrigin(info, parent, guards);
                        return constructors.length && constructors.every(id => {
                            const tag = field(id, guard.origin.path.at(-1));
                            return tag !== undefined && variants(tag).every(part => nodes[part].kind === "literal");
                        });
                    });
                    const targets = atOrigin(info, value.origin, guards);
                    const roots = variants(info.parameters[slot]);
                    return guarded && targets.length && targets.every(id => roots.some(root => sameSchema(id, root))) ? [slot] : [];
                });
                if (!candidates.length) fail("NONDECREASING_RECURSION", node, "Self recursion requires a constructor-guarded strict recursive subterm of the same formal slot");
                info.recursiveEdges.push({ candidates, ...location(node), argumentPaths: args.map(value => value.origin ?? null) });
            }
            return {}; // Helper results deliberately lose input-subterm provenance.
        }
        if (ts.isBinaryExpression(node) && node.operatorToken.kind >= ts.SyntaxKind.FirstAssignment && node.operatorToken.kind <= ts.SyntaxKind.LastAssignment) fail("MUTATION", node, "Assignments are outside immutable source construction");
        fail("UNSUPPORTED_EXPRESSION", node, `${ts.SyntaxKind[node.kind]} is outside the admitted data grammar`);
    }
    function statements(items, info, env, guards) {
        let current = guards;
        for (let index = 0; index < items.length; index++) {
            const statement = items[index];
            if (ts.isVariableStatement(statement) && (statement.declarationList.flags & ts.NodeFlags.BlockScoped) === ts.NodeFlags.Const && !statement.modifiers?.length) {
                for (const declaration of statement.declarationList.declarations) {
                    if (!ts.isIdentifier(declaration.name) || !declaration.initializer) fail("BINDING_GRAMMAR", declaration, "Named initialized const bindings are required");
                    env.set(symbolAt(declaration.name), inspectExpression(declaration.initializer, info, env, current));
                }
                continue;
            }
            if (ts.isReturnStatement(statement) && statement.expression) {
                inspectExpression(statement.expression, info, env, current);
                if (index !== items.length - 1) fail("BODY_GRAMMAR", items[index + 1], "Statements after a return are outside this grammar");
                return true;
            }
            if (ts.isIfStatement(statement)) {
                inspectExpression(statement.expression, info, env, current);
                booleanCondition(statement.expression);
                const branch = part => ts.isBlock(part) ? part.statements : [part];
                if (!statements(branch(statement.thenStatement), info, new Map(env), [...current, ...parseGuard(statement.expression, env)])) fail("BODY_GRAMMAR", statement, "A conditional statement must return on its taken branch");
                if (statement.elseStatement) {
                    if (!statements(branch(statement.elseStatement), info, new Map(env), [...current, ...parseGuard(statement.expression, env, false)])) fail("BODY_GRAMMAR", statement, "Else branch must return");
                    if (index !== items.length - 1) fail("BODY_GRAMMAR", items[index + 1], "Statements after an exhaustive return are excluded");
                    return true;
                }
                current = [...current, ...parseGuard(statement.expression, env, false)];
                continue;
            }
            fail("BODY_GRAMMAR", statement, "Only const bindings, returning if guards and returns are admitted");
        }
        return false;
    }
    for (const file of inventory) if (/\.(tsx|mts|cts|js|jsx|mjs|cjs)$/.test(file)) issues.push({ code: "UNSUPPORTED_SOURCE_FILE", owner: "module", file: relative(root, file), detail: "Owned implementations must use the parsed .ts source grammar" });
    for (const source of sources) {
        for (const diagnostic of source.parseDiagnostics) issues.push({ code: "SYNTAX_ERROR", owner: "module", file: relative(root, source.fileName), detail: ts.flattenDiagnosticMessageText(diagnostic.messageText, "\n") });
        const scanner = ts.createScanner(ts.ScriptTarget.ESNext, false, ts.LanguageVariant.Standard, source.text);
        for (let token = scanner.scan(); token !== ts.SyntaxKind.EndOfFileToken; token = scanner.scan()) if ([ts.SyntaxKind.SingleLineCommentTrivia, ts.SyntaxKind.MultiLineCommentTrivia].includes(token) && /@ts-(ignore|expect-error|nocheck)\b/.test(scanner.getTokenText())) issues.push({ code: "COMPILER_SUPPRESSION", owner: "module", file: relative(root, source.fileName), detail: "Compiler suppressions invalidate the source typing precondition" });
        for (const statement of source.statements) attempt(() => {
            if (ts.isTypeAliasDeclaration(statement) || ts.isInterfaceDeclaration(statement)) return;
            if (ts.isImportDeclaration(statement)) {
                const clause = statement.importClause;
                if (clause?.isTypeOnly) return;
                const specifier = statement.moduleSpecifier.text;
                if (!clause || !/^(\.\/|\.\.\/)/.test(specifier) || !specifier.endsWith(".ts") || specifier.endsWith(".d.ts") || statement.attributes || clause.phaseModifier) fail("IMPORT_SPECIFIER", statement, "Value imports require explicit ordinary relative .ts paths");
                const target = resolve(dirname(source.fileName), specifier);
                const canonical = relative(dirname(source.fileName), target);
                const module = checker.getSymbolAtLocation(statement.moduleSpecifier);
                if (!owned.has(target) || specifier !== (canonical.startsWith(".") ? canonical : `./${canonical}`) || !module?.declarations?.some(declaration => declaration.getSourceFile().fileName === target && !declaration.getSourceFile().isDeclarationFile)) fail("IMPORT_TARGET", statement, "Lexical source path and compiler resolution must identify the same owned executable module");
                importEdges.push({ file: relative(root, source.fileName), specifier, target: relative(root, target), sourceSha256: hash(readFileSync(source.fileName)), targetSha256: hash(readFileSync(target)), expectedEmittedFile: join("dist", relative(join(root, "src"), source.fileName)).replace(/\.ts$/, ".js"), expectedEmittedSpecifier: specifier.replace(/\.ts$/, ".js"), expectedEmittedTarget: join("dist", relative(join(root, "src"), target)).replace(/\.ts$/, ".js") });
                return;
            }
            if (ts.isExportDeclaration(statement)) {
                if (statement.moduleSpecifier && !statement.isTypeOnly) fail("VALUE_REEXPORT", statement, "Value reexports are outside the source/runtime dependency bridge");
                return;
            }
            if (!ts.isVariableStatement(statement) || (statement.declarationList.flags & ts.NodeFlags.BlockScoped) !== ts.NodeFlags.Const) fail("TOP_LEVEL_GRAMMAR", statement, "Only const definitions and erased type declarations are admitted");
            if (source.isDeclarationFile || statement.modifiers?.some(modifier => modifier.kind === ts.SyntaxKind.DeclareKeyword)) fail("AMBIENT_RUNTIME_BINDING", statement, "Ambient declarations cannot provide runtime data");
            for (const definition of statement.declarationList.declarations) {
                if (!ts.isIdentifier(definition.name) || !definition.initializer) fail("BINDING_GRAMMAR", definition, "Named initialized const definitions are required");
                definitions.set(symbolAt(definition.name), definition);
            }
        });
    }
    for (const [symbol, definition] of definitions) attempt(() => {
        if (!ts.isArrowFunction(definition.initializer)) return;
        const arrow = definition.initializer;
        if (arrow.modifiers?.length || arrow.parameters.length !== 1 || !arrow.parameters[0].dotDotDotToken || !ts.isIdentifier(arrow.parameters[0].name) || arrow.parameters[0].initializer) fail("PARAMETER_GRAMMAR", arrow, "A synchronous named arrow takes one fixed rest tuple");
        const type = checker.getTypeAtLocation(arrow.parameters[0]);
        if (!checker.isTupleType(type) || type.target.elementFlags.some(flag => flag !== ts.ElementFlags.Required)) fail("PARAMETER_GRAMMAR", arrow, "Required fixed rest tuple inputs only");
        const parameters = checker.getTypeArguments(type).map(part => schemaOf(part, arrow.parameters[0]));
        const signatures = checker.getTypeAtLocation(definition.name).getCallSignatures();
        if (signatures.length !== 1) fail("FUNCTION_SCHEMA", definition, "Exactly one declared call signature is required");
        const result = schemaOf(checker.getReturnTypeOfSignature(signatures[0]), definition);
        functions.set(symbol, { symbol, definition, parameters, result, calls: new Set(), recursiveEdges: [] });
    }, definition.name.text);
    for (const [symbol, definition] of definitions) attempt(() => {
        if (!ts.isArrowFunction(definition.initializer)) { inspectExpression(definition.initializer, undefined, new Map(), [], true); return; }
        const info = functions.get(symbol);
        if (!info) return;
        const arrow = definition.initializer;
        const env = new Map([[symbolAt(arrow.parameters[0].name), { rest: true }]]);
        if (ts.isBlock(arrow.body)) { if (!statements(arrow.body.statements, info, env, [])) fail("BODY_GRAMMAR", arrow.body, "Every path must return data"); }
        else inspectExpression(arrow.body, info, env, []);
        if (info.recursiveEdges.length) {
            const candidates = info.recursiveEdges[0].candidates.filter(slot => info.recursiveEdges.every(edge => edge.candidates.includes(slot)));
            if (!candidates.length) fail("INCONSISTENT_DECREASE", definition, "One fixed formal slot must strictly decrease on every self edge");
            info.decreasingSlot = candidates[0];
        }
    }, definition.name.text);
    for (const info of functions.values()) attempt(() => {
        function visit(symbol, seen) {
            if (symbol === info.symbol) fail("MUTUAL_RECURSION", info.definition, "Mutually recursive call components are outside the first termination rule");
            if (seen.has(symbol)) return;
            for (const next of functions.get(symbol)?.calls ?? []) if (next !== symbol) visit(next, new Set(seen).add(symbol));
        }
        for (const called of info.calls) if (called !== info.symbol) visit(called, new Set());
    }, info.definition.name.text);
    function entry(file, name) {
        assert.ok(result.accepted, "Whole owned source tree must be admitted first");
        const found = [...functions.values()].find(info => info.definition.getSourceFile().fileName === resolve(root, file) && info.definition.name.text === name);
        assert.ok(found, "Named owned entry required");
        return found;
    }
    function closed(id, seen = new Set()) {
        if (seen.has(id)) return true;
        const schema = nodes[id];
        const next = new Set(seen).add(id);
        if (["variable", "pending"].includes(schema.kind)) return false;
        const children = schema.kind === "union" ? schema.choices : schema.kind === "tuple" ? schema.items : schema.kind === "record" ? schema.fields.map(field => field.schema) : [];
        return children.every(child => closed(child, next));
    }
    function boundData(value) {
        const pending = [[value, 0]];
        let count = 0;
        while (pending.length) {
            const [current, depth] = pending.pop();
            if (++count > 100000 || depth > 256) fail("RESOURCE_LIMIT", undefined, "Raw data exceeds the node/depth resource policy; this is not type nonmembership");
            if (current !== null && typeof current === "object") for (const child of Object.values(current)) pending.push([child, depth + 1]);
        }
    }
    function decode(id, value, budget) {
        if (++budget.steps > 1000000) fail("RESOURCE_LIMIT", undefined, "Schema decoding work exceeded its resource policy");
        const schema = nodes[id];
        if (schema.kind === "literal" && Object.is(value, schema.value)) return value;
        if (schema.kind === "scalar" && (schema.name === "integer" ? Number.isSafeInteger(value) : typeof value === schema.name)) return value;
        if (schema.kind === "union") {
            for (const choice of schema.choices) {
                try { return decode(choice, value, budget); }
                catch (error) { if (error.code !== "DATA_DOMAIN") throw error; }
            }
            fail("DATA_DOMAIN", undefined, "Value matches no data constructor");
        }
        if (schema.kind === "tuple" && Array.isArray(value) && value.length === schema.items.length) return Object.freeze(schema.items.map((item, index) => decode(item, value[index], budget)));
        if (schema.kind === "record" && value !== null && typeof value === "object" && !Array.isArray(value)) {
            const keys = Object.keys(value);
            if (keys.length !== schema.fields.length || keys.some(key => !schema.fields.some(field => field.key === key))) fail("DATA_DOMAIN", undefined, "Record fields differ from its finite product");
            return Object.freeze(Object.fromEntries(schema.fields.map(field => [field.key, decode(field.schema, value[field.key], budget)])));
        }
        fail("DATA_DOMAIN", undefined, "Value does not inhabit the declared data schema");
    }
    function evaluate(info, args, trace, fuel) {
        if (++fuel.steps > 100000) fail("RESOURCE_LIMIT", undefined, "Interpreter resource bound exceeded");
        const arrow = info.definition.initializer;
        const env = new Map([[symbolAt(arrow.parameters[0].name), args]]);
        function expr(node, scope) {
            if (++fuel.steps > 100000) fail("RESOURCE_LIMIT", undefined, "Interpreter resource bound exceeded");
            if (ts.isParenthesizedExpression(node)) return expr(node.expression, scope);
            if (ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node)) return node.text;
            if (ts.isNumericLiteral(node)) return Number(node.text);
            if (node.kind === ts.SyntaxKind.TrueKeyword) return true;
            if (node.kind === ts.SyntaxKind.FalseKeyword) return false;
            if (node.kind === ts.SyntaxKind.NullKeyword) return null;
            if (ts.isIdentifier(node)) {
                const symbol = symbolAt(node);
                return scope.has(symbol) ? scope.get(symbol) : expr(definitions.get(symbol).initializer, new Map());
            }
            if (ts.isArrayLiteralExpression(node)) return Object.freeze(node.elements.map(item => expr(item, scope)));
            if (ts.isObjectLiteralExpression(node)) return Object.freeze(Object.fromEntries(node.properties.map(property => [property.name.text, expr(property.initializer, scope)])));
            const access = projection(node);
            if (access) return expr(access.base, scope)[access.key];
            if (ts.isBinaryExpression(node)) {
                const left = expr(node.left, scope), right = expr(node.right, scope);
                return node.operatorToken.kind === ts.SyntaxKind.EqualsEqualsEqualsToken ? left === right : left !== right;
            }
            if (ts.isConditionalExpression(node)) {
                const selected = Boolean(expr(node.condition, scope));
                trace.push({ ...location(node.condition), selected });
                return expr(selected ? node.whenTrue : node.whenFalse, scope);
            }
            if (ts.isCallExpression(node)) return evaluate(functions.get(symbolAt(node.expression)), node.arguments.map(argument => expr(argument, scope)), trace, fuel);
            throw new Error("Unadmitted expression reached interpreter");
        }
        function body(items, scope) {
            for (const statement of items) {
                if (ts.isVariableStatement(statement)) { for (const declaration of statement.declarationList.declarations) scope.set(symbolAt(declaration.name), expr(declaration.initializer, scope)); continue; }
                if (ts.isReturnStatement(statement)) return { returned: true, value: expr(statement.expression, scope) };
                if (ts.isIfStatement(statement)) {
                    const selected = Boolean(expr(statement.expression, scope));
                    trace.push({ ...location(statement.expression), selected });
                    const branch = selected ? statement.thenStatement : statement.elseStatement;
                    if (branch) { const answer = body(ts.isBlock(branch) ? branch.statements : [branch], new Map(scope)); if (answer.returned) return answer; }
                }
            }
            return { returned: false };
        }
        return ts.isBlock(arrow.body) ? body(arrow.body.statements, env).value : expr(arrow.body, env);
    }
    const result = freezeData({ accepted: issues.length === 0, issues, importEdges, schemaNodes: nodes,
        sourceHashes: inventory.map(file => ({ file: relative(root, file), sha256: hash(readFileSync(file)) })),
        functions: [...functions.values()].map(info => ({ name: info.definition.name.text, ...location(info.definition), parameters: info.parameters, result: info.result, decreasingSlot: info.decreasingSlot ?? null, recursiveEdges: info.recursiveEdges })),
        compilerVersion: ts.version, compilerPath,
        resourcePolicy: { jsonTextCodeUnits: 1048576, rawDataNodes: 100000, rawDataDepth: 256, decoderSteps: 1000000, interpreterSteps: 100000,
            limitation: "RESOURCE_LIMIT is distinct from DATA_DOMAIN. The bounded executable API is not closed under every mathematically valid transition." },
        trust: "Additional purity/data/structural-recursion gate, not full dialect admission: current production lint separately enforces complexity, ANF, naming and dependency relevance. Official check supplies source typing. Public data enters as JSON text and declared output is revalidated. Standard compiler/runtime dependency correspondence additionally needs verifyBuiltImports." });
    return { result, schema(file, name) {
        const info = entry(file, name);
        return freezeData({ parameters: info.parameters, result: info.result, nodes });
    }, runJson(file, name, text) {
        if (typeof text !== "string") throw new Error("JSON ingress requires primitive text; host object coercion is forbidden");
        if (text.length > 1048576) fail("RESOURCE_LIMIT", undefined, "JSON text exceeds the input resource policy");
        const info = entry(file, name);
        if (![...info.parameters, info.result].every(id => closed(id))) throw new Error("Public entry has an unresolved generic data schema");
        const raw = JSON.parse(text);
        boundData(raw);
        if (!Array.isArray(raw) || raw.length !== info.parameters.length) throw new Error("JSON argument tuple has wrong arity");
        const budget = { steps: 0 };
        const input = Object.freeze(info.parameters.map((id, index) => decode(id, raw[index], budget)));
        const branchTrace = [], fuel = { steps: 0 };
        const evaluated = evaluate(info, input, branchTrace, fuel);
        boundData(evaluated);
        const output = decode(info.result, evaluated, { steps: 0 });
        return freezeData({ entry: { file, name }, input, output, branchTrace, steps: fuel.steps,
            schema: { parameters: info.parameters, result: info.result, nodes }, sourceHashes: result.sourceHashes });
    } };
}

async function main() {
    const here = dirname(fileURLToPath(import.meta.url));
    const selections = [
        ["accepted-list", true], ["accepted-record", true],
        ["recursion-original", false, "NONDECREASING_RECURSION"],
        ["recursion-boxed", false, "NONDECREASING_RECURSION"],
        ["recursion-rebuilt", false, "NONDECREASING_RECURSION"],
        ["recursion-alternating", false, "INCONSISTENT_DECREASE"],
        ["mutual-recursion", false, "MUTUAL_RECURSION"],
        ["hidden-effect-branch", false, "UNKNOWN_CALL"],
        ["callable-data-schema", false, "CALLABLE_DATA"],
        ["accessor-schema", false, "CALLABLE_DATA"],
        ["ambient-structured-capture", false, "AMBIENT_STRUCTURED_CAPTURE"],
        ["mutation-branch", false, "BODY_GRAMMAR"],
        ["assertion", false, "UNSUPPORTED_EXPRESSION"],
        ["native-async", false, "PARAMETER_GRAMMAR"],
    ];
    const cases = [];
    const list = values => values.reduceRight((tail, value) => ["cons", value, tail], ["nil"]);
    for (const [name, accepted, code] of selections) {
        const directory = join(here, "pure-adt-fixtures", name);
        const gates = ["check", "build", "lint"].map(command => {
            const run = spawnSync(command, [], { cwd: directory, encoding: "utf8", maxBuffer: 10 * 1024 * 1024 });
            if (command !== "lint") assert.equal(run.status, 0, `${name} ${command}: ${run.stdout}${run.stderr}`);
            return { command, exitCode: run.status, signal: run.signal, stdout: run.stdout, stderr: run.stderr };
        });
        const checked = inspectAdtProject(directory);
        assert.equal(checked.result.accepted, accepted, `${name}: ${JSON.stringify(checked.result.issues)}`);
        if (code) assert.ok(checked.result.issues.some(issue => issue.code === code), `${name} needs ${code}`);
        const record = { name, gates, admission: checked.result };
        if (accepted) {
            record.builtImports = verifyBuiltImports(directory, checked.result);
            const compiled = await import(pathToFileURL(join(directory, "dist/probe/probe.js")).href);
            const inputs = name === "accepted-list" ? [[], ["a"], ["a", "b", "c"], Array.from({ length: 10 }, (_, index) => String(index))].map(values => [list(values)]) : [[{ left: "a", right: "b" }, "left"], [{ left: "a", right: "b" }, "right"]];
            record.parity = inputs.map(input => {
                const run = checked.runJson("src/probe/probe.ts", "build", JSON.stringify(input));
                const actual = compiled.build(...run.input);
                assert.deepEqual(actual, run.output);
                return { input: run.input, output: run.output, builtRuntime: actual, steps: run.steps, branchTrace: run.branchTrace };
            });
            const invalid = name === "accepted-list" ? [[["nil", "extra"]], [["cons", "x", ["wrong"]]]] : [[{ left: "a", right: "b", extra: "c" }, "left"], [{ left: "a", right: "b" }, "outside"]];
            for (const input of invalid) assert.throws(() => checked.runJson("src/probe/probe.ts", "build", JSON.stringify(input)), error => error.code === "DATA_DOMAIN");
            record.invalidJsonArgumentsRejected = invalid;
        }
        cases.push(record);
    }
    const literal = inspectAdtProject(join(here, "pure-ts-fixtures/accepted-literal-domain"));
    assert.equal(literal.result.accepted, true);
    const schema = literal.schema("src/probe/probe.ts", "onlyRead");
    assert.throws(() => Object.assign(schema.nodes[schema.parameters[0]], { kind: "scalar", name: "string" }), TypeError);
    assert.throws(() => Object.assign(literal.result, { accepted: false }), TypeError);
    assert.throws(() => literal.runJson("src/probe/probe.ts", "onlyRead", '["outside"]'), error => error.code === "DATA_DOMAIN");
    assert.throws(() => literal.runJson("src/probe/probe.ts", "build", '["read"]'), /unresolved generic/);
    let coerced = 0;
    assert.throws(() => literal.runJson("src/probe/probe.ts", "onlyRead", { toString() { coerced++; return '["read"]'; } }), /primitive text/);
    assert.equal(coerced, 0);
    const regressions = { schemaMutationRejected: true, publicResultMutationRejected: true,
        unresolvedGenericEntryRejected: true, outOfDomainLiteralRejected: true, nonTextCoercions: coerced,
        validLiteral: literal.runJson("src/probe/probe.ts", "onlyRead", '["read"]').output };
    const generatorDirectory = join(here, "cases/51-generator-invariants");
    const generator = inspectAdtProject(generatorDirectory);
    assert.equal(generator.result.accepted, true, JSON.stringify(generator.result.issues));
    const queue = list(Array.from({ length: 125 }, () => ["q1", "next", "undefined"]));
    const active = ["active", ["yield-first", "q0"], queue, ["nil"]];
    const before = generator.runJson("src/generator/generator.ts", "trace", JSON.stringify([active]));
    const after = generator.runJson("src/generator/generator.ts", "enqueue", JSON.stringify([active, ["q2", "next", "next-a"]]));
    const reread = generator.runJson("src/generator/generator.ts", "trace", JSON.stringify([after.output]));
    assert.deepEqual(before.output, reread.output);
    const tooDeep = ["active", ["yield-first", "q0"], list(Array.from({ length: 260 }, () => ["q1", "next", "undefined"])), ["nil"]];
    assert.throws(() => generator.runJson("src/generator/generator.ts", "trace", JSON.stringify([tooDeep])), error => error.code === "RESOURCE_LIMIT");
    const output = { schemaVersion: 1, command: "nix develop path:. --command node pure-adt-checker.mjs",
        sourceSha256: hash(readFileSync(fileURLToPath(import.meta.url))), compilerVersion: ts.version, compilerPath,
        nodeVersion: process.version, passed: cases.length, failed: 0, cases, regressions,
        actualStage: { directory: "cases/51-generator-invariants", admission: generator.result,
            resourceRegression: { inputQueueLength: 125, outputQueueLength: 126, outputReadmitted: true, overflowingQueueLength: 260, overflowCode: "RESOURCE_LIMIT", typeNonmembership: false },
            parityEvidence: "The case51 owner records all decoded-input interpreted/emitted/native comparisons separately in the generator evidence report" },
        limitations: ["Additional purity/data/termination gate only; full production lint remains independent", "Official check is the type-correctness premise; this checker does not independently prove expression subtyping or generic substitution", "Generic helper variables remain variables; public entries with unresolved input/result schemas reject", "All admitted source bodies and both branches are checked even when a branch is unexercised", "Recursion certificate is one fixed decreasing formal slot per function; mutual recursion and helper-returned descent are excluded", "Input graphs are fresh finite acyclic plain data reconstructed from text JSON; compiled parity is only claimed for those decoded inputs", "Input and output decoding validates declared schemas; unsupported syntax rejection is not a semantic impurity claim", "Resource bounds produce RESOURCE_LIMIT separately from DATA_DOMAIN; no closure under arbitrarily large repeated transitions is claimed", "JSON data observations are compared, not JavaScript reference identity or contextual equivalence", "Source, compiler, runtime and dependency preconditions remain explicit; no native async scheduling theorem is claimed"] };
    writeFileSync(join(here, "pure-adt-checker-results.json"), JSON.stringify(output, null, 2) + "\n");
    console.log(JSON.stringify({ passed: output.passed, failed: 0, admittedStage: output.actualStage.admission.accepted, regressions }));
}
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) await main();
