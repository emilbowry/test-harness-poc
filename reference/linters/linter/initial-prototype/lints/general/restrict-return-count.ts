import type { TSESTree } from "@typescript-eslint/utils";
import type {
    TCreate,
    TLintMeta,
    TMeta,
    TSchema,
} from "../type-based/type-based.types";
import type {
    TFunctionNodeTypes,
    THandleReturn,
    TIsFinalReturn,
    TMakeData,
    TMakeNodeHandler,
    TMakeOnEnter,
    TMakeReturnHandler,
    TMaybeCount,
    TNodeHandler,
    TPop,
    TReportEarly,
    TReportIfExceeded,
    TReportTuple,
    TReturnHandler,
    TRule,
    TStack,
    TStackOp,
} from "./restrict-return-count.types";

import { AST_NODE_TYPES, ESLintUtils } from "@typescript-eslint/utils";

import { field, lintMetaToMsg } from "../type-based/type-based.types";

const LINT_META: TLintMeta = {
    rule: "local/restrict-return-count",
    avoid: field(
        "avoid",
        "Early returns / guard " +
            "clauses. Multiple return " +
            "paths. If-else chains " +
            "returning from each branch",
    ),
    fix: field(
        "fix",
        "Ternary for 2-3 branches. " +
            "Nullish coalescing chain " +
            "(tryA(x) ?? tryB(x) ?? " +
            "fallback) for T|undefined" +
            " dispatch. Record " +
            "dispatch for 4+ branches",
    ),
    flags: field(
        "flags",
        "More than 1 return statement " +
            "per function, or any " +
            "non-final return " +
            "(early return)",
    ),
    philosophy: field(
        "philosophy",
        "Single return = total arrow. " +
            "One input path, one output " +
            "path, both visible in the " +
            "type signature. The " +
            "implementation is determined " +
            "by the type, not by which " +
            "branch executes",
    ),
    pitfalls: field(
        "pitfalls",
        "Arrow expression bodies " +
            "have no ReturnStatement " +
            "node — invisible to this " +
            "rule. Guard clauses " +
            "(if (bad) return) are " +
            "always flagged even with " +
            "1 total return. Do not " +
            "use switch+let — " +
            "functional/no-let bans " +
            "let entirely. Max 3 " +
            "ternary branches before " +
            "prettier cascades into " +
            "max-total-depth. For 4+ " +
            "use try-dispatch or " +
            "Record dispatch. Block " +
            "body wrapping ternary in " +
            "const+return triggers " +
            "arrow-body-style — use " +
            "expression body directly",
    ),
    related: field(
        "related",
        "max-total-depth, " +
            "complexity, " +
            "functional/no-let, " +
            "consistent-type-assertions, " +
            "arrow-body-style",
    ),
};

const MSG: string = lintMetaToMsg(LINT_META) + " count={{count}} max={{max}}";

const DESC: string = "Enforce a maximum number " + "of return statements.";

const EARLY_MSG: string = lintMetaToMsg(LINT_META) + " (early return)";

const increment: TStackOp = (stack) => {
    if (stack.length > 0) {
        stack[stack.length - 1]++;
    }
};

const push: TStackOp = (stack) => {
    stack.push(0);
};

const makeData: TMakeData = (count, max) =>
    [String(count), String(max)] as const;

const reportIfExceeded: TReportIfExceeded = (context, node, count, max) => {
    if (count > max) {
        const reportData: TReportTuple = makeData(count, max);
        context.report({
            data: { count: reportData[0], max: reportData[1] },
            messageId: "tooManyReturns",
            node,
        });
    }
};

const pop: TPop = (stack, context, node, max) => {
    const count: TMaybeCount = stack.pop();
    if (count !== undefined) {
        reportIfExceeded(context, node, count, max);
    }
};

const FUNCTION_TYPES: TFunctionNodeTypes = new Set([
    AST_NODE_TYPES.ArrowFunctionExpression,
    AST_NODE_TYPES.FunctionDeclaration,
    AST_NODE_TYPES.FunctionExpression,
]);

const isFinalReturn: TIsFinalReturn = (node) => {
    const parent: TSESTree.Node = node.parent;
    return (
        parent.type === AST_NODE_TYPES.BlockStatement &&
        FUNCTION_TYPES.has(parent.parent.type) &&
        parent.body[parent.body.length - 1] === node
    );
};

const reportEarlyReturn: TReportEarly = (context, node) => {
    if (!isFinalReturn(node)) {
        context.report({
            messageId: "earlyReturn",
            node,
        });
    }
};

const handleReturn: THandleReturn = (stack, context, node) => {
    increment(stack);
    reportEarlyReturn(context, node);
};

const makeOnEnter: TMakeOnEnter = (stack) => (node) => {
    push(stack);
    void node;
};

const makeOnExit: TMakeNodeHandler = (handler, stack, context, max) => (node) =>
    handler(stack, context, node, max);

const makeOnReturn: TMakeReturnHandler = (handler, stack, context) => (node) =>
    handler(stack, context, node);

const create: TCreate<TRule> = (context) => {
    const max: number = context.options[0];
    const stack: TStack = [];

    const onEnter: TNodeHandler = makeOnEnter(stack);
    const onExit: TNodeHandler = makeOnExit(pop, stack, context, max);
    const onReturn: TReturnHandler = makeOnReturn(handleReturn, stack, context);

    return {
        ArrowFunctionExpression: onEnter,
        "ArrowFunctionExpression:exit": onExit,
        FunctionDeclaration: onEnter,
        "FunctionDeclaration:exit": onExit,
        FunctionExpression: onEnter,
        "FunctionExpression:exit": onExit,
        ReturnStatement: onReturn,
    };
};

const SCHEMA: TSchema<TRule> = [{ minimum: 1, type: "integer" }];

const META: TMeta<TRule> = {
    docs: { description: DESC },
    messages: { earlyReturn: EARLY_MSG, tooManyReturns: MSG },
    schema: SCHEMA,
    type: "suggestion",
};

const rule: TRule = ESLintUtils.RuleCreator.withoutDocs({
    create,
    defaultOptions: [1],
    meta: META,
});

export { LINT_META };
export default rule;
