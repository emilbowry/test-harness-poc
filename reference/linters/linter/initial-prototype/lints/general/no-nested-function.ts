/*
    Every function is either flat (module-scope) or
    a trivial module-scope curry:

    const f = (a: number) => (b: number) => a + b;

    The only exempt form is (a) => (b) => expr at
    module scope, where the inner arrow is the body
    of the outer arrow and does not itself return a
    function. Curries nested inside a function body
    are still flagged.

    Any closure is mechanically eliminable by lambda
    lifting free variables into explicit parameters.
    This rule flags ALL nested functions except
    trivial module-scope curries.

    Partial application is encoded as data (tuples)
    rather than closures — no nesting required.
*/

import type { TSESTree } from "@typescript-eslint/utils";
import type { TCreate, TLintMeta, TMeta } from "../lints.types";
import type {
    TBound,
    TCheckNode,
    TCheckNodeArgs,
    TFunctionPredicate,
    THasAncestorFunction,
    THandler,
    TIsCallee,
    TIsFunctionNode,
    TRule,
} from "./no-nested-function.types";

import { AST_NODE_TYPES, ESLintUtils } from "@typescript-eslint/utils";

import { field, lintMetaToMsg } from "../lints";

const LINT_META: TLintMeta = {
    rule: "local/no-nested-function",
    avoid: field(
        "avoid",
        "Any function defined inside " +
            "another function. Closures " +
            "capturing outer scope. " +
            ".bind() for partial " +
            "application — it is not a " +
            "valid solution",
    ),
    fix: field(
        "fix",
        "Extract inner function to " +
            "module scope, pass free " +
            "variables as explicit args " +
            "(lambda lifting). Trivial " +
            "module-scope currying " +
            "(a) => (b) => expr is the " +
            "only exempt form",
    ),
    flags: field(
        "flags",
        "Any function defined inside " +
            "another function body. " +
            "Only trivial module-scope " +
            "currying (a) => (b) => expr " +
            "is exempt",
    ),
    philosophy: field(
        "philosophy",
        "Lambda lifting (Johnsson " +
            "1985): every closure is " +
            "mechanically eliminable " +
            "by lifting free variables " +
            "into parameters. Flat " +
            "typed arrows with " +
            "explicit params — the " +
            "signature IS the " +
            "specification",
    ),
    pitfalls: field(
        "pitfalls",
        "Object literal method " +
            "shorthands are NOT exempt " +
            "— { foo(node) { } } is a " +
            "nested function expression " +
            "not a method. Zero-param " +
            "closures () => expr are " +
            "NOT exempt — lambda lift. " +
            "IIFEs returning closures " +
            "are NOT exempt. " +
            ".bind() is never valid",
    ),
    related: field(
        "related",
        "max-lines-per-function, " + "func-style, " + "prefer-arrow-callback",
    ),
};

const MSG: string = lintMetaToMsg(LINT_META);

const DESC: string =
    "Disallow function definitions " +
    "nested inside other functions. " +
    "Only trivial module-scope " +
    "currying is exempt.";

const isFunctionNode: TIsFunctionNode = (node) =>
    node.type === AST_NODE_TYPES.ArrowFunctionExpression ||
    node.type === AST_NODE_TYPES.FunctionDeclaration ||
    node.type === AST_NODE_TYPES.FunctionExpression;

const isCallee: TIsCallee = (node) =>
    node.parent !== undefined &&
    node.parent.type === AST_NODE_TYPES.CallExpression &&
    node.parent.callee === node;

const isCalleeFunction: TIsFunctionNode = (node) =>
    isFunctionNode(node) && isCallee(node);

const hasAncestorFunction: THasAncestorFunction = (node) =>
    !node
        ? false
        : isCalleeFunction(node)
            ? hasAncestorFunction(node.parent?.parent)
            : isFunctionNode(node)
                ? true
                : hasAncestorFunction(node.parent);

const isTrivialCurry: TFunctionPredicate = (node) =>
    node.type === AST_NODE_TYPES.ArrowFunctionExpression &&
    node.parent.type === AST_NODE_TYPES.ArrowFunctionExpression &&
    node.parent.body === node &&
    !isFunctionNode(node.body as TSESTree.Node);

const shouldReport: TFunctionPredicate = (node) =>
    !isCallee(node) &&
    (isTrivialCurry(node)
        ? hasAncestorFunction(node.parent.parent)
        : hasAncestorFunction(node.parent));

const checkNode: TCheckNode = (...args) => {
    const pair: TCheckNodeArgs = args;
    if (shouldReport(pair[1]) && pair[0]) {
        pair[0].report({
            messageId: "nestedFunction",
            node: pair[1],
        });
    }
};

const bound: TBound = [checkNode, undefined];

const handler: THandler = (node) => bound[0](bound[1], node);

const ARROW_KEY: string = "ArrowFunctionExpression";
const FUNC_DEC_KEY: string = "FunctionDeclaration";
const FUNC_EXP_KEY: string = "FunctionExpression";

const create: TCreate<TRule> = (context) => {
    bound[1] = context;
    return {
        [ARROW_KEY]: handler,
        [FUNC_DEC_KEY]: handler,
        [FUNC_EXP_KEY]: handler,
    };
};

const META: TMeta<TRule> = {
    docs: { description: DESC },
    messages: { nestedFunction: MSG },
    schema: [],
    type: "suggestion",
};

const rule: TRule = ESLintUtils.RuleCreator.withoutDocs({
    create,
    meta: META,
});

export { LINT_META };
export default rule;
