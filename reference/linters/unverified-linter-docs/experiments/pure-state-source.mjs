import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { parseWire, stringifyWire } from "./pure-number-wire.mjs";
import { verifyBuiltImports } from "./pure-ts-checker.mjs";

// Migration semantics for an explicitly bounded imperative source fragment.
// Acceptance is NOT the pure-authoring gate. All continuations are data, and
// external callables remain requests; this module never invokes one.
const binary = process.env.PATH.split(":").map(path => join(path, "linter-ts")).find(existsSync);
assert.ok(binary?.startsWith("/nix/store/"), "Enter the experiments Nix shell");
const compilerPath = resolve(dirname(binary), "../lib/node_modules/linter-ts/node_modules/typescript/lib/typescript.js");
const ts = createRequire(import.meta.url)(compilerPath);
const hash = value => createHash("sha256").update(value).digest("hex");
const freeze = value => { if (value !== null && typeof value === "object") { Object.values(value).forEach(freeze); Object.freeze(value); } return value; };
const fail = (code, message, node) => { const error = new Error(message); Object.assign(error, { code, node }); throw error; };
const walk = path => readdirSync(path, { withFileTypes: true }).flatMap(item => item.isDirectory() ? walk(join(path, item.name)) : [join(path, item.name)]);
const U = freeze({ undefined: true });
const keys = (value, expected) => value !== null && typeof value === "object" && !Array.isArray(value)
    && Object.keys(value).sort().join("|") === [...expected].sort().join("|");
const isRef = value => keys(value, ["ref"]) && Number.isSafeInteger(value.ref) && value.ref >= 0;
const primitive = value => value === null || ["string", "number", "boolean"].includes(typeof value) || keys(value, ["undefined"]) && value.undefined === true;
const truth = value => keys(value, ["undefined"]) ? false : typeof value === "object" && value !== null ? true : Boolean(value);
const equals = (left, right) => isRef(left) && isRef(right) ? left.ref === right.ref
    : keys(left, ["undefined"]) && keys(right, ["undefined"]) ? true
    : keys(left, ["capability"]) && keys(right, ["capability"]) ? left.capability === right.capability
    : keys(left, ["opaque"]) && keys(right, ["opaque"]) ? left.opaque === right.opaque : left === right;
const MAX_STEPS = 100000;

export function inspectStateSourceProject(directory) {
    const root = resolve(directory);
    const inventory = walk(join(root, "src"));
    const files = inventory.filter(path => path.endsWith(".ts")).sort();
    const owned = new Set(files);
    const program = ts.createProgram(files, { target: ts.ScriptTarget.ESNext, module: ts.ModuleKind.NodeNext,
        moduleResolution: ts.ModuleResolutionKind.NodeNext, strict: true, noUncheckedIndexedAccess: true,
        allowImportingTsExtensions: true, noEmit: true });
    const checker = program.getTypeChecker();
    const issues = [], functions = [], nodes = [], schemas = [], imports = [], globals = [], exported = {};
    for (const file of inventory.filter(path => /\.(tsx|jsx|js|mjs|cjs)$/.test(path))) issues.push({ code: "SOURCE_FILE", detail: "Only owned .ts source files are admitted", file: relative(root, file) });
    for (const file of files) if (/@ts-(ignore|expect-error|nocheck)\b/.test(readFileSync(file, "utf8"))) issues.push({ code: "SOURCE_SUPPRESSION", detail: "Compiler suppressions are outside migration admission", file: relative(root, file) });
    for (const diagnostic of program.getSyntacticDiagnostics()) issues.push({ code: "SOURCE_PARSE", detail: ts.flattenDiagnosticMessageText(diagnostic.messageText, " ") });
    const symbols = new Map(), typeIds = new Map(), arrowIds = new Map();
    const at = node => { const sf = node.getSourceFile(), lc = sf.getLineAndCharacterOfPosition(node.getStart()); return { file: relative(root, sf.fileName), line: lc.line + 1, column: lc.character + 1 }; };
    const symbolAt = node => { const symbol = checker.getSymbolAtLocation(node); return symbol?.flags & ts.SymbolFlags.Alias ? checker.getAliasedSymbol(symbol) : symbol; };
    const binding = node => {
        const symbol = symbolAt(node);
        if (!symbol) fail("UNRESOLVED_BINDING", "A source binding is required", node);
        if (!symbols.has(symbol)) {
            const declaration = symbol.valueDeclaration ?? symbol.declarations?.[0];
            if (!declaration || !owned.has(declaration.getSourceFile().fileName)) fail("FOREIGN_BINDING", "Runtime bindings must be owned source or an explicitly recognized intrinsic", node);
            symbols.set(symbol, `${relative(root, declaration.getSourceFile().fileName)}:${declaration.getStart()}`);
        }
        return symbols.get(symbol);
    };
    function schema(type) {
        if (typeIds.has(type)) return typeIds.get(type);
        const id = schemas.length; typeIds.set(type, id); schemas.push({ kind: "pending" });
        let value;
        if (type.flags & ts.TypeFlags.TypeParameter) {
            const bound = checker.getBaseConstraintOfType(type);
            value = { kind: "variable", name: checker.typeToString(type), bound: bound ? schema(bound) : null };
        } else if (type.isUnion()) value = { kind: "union", choices: type.types.map(schema) };
        else if (type.flags & ts.TypeFlags.StringLiteral) value = { kind: "literal", value: type.value };
        else if (type.flags & ts.TypeFlags.NumberLiteral) value = { kind: "literal", value: type.value };
        else if (type.flags & ts.TypeFlags.BooleanLiteral) value = { kind: "literal", value: type.intrinsicName === "true" };
        else if (type.flags & ts.TypeFlags.Null) value = { kind: "literal", value: null };
        else if (type.flags & ts.TypeFlags.Undefined) value = { kind: "undefined" };
        else if (type.flags & ts.TypeFlags.Void) value = { kind: "void" };
        else if (type.flags & ts.TypeFlags.Number) value = { kind: "scalar", name: "number" };
        else if (type.flags & ts.TypeFlags.String) value = { kind: "scalar", name: "string" };
        else if (type.flags & ts.TypeFlags.Boolean) value = { kind: "scalar", name: "boolean" };
        else if (type.flags & ts.TypeFlags.Never) value = { kind: "never" };
        else if (checker.isTupleType(type)) {
            if (type.target.elementFlags.some(flag => flag !== ts.ElementFlags.Required)) fail("SOURCE_SCHEMA", "Only fixed required source tuple fields are supported");
            value = { kind: "tuple", items: checker.getTypeArguments(type).map(schema) };
        } else if (type.getCallSignatures().length) value = { kind: "callable", signature: checker.typeToString(type) };
        else if (checker.isArrayType(type)) value = { kind: "array", item: schema(checker.getTypeArguments(type)[0]) };
        else if (type.flags & (ts.TypeFlags.Unknown | ts.TypeFlags.Any)) value = { kind: "opaque", name: checker.typeToString(type) };
        else value = { kind: "opaque", name: checker.typeToString(type) };
        schemas[id] = value; return id;
    }
    const add = (node, term) => { const id = nodes.length; nodes.push({ ...term, source: at(node) }); return id; };
    const literal = (node, value) => add(node, { kind: "literal", value });
    function tupleAccess(node) {
        if (!ts.isElementAccessExpression(node) || !ts.isNumericLiteral(node.argumentExpression)) fail("SOURCE_REFERENCE", "Only literal tuple indexes are supported lvalues", node);
        const index = Number(node.argumentExpression.text);
        if (!Number.isSafeInteger(index) || index < 0) fail("SOURCE_REFERENCE", "Tuple index must be a nonnegative integer", node);
        const safe = type => type.flags & ts.TypeFlags.TypeParameter ? safe(checker.getBaseConstraintOfType(type))
            : type.isUnion() ? type.types.every(safe) : checker.isTupleType(type) && index < checker.getTypeArguments(type).length;
        if (!safe(checker.getTypeAtLocation(node.expression))) fail("SOURCE_REFERENCE", "Indexing requires a statically bounded owned tuple shape", node);
        return { base: expression(node.expression), index };
    }
    function intrinsic(node) {
        if (!ts.isPropertyAccessExpression(node) || node.name.text !== "max" || !ts.isIdentifier(node.expression) || node.expression.text !== "Math") return false;
        const symbol = checker.getSymbolAtLocation(node.expression), property = checker.getSymbolAtLocation(node.name);
        return Boolean(symbol?.declarations?.length && property?.declarations?.length
            && symbol.declarations.every(decl => /\/typescript\/lib\/lib\.[^/]+\.d\.ts$/.test(decl.getSourceFile().fileName))
            && property.declarations.every(decl => /\/typescript\/lib\/lib\.[^/]+\.d\.ts$/.test(decl.getSourceFile().fileName)));
    }
    function expression(node) {
        if (ts.isParenthesizedExpression(node)) return expression(node.expression);
        if (ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node)) return literal(node, node.text);
        if (ts.isNumericLiteral(node)) return literal(node, Number(node.text));
        if (node.kind === ts.SyntaxKind.TrueKeyword || node.kind === ts.SyntaxKind.FalseKeyword) return literal(node, node.kind === ts.SyntaxKind.TrueKeyword);
        if (node.kind === ts.SyntaxKind.NullKeyword) return literal(node, null);
        if (ts.isIdentifier(node)) {
            if (node.text === "undefined" && (!symbolAt(node)?.valueDeclaration || !owned.has(symbolAt(node).valueDeclaration.getSourceFile().fileName))) return literal(node, U);
            return add(node, { kind: "variable", binding: binding(node) });
        }
        if (ts.isArrayLiteralExpression(node)) {
            if (node.elements.some(ts.isSpreadElement) || node.elements.some(ts.isOmittedExpression)) fail("SOURCE_ARRAY", "Array literals must be dense with fixed ordinary fields", node);
            return add(node, { kind: "array", items: node.elements.map(expression), schema: schema(checker.getTypeAtLocation(node)) });
        }
        if (ts.isArrowFunction(node)) {
            if (node.modifiers?.some(mod => mod.kind === ts.SyntaxKind.AsyncKeyword)) fail("SOURCE_ASYNC", "Async scheduling is outside this synchronous migration fragment", node);
            if (node.parameters.length !== 1 || !node.parameters[0].dotDotDotToken || !ts.isIdentifier(node.parameters[0].name)) fail("SOURCE_PARAMETER", "One identifier rest parameter is required", node);
            if (node.parameters[0].initializer || node.parameters[0].questionToken) fail("SOURCE_PARAMETER", "Defaults and optional parameters are unsupported", node);
            if (arrowIds.has(node)) return add(node, { kind: "closure", code: arrowIds.get(node) });
            const id = functions.length; arrowIds.set(node, id); functions.push(null);
            const parameter = node.parameters[0];
            // This environment representation captures existing const bindings.
            // Forward local captures need lexical cells/TDZ semantics and stay unknown.
            const captureCheck = item => {
                if (ts.isIdentifier(item)) {
                    const declaration = symbolAt(item)?.valueDeclaration;
                    if (declaration && ts.isVariableDeclaration(declaration)) {
                        const top = declaration.parent?.parent?.parent;
                        if (top && !ts.isSourceFile(top) && declaration.initializer === node) fail("SOURCE_FORWARD_CAPTURE", "Self capture by a local initializer needs lexical binding-cell semantics", item);
                        if (top && !ts.isSourceFile(top) && declaration.getStart() <= node.getEnd()
                            && declaration.getStart() >= node.getStart()) {
                            // Local declarations within this arrow are evaluated normally.
                        } else if (top && !ts.isSourceFile(top) && declaration.getStart() >= node.getStart()) fail("SOURCE_FORWARD_CAPTURE", "Forward local closure capture is outside the environment fragment", item);
                    }
                }
                ts.forEachChild(item, captureCheck);
            };
            captureCheck(node.body);
            const body = ts.isBlock(node.body) ? statement(node.body) : add(node.body, { kind: "return", expression: expression(node.body) });
            functions[id] = { code: id, ...at(node), parameter: binding(parameter.name), parameterSchema: schema(checker.getTypeAtLocation(parameter.name)), body,
                returnSchema: schema(checker.getReturnTypeOfSignature(checker.getSignatureFromDeclaration(node))), syntaxSha256: hash(node.getText()) };
            return add(node, { kind: "closure", code: id });
        }
        if (ts.isElementAccessExpression(node)) return add(node, { kind: "get", ...tupleAccess(node) });
        if (ts.isPrefixUnaryExpression(node) && node.operator === ts.SyntaxKind.MinusToken) return add(node, { kind: "unary", operator: "-", expression: expression(node.operand) });
        if (ts.isBinaryExpression(node)) {
            const operator = node.operatorToken.getText();
            if (["=", "+=", "-=", "*=", "/="].includes(operator)) return add(node, { kind: "assign", operator, ...tupleAccess(node.left), right: expression(node.right) });
            if (!["+", "-", "*", "/", ">", ">=", "<", "<=", "===", "!=="].includes(operator)) fail("SOURCE_OPERATOR", `Unsupported source operator ${operator}`, node);
            return add(node, { kind: "binary", operator, left: expression(node.left), right: expression(node.right) });
        }
        if (ts.isConditionalExpression(node)) return add(node, { kind: "conditional", condition: expression(node.condition), yes: expression(node.whenTrue), no: expression(node.whenFalse) });
        if (ts.isCallExpression(node)) {
            let callee = node.expression;
            while (ts.isParenthesizedExpression(callee)) callee = callee.expression;
            const args = node.arguments.map(arg => ({ spread: ts.isSpreadElement(arg), expression: expression(ts.isSpreadElement(arg) ? arg.expression : arg) }));
            const resultSchema = schema(checker.getTypeAtLocation(node));
            if (intrinsic(callee)) {
                if (args.length !== 2 || args.some(arg => arg.spread)) fail("SOURCE_INTRINSIC", "The measured intrinsic is Math.max with two numeric arguments", node);
                return add(node, { kind: "intrinsic", intrinsic: "Math.max", args, resultSchema, binding: { object: checker.getSymbolAtLocation(callee.expression).declarations.map(at), property: checker.getSymbolAtLocation(callee.name).declarations.map(at) } });
            }
            if (ts.isElementAccessExpression(callee)) return add(node, { kind: "call-member", ...tupleAccess(callee), args, resultSchema });
            return add(node, { kind: "call", callee: expression(callee), args, resultSchema });
        }
        fail("SOURCE_EXPRESSION", `Unsupported source expression ${ts.SyntaxKind[node.kind]}`, node);
    }
    function statement(node) {
        if (ts.isBlock(node)) return add(node, { kind: "block", statements: node.statements.map(statement) });
        if (ts.isVariableStatement(node)) {
            if (node.modifiers?.some(modifier => modifier.kind === ts.SyntaxKind.DeclareKeyword)) fail("SOURCE_AMBIENT", "Ambient declarations have no source runtime initializer", node);
            if (node.declarationList.flags !== ts.NodeFlags.Const) fail("SOURCE_BINDING", "Only ordinary const declarations are supported; using/await using and mutable bindings are excluded", node);
            return add(node, { kind: "declare", declarations: node.declarationList.declarations.map(decl => {
                if (!ts.isIdentifier(decl.name) || !decl.initializer) fail("SOURCE_BINDING", "Const bindings require identifiers and initializers", decl);
                return { binding: binding(decl.name), expression: expression(decl.initializer), schema: schema(checker.getTypeAtLocation(decl.name)) };
            }) });
        }
        if (ts.isReturnStatement(node)) return add(node, { kind: "return", expression: node.expression ? expression(node.expression) : literal(node, U) });
        if (ts.isThrowStatement(node)) return add(node, { kind: "throw", expression: expression(node.expression) });
        if (ts.isExpressionStatement(node)) return add(node, { kind: "discard", expression: expression(node.expression) });
        if (ts.isIfStatement(node)) return add(node, { kind: "if", condition: expression(node.expression), yes: statement(node.thenStatement), no: node.elseStatement ? statement(node.elseStatement) : null });
        fail("SOURCE_STATEMENT", `Unsupported source statement ${ts.SyntaxKind[node.kind]}`, node);
    }
    function ground(node) {
        if (ts.isArrowFunction(node)) return true;
        if (ts.isArrayLiteralExpression(node)) return node.elements.every(ground);
        if (ts.isParenthesizedExpression(node)) return ground(node.expression);
        return ts.isStringLiteral(node) || ts.isNumericLiteral(node) || [ts.SyntaxKind.TrueKeyword, ts.SyntaxKind.FalseKeyword, ts.SyntaxKind.NullKeyword].includes(node.kind)
            || ts.isPrefixUnaryExpression(node) && node.operator === ts.SyntaxKind.MinusToken && ts.isNumericLiteral(node.operand);
    }
    const sources = files.map(file => program.getSourceFile(file));
    for (const source of sources) for (const node of source.statements) {
        try {
            if (ts.isImportDeclaration(node)) {
                if (node.importClause?.isTypeOnly) continue;
                const elements = node.importClause?.namedBindings;
                if (!elements || !ts.isNamedImports(elements) || node.importClause.name) fail("SOURCE_IMPORT", "Only named owned imports or type-only imports are supported", node);
                if (!elements.elements.length || elements.elements.every(item => item.isTypeOnly)) fail("SOURCE_IMPORT", "Empty or inline-type-only import declarations still evaluate modules; use import type", node);
                const specifier = node.moduleSpecifier.text;
                if (!/^\.{1,2}\//.test(specifier) || !specifier.endsWith(".ts")) fail("SOURCE_IMPORT", "Runtime edges must be explicit relative .ts source files", node);
                const destination = resolve(dirname(source.fileName), specifier);
                if (!owned.has(destination)) fail("SOURCE_IMPORT", "Runtime import leaves owned source", node);
                imports.push({ from: relative(root, source.fileName), to: relative(root, destination), specifier,
                    file: relative(root, source.fileName), expectedEmittedSpecifier: specifier.replace(/\.ts$/, ".js"), expectedEmittedTarget: relative(root, destination).replace(/^src\//, "dist/").replace(/\.ts$/, ".js") });
                for (const item of elements.elements.filter(item => !item.isTypeOnly)) binding(item.name);
            } else if (ts.isVariableStatement(node)) {
                for (const declaration of node.declarationList.declarations) if (!declaration.initializer || !ground(declaration.initializer)) fail("SOURCE_INITIALIZATION", "Module values must be ground inert literals/tuples or arrows; no top-level execution", declaration);
                globals.push({ file: relative(root, source.fileName), statement: statement(node) });
            } else if (ts.isTypeAliasDeclaration(node) || ts.isInterfaceDeclaration(node)) {
                // Types are compiler inputs, not runtime permissions.
            } else if (ts.isExportDeclaration(node) && !node.moduleSpecifier) {
                if (node.isTypeOnly) continue;
            } else fail("SOURCE_MODULE", `Unsupported module statement ${ts.SyntaxKind[node.kind]}`, node);
        } catch (error) { issues.push({ code: error.code ?? "CHECKER_ERROR", detail: error.message, ...(error.node ? at(error.node) : at(node)) }); }
    }
    for (const source of sources) {
        const module = checker.getSymbolAtLocation(source);
        if (!module) continue;
        for (const entry of checker.getExportsOfModule(module)) {
            const symbol = entry.flags & ts.SymbolFlags.Alias ? checker.getAliasedSymbol(entry) : entry;
            if (symbols.has(symbol)) exported[`${relative(root, source.fileName)}#${entry.name}`] = symbols.get(symbol);
        }
    }
    // Runtime cycles would require TDZ/module-execution semantics not supplied here.
    const visited = new Set(), visiting = new Set(), order = [];
    function visit(file) {
        if (visiting.has(file)) fail("SOURCE_IMPORT_CYCLE", "Runtime import cycles are outside this fragment");
        if (visited.has(file)) return;
        visiting.add(file); for (const edge of imports.filter(edge => edge.from === file)) visit(edge.to);
        visiting.delete(file); visited.add(file); order.push(file);
    }
    try { for (const file of files) visit(relative(root, file)); } catch (error) { issues.push({ code: error.code, detail: error.message }); }
    globals.sort((a, b) => order.indexOf(a.file) - order.indexOf(b.file));
    const sourceHashes = files.map(file => ({ file: relative(root, file), sha256: hash(readFileSync(file)) }));
    const configHashes = ["CONFIG.pkl", "package.json", "tsconfig.json", "tsconfig.build.json"].filter(file => existsSync(join(root, file))).map(file => ({ file, sha256: hash(readFileSync(join(root, file))) }));
    const ir = { nodes, functions, schemas, globals, exported, imports };
    const irSha256 = hash(stringifyWire(ir));
    const result = freeze({ accepted: issues.length === 0, purpose: "imperative-source-migration-only", issues,
        sourceHashes, configHashes, irSha256, functions, schemas, imports, exports: exported,
        sourceGrammar: ["one-rest const arrows and owned closures", "ground module initialization", "fresh dense tuples and alias references", "literal-index reads/writes", "numeric binary64 scalar operators", "if/ternary/return/throw", "left-to-right direct and tuple-member calls", "owned named .ts imports", "symbol-resolved standard Math.max"],
        excluded: ["arbitrary host objects/functions", "accessors/proxies/prototype changes", "async/await/generators", "loops", "try/catch/finally", "ordinary functions/this/arguments", "dynamic property/index access", "destructuring", "mutable variable bindings", "unowned calls except explicit ingress capabilities"],
        trust: ["official check is a separate required source typing gate", "TypeScript binder and type queries", "runtime variable schemas check bound membership, not parametric correlation", "this structural extractor and CEK interpreter", "native binary64 operators and intact standard Math.max", "source-to-emitted correspondence is measured separately", "scheduler selects latest branch; lineage is not linear ownership"],
        kernelSha256: hash(readFileSync(fileURLToPath(import.meta.url))), compilerSha256: hash(readFileSync(compilerPath)), stepLimit: MAX_STEPS });
    const worlds = new WeakMap(), requests = new WeakSet(), references = new WeakMap(), allocationTokens = new WeakMap();
    const cellToken = cell => { if (!allocationTokens.has(cell)) allocationTokens.set(cell, Object.freeze({})); return allocationTokens.get(cell); };
    const makeRef = (id, cell) => { const ref = freeze({ ref: id }); references.set(ref, cellToken(cell)); return ref; };
    function requireAccepted() { if (!result.accepted) fail("MIGRATION_UNKNOWN", "Source lies outside the migration grammar"); for (const item of sourceHashes) if (hash(readFileSync(join(root, item.file))) !== item.sha256) fail("SOURCE_CHANGED", "Source changed after inspection"); }
    function requireWorld(world) { if (!worlds.has(world)) fail("WORLD_PROVENANCE", "World must be an immutable result of this inspector"); }
    function finalize(world, parent) {
        // Even a no-write completion gets a fresh version. Reusing world here
        // would overwrite its ancestry with a self-edge when parent===world.
        const out = freeze({ ...world }); worlds.set(out, { parent });
        return out;
    }
    function getCell(world, ref) {
        if (!isRef(ref) || ref.ref >= world.heap.length) fail("VALUE_REFERENCE", "Invalid heap reference");
        const cell = world.heap[ref.ref];
        if (!references.has(ref) || references.get(ref) !== cellToken(cell)) fail("VALUE_REFERENCE", "Reference belongs to a different allocation branch");
        return cell;
    }
    function read(world, ref, index) {
        const cell = getCell(world, ref);
        if (cell.kind !== "tuple" || index >= cell.items.length) fail("TUPLE_LOCATION", "Tuple location is outside its fixed allocation");
        return cell.items[index];
    }
    function alloc(world, cell) { const ref = makeRef(world.heap.length, cell); return [{ ...world, heap: [...world.heap, cell] }, ref]; }
    function write(world, ref, index, value) {
        const cell = getCell(world, ref); read(world, ref, index);
        const replacement = { ...cell, items: cell.items.map((old, slot) => slot === index ? value : old) };
        allocationTokens.set(replacement, cellToken(cell));
        return { ...world, heap: world.heap.map((item, at) => at === ref.ref ? replacement : item) };
    }
    function valueFromWire(value, world, references = null) {
        if (primitive(value)) return value;
        if (keys(value, ["ref"])) {
            const id = references ? references.get(value.ref) : value.ref;
            if (!Number.isSafeInteger(id) || id < 0 || id >= world.heap.length) fail("VALUE_REFERENCE", "Unknown graph reference");
            return makeRef(id, world.heap[id]);
        }
        if (keys(value, ["capability"]) && typeof value.capability === "string" && value.capability.length > 0) return freeze({ capability: value.capability });
        if (keys(value, ["opaque"]) && typeof value.opaque === "string") return freeze({ opaque: value.opaque });
        fail("VALUE_DOMAIN", "Model values must be scalars, location refs, opaque handles, or capability handles");
    }
    function matches(world, value, id, seen = new Set()) {
        const node = schemas[id];
        if (!node) fail("SOURCE_SCHEMA", "Missing source schema");
        if (node.kind === "variable") return node.bound === null || matches(world, value, node.bound, seen);
        if (node.kind === "union") return node.choices.some(choice => matches(world, value, choice, new Set(seen)));
        if (node.kind === "literal") return value === node.value;
        if (node.kind === "undefined") return keys(value, ["undefined"]) && value.undefined === true;
        if (node.kind === "void") return true; // Contextual void permits an ignored runtime result.
        if (node.kind === "scalar") return typeof value === node.name;
        if (node.kind === "opaque") return true;
        if (node.kind === "callable") return keys(value, ["capability"]) || isRef(value) && getCell(world, value).kind === "closure";
        if (node.kind === "tuple" || node.kind === "array") {
            if (!isRef(value)) return false;
            const cell = getCell(world, value); if (cell.kind !== "tuple") return false;
            const key = `${id}:${value.ref}`; if (seen.has(key)) return true; seen.add(key);
            return node.kind === "tuple" ? cell.items.length === node.items.length && cell.items.every((item, index) => matches(world, item, node.items[index], seen))
                : cell.items.every(item => matches(world, item, node.item, seen));
        }
        return false;
    }
    function numeric(operator, left, right) {
        if (operator === "===") return equals(left, right);
        if (operator === "!==") return !equals(left, right);
        if (typeof left !== "number" || typeof right !== "number") fail("NUMERIC_DOMAIN", "Numeric operations require primitive Numbers; coercion is excluded");
        switch (operator) {
            case "+": return left + right; case "-": return left - right; case "*": return left * right; case "/": return left / right;
            case ">": return left > right; case ">=": return left >= right; case "<": return left < right; case "<=": return left <= right;
            default: fail("SOURCE_OPERATOR", "Unknown numeric operation");
        }
    }
    function run(initial, parent) {
        let { world, control, env, stack } = initial, steps = 0;
        const topReturnSchema = initial.topReturnSchema ?? null;
        const trace = [];
        const evaluate = (id, nextEnv = env) => { control = { kind: "eval", id }; env = nextEnv; };
        const value = item => { control = { kind: "value", value: item }; };
        const statementDone = () => { control = { kind: "statement-done" }; };
        const push = frame => { stack = [...stack, frame]; };
        function invoke(callee, receiver, args, resultSchema) {
            if (keys(callee, ["capability"])) {
                const frozenWorld = finalize(world, parent);
                const answer = freeze({ kind: "request", world: frozenWorld,
                    request: { capability: callee.capability, receiver, arguments: args, resultSchema },
                    continuation: { env, stack, topReturnSchema }, steps, trace });
                requests.add(answer); return answer;
            }
            const cell = getCell(world, callee);
            if (cell.kind !== "closure") fail("CALL_TARGET", "Only owned closure refs and explicit capabilities are callable");
            const code = functions[cell.value.code];
            let rest; [world, rest] = alloc(world, { kind: "tuple", items: args });
            if (!matches(world, rest, code.parameterSchema)) fail("CALL_DOMAIN", "Arguments do not match the source rest parameter bound");
            push({ kind: "call-return", env, returnSchema: code.returnSchema, resultSchema });
            env = { ...cell.value.environment, [code.parameter]: rest };
            evaluate(code.body); return null;
        }
        function beginArguments(args, callee, receiver, resultSchema, intrinsicName = null) {
            if (!args.length) return invoke(callee, receiver, [], resultSchema);
            push({ kind: "arguments", args, index: 0, values: [], callee, receiver, resultSchema, intrinsicName, env });
            evaluate(args[0].expression); return null;
        }
        while (++steps <= MAX_STEPS) {
            if (control.kind === "eval") {
                const node = nodes[control.id]; trace.push({ node: control.id, kind: node.kind });
                switch (node.kind) {
                    case "literal": value(node.value); break;
                    case "variable": {
                        const found = Object.hasOwn(env, node.binding) ? env[node.binding] : world.globals[node.binding];
                        if (found === undefined) fail("SOURCE_TDZ", "Binding read before initialization"); value(found); break;
                    }
                    case "closure": {
                        const closure = { code: node.code, environment: { ...env } }; let ref;
                        [world, ref] = alloc(world, { kind: "closure", value: closure }); value(ref); break;
                    }
                    case "array":
                        if (!node.items.length) { let ref; [world, ref] = alloc(world, { kind: "tuple", items: [] }); value(ref); }
                        else { push({ kind: "array", node, index: 0, values: [], env }); evaluate(node.items[0]); } break;
                    case "get": push({ kind: "get", index: node.index }); evaluate(node.base); break;
                    case "assign": push({ kind: "assign-reference", node, env }); evaluate(node.base); break;
                    case "unary": push({ kind: "unary", operator: node.operator }); evaluate(node.expression); break;
                    case "binary": push({ kind: "binary-left", node, env }); evaluate(node.left); break;
                    case "conditional": case "if": push({ kind: "condition", node, env }); evaluate(node.condition); break;
                    case "call": push({ kind: "callee", args: node.args, resultSchema: node.resultSchema, env }); evaluate(node.callee); break;
                    case "call-member": push({ kind: "member-callee", node, env }); evaluate(node.base); break;
                    case "intrinsic": beginArguments(node.args, null, U, node.resultSchema, node.intrinsic); break;
                    case "block":
                        if (!node.statements.length) statementDone();
                        else { push({ kind: "block", statements: node.statements, index: 0 }); evaluate(node.statements[0]); } break;
                    case "declare":
                        if (!node.declarations.length) statementDone();
                        else { push({ kind: "declare", declarations: node.declarations, index: 0 }); evaluate(node.declarations[0].expression); } break;
                    case "discard": push({ kind: "discard" }); evaluate(node.expression); break;
                    case "return": case "throw": push({ kind: "completion", completion: node.kind }); evaluate(node.expression); break;
                    default: fail("MACHINE_NODE", "Unknown extracted node");
                }
                continue;
            }
            if (control.kind === "completion") {
                if (control.completion === "throw") return freeze({ kind: "raised", world: finalize(world, parent), error: control.value, steps, trace });
                const boundary = stack.findLastIndex(frame => frame.kind === "call-return");
                if (boundary < 0) {
                    if (topReturnSchema !== null && !matches(world, control.value, topReturnSchema)) fail("RETURN_DOMAIN", "Result violates the source return-type bound");
                    return freeze({ kind: "done", world: finalize(world, parent), value: control.value, steps, trace });
                }
                const frame = stack[boundary];
                if (!matches(world, control.value, frame.returnSchema) || !matches(world, control.value, frame.resultSchema)) fail("RETURN_DOMAIN", "Owned call result violates its source result-type bound");
                stack = stack.slice(0, boundary); env = frame.env; value(control.value); continue;
            }
            if (!stack.length) {
                const output = control.kind === "value" ? control.value : U;
                if (topReturnSchema !== null && !matches(world, output, topReturnSchema)) fail("RETURN_DOMAIN", "Fallthrough violates the source return-type bound");
                return freeze({ kind: "done", world: finalize(world, parent), value: output, steps, trace });
            }
            const frame = stack[stack.length - 1]; stack = stack.slice(0, -1);
            const current = control.kind === "value" ? control.value : U;
            switch (frame.kind) {
                case "get": value(read(world, current, frame.index)); break;
                case "array": {
                    const values = [...frame.values, current], index = frame.index + 1;
                    if (index === frame.node.items.length) { let ref; [world, ref] = alloc(world, { kind: "tuple", items: values }); value(ref); }
                    else { push({ ...frame, values, index }); evaluate(frame.node.items[index], frame.env); } break;
                }
                case "assign-reference": {
                    const old = frame.node.operator === "=" ? U : read(world, current, frame.node.index);
                    // GetValue occurs before RHS; retaining only the location is insufficient for +=.
                    read(world, current, frame.node.index);
                    push({ kind: "assign-value", reference: current, index: frame.node.index, operator: frame.node.operator, old }); evaluate(frame.node.right, frame.env); break;
                }
                case "assign-value": {
                    const output = frame.operator === "=" ? current : numeric(frame.operator.slice(0, -1), frame.old, current);
                    world = write(world, frame.reference, frame.index, output); value(output); break;
                }
                case "unary": if (typeof current !== "number") fail("NUMERIC_DOMAIN", "Unary minus requires primitive Number"); value(-current); break;
                case "binary-left": push({ kind: "binary-right", left: current, operator: frame.node.operator }); evaluate(frame.node.right, frame.env); break;
                case "binary-right": value(numeric(frame.operator, frame.left, current)); break;
                case "condition": {
                    const selected = truth(current) ? frame.node.yes : frame.node.no;
                    if (selected === null) statementDone(); else evaluate(selected, frame.env); break;
                }
                case "callee": {
                    const answer = beginArguments(frame.args, current, U, frame.resultSchema); if (answer) return answer; break;
                }
                case "member-callee": {
                    const callee = read(world, current, frame.node.index);
                    const answer = beginArguments(frame.node.args, callee, current, frame.node.resultSchema); if (answer) return answer; break;
                }
                case "arguments": {
                    let added = [current];
                    if (frame.args[frame.index].spread) {
                        const cell = getCell(world, current); if (cell.kind !== "tuple") fail("SPREAD_DOMAIN", "Spread calls require an owned fixed tuple"); added = [...cell.items];
                    }
                    const values = [...frame.values, ...added], index = frame.index + 1;
                    if (index < frame.args.length) { push({ ...frame, values, index }); evaluate(frame.args[index].expression, frame.env); }
                    else if (frame.intrinsicName) {
                        if (values.some(item => typeof item !== "number")) fail("NUMERIC_DOMAIN", "Math.max requires primitive Numbers"); value(Math.max(...values));
                    } else { const answer = invoke(frame.callee, frame.receiver, values, frame.resultSchema); if (answer) return answer; } break;
                }
                case "block": {
                    const index = frame.index + 1;
                    if (index === frame.statements.length) statementDone(); else { push({ ...frame, index }); evaluate(frame.statements[index]); } break;
                }
                case "declare": {
                    const declaration = frame.declarations[frame.index];
                    if (!matches(world, current, declaration.schema)) fail("LOCAL_DOMAIN", "Local value violates its source type bound");
                    env = { ...env, [declaration.binding]: current };
                    const index = frame.index + 1;
                    if (index === frame.declarations.length) statementDone(); else { push({ ...frame, index }); evaluate(frame.declarations[index].expression); } break;
                }
                case "discard": statementDone(); break;
                case "completion": control = { kind: "completion", completion: frame.completion, value: current }; break;
                case "call-return":
                    if (!matches(world, U, frame.returnSchema) || !matches(world, U, frame.resultSchema)) fail("RETURN_DOMAIN", "Fallthrough violates the source return-type bound");
                    env = frame.env; value(U); break;
                default: fail("MACHINE_FRAME", "Unknown continuation frame");
            }
        }
        fail("RESOURCE_LIMIT", "Migration execution exceeded its explicit step budget");
    }
    function createWorld(graphText) {
        requireAccepted();
        const graph = parseWire(graphText);
        if (!keys(graph, ["cells", "roots"]) || !Array.isArray(graph.cells) || !Array.isArray(graph.roots)) fail("GRAPH_DOMAIN", "Expected cells and roots arrays");
        const referenceIds = new Map();
        for (const [id, cell] of graph.cells.entries()) {
            if (!keys(cell, ["id", "items"]) || typeof cell.id !== "string" || !Array.isArray(cell.items) || referenceIds.has(cell.id)) fail("GRAPH_DOMAIN", "Cells require distinct text IDs and ordinary items");
            referenceIds.set(cell.id, id);
        }
        let world = { project: irSha256, heap: graph.cells.map(cell => ({ kind: "tuple", items: [] })), globals: {} };
        world.heap.forEach(cellToken);
        world = { ...world, heap: graph.cells.map((cell, index) => {
            const replacement = { kind: "tuple", items: cell.items.map(item => valueFromWire(item, world, referenceIds)) };
            allocationTokens.set(replacement, cellToken(world.heap[index])); return replacement;
        }) };
        let answer = finalize(world, null);
        for (const global of globals) {
            const declaration = nodes[global.statement];
            for (const item of declaration.declarations) {
                const executed = run({ world: answer, control: { kind: "eval", id: item.expression }, env: {}, stack: [] }, answer);
                if (executed.kind !== "done") fail("SOURCE_INITIALIZATION", "Inert global initialization unexpectedly suspended");
                if (!matches(executed.world, executed.value, item.schema)) fail("GLOBAL_DOMAIN", "Global value violates its source type");
                answer = finalize({ ...executed.world, globals: { ...executed.world.globals, [item.binding]: executed.value } }, executed.world);
            }
        }
        return freeze({ world: answer, roots: graph.roots.map(item => valueFromWire(item, answer, referenceIds)) });
    }
    function call(world, target, argumentsText) {
        requireAccepted(); requireWorld(world);
        const decoded = parseWire(argumentsText);
        if (!Array.isArray(decoded)) fail("CALL_DOMAIN", "Arguments wire must encode an array of model values");
        const args = decoded.map(item => valueFromWire(item, world));
        let callee;
        if (typeof target === "string") {
            const name = exported[target]; if (!name) fail("CALL_EXPORT", "Unknown source export"); callee = world.globals[name];
        } else {
            // Only actual frozen references emitted by this engine may use this overload.
            if (!references.has(target)) fail("CALL_TARGET", "Use an exported entry or frozen owned closure reference");
            callee = target;
        }
        const cell = getCell(world, callee);
        if (cell.kind !== "closure") fail("CALL_TARGET", "Public entry must be owned code");
        const code = functions[cell.value.code]; let next, rest;
        [next, rest] = alloc(world, { kind: "tuple", items: args });
        if (!matches(next, rest, code.parameterSchema)) fail("CALL_DOMAIN", "Arguments do not match the source rest parameter bound");
        return run({ world: next, control: { kind: "eval", id: code.body }, env: { ...cell.value.environment, [code.parameter]: rest }, stack: [], topReturnSchema: code.returnSchema }, world);
    }
    function resume(request, world, completionText) {
        requireAccepted(); requireWorld(world);
        if (!requests.has(request)) fail("REQUEST_PROVENANCE", "Request must be a frozen suspension from this interpreter");
        let ancestor = world;
        while (ancestor && ancestor !== request.world) ancestor = worlds.get(ancestor)?.parent;
        if (!ancestor) fail("WORLD_LINEAGE", "Resume requires the request world or one of its descendants");
        const completion = parseWire(completionText);
        if (!keys(completion, ["kind", "value"]) || !["normal", "throw"].includes(completion.kind)) fail("COMPLETION_DOMAIN", "Expected normal or throw completion");
        const value = valueFromWire(completion.value, world);
        if (completion.kind === "normal" && !matches(world, value, request.request.resultSchema)) fail("REPLY_DOMAIN", "Normal host reply violates the source call-result schema");
        return run({ world, control: completion.kind === "throw" ? { kind: "completion", completion: "throw", value } : { kind: "value", value },
            env: request.continuation.env, stack: request.continuation.stack, topReturnSchema: request.continuation.topReturnSchema }, world);
    }
    function observe(world, ref) {
        requireWorld(world);
        if (!references.has(ref)) fail("VALUE_REFERENCE", "Observe requires an owned reference");
        const cell = getCell(world, ref);
        return freeze(cell.kind === "tuple" ? { kind: "tuple", items: [...cell.items] } : { kind: "closure", code: cell.value.code });
    }
    function exportValue(world, name) {
        requireAccepted(); requireWorld(world);
        if (typeof name !== "string" || !Object.hasOwn(exported, name)) fail("CALL_EXPORT", "Unknown source export");
        return world.globals[exported[name]];
    }
    function allocateTuple(world, itemsText) {
        requireAccepted(); requireWorld(world);
        const items = parseWire(itemsText);
        if (!Array.isArray(items)) fail("GRAPH_DOMAIN", "Tuple ingress must encode an array of model values");
        const decoded = items.map(item => valueFromWire(item, world));
        const [next, value] = alloc(world, { kind: "tuple", items: decoded });
        return freeze({ world: finalize(next, world), value });
    }
    function builtImports() { requireAccepted(); return verifyBuiltImports(root, { sourceHashes, importEdges: imports, accepted: true }); }
    return Object.freeze({ result, ir: freeze(ir), createWorld, call, resume, observe, exportValue, allocateTuple, verifyBuiltImports: builtImports });
}
