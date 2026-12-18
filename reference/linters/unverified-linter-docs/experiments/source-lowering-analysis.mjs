import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync, readdirSync, existsSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { inspectStateSourceProject } from "./pure-state-source.mjs";
import { numberAtom, stringifyWire } from "./pure-number-wire.mjs";

// Source-linked prerequisite metadata. No runtime emitter, points-to solver,
// allocation invariant, preservation proof or lowering-ready verdict is supplied.
const here = dirname(fileURLToPath(import.meta.url));
const hash = value => createHash("sha256").update(value).digest("hex");
const fileHash = path => hash(readFileSync(path));
const binary = process.env.PATH.split(":").map(path => join(path, "linter-ts")).find(existsSync);
assert.ok(binary?.startsWith("/nix/store/"), "Enter the experiments Nix shell");
const compilerPath = resolve(dirname(binary), "../lib/node_modules/linter-ts/node_modules/typescript/lib/typescript.js");
const ts = createRequire(import.meta.url)(compilerPath);
const loadedIdentities = ["pure-state-source.mjs", "pure-number-wire.mjs", "source-lowering-analysis.mjs"].map(file => ({ file, sha256: fileHash(join(here, file)) }));
const freeze = value => { if (value !== null && typeof value === "object") { Object.values(value).forEach(freeze); Object.freeze(value); } return value; };
const walk = directory => readdirSync(directory, { withFileTypes: true }).flatMap(item => item.isDirectory() ? walk(join(directory, item.name)) : [join(directory, item.name)]).sort();
const fail = (code, detail) => { const error = new Error(detail); error.code = code; throw error; };
const equal = (a, b) => JSON.stringify(a) === JSON.stringify(b);
export const SOURCE_LOWERING_ANALYSIS_VERSION = "source-lowering-prerequisites-v1";
export const IR_PRODUCTIONS = Object.freeze(["literal", "variable", "array", "closure", "get", "assign", "unary", "binary", "conditional", "intrinsic", "call-member", "call", "block", "declare", "return", "throw", "discard", "if"]);
const compilerOptions = { target: ts.ScriptTarget.ESNext, module: ts.ModuleKind.NodeNext,
    moduleResolution: ts.ModuleResolutionKind.NodeNext, strict: true, noUncheckedIndexedAccess: true,
    allowImportingTsExtensions: true, noEmit: true };

export function analyzeSourceLowering(directory) {
    for (const item of loadedIdentities) if (fileHash(join(here, item.file)) !== item.sha256) fail("ANALYZER_CHANGED", "An analysis dependency changed after this module loaded; start a fresh pinned process");
    const root = resolve(directory);
    const inventory = walk(join(root, "src"));
    const files = inventory.filter(file => file.endsWith(".ts"));
    const sourceHashes = inventory.map(file => ({ file: relative(root, file), sha256: fileHash(file) }));
    const configurationHashes = ["CONFIG.pkl", "package.json", "tsconfig.json", "tsconfig.build.json"].filter(file => existsSync(join(root, file))).map(file => ({ file, sha256: fileHash(join(root, file)) }));
    const migration = inspectStateSourceProject(root);
    if (!migration.result.accepted) fail("MIGRATION_NOT_ADMITTED", JSON.stringify(migration.result.issues));
    assert.equal(migration.result.compilerSha256, fileHash(compilerPath));
    assert.ok(equal(migration.result.sourceHashes, sourceHashes.filter(item => item.file.endsWith(".ts"))));
    const ir = migration.ir;
    assert.equal(hash(stringifyWire(ir)), migration.result.irSha256);
    const owned = new Set(files);
    const program = ts.createProgram(files, compilerOptions);
    const checker = program.getTypeChecker();
    const sources = files.map(file => program.getSourceFile(file));
    const symbolAt = node => { const symbol = checker.getSymbolAtLocation(node); return symbol?.flags & ts.SymbolFlags.Alias ? checker.getAliasedSymbol(symbol) : symbol; };
    const span = node => {
        const source = node.getSourceFile(), start = node.getStart(source), end = node.getEnd();
        const position = source.getLineAndCharacterOfPosition(start);
        return { file: owned.has(source.fileName) ? relative(root, source.fileName) : source.fileName,
            start, end, line: position.line + 1, column: position.character + 1,
            syntaxKind: ts.SyntaxKind[node.kind], syntaxKindId: node.kind, textSha256: hash(source.text.slice(start, end)) };
    };
    const origin = node => { const at = span(node); return { file: at.file, line: at.line, column: at.column }; };
    const declarationId = node => { const at = span(node); return `${at.file}:${at.start}:${at.end}:${at.syntaxKind}`; };
    const declaration = symbol => symbol?.valueDeclaration ?? symbol?.declarations?.[0];
    const symbolInfo = symbol => symbol ? { displayName: symbol.getName(), declarations: (symbol.declarations ?? []).map(node => ({ id: declarationId(node), ...span(node) })) } : null;
    const bindingId = node => { const decl = declaration(symbolAt(node)); if (!decl || !owned.has(decl.getSourceFile().fileName)) fail("BINDING_JOIN", "Expected an owned source binder"); return `${relative(root, decl.getSourceFile().fileName)}:${decl.getStart()}`; };
    const unwrap = node => ts.isParenthesizedExpression(node) ? unwrap(node.expression) : node;
    const arrowOwner = node => { for (let parent = node.parent; parent; parent = parent.parent) if (ts.isArrowFunction(parent)) return parent; return null; };
    const contains = (parent, child) => parent.getSourceFile() === child.getSourceFile() && parent.getStart() <= child.getStart() && child.getEnd() <= parent.getEnd();
    const byPosition = new Map();
    for (const source of sources) {
        const visit = node => { const key = JSON.stringify(origin(node)); const bucket = byPosition.get(key) ?? []; bucket.push(node); byPosition.set(key, bucket); ts.forEachChild(node, visit); };
        visit(source);
    }
    const anchor = (at, predicate, label) => {
        const candidates = (byPosition.get(JSON.stringify(at)) ?? []).filter(predicate);
        if (candidates.length !== 1) fail("AMBIGUOUS_SOURCE_JOIN", `${label}: ${candidates.length} anchors at ${JSON.stringify(at)}`);
        return candidates[0];
    };
    const functionAsts = ir.functions.map(fn => {
        const node = anchor({ file: fn.file, line: fn.line, column: fn.column }, ts.isArrowFunction, `code ${fn.code}`);
        if (hash(node.getText()) !== fn.syntaxSha256 || bindingId(node.parameters[0].name) !== fn.parameter) fail("FUNCTION_JOIN", `Function ${fn.code} differs from source`);
        return node;
    });
    const arrowCodes = new Map(functionAsts.map((node, code) => [node, code]));
    const joined = new Map();
    const joinNode = (id, ast, kind, role = "source") => {
        const node = ir.nodes[id];
        if (!node || node.kind !== kind || !equal(node.source, origin(ast))) fail("SOURCE_JOIN", `IR ${id} cannot join ${kind}/${role} to its exact source origin`);
        const old = joined.get(id);
        if (old && (old.ast !== ast || old.role !== role)) fail("AMBIGUOUS_SOURCE_JOIN", `IR ${id} has incompatible structural origins`);
        if (!old) joined.set(id, { ast, role });
        return node;
    };
    const listJoin = (ids, asts, visit, label) => {
        if (!Array.isArray(ids) || ids.length !== asts.length) fail("SOURCE_JOIN", `${label} child count differs`);
        ids.forEach((id, index) => visit(id, asts[index]));
    };
    function joinTupleAccess(node, ast) {
        if (!ts.isElementAccessExpression(ast) || !ts.isNumericLiteral(ast.argumentExpression) || node.index !== Number(ast.argumentExpression.text)) fail("SOURCE_JOIN", "Literal tuple location differs");
        joinExpression(node.base, ast.expression);
    }
    function joinArguments(node, ast) {
        listJoin(node.args, ast.arguments, (arg, expression) => {
            if (arg.spread !== ts.isSpreadElement(expression)) fail("SOURCE_JOIN", "Argument spread differs");
            joinExpression(arg.expression, ts.isSpreadElement(expression) ? expression.expression : expression);
        }, "arguments");
    }
    function joinExpression(id, original) {
        const ast = unwrap(original);
        if (ts.isStringLiteral(ast) || ts.isNoSubstitutionTemplateLiteral(ast) || ts.isNumericLiteral(ast) || [ts.SyntaxKind.TrueKeyword, ts.SyntaxKind.FalseKeyword, ts.SyntaxKind.NullKeyword].includes(ast.kind)) {
            const node = joinNode(id, ast, "literal");
            const value = ts.isNumericLiteral(ast) ? Number(ast.text) : ts.isStringLiteral(ast) || ts.isNoSubstitutionTemplateLiteral(ast) ? ast.text : ast.kind === ts.SyntaxKind.TrueKeyword ? true : ast.kind === ts.SyntaxKind.FalseKeyword ? false : null;
            if (stringifyWire(node.value) !== stringifyWire(value)) fail("SOURCE_JOIN", "Literal value differs");
        } else if (ts.isIdentifier(ast)) {
            const decl = symbolAt(ast)?.valueDeclaration;
            const undefinedLiteral = ast.text === "undefined" && (!decl || !owned.has(decl.getSourceFile().fileName));
            const node = joinNode(id, ast, undefinedLiteral ? "literal" : "variable", undefinedLiteral ? "ambient-undefined" : "source");
            if (undefinedLiteral ? !equal(node.value, { undefined: true }) : node.binding !== bindingId(ast)) fail("SOURCE_JOIN", "Identifier binder/value differs");
        } else if (ts.isArrayLiteralExpression(ast)) {
            const node = joinNode(id, ast, "array"); listJoin(node.items, ast.elements, joinExpression, "tuple");
        } else if (ts.isArrowFunction(ast)) {
            const node = joinNode(id, ast, "closure"), code = arrowCodes.get(ast);
            if (node.code !== code) fail("SOURCE_JOIN", "Closure code differs");
            const body = ir.functions[code].body;
            if (ts.isBlock(ast.body)) joinStatement(body, ast.body);
            else { const returned = joinNode(body, ast.body, "return", "concise-arrow-return"); joinExpression(returned.expression, ast.body); }
        } else if (ts.isElementAccessExpression(ast)) joinTupleAccess(joinNode(id, ast, "get"), ast);
        else if (ts.isPrefixUnaryExpression(ast) && ast.operator === ts.SyntaxKind.MinusToken) {
            const node = joinNode(id, ast, "unary"); if (node.operator !== "-") fail("SOURCE_JOIN", "Unary operator differs"); joinExpression(node.expression, ast.operand);
        } else if (ts.isBinaryExpression(ast)) {
            const operator = ast.operatorToken.getText();
            const assignment = ["=", "+=", "-=", "*=", "/="].includes(operator);
            const node = joinNode(id, ast, assignment ? "assign" : "binary");
            if (node.operator !== operator) fail("SOURCE_JOIN", "Binary operator differs");
            if (assignment) joinTupleAccess(node, ast.left); else joinExpression(node.left, ast.left);
            joinExpression(node.right, ast.right);
        } else if (ts.isConditionalExpression(ast)) {
            const node = joinNode(id, ast, "conditional"); joinExpression(node.condition, ast.condition); joinExpression(node.yes, ast.whenTrue); joinExpression(node.no, ast.whenFalse);
        } else if (ts.isCallExpression(ast)) {
            const callee = unwrap(ast.expression), node = ir.nodes[id];
            if (node.kind === "intrinsic") {
                joinNode(id, ast, "intrinsic");
                if (!ts.isPropertyAccessExpression(callee) || !ts.isIdentifier(callee.expression) || callee.expression.text !== "Math" || callee.name.text !== "max" || node.intrinsic !== "Math.max") fail("SOURCE_JOIN", "Intrinsic syntax differs");
                for (const side of [callee.expression, callee.name]) if (!symbolAt(side)?.declarations?.every(decl => /\/typescript\/lib\/lib\.[^/]+\.d\.ts$/.test(decl.getSourceFile().fileName))) fail("SOURCE_JOIN", "Intrinsic declaration provenance differs");
            } else if (ts.isElementAccessExpression(callee)) joinTupleAccess(joinNode(id, ast, "call-member"), callee);
            else { joinNode(id, ast, "call"); joinExpression(node.callee, callee); }
            joinArguments(node, ast);
        } else fail("SOURCE_JOIN", `Unsupported source expression ${ts.SyntaxKind[ast.kind]}`);
    }
    function joinStatement(id, ast) {
        if (ts.isBlock(ast)) listJoin(joinNode(id, ast, "block").statements, ast.statements, joinStatement, "block");
        else if (ts.isVariableStatement(ast)) listJoin(joinNode(id, ast, "declare").declarations, ast.declarationList.declarations, (decl, source) => {
            if (decl.binding !== bindingId(source.name)) fail("SOURCE_JOIN", "Declared binding differs"); joinExpression(decl.expression, source.initializer);
        }, "declarations");
        else if (ts.isReturnStatement(ast)) {
            const node = joinNode(id, ast, "return");
            if (ast.expression) joinExpression(node.expression, ast.expression);
            else { const value = joinNode(node.expression, ast, "literal", "bare-return-undefined"); if (!equal(value.value, { undefined: true })) fail("SOURCE_JOIN", "Bare return value differs"); }
        } else if (ts.isThrowStatement(ast)) joinExpression(joinNode(id, ast, "throw").expression, ast.expression);
        else if (ts.isExpressionStatement(ast)) joinExpression(joinNode(id, ast, "discard").expression, ast.expression);
        else if (ts.isIfStatement(ast)) {
            const node = joinNode(id, ast, "if"); joinExpression(node.condition, ast.expression); joinStatement(node.yes, ast.thenStatement);
            if (ast.elseStatement) joinStatement(node.no, ast.elseStatement); else if (node.no !== null) fail("SOURCE_JOIN", "Unexpected else branch");
        } else fail("SOURCE_JOIN", `Unsupported source statement ${ts.SyntaxKind[ast.kind]}`);
    }
    for (const global of ir.globals) joinStatement(global.statement, anchor(ir.nodes[global.statement].source, ts.isVariableStatement, "global declaration"));
    if (joined.size !== ir.nodes.length) fail("UNJOINED_IR", `${ir.nodes.length - joined.size} IR nodes remain unjoined`);

    const typeGraph = [], typeIds = new Map(), signatureGraph = [], signatureIds = new Map(), binderGraph = new Map();
    function binder(type) {
        const declarations = type.symbol?.declarations ?? [];
        const candidates = declarations.filter(ts.isTypeParameterDeclaration);
        if (candidates.length !== 1) return { status: "unknown", reason: "No unique source generic binder declaration", display: checker.typeToString(type), declarations: declarations.map(span) };
        const ast = candidates[0], id = declarationId(ast);
        if (!binderGraph.has(id)) binderGraph.set(id, { id, name: ast.name.text, declaration: span(ast), owner: span(ast.parent) });
        return { status: "source-binder", id };
    }
    function signature(sig) {
        if (!sig) return null;
        if (signatureIds.has(sig)) return signatureIds.get(sig);
        const id = signatureGraph.length; signatureIds.set(sig, id); signatureGraph.push({ kind: "pending" });
        const location = sig.declaration ?? sources[0];
        signatureGraph[id] = { id, declaration: sig.declaration ? span(sig.declaration) : null,
            typeParameters: (sig.typeParameters ?? []).map(typeOf),
            parameters: sig.parameters.map(symbol => ({ symbol: symbolInfo(symbol), type: typeOf(checker.getTypeOfSymbolAtLocation(symbol, location)) })),
            result: typeOf(checker.getReturnTypeOfSignature(sig)), display: checker.signatureToString(sig) };
        return id;
    }
    function typeOf(type) {
        if (typeIds.has(type)) return typeIds.get(type);
        if (typeGraph.length >= 10000) fail("ANALYSIS_RESOURCE_LIMIT", "Type graph exceeded explicit analysis limit");
        const id = typeGraph.length; typeIds.set(type, id); typeGraph.push({ kind: "pending" });
        const metadata = { id, display: checker.typeToString(type), flags: type.flags,
            alias: type.aliasSymbol ? { symbol: symbolInfo(type.aliasSymbol), arguments: (type.aliasTypeArguments ?? []).map(typeOf) } : null };
        let node;
        if (type.flags & ts.TypeFlags.TypeParameter) {
            const identity = binder(type), declaration = type.symbol?.declarations?.find(ts.isTypeParameterDeclaration);
            const constraint = checker.getBaseConstraintOfType(type);
            node = { kind: "variable", binder: identity,
                declaredConstraint: declaration?.constraint ? typeOf(checker.getTypeFromTypeNode(declaration.constraint)) : null,
                baseConstraint: constraint && constraint !== type ? typeOf(constraint) : null,
                declaredDefault: declaration?.default ? typeOf(checker.getTypeFromTypeNode(declaration.default)) : null,
                obligation: { status: "unresolved-variable", reason: "Binder identity is retained; its bound is not a substitution or parametricity proof" } };
        } else if (type.flags & ts.TypeFlags.NumberLiteral) node = { kind: "number-literal", atom: numberAtom(type.value) };
        else if (type.flags & ts.TypeFlags.StringLiteral) node = { kind: "literal", value: type.value };
        else if (type.flags & ts.TypeFlags.BooleanLiteral) node = { kind: "literal", value: type.intrinsicName === "true" };
        else if (type.isUnion()) node = { kind: "union", choices: type.types.map(typeOf) };
        else if (type.isIntersection()) node = { kind: "intersection", parts: type.types.map(typeOf), obligation: { status: "unknown", reason: "Intersection lowering is not established" } };
        else if (type.flags & ts.TypeFlags.IndexedAccess) node = { kind: "indexed-access", object: typeOf(type.objectType), index: typeOf(type.indexType), obligation: { status: "unknown", reason: "Unresolved dependent projection is preserved, not replaced by its bound" } };
        else if (type.flags & ts.TypeFlags.Conditional) node = { kind: "conditional", check: typeOf(type.checkType), extends: typeOf(type.extendsType), declaration: type.root?.node ? span(type.root.node) : null,
            obligation: { status: "unknown", reason: "Conditional instantiation/branches are not normalized or invented" } };
        else if (type.flags & ts.TypeFlags.Substitution) node = { kind: "substitution", base: typeOf(type.baseType), constraint: typeOf(type.constraint), obligation: { status: "unknown", reason: "Compiler substitution type is retained; no source binder substitution inferred" } };
        else {
            const primitive = [["number", ts.TypeFlags.Number], ["string", ts.TypeFlags.String], ["boolean", ts.TypeFlags.Boolean], ["null", ts.TypeFlags.Null], ["undefined", ts.TypeFlags.Undefined], ["void", ts.TypeFlags.Void], ["never", ts.TypeFlags.Never], ["any", ts.TypeFlags.Any], ["unknown", ts.TypeFlags.Unknown], ["bigint", ts.TypeFlags.BigInt], ["symbol", ts.TypeFlags.ESSymbol]].find(([, flag]) => type.flags & flag);
            if (primitive) node = { kind: "primitive", name: primitive[0], ...(["any", "unknown", "bigint", "symbol"].includes(primitive[0]) ? { obligation: { status: "unknown", reason: "Opaque or unsupported target data domain" } } : {}) };
            else if (checker.isTupleType(type)) node = { kind: "tuple", readonly: Boolean(type.target.readonly), elements: checker.getTypeArguments(type).map((item, index) => ({ type: typeOf(item), flags: type.target.elementFlags[index] })) };
            else if (checker.isArrayType(type)) node = { kind: "array", element: typeOf(checker.getTypeArguments(type)[0]), obligation: { status: "unknown", reason: "Open source array needs a separate finite target representation" } };
            else if (type.flags & ts.TypeFlags.Object) {
                const external = type.symbol?.declarations?.length && type.symbol.declarations.every(decl => !owned.has(decl.getSourceFile().fileName));
                if (external) node = { kind: "external-object", symbol: symbolInfo(type.symbol), arguments: (type.objectFlags & ts.ObjectFlags.Reference ? checker.getTypeArguments(type) : []).map(typeOf), obligation: { status: "unknown", reason: "External object structure/capability cannot become plain target data by annotation" } };
                else node = { kind: "object", symbol: symbolInfo(type.symbol), callSignatures: type.getCallSignatures().map(signature), constructSignatures: type.getConstructSignatures().map(signature),
                    fields: checker.getPropertiesOfType(type).map(property => ({ name: property.name, optional: Boolean(property.flags & ts.SymbolFlags.Optional), symbol: symbolInfo(property), type: typeOf(checker.getTypeOfSymbolAtLocation(property, declaration(property) ?? sources[0])) })),
                    indices: checker.getIndexInfosOfType(type).map(info => ({ key: typeOf(info.keyType), value: typeOf(info.type), readonly: info.isReadonly })),
                    obligation: type.getCallSignatures().length ? { status: "unknown", reason: "Callable signature does not resolve its code/value targets" } : { status: "metadata-only", reason: "No allocation or alias invariant follows from object fields" } };
            } else node = { kind: "unsupported", symbol: symbolInfo(type.symbol), obligation: { status: "unknown", reason: "Unsupported compiler type graph; no broad data fallback" } };
        }
        typeGraph[id] = { ...metadata, ...node };
        return id;
    }
    const sourceType = node => typeOf(checker.getTypeAtLocation(node));
    const runtimeUnknown = reason => ({ status: "unknown", reason });
    function primitiveNumber(type, seen = new Set()) {
        if (seen.has(type)) return false;
        if (type.flags & (ts.TypeFlags.Number | ts.TypeFlags.NumberLiteral)) return true;
        const next = new Set(seen).add(type);
        if (type.isUnion()) return type.types.length > 0 && type.types.every(part => primitiveNumber(part, next));
        if (type.flags & ts.TypeFlags.TypeParameter) { const bound = checker.getBaseConstraintOfType(type); return bound && bound !== type ? primitiveNumber(bound, next) : false; }
        return false;
    }
    const nodes = ir.nodes.map((node, id) => {
        const { ast, role } = joined.get(id);
        const isValue = !["block", "declare", "return", "throw", "discard", "if"].includes(node.kind) && role !== "bare-return-undefined";
        return { id, kind: node.kind, source: span(ast), role, joinStatus: "exact-structural-join",
            type: isValue ? sourceType(ast) : null,
            syntheticValue: role === "bare-return-undefined" ? { kind: "primitive", name: "undefined" } : null,
            ownerCode: arrowCodes.get(arrowOwner(ast)) ?? null,
            migrationSchema: node.schema ?? node.resultSchema ?? null };
    });
    const variableUses = ir.nodes.flatMap((node, id) => node.kind === "variable" ? [{ id, binding: node.binding, ast: joined.get(id).ast, declaration: declaration(symbolAt(joined.get(id).ast)) }] : []);
    const functions = ir.functions.map((fn, code) => {
        const ast = functionAsts[code];
        const uses = variableUses.filter(use => contains(ast.body, use.ast));
        const direct = uses.filter(use => arrowOwner(use.ast) === ast);
        const free = uses.filter(use => !contains(ast, use.declaration));
        const captures = free.filter(use => arrowOwner(use.declaration));
        const globals = free.filter(use => !arrowOwner(use.declaration));
        const deduplicate = items => [...new Map(items.map(use => [use.binding, use])).values()].map(use => ({ binding: use.binding, declaration: span(use.declaration), declaredType: sourceType(use.declaration), useNodes: items.filter(item => item.binding === use.binding).map(item => item.id), valueTargets: runtimeUnknown("Lexical binder identity does not determine its heap locations or callable values") }));
        const parent = ast.parent;
        const boundType = ts.isVariableDeclaration(parent) && parent.initializer === ast ? checker.getTypeAtLocation(parent.name) : null;
        const contextual = checker.getContextualType(ast);
        const returnSites = [...joined.entries()].filter(([id, item]) => ir.nodes[id].kind === "return" && (item.role === "concise-arrow-return" ? item.ast === ast.body : arrowOwner(item.ast) === ast)).map(([id]) => ({ node: id, valueNode: ir.nodes[id].expression, valueType: nodes[ir.nodes[id].expression].type, syntheticValue: nodes[ir.nodes[id].expression].syntheticValue }));
        return { code, source: span(ast), parameterBinding: fn.parameter, parameterType: sourceType(ast.parameters[0]),
            migrationParameterSchema: fn.parameterSchema, migrationReturnSchema: fn.returnSchema,
            implementationType: sourceType(ast), implementationSignature: signature(checker.getSignatureFromDeclaration(ast)),
            contextualType: contextual ? typeOf(contextual) : null, bindingType: boundType ? typeOf(boundType) : null,
            directVariableUses: direct.map(use => use.id), lexicalLocalCaptures: deduplicate(captures), globalBindings: deduplicate(globals),
            globalCodeEdges: [...new Set(globals.flatMap(use => ts.isVariableDeclaration(use.declaration) && use.declaration.initializer && ts.isArrowFunction(unwrap(use.declaration.initializer)) ? [arrowCodes.get(unwrap(use.declaration.initializer))] : []))],
            nestedCodes: ir.functions.map((_, index) => index).filter(index => arrowOwner(functionAsts[index]) === ast), returnSites,
            captureSemantics: "Exact lexically required outer-local binders, including uses inside nested arrows; globals are separate. Current migration runtime copies the whole current local environment. No captured value/alias targets are inferred.",
            argumentCaptureSeparation: runtimeUnknown("Distinct formal positions and lexical binders may reference the same allocation; no argument/capture separation is inferred"),
            returnObligation: runtimeUnknown("Static/contextual/implementation return views and return expression types are distinct; contextual void is not runtime undefined or Unit") };
    });
    const calls = [], numericObligations = [], storageViews = [], declarations = [];
    for (const [id, { ast }] of joined) {
        const node = ir.nodes[id];
        if (["call", "call-member", "intrinsic"].includes(node.kind)) {
            const callee = unwrap(ast.expression), calleeType = checker.getTypeAtLocation(callee), alternatives = calleeType.getCallSignatures();
            const components = calleeType.isUnion() || calleeType.isIntersection() ? calleeType.types : [calleeType];
            const selected = checker.getResolvedSignature(ast);
            const targetDeclaration = ts.isIdentifier(callee) ? declaration(symbolAt(callee)) : null;
            const targetArrow = ts.isArrowFunction(callee) ? callee : targetDeclaration && ts.isVariableDeclaration(targetDeclaration) && targetDeclaration.initializer && ts.isArrowFunction(unwrap(targetDeclaration.initializer)) ? unwrap(targetDeclaration.initializer) : null;
            const targetCode = targetArrow ? arrowCodes.get(targetArrow) : undefined;
            const sourceGenerics = alternatives.length === 1 ? alternatives[0].typeParameters ?? [] : [];
            const explicit = ast.typeArguments?.map(sourceTypeNode => typeOf(checker.getTypeFromTypeNode(sourceTypeNode))) ?? [];
            const explicitCandidates = ast.typeArguments && components.length === 1 && alternatives.length === 1 && explicit.length === sourceGenerics.length ? sourceGenerics.map((parameter, index) => ({ binder: binder(parameter), type: explicit[index] })) : null;
            const explicitMap = explicitCandidates?.every(item => item.binder.status === "source-binder") ? explicitCandidates : null;
            calls.push({ node: id, calleeSource: span(callee), calleeType: typeOf(calleeType), sourceSignatures: alternatives.map(signature), resolvedSignature: signature(selected),
                callableComponents: components.map(type => ({ type: typeOf(type), signatures: type.getCallSignatures().map(signature) })),
                sourceGenericBinders: sourceGenerics.map(binder), explicitTypeArguments: explicit,
                substitutions: explicitMap ? { status: "explicit-source-substitution", mapping: explicitMap } : sourceGenerics.length ? runtimeUnknown("Inferred binder substitution is not exposed by the supported public checker API; no argument/type-string matching is used") : { status: alternatives.length === 1 && components.length === 1 ? "not-generic" : "unknown", reason: alternatives.length === 1 && components.length === 1 ? "Source call signature declares no type parameters" : "Callable union/overload has no single source generic substitution" },
                arguments: ast.arguments.map((arg, index) => ({ position: index, spread: ts.isSpreadElement(arg), source: span(arg), type: sourceType(ts.isSpreadElement(arg) ? arg.expression : arg) })),
                staticResultType: sourceType(ast),
                targets: targetCode !== undefined ? { status: "direct-owned-arrow", codes: [targetCode], declaration: span(targetArrow) } : node.kind === "intrinsic" ? { status: "source-resolved-intrinsic", name: node.intrinsic, declarations: node.binding } : runtimeUnknown("Callable value targets require subsequent value/alias-flow analysis; signature knowledge is insufficient"),
                resultPreservation: runtimeUnknown("No body/storage preservation or generic relational proof has been established") });
        }
        const numeric = node.kind === "unary" || node.kind === "binary" && !["===", "!=="].includes(node.operator) || node.kind === "assign" && node.operator !== "=" || node.kind === "intrinsic";
        if (numeric) {
            const operands = node.kind === "unary" ? [ast.operand] : node.kind === "intrinsic" ? [...ast.arguments] : [ast.left, ast.right];
            const facts = operands.map(operand => ({ source: span(operand), type: sourceType(operand), staticPrimitiveNumber: Boolean(primitiveNumber(checker.getTypeAtLocation(operand))) }));
            numericObligations.push({ node: id, operation: node.operator ?? node.intrinsic, operands: facts,
                staticPrecondition: facts.every(fact => fact.staticPrimitiveNumber) ? "satisfied-by-source-types-only" : "not-established-as-primitive-Number",
                executionPrecondition: runtimeUnknown("TypeScript use-site types can be invalidated by mutable aliases; primitive runtime values need a separate storage/value-flow preservation argument"),
                targetSyntax: node.kind === "assign" ? "Compound assignment syntax is excluded from the frozen pure Number grammar. Its primitive numeric component still requires explicit state lowering that preserves the saved location/old value, RHS evaluation order and write; those obligations are unresolved" : node.operator === "<" ? "Frozen Number grammar omits <; after ordered operand evaluation, an explicitly justified reversed > comparison can represent the primitive operation" : node.kind === "intrinsic" ? "Frozen Number grammar does not admit Math.max; exact NaN/signed-zero lowering remains an obligation" : "Operator belongs to the frozen primitive Number subset; this is not source-value admission" });
        }
        if (["get", "assign", "call-member"].includes(node.kind)) {
            const access = node.kind === "assign" ? ast.left : node.kind === "call-member" ? unwrap(ast.expression) : ast;
            const base = access.expression;
            storageViews.push({ node: id, operation: node.kind, source: span(access), literalSlot: node.index,
                baseType: sourceType(base), slotType: sourceType(access), assignedValueType: node.kind === "assign" ? sourceType(ast.right) : null,
                expressionResultType: sourceType(ast),
                allocationIdentity: runtimeUnknown("No allocation/points-to analysis has been performed"),
                invariantRegion: runtimeUnknown("A source tuple view and TypeScript assignability do not prove invariant cell shape or correlated discriminants across aliases/writes"),
                compoundReadOrder: node.kind === "assign" && node.operator !== "=" ? "Source reads old slot before RHS; generated continuation must retain that exact old value" : null });
        }
        if (node.kind === "declare") ast.declarationList.declarations.forEach((decl, index) => declarations.push({ node: id, index, binding: bindingId(decl.name), source: span(decl), declaredType: sourceType(decl.name), initializerType: sourceType(decl.initializer), initializerNode: node.declarations[index].expression,
            aliasRelation: runtimeUnknown("Initializer syntax is retained, but no fresh/alias/region solution is inferred from assignability") }));
    }
    const coverage = Object.fromEntries(IR_PRODUCTIONS.map(kind => [kind, nodes.filter(node => node.kind === kind).map(node => node.id)]));
    const sourceAfter = walk(join(root, "src")).map(file => ({ file: relative(root, file), sha256: fileHash(file) }));
    const configsAfter = configurationHashes.map(item => ({ file: item.file, sha256: fileHash(join(root, item.file)) }));
    if (!equal(sourceAfter, sourceHashes) || !equal(configsAfter, configurationHashes)) fail("SOURCE_CHANGED", "Source/configuration changed during analysis");
    for (const item of loadedIdentities) if (fileHash(join(here, item.file)) !== item.sha256) fail("ANALYZER_CHANGED", "An analysis dependency changed during analysis");
    const compilerFiles = program.getSourceFiles().filter(source => !owned.has(source.fileName)).map(source => ({ file: source.fileName, sha256: fileHash(source.fileName) })).sort((a, b) => a.file.localeCompare(b.file));
    const payload = { version: SOURCE_LOWERING_ANALYSIS_VERSION, purpose: "source-linked lowering prerequisites; no runtime target or preservation claim", root,
        identities: { sourceHashes, configurationHashes, migrationKernel: { file: "pure-state-source.mjs", sha256: fileHash(join(here, "pure-state-source.mjs")) },
            analyzer: { file: "source-lowering-analysis.mjs", sha256: fileHash(fileURLToPath(import.meta.url)) },
            wire: { file: "pure-number-wire.mjs", sha256: fileHash(join(here, "pure-number-wire.mjs")) },
            compiler: { file: compilerPath, sha256: fileHash(compilerPath), version: ts.version, options: compilerOptions, libraryFiles: compilerFiles }, baseIRSha256: migration.result.irSha256 },
        status: "prerequisite-metadata-only", joins: { total: ir.nodes.length, exact: joined.size, coverage },
        nodes, functions, calls, declarations, numericObligations, storageViews, typeGraph, signatureGraph, genericBinders: [...binderGraph.values()],
        obligations: [
            { topic: "source/IR correspondence", status: "checked-structural-join", scope: "Every admitted node is joined through actual AST parent/child roles, source spans, binder identities, operators and literal values" },
            { topic: "source typing", status: "external-premise", scope: "Official check/build remain independent required gates; compiler type queries are metadata, not a replacement gate" },
            { topic: "allocation/alias/whole-product invariant", status: "unknown", scope: "No abstract heap regions, flow solver or write-preservation inclusions are implemented" },
            { topic: "generic correlation", status: "unknown", scope: "Binder identity and explicit substitutions are retained; inferred substitutions, quantification and value correlation are not proved" },
            { topic: "target generation and source equivalence", status: "not-implemented", scope: "No generated interpreter, target admission or semantic preservation theorem is supplied" }
        ] };
    return freeze({ payload, certificateSha256: hash(JSON.stringify(payload)) });
}

export function replaySourceLoweringAnalysis(certificate) {
    if (!certificate || typeof certificate !== "object" || !certificate.payload || typeof certificate.certificateSha256 !== "string") fail("CERTIFICATE_FORMAT", "Expected a source analysis certificate");
    if (hash(JSON.stringify(certificate.payload)) !== certificate.certificateSha256) fail("CERTIFICATE_HASH", "Analysis payload was changed");
    const current = analyzeSourceLowering(certificate.payload.root);
    if (!equal(current, certificate)) fail("CERTIFICATE_REPLAY", "Source/compiler/IR/analysis evidence differs on exact replay");
    return freeze({ status: "exact-replay", certificateSha256: current.certificateSha256 });
}
