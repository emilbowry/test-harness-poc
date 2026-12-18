"use strict";

// ts-ast-v1. Discover edits without writing the target or running its code.
// Sites are runtime expressions in the file or in a single exported declaration.
// Returning one source per edit lets the caller recompile the whole package in
// isolation, including any refinements beyond these local applicability checks.
const ts = require("typescript");
const path = require("node:path");
const fs = require("node:fs");

function load(target) {
    const config = ts.findConfigFile(path.dirname(target), ts.sys.fileExists);
    let options = { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.NodeNext, strict: true };
    let files = [];
    if (config) {
        const fail = d => { throw Error(ts.flattenDiagnosticMessageText(d.messageText, "\n")); };
        const parsed = ts.getParsedCommandLineOfConfigFile(config, {}, {
            ...ts.sys, onUnRecoverableConfigFileDiagnostic: fail,
        });
        if (parsed.errors.length) fail(parsed.errors[0]);
        options = parsed.options;
        files = parsed.fileNames;
    }
    const program = ts.createProgram([...new Set([...files, target])], { ...options, allowJs: true });
    const file = program.getSourceFile(target);
    if (!file || file.isDeclarationFile) throw Error("Expected a runtime source file: " + target);
    const syntax = program.getSyntacticDiagnostics(file);
    if (syntax.length) throw Error(ts.flattenDiagnosticMessageText(syntax[0].messageText, "\n"));
    return { program, file, checker: program.getTypeChecker() };
}

function scope(file, checker, name) {
    if (!name) return [file];
    const module = checker.getSymbolAtLocation(file);
    let symbol = module && checker.getExportsOfModule(module).find(s => s.name === name);
    if (symbol?.flags & ts.SymbolFlags.Alias) symbol = checker.getAliasedSymbol(symbol);
    const sites = symbol?.declarations?.filter(d => d.getSourceFile() === file) ?? [];
    if (!sites.length || !(symbol.flags & ts.SymbolFlags.Value)) {
        throw Error("Missing local runtime export: " + name);
    }
    return sites;
}

const relations = new Map([
    ["<", "<="], ["<=", "<"], [">", ">="], [">=", ">"],
    ["==", "!="], ["!=", "=="], ["===", "!=="], ["!==", "==="],
]);

function discover(target, name) {
    const { program, file, checker } = load(target);
    const source = fs.readFileSync(target, "utf8");
    const prefix = source.startsWith("\uFEFF") ? 1 : 0;
    if (source.slice(prefix) !== file.text) throw Error("Unsupported source encoding");
    const edits = [];
    function edit(node, operator, after) {
        const start = node.getStart(file) + prefix;
        const end = node.getEnd() + prefix;
        const before = source.slice(start, end);
        if (before !== after) edits.push({ operator, start, end, before, after });
    }

    const type = n => checker.getTypeAtLocation(n);
    const typed = t => !(t.flags & (ts.TypeFlags.Any | ts.TypeFlags.Unknown | ts.TypeFlags.Never));
    const numeric = n => (type(n).flags & ts.TypeFlags.NumberLike) !== 0;
    const array = n => checker.isArrayType(type(n));
    const text = n => n.getText(file);
    const library = s => s?.declarations?.some(d => program.isSourceFileDefaultLibrary(d.getSourceFile()));

    function binary(node) {
        const { left, right, operatorToken: token } = node;
        const op = text(token);
        if (relations.has(op)) edit(token, "relation", relations.get(op));
        if (op === "&&" || op === "||") {
            // Parentheses preserve the operands even in a mixed logical chain.
            edit(node, "connective", "((" + text(left) + ") " + (op === "&&" ? "||" : "&&")
                + " (" + text(right) + "))");
        }
        if ((op === "+" || op === "-") && numeric(left) && numeric(right)) {
            edit(token, "arithmetic", op === "+" ? "-" : "+");
        }
        if (op === "??" && typed(type(right)) && checker.isTypeAssignableTo(type(right), type(node))) {
            edit(node, "always-fallback", "(" + text(right) + ")");
        }
        if (["===", "!==", "==", "!="].includes(op)) {
            for (const [a, b] of [[left, right], [right, left]]) {
                if (!(type(b).flags & (ts.TypeFlags.Null | ts.TypeFlags.Undefined))) continue;
                // Only substitute truthiness where a falsy primitive is relevant.
                const t = checker.getNonNullableType(type(a));
                if (t.flags & (ts.TypeFlags.NumberLike | ts.TypeFlags.BooleanLike | ts.TypeFlags.StringLike)) {
                    edit(node, "truthiness", (op.startsWith("!") ? "!!(" : "!(") + text(a) + ")");
                }
            }
        }
    }

    function field(node) {
        // A single cyclic successor among assignment-compatible data fields
        // bounds the number of edits on wide records. Never substitute methods.
        if (!ts.isIdentifier(node.expression) || !ts.isIdentifier(node.name)) return;
        const receiver = type(node.expression);
        if (!typed(receiver) || !(receiver.flags & ts.TypeFlags.Object)) return;
        const current = checker.getSymbolAtLocation(node.name);
        if (!(current?.flags & ts.SymbolFlags.Property) || library(current)) return;
        const original = type(node);
        if (!typed(original)) return;
        const fields = checker.getPropertiesOfType(receiver);
        const index = fields.findIndex(s => s.name === current.name);
        for (let i = 1; i < fields.length; ++i) {
            const peer = fields[(index + i) % fields.length];
            if (!(peer.flags & ts.SymbolFlags.Property) || library(peer)
                || !ts.isIdentifierText(peer.name, ts.ScriptTarget.ESNext)) continue;
            const t = checker.getTypeOfSymbolAtLocation(peer, node);
            if (typed(t) && checker.isTypeAssignableTo(t, original)) {
                edit(node.name, "peer-field", peer.name);
                break;
            }
        }
    }

    function omitFirst(sequence) {
        if (array(sequence)) edit(sequence, "omit-first", "(" + text(sequence) + ").slice(1)");
    }

    function call(node) {
        const access = node.expression;
        if (!ts.isPropertyAccessExpression(access) || ts.isOptionalChain(node)) return;
        const receiver = access.expression;
        const method = access.name.text;
        const decl = checker.getResolvedSignature(node)?.declaration;
        if (!decl || !program.isSourceFileDefaultLibrary(decl.getSourceFile())) return;
        const owner = decl.parent.name?.text;
        if (owner === "Math" && ["min", "max"].includes(method)) {
            edit(access.name, "extremum", method === "min" ? "max" : "min");
        }
        if (owner === "Math" && ["abs", "round", "floor", "ceil", "trunc", "sign", "sqrt"].includes(method)
            && node.arguments.length === 1 && numeric(node.arguments[0])) {
            edit(node, "omit-unary", "(" + text(node.arguments[0]) + ")");
        }
        if (array(receiver) && ["sort", "reverse", "map", "filter", "reduce"].includes(method)) {
            omitFirst(receiver);
            if (["sort", "reverse"].includes(method)) edit(node, "omit-order", "(" + text(receiver) + ")");
        }
        if (!ts.isExpressionStatement(node.parent)) return;
        if (["Map.set", "Set.add", "Array.push", "Array.unshift"].includes(owner + "." + method)) {
            edit(node.parent, "omit-write", ";");
        }
        const [key, value] = node.arguments;
        if (owner === "Map" && method === "set" && ts.isIdentifier(receiver)
            && value && numeric(value) && (ts.isIdentifier(key) ||
                (ts.isPropertyAccessExpression(key) && ts.isIdentifier(key.expression)))) {
            edit(value, "accumulate-write", "(" + text(receiver) + ".get(" + text(key) + ") ?? 0) + ("
                + text(value) + ")");
        }
    }

    function visit(node) {
        if (ts.isTypeNode(node) || node.flags & ts.NodeFlags.Ambient) return;
        if (ts.isIfStatement(node) || ts.isConditionalExpression(node)) {
            const guard = node.expression;
            if (type(guard).flags & ts.TypeFlags.BooleanLike &&
                (ts.isIdentifier(guard) || ts.isPropertyAccessExpression(guard) || ts.isCallExpression(guard))) {
                edit(guard, "negate-guard", "!(" + text(guard) + ")");
            }
        }
        if (ts.isBinaryExpression(node)) binary(node);
        if (ts.isPropertyAccessExpression(node)) field(node);
        if (ts.isCallExpression(node)) call(node);
        if (ts.isForOfStatement(node)) omitFirst(node.expression);
        if (ts.isNewExpression(node) && node.arguments?.length === 1 && ts.isIdentifier(node.expression)
            && ["Set", "Map"].includes(node.expression.text) && library(checker.getSymbolAtLocation(node.expression))) {
            omitFirst(node.arguments[0]);
        }
        if (ts.isPrefixUnaryExpression(node) && node.operator === ts.SyntaxKind.ExclamationToken) {
            edit(node, "omit-not", "(" + text(node.operand) + ")");
        }
        if (node.kind === ts.SyntaxKind.TrueKeyword || node.kind === ts.SyntaxKind.FalseKeyword) {
            edit(node, "boolean", node.kind === ts.SyntaxKind.TrueKeyword ? "false" : "true");
        }
        if (ts.isNumericLiteral(node) && node.parent.name !== node && Number.isSafeInteger(Number(node.text))) {
            const signed = ts.isPrefixUnaryExpression(node.parent) && node.parent.operator === ts.SyntaxKind.MinusToken;
            const original = Number(node.text) * (signed ? -1 : 1);
            for (const d of [1, -1]) {
                const n = original + d;
                if (Number.isSafeInteger(n)) {
                    edit(signed ? node.parent : node, d > 0 ? "increment" : "decrement",
                        n < 0 ? "(" + n + ")" : String(n));
                }
            }
        }
        ts.forEachChild(node, visit);
    }
function reachableHelpers(file, checker, roots) {
    const topLevel = new Map();
    function register(sym, node) {
        if (!sym) return;
        const list = topLevel.get(sym) ?? [];
        if (!list.includes(node)) list.push(node);
        topLevel.set(sym, list);
    }
    function registerBinding(name, decl) {
        if (ts.isIdentifier(name)) {
            register(checker.getSymbolAtLocation(name), decl);
        } else if (ts.isObjectBindingPattern(name) || ts.isArrayBindingPattern(name)) {
            for (const elem of name.elements) {
                if (ts.isBindingElement(elem)) registerBinding(elem.name, decl);
            }
        }
    }
    for (const stmt of file.statements) {
        if ((ts.isFunctionDeclaration(stmt) || ts.isClassDeclaration(stmt) || ts.isEnumDeclaration(stmt)) && stmt.name) {
            register(checker.getSymbolAtLocation(stmt.name), stmt);
        } else if (ts.isVariableStatement(stmt)) {
            for (const decl of stmt.declarationList.declarations) {
                registerBinding(decl.name, decl);
            }
        }
    }
    const visited = new Set(roots);
    const queue = [...roots];
    while (queue.length) {
        const current = queue.shift();
        function scan(node) {
            if (ts.isTypeNode(node) || (node.flags & ts.NodeFlags.Ambient)) return;
            if (ts.isIdentifier(node)) {
                const parent = node.parent;
                const isPropName = (ts.isPropertyAccessExpression(parent) && parent.name === node) ||
                    (ts.isPropertyAssignment(parent) && parent.name === node) ||
                    (ts.isMethodDeclaration(parent) && parent.name === node);
                if (!isPropName) {
                    let sym = checker.getSymbolAtLocation(node);
                    if (sym && (sym.flags & ts.SymbolFlags.Alias)) sym = checker.getAliasedSymbol(sym);
                    const targets = sym ? topLevel.get(sym) : null;
                    if (targets) {
                        for (const target of targets) {
                            if (!visited.has(target)) {
                                visited.add(target);
                                queue.push(target);
                            }
                        }
                    }
                }
            }
            ts.forEachChild(node, scan);
        }
        scan(current);
    }
    return [...visited].sort((a, b) => a.getStart(file) - b.getStart(file));
}

    const declarations = scope(file, checker, name);
    const roots = process.argv[4] === "--helpers"
        ? (name ? reachableHelpers(file, checker, declarations) : [file])
        : declarations;
    for (const root of roots) visit(root);
    edits.sort((a, b) => a.start - b.start || (a.operator < b.operator ? -1 : a.operator > b.operator ? 1 : 0));
    return edits.map(({ operator, start, end, before, after }) => {
        const { line, character } = file.getLineAndCharacterOfPosition(start - prefix);
        const column = Array.from(source.slice(start - character, start)).length + 1 + (line ? 0 : prefix);
        return { operator, line: line + 1, column, before, after,
            source: source.slice(0, start) + after + source.slice(end) };
    });
}

if (process.argv.length < 3 || process.argv.length > 5 || (process.argv.length === 5 && process.argv[4] !== "--helpers"))
    throw Error("Expected source path and optional export [--helpers]");
process.stdout.write(JSON.stringify(discover(path.resolve(process.argv[2]), process.argv[3])));
