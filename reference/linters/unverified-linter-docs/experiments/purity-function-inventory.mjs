import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { existsSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join, relative, resolve } from "node:path";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";

// Inventory only. No source execution, emission, diagnostic/typecheck entry
// point or getTypeAtLocation call. Binding queries distinguish lexical names;
// they do not establish the behavior of values behind those names.
const here = dirname(fileURLToPath(import.meta.url));
const root = resolve(process.argv[2] ?? "/Users/emilbowry/SWR-worktrees/dev/app/src");
const output = resolve(here, "purity-function-inventory.json");
const binary = process.env.PATH.split(":").map(p => join(p, "linter-ts")).find(existsSync);
assert.ok(binary?.startsWith("/nix/store/"), "Run in the experiments Nix environment");
const parserPath = resolve(dirname(binary), "../lib/node_modules/linter-ts/node_modules/typescript/lib/typescript.js");
const ts = createRequire(import.meta.url)(parserPath);
const hash = value => createHash("sha256").update(value).digest("hex");
// Reverse enum lookup aliases VariableStatement to FirstStatement.
const syntaxName = node => ts.isVariableStatement(node) ? "VariableStatement"
    : ts.isNumericLiteral(node) ? "NumericLiteral" : ts.SyntaxKind[node.kind];
const walk = directory => readdirSync(directory, { withFileTypes: true }).flatMap(entry => {
    const path = join(directory, entry.name);
    return entry.isDirectory() ? walk(path) : [path];
});
const paths = walk(root).filter(p => /\.(?:ts|tsx|mts|cts)$/.test(p)).sort();
const owned = new Set(paths);
const sourceBytes = new Map(paths.map(p => [p, readFileSync(p)]));
// noResolve/noLib prevents dependency/runtime code from entering this inventory.
// All owned files are explicit roots. Only parsing and symbol binding are used.
const program = ts.createProgram(paths, {
    target: ts.ScriptTarget.ESNext, jsx: ts.JsxEmit.Preserve,
    noResolve: true, noLib: true, noEmit: true,
});
const checker = program.getTypeChecker();
const sources = program.getSourceFiles().filter(s => owned.has(s.fileName));
assert.equal(sources.length, paths.length);
const sourceByPath = new Map(sources.map(s => [s.fileName, s]));
const span = node => {
    const source = node.getSourceFile();
    const start = node.getStart(source); const end = node.getEnd();
    const first = source.getLineAndCharacterOfPosition(start);
    const last = source.getLineAndCharacterOfPosition(Math.max(start, end - 1));
    return { path: source.fileName, startOffsetUtf16: start, endOffsetUtf16Exclusive: end,
        startLine: first.line + 1, startColumn: first.character + 1,
        endLine: last.line + 1, endColumnInclusive: last.character + 1,
        sha256: hash(source.text.slice(start, end)) };
};
const executable = node => Boolean(node.body) && (
    ts.isArrowFunction(node) || ts.isFunctionExpression(node) || ts.isFunctionDeclaration(node)
    || ts.isMethodDeclaration(node) || ts.isGetAccessorDeclaration(node)
    || ts.isSetAccessorDeclaration(node) || ts.isConstructorDeclaration(node));
const nodes = []; const nodeIds = new Map();
for (const source of sources) {
    const visit = node => {
        if (executable(node)) {
            const id = `${relative(root, source.fileName)}:${node.getStart(source)}`;
            nodes.push(node); nodeIds.set(node, id);
        }
        ts.forEachChild(node, visit);
    };
    visit(source);
}
const nearestFunction = node => {
    for (let p = node; p; p = p.parent) if (nodeIds.has(p)) return p;
    return null;
};
const unwrapped = node => {
    while (node && (ts.isParenthesizedExpression(node) || ts.isAsExpression(node)
        || ts.isTypeAssertionExpression(node) || ts.isNonNullExpression(node)
        || ts.isSatisfiesExpression(node))) node = node.expression;
    return node;
};
const bindingName = node => {
    if (node.name) return node.name.getText();
    let current = node;
    while (current.parent && unwrapped(current.parent) === node) current = current.parent;
    const p = current.parent;
    if (p && (ts.isVariableDeclaration(p) || ts.isPropertyAssignment(p) || ts.isPropertyDeclaration(p))) return p.name.getText();
    if (p && ts.isBinaryExpression(p) && p.right === current) return p.left.getText();
    if (p && ts.isExportAssignment(p)) return "default";
    return null;
};
const importDeclaration = decl => {
    for (let p = decl; p; p = p.parent) {
        if (ts.isImportDeclaration(p) || ts.isImportEqualsDeclaration(p)) return p;
        if (ts.isSourceFile(p)) break;
    }
    return null;
};
const localModule = (source, specifier) => {
    if (!specifier?.startsWith(".")) return null;
    const base = resolve(dirname(source.fileName), specifier);
    const candidates = [base, base.replace(/\.(?:js|jsx|mjs|cjs)$/, ".ts"), base.replace(/\.(?:js|jsx)$/, ".tsx"), `${base}.ts`, `${base}.tsx`, join(base, "index.ts"), join(base, "index.tsx")];
    return candidates.find(p => owned.has(p)) ?? null;
};
const exportTargets = new Map();
for (const source of sources) {
    const table = new Map();
    const record = (name, target) => table.set(name, target);
    for (const statement of source.statements) {
        const exported = statement.modifiers?.some(m => m.kind === ts.SyntaxKind.ExportKeyword);
        if (exported && ts.isFunctionDeclaration(statement) && statement.body) record(statement.name?.text ?? "default", statement);
        if (exported && ts.isVariableStatement(statement)) for (const d of statement.declarationList.declarations) if (ts.isIdentifier(d.name)) record(d.name.text, d);
        if (ts.isExportDeclaration(statement) && statement.exportClause && ts.isNamedExports(statement.exportClause)) {
            for (const element of statement.exportClause.elements) {
                const targetName = element.propertyName?.text ?? element.name.text;
                if (statement.moduleSpecifier) record(element.name.text, { module: localModule(source, statement.moduleSpecifier.text), name: targetName });
                else {
                    const symbol = checker.getSymbolAtLocation(element.propertyName ?? element.name);
                    const alias = symbol && (symbol.flags & ts.SymbolFlags.Alias) ? checker.getAliasedSymbol(symbol) : symbol;
                    record(element.name.text, alias?.valueDeclaration ?? alias?.declarations?.[0] ?? null);
                }
            }
        }
        if (ts.isExportAssignment(statement)) record("default", unwrapped(statement.expression));
    }
    exportTargets.set(source.fileName, table);
}
const functionTarget = (decl, seen = new Set()) => {
    if (!decl || seen.has(decl)) return null;
    seen.add(decl);
    if (decl.module !== undefined && decl.name) return functionTarget(exportTargets.get(decl.module)?.get(decl.name), seen);
    if (nodeIds.has(decl)) return nodeIds.get(decl);
    if (ts.isVariableDeclaration(decl) || ts.isPropertyAssignment(decl)) return functionTarget(unwrapped(decl.initializer), seen);
    if (ts.isIdentifier(decl)) {
        const symbol = checker.getSymbolAtLocation(decl);
        return functionTarget(symbol?.valueDeclaration ?? symbol?.declarations?.[0], seen);
    }
    return null;
};
const binding = (identifier, owner) => {
    let symbol = checker.getSymbolAtLocation(identifier);
    // A shorthand object's property symbol is not its referenced value symbol.
    if (ts.isShorthandPropertyAssignment(identifier.parent)) symbol = checker.getShorthandAssignmentValueSymbol(identifier.parent) ?? symbol;
    const decl = symbol?.valueDeclaration ?? symbol?.declarations?.[0];
    if (!decl) {
        if (identifier.text === "arguments") {
            for (let p = owner; p; p = nearestFunction(p.parent)) {
                if (!ts.isArrowFunction(p)) return { kind: p === owner ? "implicit_function_local" : "captured_implicit_arguments", name: identifier.text, ownerId: nodeIds.get(p) };
            }
        }
        return { kind: "unbound_or_runtime_candidate", name: identifier.text, semanticStatus: "No purity or runtime identity inferred" };
    }
    const imported = importDeclaration(decl);
    if (imported) {
        const specifier = ts.isImportDeclaration(imported) ? imported.moduleSpecifier.text : imported.moduleReference.getText();
        const module = localModule(identifier.getSourceFile(), specifier);
        const importedName = ts.isImportSpecifier(decl) ? (decl.propertyName?.text ?? decl.name.text)
            : ts.isImportClause(decl) ? "default" : "*";
        return { kind: module ? "imported_owned_module" : "imported_external_module", name: identifier.text, moduleSpecifier: specifier, ownedModule: module,
            importedName, directFunctionTargetId: module && importedName !== "*" ? functionTarget(exportTargets.get(module)?.get(importedName)) : null,
            declaration: span(decl) };
    }
    const declarationOwner = nearestFunction(decl);
    let parameterBinding = ts.isParameter(decl);
    for (let p = decl.parent; p && p !== declarationOwner; p = p.parent) {
        if (ts.isParameter(p)) { parameterBinding = true; break; }
    }
    return { kind: declarationOwner === owner ? (parameterBinding ? "parameter" : "local_binding")
        : declarationOwner ? "captured_outer_binding" : "module_binding",
        name: identifier.text, ownerId: declarationOwner ? nodeIds.get(declarationOwner) : null,
        declaration: span(decl), directFunctionTargetId: functionTarget(decl) };
};
const identifierReference = node => {
    const p = node.parent;
    if (!p) return false;
    if (ts.isPropertyAccessExpression(p) && p.name === node) return false;
    if ((ts.isPropertyAssignment(p) || ts.isPropertyDeclaration(p) || ts.isMethodDeclaration(p)
        || ts.isGetAccessorDeclaration(p) || ts.isSetAccessorDeclaration(p)) && p.name === node) return false;
    if ((ts.isVariableDeclaration(p) || ts.isParameter(p) || ts.isFunctionDeclaration(p)
        || ts.isFunctionExpression(p) || ts.isClassDeclaration(p) || ts.isClassExpression(p)
        || ts.isBindingElement(p)) && p.name === node) return false;
    if (ts.isBindingElement(p) && p.propertyName === node) return false;
    if (ts.isImportSpecifier(p) || ts.isImportClause(p) || ts.isNamespaceImport(p)
        || ts.isExportSpecifier(p) || ts.isImportEqualsDeclaration(p)) return false;
    if (ts.isLabeledStatement(p) || ts.isBreakStatement(p) || ts.isContinueStatement(p)) return false;
    if (ts.isJsxAttribute(p)) return false;
    if ((ts.isJsxOpeningElement(p) || ts.isJsxSelfClosingElement(p) || ts.isJsxClosingElement(p))
        && p.tagName === node && /^[a-z]/.test(node.text)) return false;
    return true;
};
const rootIdentifier = expression => {
    let n = unwrapped(expression);
    while (n && (ts.isPropertyAccessExpression(n) || ts.isElementAccessExpression(n))) n = unwrapped(n.expression);
    return n && ts.isIdentifier(n) ? n : null;
};
const methodName = expression => ts.isPropertyAccessExpression(expression) ? expression.name.text
    : ts.isElementAccessExpression(expression) && expression.argumentExpression && ts.isStringLiteralLike(expression.argumentExpression) ? expression.argumentExpression.text : null;
const assignmentOperators = new Set([
    ts.SyntaxKind.EqualsToken, ts.SyntaxKind.PlusEqualsToken, ts.SyntaxKind.MinusEqualsToken,
    ts.SyntaxKind.AsteriskEqualsToken, ts.SyntaxKind.AsteriskAsteriskEqualsToken,
    ts.SyntaxKind.SlashEqualsToken, ts.SyntaxKind.PercentEqualsToken, ts.SyntaxKind.LessThanLessThanEqualsToken,
    ts.SyntaxKind.GreaterThanGreaterThanEqualsToken, ts.SyntaxKind.GreaterThanGreaterThanGreaterThanEqualsToken,
    ts.SyntaxKind.AmpersandEqualsToken, ts.SyntaxKind.BarEqualsToken, ts.SyntaxKind.CaretEqualsToken,
    ts.SyntaxKind.BarBarEqualsToken, ts.SyntaxKind.AmpersandAmpersandEqualsToken, ts.SyntaxKind.QuestionQuestionEqualsToken,
]);
const iterationNames = new Set(["map", "flatMap", "filter", "reduce", "reduceRight", "forEach", "some", "every", "find", "findIndex", "sort", "values", "entries", "keys"]);
const mutationNames = new Set(["push", "pop", "shift", "unshift", "splice", "sort", "reverse", "fill", "copyWithin", "set", "add", "delete", "clear"]);
const schedulingNames = new Set(["then", "catch", "finally", "all", "allSettled", "race", "any", "resolve", "reject"]);
const registrationNames = new Set(["on", "once", "off", "addListener", "removeListener", "addEventListener", "removeEventListener", "setWindowOpenHandler"]);
const imports = sources.flatMap(source => source.statements.filter(ts.isImportDeclaration).map(n => ({ ...span(n), moduleSpecifier: n.moduleSpecifier.text, ownedModule: localModule(source, n.moduleSpecifier.text), typeOnly: Boolean(n.importClause?.isTypeOnly) })));
const scanOwner = (owner, isModule = false) => {
    const references = new Map(); const calls = []; const mutations = []; const features = {};
    const nested = []; const syntaxKinds = {}; const statements = {};
    const addFeature = (name, node) => (features[name] ??= []).push(span(node));
    const writeTarget = (target, operator, node) => {
        const n = unwrapped(target); const rootName = rootIdentifier(n);
        const kind = ts.isIdentifier(n) ? "identifier_assignment" : ts.isPropertyAccessExpression(n) || ts.isElementAccessExpression(n) ? "property_write" : "destructuring_or_other_write";
        mutations.push({ ...span(node), kind, operator, targetText: n.getText().slice(0,300), baseBinding: rootName ? binding(rootName, isModule ? null : owner) : null, syntaxOnly: true });
    };
    const visit = node => {
        if (node !== owner && executable(node)) { nested.push(nodeIds.get(node)); return; }
        if (ts.isTypeNode(node) || ts.isInterfaceDeclaration(node) || ts.isTypeAliasDeclaration(node) || ts.isImportDeclaration(node) || ts.isExportDeclaration(node)) return;
        syntaxKinds[syntaxName(node)] = (syntaxKinds[syntaxName(node)] ?? 0) + 1;
        if (ts.isStatement(node)) statements[syntaxName(node)] = (statements[syntaxName(node)] ?? 0) + 1;
        if (ts.isIdentifier(node) && identifierReference(node)) {
            const ref = binding(node, isModule ? null : owner);
            const key = JSON.stringify([ref.name,ref.kind,ref.declaration?.path,ref.declaration?.startOffsetUtf16,ref.ownerId]);
            const entry = references.get(key) ?? { ...ref, occurrences: [] };
            entry.occurrences.push(span(node)); references.set(key, entry);
        }
        if (ts.isAwaitExpression(node)) addFeature("await", node);
        if (ts.isYieldExpression(node)) addFeature(node.asteriskToken ? "yieldDelegation" : "yield", node);
        if (ts.isTryStatement(node)) { addFeature("try", node); if (node.catchClause) addFeature("catch", node.catchClause); if (node.finallyBlock) addFeature("finally", node.finallyBlock); }
        if (ts.isThrowStatement(node)) addFeature("throw", node);
        if (ts.isReturnStatement(node)) addFeature("return", node);
        if (ts.isForOfStatement(node)) addFeature(node.awaitModifier ? "forAwaitOf" : "forOf", node);
        if (ts.isForInStatement(node)) addFeature("forIn", node);
        if (ts.isForStatement(node) || ts.isWhileStatement(node) || ts.isDoStatement(node)) addFeature("loop", node);
        if (ts.isSwitchStatement(node)) addFeature("switch", node);
        if (ts.isIfStatement(node)) addFeature("if", node);
        if (ts.isConditionalExpression(node)) addFeature("conditional", node);
        if (ts.isBreakStatement(node) || ts.isContinueStatement(node)) addFeature("loopControl", node);
        if (ts.isNewExpression(node)) addFeature("new", node);
        if (ts.isJsxElement(node) || ts.isJsxSelfClosingElement(node)) addFeature("jsx", node);
        if (node.kind === ts.SyntaxKind.ThisKeyword || node.kind === ts.SyntaxKind.SuperKeyword) addFeature(ts.SyntaxKind[node.kind], node);
        if (ts.isAsExpression(node) || ts.isTypeAssertionExpression(node) || ts.isNonNullExpression(node)) addFeature("assertionSyntax", node);
        if (ts.isPropertyAccessExpression(node) || ts.isElementAccessExpression(node)) addFeature("propertyAccess", node);
        if (ts.isVariableDeclarationList(node) && !(node.flags & ts.NodeFlags.Const)) addFeature("nonConstBinding", node);
        if (ts.isBinaryExpression(node) && assignmentOperators.has(node.operatorToken.kind)) writeTarget(node.left, node.operatorToken.getText(), node);
        if ((ts.isPrefixUnaryExpression(node) || ts.isPostfixUnaryExpression(node)) && [ts.SyntaxKind.PlusPlusToken,ts.SyntaxKind.MinusMinusToken].includes(node.operator)) writeTarget(node.operand, ts.tokenToString(node.operator), node);
        if (ts.isDeleteExpression(node)) writeTarget(node.expression, "delete", node);
        if (ts.isCallExpression(node) || ts.isNewExpression(node) || ts.isTaggedTemplateExpression(node)) {
            const expression = unwrapped(ts.isTaggedTemplateExpression(node) ? node.tag : node.expression);
            const name = rootIdentifier(expression); const b = name ? binding(name, isModule ? null : owner) : null;
            const property = ts.isPropertyAccessExpression(expression) || ts.isElementAccessExpression(expression);
            const method = methodName(expression);
            const target = !property ? (nodeIds.get(expression) ?? b?.directFunctionTargetId ?? null) : null;
            const kind = target ? "direct_owned_function" : property ? `property_call_on_${b?.kind ?? "computed_expression"}` : b ? `call_through_${b.kind}` : "computed_or_inline_call";
            const record = { ...span(node), kind, syntax: ts.SyntaxKind[node.kind], callee: expression.getText().slice(0,300), propertyCall: property, computedProperty: ts.isElementAccessExpression(expression), optional: Boolean(node.questionDotToken), receiverBinding: b, directFunctionTargetId: target, namedMethod: method, argumentCount: node.arguments?.length ?? null,
                syntaxHints: { collectionIterationName: iterationNames.has(method), mutatorName: mutationNames.has(method), promiseMethodName: schedulingNames.has(method), registrationMethodName: registrationNames.has(method) } };
            calls.push(record);
        }
        ts.forEachChild(node, visit);
    };
    if (isModule) ts.forEachChild(owner, visit);
    else {
        for (const parameter of owner.parameters) {
            if (parameter.initializer) visit(parameter.initializer);
            // Computed destructuring keys/defaults are executable too.
            const scanBinding = n => { if (ts.isBindingElement(n)) { if (n.initializer) visit(n.initializer); if (n.propertyName && ts.isComputedPropertyName(n.propertyName)) visit(n.propertyName.expression); } ts.forEachChild(n, scanBinding); };
            scanBinding(parameter.name);
        }
        visit(owner.body);
    }
    return { references: [...references.values()], calls, mutations, features, nestedFunctionIds: nested, directSyntaxKindCounts: syntaxKinds, directStatementCounts: statements };
};
const functions = nodes.map(node => {
    const scan = scanOwner(node); const owner = nearestFunction(node.parent);
    const name = bindingName(node); const first = span(node);
    const captured = scan.references.filter(r => !["local_binding","parameter","implicit_function_local"].includes(r.kind));
    const forbidden = ["await","yield","yieldDelegation","try","throw","forOf","forAwaitOf","forIn","loop","switch","loopControl","new","jsx","nonConstBinding","ThisKeyword","SuperKeyword"];
    const blockers = forbidden.filter(f => scan.features[f]?.length);
    if (scan.mutations.length) blockers.push("assignment_or_update");
    const allowedStatements = new Set(["Block","ReturnStatement","VariableStatement","IfStatement","EmptyStatement"]);
    blockers.push(...Object.keys(scan.directStatementCounts).filter(s => !allowedStatements.has(s)).map(s => `statement:${s}`));
    const async = Boolean(node.modifiers?.some(m => m.kind === ts.SyntaxKind.AsyncKeyword));
    const generator = Boolean(node.asteriskToken);
    if (async) blockers.push("async"); if (generator) blockers.push("generator");
    return { id: nodeIds.get(node), ...first, fileSha256: hash(sourceBytes.get(first.path)), kind: ts.SyntaxKind[node.kind], namedBinding: name,
        displayName: name ?? `<anonymous@${first.startLine}:${first.startColumn}>`, parentFunctionId: owner ? nodeIds.get(owner) : null,
        enclosingContainer: node.parent ? ts.SyntaxKind[node.parent.kind] : null, async, generator,
        parameters: node.parameters.map(p => ({ name: p.name.getText(), rest: Boolean(p.dotDotDotToken), optional: Boolean(p.questionToken), initializer: p.initializer ? span(p.initializer) : null })),
        bodyKind: ts.SyntaxKind[node.body.kind], bodySpan: span(node.body), ...scan,
        freeOrCapturedIdentifiers: captured,
        structuredSurfaceCandidate: { candidate: blockers.length === 0, blockers: [...new Set(blockers)],
            basis: "Direct body only: expression/const-let/if/return surface with no observed mutation/control blocker. Nested functions need their own checks. Calls, getters, aliases, unbound names and primitive semantics are NOT admitted or proved pure by this predicate." } };
});
const functionById = new Map(functions.map(f => [f.id,f]));
for (const f of functions) {
    const names = [f.displayName];
    for (let p=functionById.get(f.parentFunctionId);p;p=functionById.get(p.parentFunctionId)) names.unshift(p.displayName);
    f.qualifiedDisplayName = names.join(" / ");
    f.directSelfCallSites = f.calls.filter(c=>c.directFunctionTargetId===f.id).map(c=>({path:c.path,startLine:c.startLine,startColumn:c.startColumn}));
}
const modules = sources.map(source => ({ path: source.fileName, fileSha256: hash(sourceBytes.get(source.fileName)), ...scanOwner(source,true) }));
const countBy = (values, key) => values.reduce((out,value) => { const k=key(value); out[k]=(out[k]??0)+1; return out; },{});
const featureCounts = {};
for (const f of functions) for (const [name, spans] of Object.entries(f.features)) { const c=featureCounts[name]??{functions:0,sites:0}; c.functions++; c.sites+=spans.length; featureCounts[name]=c; }
const directEdges = functions.flatMap(f => f.calls.filter(c=>c.directFunctionTargetId).map(c=>({from:f.id,to:c.directFunctionTargetId,site:{path:c.path,startLine:c.startLine,startColumn:c.startColumn}})));
const fnIds=new Set(functions.map(f=>f.id));
for(const edge of directEdges) assert.ok(fnIds.has(edge.to));
const repo=resolve(root,"../..");
const gitStatus=execFileSync("git",["status","--porcelain=v1","--untracked-files=all","--","app/src"],{cwd:repo,encoding:"utf8"});
const changes=new Map(gitStatus.trimEnd().split("\n").filter(Boolean).map(line=>[line.slice(3),line.slice(0,2)]));
const manifest=paths.map(path=>({path,relativePath:relative(root,path),sha256:hash(sourceBytes.get(path)),bytes:sourceBytes.get(path).length,gitState:changes.get(relative(repo,path))??"tracked_clean",functionCount:functions.filter(f=>f.path===path).length}));
const diagnostics=sources.flatMap(source=>source.parseDiagnostics.map(d=>({path:source.fileName,start:d.start,length:d.length,message:ts.flattenDiagnosticMessageText(d.messageText,"\n")})));
const oldPath=join(here,"purity-corpus.json");
const old=existsSync(oldPath)?JSON.parse(readFileSync(oldPath,"utf8")):null;
const oldHashes=new Map(old?.sourceInventory.map(f=>[f.path,f.sha256])??[]);
const compared=manifest.map(f=>({path:f.path,status:!oldHashes.has(f.path)?"new_since_mechanism_inventory":oldHashes.get(f.path)===f.sha256?"unchanged":"changed"}));
const integrationGaps=[
 {mechanism:"owned aliases and identity",why:"Function signatures and syntactic binding do not determine whether persistent replacement preserves observed reference identity; shared owners, escaping cells and method receivers need integration.",records:["collector-region-alias","escaped-health-cell","parallel-batch-publication"]},
 {mechanism:"native completion and boundaries",why:"Local throw/catch/finally, opaque calls that throw, resource acquisition and awaited cleanup need one compositional completion model.",records:["serial-transfer-finally","generator-control-exceptions","module-initialization"]},
 {mechanism:"promise/task protocol",why:"Detached observers, foreign callbacks, eager initiation, thenable assimilation, timers and microtasks span multiple local functions and host leaves.",records:["detached-promise","entry-eager-initiation","sse-heartbeat-cleanup"]},
 {mechanism:"delegated streams and cross-producer callbacks",why:"yield*, foreign stream protocols, cleanup await, and metadata callbacks connect distinct suspended local machines; bounded direct generator cases alone do not cover them.",records:["generator-control-exceptions","cross-generator-callback"]},
 {mechanism:"recursive and productive control",why:"Mutual remote traversal, potentially unbounded input and listener creation need termination/productivity/resource arguments beyond finite models.",records:["recursive-remote-walk","ftp-parser-dispatch"]},
 {mechanism:"framework lifecycle and mutable host objects",why:"React refs/render captures, Electron startup, Buffer/hash/resource methods and module initialization require explicit owner/boundary policies.",records:["frontend-lifecycle-lock","electron-lifecycle","buffer-encoding","module-initialization"]},
];
const witnessCoverage = [
    {case:47,file:"cases/47-live-dispatch-transition/src/dispatch/dispatch.ts",covered:"Bounded live listener Set cursor and synchronous reentry with closed listener identities and finite once-only scripts.",notCovered:"Listener exceptions, SWR run/revision filtering, asynchronous callbacks, general alias identity and host callback protocol."},
    {case:48,file:"cases/48-generator-transition/src/generator/generator.ts",covered:"One fixed generator body, queued next/return/throw, and yielding finally, observed at request batches and after draining.",notCovered:"Delegation/yield*, foreign streams, awaited handle cleanup, cross-generator callback acknowledgment and a general Promise/task scheduler."},
    {case:49,file:"cases/49-pure-state-lowering/src/lowered/lowered.ts",covered:"One private scalar write-read sequence lowered to a pure returned pair.",notCovered:"External observers/requests, shared regions, aliases, primitive computation, JavaScript arithmetic and binary encoding."},
].map(w=>({...w,path:join(here,w.file),sha256:hash(readFileSync(join(here,w.file)))}));
const naturalCandidateNames = [
    ["main/download/download.ts","sftpEntryOf"], ["main/availability/availability.ts","summaryOf"],
    ["main/auth/auth.ts","credentialFieldOf"], ["main/collector/collector.ts","maybeStateOf"],
    ["main/collector/collector.ts","maybeSessionOf"],
];
const naturalGrammarCandidates = naturalCandidateNames.map(([file,name])=> {
    const f=functions.find(f=>relative(root,f.path)===file&&f.namedBinding===name);
    assert.ok(f,`${file} ${name}`); assert.ok(f.structuredSurfaceCandidate.candidate);
    return {functionId:f.id,path:f.path,startLine:f.startLine,endLine:f.endLine,sha256:f.sha256,
        reason:"Projection, tuple construction, immutable bindings and/or a conditional/helper call fit the structured surface.",
        obligations:"Mutable input aliases, getters/property semantics, nullish/index operations and transitive helper admission remain unchecked. This is not semantic purity or research-checker acceptance."};
});
const result={schemaVersion:1,title:"Complete executable-function syntax inventory of current SWR app/src",capturedAtUtc:new Date().toISOString(),sourceRoot:root,gitHead:execFileSync("git",["rev-parse","HEAD"],{cwd:repo,encoding:"utf8"}).trim(),script:{path:fileURLToPath(import.meta.url),sha256:hash(readFileSync(fileURLToPath(import.meta.url)))},parser:{version:ts.version,path:parserPath,sha256:hash(readFileSync(parserPath)),mode:"Owned-root parsing and lexical symbol binding only; noLib/noResolve. No source execution/emission/typecheck diagnostics."},
 scope:{enumeration:"Every executable arrow, function declaration/expression, method, getter/setter and constructor body in every current owned .ts/.tsx/.mts/.cts source, including unused/nested definitions. Signatures without bodies are excluded.",ownership:"Feature/reference/call sites exclude nested function bodies; nested functions have their own records. Parameter initializer/default expressions belong to the invoked function. Module expressions are separately inventoried.",limitations:["No function is classified semantically pure or impure.","Identifier bindings are lexical observations; unbound names are not assumed to denote a runtime intrinsic.","Named-method hints are syntax only: map/push/then/on names do not prove built-in identity or behavior.","Call targets are exact for resolved direct lexical functions and supported named local imports; property/dynamic calls remain unresolved. This is not a complete semantic call graph.","Possible property getters, proxies, aliasing and dynamic receiver behavior remain unproved.","Top-level/class computed-name/decorator behavior is not attributed to a function invocation; executable function bodies are still enumerated.","Structured-surface candidates are integration candidates, not checker acceptance.","Source provenance and syntax coverage do not prove behavioral equivalence or finite execution."]},
 summary:{sourceFiles:manifest.length,executableFunctions:functions.length,byKind:countBy(functions,f=>f.kind),async:functions.filter(f=>f.async).length,generators:functions.filter(f=>f.generator).length,nested:functions.filter(f=>f.parentFunctionId).length,anonymous:functions.filter(f=>!f.namedBinding).length,byFile:Object.fromEntries(manifest.map(f=>[f.relativePath,f.functionCount])),featureCounts,callSites:functions.reduce((n,f)=>n+f.calls.length,0),callKinds:countBy(functions.flatMap(f=>f.calls),c=>c.kind),mutationSites:functions.reduce((n,f)=>n+f.mutations.length,0),mutationKinds:countBy(functions.flatMap(f=>f.mutations),m=>m.kind),structuredSurfaceCandidates:functions.filter(f=>f.structuredSurfaceCandidate.candidate).length,moduleCallSites:modules.reduce((n,m)=>n+m.calls.length,0),parseDiagnostics:diagnostics.length,priorMechanismSnapshotComparison:countBy(compared,c=>c.status)},
 sourceInventory:manifest,priorMechanismSnapshotComparison:compared,imports,functions,moduleExecutions:modules,directOwnedCallEdges:directEdges,parseDiagnostics:diagnostics,integrationGaps,witnessCoverage,naturalGrammarCandidates,
 validation:{functionIdsUnique:fnIds.size===functions.length,allDirectOwnedCallTargetsInventoried:true,allSourcesParsed:sources.length===paths.length,sourceBytesRechecked:paths.every(p=>hash(readFileSync(p))===hash(sourceBytes.get(p))),spanDefinition:"UTF-16 offsets [start,end), one-based inclusive displayed end position; span SHA hashes exact UTF-8 source slice.",noSourceEdits:true}};
assert.ok(result.validation.sourceBytesRechecked);
result.summary.functionsWithExplicitWriteSyntax=functions.filter(f=>f.mutations.length).length;
result.summary.functionsCapturingOuterBindings=functions.filter(f=>f.freeOrCapturedIdentifiers.some(r=>r.kind==="captured_outer_binding")).length;
result.summary.functionsWithDirectSelfCall=functions.filter(f=>f.directSelfCallSites.length).length;
result.summary.functionCallReceiverOrigins=countBy(functions.flatMap(f=>f.calls),c=>c.receiverBinding?.kind??"computed_or_inline");
result.summary.methodNameHints={
    collectionIterationSites:functions.flatMap(f=>f.calls).filter(c=>c.syntaxHints.collectionIterationName).length,
    mutatorNameSites:functions.flatMap(f=>f.calls).filter(c=>c.syntaxHints.mutatorName).length,
    promiseMethodNameSites:functions.flatMap(f=>f.calls).filter(c=>c.syntaxHints.promiseMethodName).length,
    registrationMethodNameSites:functions.flatMap(f=>f.calls).filter(c=>c.syntaxHints.registrationMethodName).length,
    interpretation:"Names only; no builtin or effect identity is inferred.",
};
writeFileSync(output,JSON.stringify(result,null,2)+"\n");
console.log(JSON.stringify({output,sha256:hash(readFileSync(output)),summary:result.summary,validation:result.validation},null,2));
