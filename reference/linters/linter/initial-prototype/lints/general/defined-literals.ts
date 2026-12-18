import type { TSESTree } from "@typescript-eslint/utils";
import type {
    TCreate,
    TLintMeta,
    TMeta,
} from "../lints.types";
import type {
    TCheckNode,
    THandler,
    TIsBaseKeyword,
    TIsLiteralInit,
    TRule,
} from "./defined-literals.types";

import {
    AST_NODE_TYPES,
    ESLintUtils as Utils,
} from "@typescript-eslint/utils";
import { TypeFlags } from "typescript";

import { field, lintMetaToMsg } from "../lints";

const LINT_META: TLintMeta = {
    rule: "local/defined-literals",
    avoid: field(
        "avoid",
        "Declaring a variable with " +
            "a wider type than the " +
            "implementation requires. " +
            "Literal values typed as " +
            "their base type",
    ),
    fix: field(
        "fix",
        "Use the literal type or " +
            "a template literal type " +
            "that matches the " +
            "implementation exactly",
    ),
    flags: field(
        "flags",
        "A variable whose type " +
            "annotation is wider than " +
            "the initializer value " +
            "or function return",
    ),
    philosophy: field(
        "philosophy",
        "The tightest faithful type " +
            "is the specification. A " +
            "wider type creates phantom " +
            "paths downstream",
    ),
    pitfalls: field(
        "pitfalls",
        "Only checks variable " +
            "declarators with explicit " +
            "type annotations and " +
            "literal initializers. " +
            "Enum access checked via " +
            "type checker flags",
    ),
    related: field(
        "related",
        "no-direct-type-alias, " +
            "explicit-function-return-type",
    ),
};

const MSG_LIT: string =
    lintMetaToMsg(LINT_META) +
    " (literal widening)";

const MSG_RET: string =
    lintMetaToMsg(LINT_META) +
    " (return structure mismatch)";

const DESC: string =
    "Disallow type annotations " +
    "wider than their " +
    "implementation values.";

const BASE_KEYWORDS: ReadonlySet<string> =
    new Set([
        AST_NODE_TYPES.TSStringKeyword,
        AST_NODE_TYPES.TSNumberKeyword,
        AST_NODE_TYPES.TSBooleanKeyword,
        AST_NODE_TYPES.TSBigIntKeyword,
    ]);

const isBaseKeyword: TIsBaseKeyword = (
    ...args
) => {
    const ann: TSESTree.TypeNode = args[0];
    if (BASE_KEYWORDS.has(ann.type)) {
        return true;
    }
    if (
        ann.type ===
            AST_NODE_TYPES.TSTypeReference &&
        ann.typeName.type ===
            AST_NODE_TYPES.Identifier
    ) {
        const name: string = ann.typeName.name;
        return (
            name === "Array" ||
            name === "ReadonlyArray"
        );
    }
    return false;
};

const isLiteralInit: TIsLiteralInit = (
    ...args
) =>
    args[0].type === AST_NODE_TYPES.Literal ||
    args[0].type ===
        AST_NODE_TYPES.TemplateLiteral;

const WIDE_FLAGS: number =
    TypeFlags.String |
    TypeFlags.Number |
    TypeFlags.Boolean |
    TypeFlags.BigInt;

const NARROW_FLAGS: number =
    TypeFlags.StringLiteral |
    TypeFlags.NumberLiteral |
    TypeFlags.BooleanLiteral |
    TypeFlags.BigIntLiteral;

const VAR_DEC: string = "VariableDeclarator";

const checkNode: TCheckNode = (...args) => {
    const node: TSESTree.VariableDeclarator =
        args[1];
    if (
        node.id.typeAnnotation === undefined ||
        node.init === null ||
        node.init === undefined
    ) {
        return;
    }
    const ann: TSESTree.TypeNode =
        node.id.typeAnnotation.typeAnnotation;
    if (
        isLiteralInit(node.init) &&
        isBaseKeyword(ann)
    ) {
        args[0].report({
            messageId: "literalWidening",
            node,
        });
        return;
    }
    const services: ReturnType<
        typeof Utils.getParserServices
    > = Utils.getParserServices(args[0]);
    const checker: ReturnType<
        typeof services.program.getTypeChecker
    > = services.program.getTypeChecker();
    const tsIdNode: ReturnType<
        typeof services.esTreeNodeToTSNodeMap.get
    > = services.esTreeNodeToTSNodeMap.get(
        node.id,
    );
    const declaredType: ReturnType<
        typeof checker.getTypeAtLocation
    > = checker.getTypeAtLocation(tsIdNode);
    const tsInitNode: ReturnType<
        typeof services.esTreeNodeToTSNodeMap.get
    > = services.esTreeNodeToTSNodeMap.get(
        node.init,
    );
    const inferredType: ReturnType<
        typeof checker.getTypeAtLocation
    > = checker.getTypeAtLocation(tsInitNode);
    if (
        inferredType.flags & NARROW_FLAGS &&
        declaredType.flags & WIDE_FLAGS
    ) {
        args[0].report({
            messageId: "literalWidening",
            node,
        });
        return;
    }
    if (
        node.init.type ===
        AST_NODE_TYPES.ArrowFunctionExpression
    ) {
        checkArrowReturn(args[0], node, ann);
    }
};

const hasLiteralInArray: (
    ...args: [TSESTree.ArrayExpression]
) => boolean = (...args) => {
    let found: boolean = false;
    for (const el of args[0].elements) {
        if (
            el !== null &&
            el.type === AST_NODE_TYPES.Literal
        ) {
            found = true;
        }
    }
    return found;
};

const hasConcatLiteral: (
    ...args: [TSESTree.Expression]
) => boolean = (...args) => {
    if (
        args[0].type !==
        AST_NODE_TYPES.BinaryExpression
    ) {
        return false;
    }
    if (args[0].operator !== "+") {
        return false;
    }
    return (
        args[0].left.type ===
            AST_NODE_TYPES.Literal ||
        args[0].right.type ===
            AST_NODE_TYPES.Literal ||
        hasConcatLiteral(args[0].left) ||
        hasConcatLiteral(args[0].right)
    );
};

const getReturnExpr: (
    ...args: [
        TSESTree.ArrowFunctionExpression,
    ]
) => TSESTree.Expression | undefined = (
    ...args
) =>
    args[0].body.type !==
    AST_NODE_TYPES.BlockStatement
        ? args[0].body
        : undefined;

const checkArrowReturn: (
    ...args: [
        Parameters<TCheckNode>[0],
        TSESTree.VariableDeclarator,
        TSESTree.TypeNode,
    ]
) => void = (...args) => {
    const arrow: TSESTree.ArrowFunctionExpression =
        args[1]
            .init as TSESTree.ArrowFunctionExpression;
    const body: TSESTree.Expression | undefined =
        getReturnExpr(arrow);
    if (body === undefined) {
        return;
    }
    if (
        body.type ===
            AST_NODE_TYPES.ArrayExpression &&
        hasLiteralInArray(body)
    ) {
        args[0].report({
            messageId: "returnStructure",
            node: args[1],
        });
        return;
    }
    if (hasConcatLiteral(body)) {
        args[0].report({
            messageId: "returnStructure",
            node: args[1],
        });
    }
};

const create: TCreate<TRule> = (context) => {
    const handler: THandler = (node) =>
        checkNode(context, node);
    return {
        [VAR_DEC]: handler,
    };
};

const META: TMeta<TRule> = {
    docs: { description: DESC },
    messages: {
        literalWidening: MSG_LIT,
        returnStructure: MSG_RET,
    },
    schema: [],
    type: "suggestion",
};

const rule: TRule =
    Utils.RuleCreator.withoutDocs({
        create,
        meta: META,
    });

export { LINT_META };
export default rule;
