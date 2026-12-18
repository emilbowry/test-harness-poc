import type { TSESTree } from "@typescript-eslint/utils";
import type { ESLintUtils } from "@typescript-eslint/utils";
import type {
    TCheckNode,
    TCollectCond,
    TCollectInferNames,
    TContainsInfer,
    TExtendsRefName,
    TGetConstraintName,
    TGetConstraints,
    TGetParamNames,
    THandler,
    TIsAllowedBranch,
    TIsCaseSplit,
    TIsCheckTypeParam,
    TRule,
} from "./constructive-elimination.types";
import type {
    TCreate,
    TLintMeta,
    TMeta,
} from "../lints.types";

import {
    AST_NODE_TYPES,
    ESLintUtils as Utils,
} from "@typescript-eslint/utils";

import { field, lintMetaToMsg } from "../lints";

const LINT_META: TLintMeta = {
    rule: "local/constructive-elimination",
    avoid: field(
        "avoid",
        "Union case-splitting, " +
            "default generic params, " +
            "flat types in conditional " +
            "branches",
    ),
    fix: field(
        "fix",
        "Use algebraic operations " +
            "instead of conditionals. " +
            "Remove default params. " +
            "Ensure branches only " +
            "contain type variables " +
            "or infer bindings",
    ),
    flags: field(
        "flags",
        "Type alias with conditional " +
            "that case-splits on a " +
            "union, has default params, " +
            "or contains flat types " +
            "in branches",
    ),
    philosophy: field(
        "philosophy",
        "Constructive type theory " +
            "requires that all terms " +
            "trace to type variables " +
            "or structural projections. " +
            "No case-splitting on " +
            "open unions",
    ),
    pitfalls: field(
        "pitfalls",
        "Only checks type alias " +
            "declarations. Infer " +
            "bindings and never are " +
            "allowed in branches",
    ),
    related: field(
        "related",
        "max-type-nesting, " +
            "no-direct-type-alias",
    ),
};

const MSG_UNION: string =
    lintMetaToMsg(LINT_META) +
    " (union case-splitting)";

const MSG_DEFAULT: string =
    lintMetaToMsg(LINT_META) +
    " (default generic param)";

const MSG_FLAT: string =
    lintMetaToMsg(LINT_META) +
    " (flat type in branch)";

const DESC: string =
    "Enforce constructive " +
    "elimination in conditional " +
    "types.";

const collectCond: TCollectCond = (
    ...args
) => {
    if (
        args[0].type ===
        AST_NODE_TYPES.TSConditionalType
    ) {
        args[1].push(args[0]);
        collectCond(args[0].trueType, args[1]);
        collectCond(
            args[0].falseType,
            args[1],
        );
    }
};

const SKIP_KEYS: ReadonlySet<string> =
    new Set([
        "parent",
        "loc",
        "range",
    ]);

const containsInfer: TContainsInfer = (
    ...args
) => {
    if (
        args[0].type ===
        AST_NODE_TYPES.TSInferType
    ) {
        return true;
    }
    let found: boolean = false;
    const node: TSESTree.Node = args[0];
    for (const key of Object.keys(node)) {
        if (SKIP_KEYS.has(key)) {
            continue;
        }
        const val: unknown =
            (node as Record<string, unknown>)[
                key
            ];
        if (
            val !== null &&
            typeof val === "object" &&
            "type" in (val as Record<string, unknown>)
        ) {
            if (
                containsInfer(
                    val as TSESTree.TypeNode,
                )
            ) {
                found = true;
            }
        }
    }
    return found;
};

const collectInferNames: TCollectInferNames = (
    ...args
) => {
    const result: Array<string> = [];
    const walk: (
        ...args: [TSESTree.Node]
    ) => void = (node) => {
        if (
            node.type ===
            AST_NODE_TYPES.TSInferType
        ) {
            result.push(
                node.typeParameter.name.name,
            );
        }
        for (const key of Object.keys(node)) {
            if (SKIP_KEYS.has(key)) {
                continue;
            }
            const val: unknown =
                (
                    node as Record<
                        string,
                        unknown
                    >
                )[key];
            if (
                val !== null &&
                typeof val === "object" &&
                "type" in
                    (val as Record<
                        string,
                        unknown
                    >)
            ) {
                walk(val as TSESTree.Node);
            }
        }
    };
    walk(args[0]);
    return result;
};

const isAllowedBranch: TIsAllowedBranch = (
    ...args
) => {
    const node: TSESTree.TypeNode = args[0];
    if (
        node.type ===
        AST_NODE_TYPES.TSNeverKeyword
    ) {
        return true;
    }
    if (
        node.type ===
        AST_NODE_TYPES.TSInferType
    ) {
        return true;
    }
    if (
        node.type ===
            AST_NODE_TYPES.TSTypeReference &&
        node.typeName.type ===
            AST_NODE_TYPES.Identifier
    ) {
        return (
            args[1].has(node.typeName.name) ||
            args[2].has(node.typeName.name)
        );
    }
    if (
        node.type ===
        AST_NODE_TYPES.TSConditionalType
    ) {
        return (
            isAllowedBranch(
                node.trueType,
                args[1],
                args[2],
            ) &&
            isAllowedBranch(
                node.falseType,
                args[1],
                args[2],
            )
        );
    }
    if (
        node.type ===
        AST_NODE_TYPES.TSTemplateLiteralType
    ) {
        let ok: boolean = true;
        for (const sub of node.types) {
            if (
                !isAllowedBranch(
                    sub,
                    args[1],
                    args[2],
                )
            ) {
                ok = false;
            }
        }
        return ok;
    }
    if (
        node.type ===
            AST_NODE_TYPES.TSUnionType ||
        node.type ===
            AST_NODE_TYPES.TSIntersectionType
    ) {
        let ok: boolean = true;
        for (const sub of node.types) {
            if (
                !isAllowedBranch(
                    sub,
                    args[1],
                    args[2],
                )
            ) {
                ok = false;
            }
        }
        return ok;
    }
    if (
        node.type ===
            AST_NODE_TYPES.TSTypeReference &&
        node.typeArguments
    ) {
        let ok: boolean = true;
        for (const arg of node.typeArguments
            .params) {
            if (
                !isAllowedBranch(
                    arg,
                    args[1],
                    args[2],
                )
            ) {
                ok = false;
            }
        }
        return ok;
    }
    if (
        node.type ===
        AST_NODE_TYPES.TSTupleType
    ) {
        let ok: boolean = true;
        for (const el of node.elementTypes) {
            if (
                !isAllowedBranch(
                    el,
                    args[1],
                    args[2],
                )
            ) {
                ok = false;
            }
        }
        return ok;
    }
    if (
        node.type ===
        AST_NODE_TYPES.TSRestType
    ) {
        return isAllowedBranch(
            node.typeAnnotation,
            args[1],
            args[2],
        );
    }
    return false;
};

const getParamNames: TGetParamNames = (
    ...args
) => {
    const result: Set<string> = new Set();
    const params: ReadonlyArray<
        TSESTree.TSTypeParameter
    > | undefined =
        args[0].typeParameters?.params;
    if (params) {
        for (const param of params) {
            result.add(param.name.name);
        }
    }
    return result;
};

const getConstraintName: TGetConstraintName = (
    ...args
) =>
    args[0].constraint !== undefined &&
    args[0].constraint.type ===
        AST_NODE_TYPES.TSTypeReference &&
    args[0].constraint.typeName.type ===
        AST_NODE_TYPES.Identifier
        ? args[0].constraint.typeName.name
        : undefined;

const getConstraints: TGetConstraints = (
    ...args
) => {
    const result: Map<string, string> =
        new Map();
    const params: ReadonlyArray<
        TSESTree.TSTypeParameter
    > | undefined =
        args[0].typeParameters?.params;
    if (params) {
        for (const param of params) {
            const cName: string | undefined =
                getConstraintName(param);
            if (cName) {
                result.set(
                    param.name.name,
                    cName,
                );
            }
        }
    }
    return result;
};

const isCheckTypeParam: TIsCheckTypeParam = (
    ...args
) =>
    args[0].checkType.type ===
        AST_NODE_TYPES.TSTypeReference &&
    args[0].checkType.typeName.type ===
        AST_NODE_TYPES.Identifier &&
    args[1].has(
        args[0].checkType.typeName.name,
    );

const extendsRefName: TExtendsRefName = (
    ...args
) =>
    args[0].type ===
        AST_NODE_TYPES.TSTypeReference &&
    args[0].typeName.type ===
        AST_NODE_TYPES.Identifier
        ? args[0].typeName.name
        : undefined;

const isCaseSplit: TIsCaseSplit = (...args) => {
    if (!isCheckTypeParam(args[0], args[1])) {
        return false;
    }
    if (containsInfer(args[0].extendsType)) {
        return false;
    }
    const checkName: string =
        (
            args[0].checkType as TSESTree
                .TSTypeReference
        ).typeName.type ===
        AST_NODE_TYPES.Identifier
            ? (
                  args[0]
                      .checkType as TSESTree.TSTypeReference
              ).typeName.name
              : "";
    const constraintName: string | undefined =
        args[2].get(checkName);
    const extName: string | undefined =
        extendsRefName(args[0].extendsType);
    return (
        extName !== undefined &&
        constraintName !== undefined &&
        extName !== constraintName
    );
};

const ALIAS: string =
    "TSTypeAliasDeclaration";

const checkNode: TCheckNode = (...args) => {
    const params: ReadonlyArray<
        TSESTree.TSTypeParameter
    > | undefined =
        args[1].typeParameters?.params;
    if (params) {
        for (const param of params) {
            if (param.default !== undefined) {
                args[0].report({
                    messageId: "defaultParam",
                    node: param,
                });
            }
        }
    }
    const conds: Array<
        TSESTree.TSConditionalType
    > = [];
    collectCond(args[1].typeAnnotation, conds);
    const paramNames: ReadonlySet<string> =
        getParamNames(args[1]);
    const constraints: ReadonlyMap<
        string,
        string
    > = getConstraints(args[1]);
    for (const cond of conds) {
        if (
            isCaseSplit(
                cond,
                paramNames,
                constraints,
            )
        ) {
            args[0].report({
                messageId: "unionCaseSplit",
                node: cond,
            });
        }
        const inferNames: Set<string> =
            new Set(
                collectInferNames(
                    cond.extendsType,
                ),
            );
        if (
            !isAllowedBranch(
                cond.trueType,
                paramNames,
                inferNames,
            )
        ) {
            args[0].report({
                messageId: "flatBranch",
                node: cond.trueType,
            });
        }
        if (
            !isAllowedBranch(
                cond.falseType,
                paramNames,
                inferNames,
            )
        ) {
            args[0].report({
                messageId: "flatBranch",
                node: cond.falseType,
            });
        }
    }
};

const makeHandler: (
    ...args: [TCheckNode, TCheckNode["arguments"]]
) => THandler =
    (...args) =>
        (node) =>
            args[0](
                args[1] as unknown as Parameters<
                    TCheckNode
                >[0],
                node,
            );

const create: TCreate<TRule> = (context) => {
    const handler: THandler = (node) =>
        checkNode(context, node);
    return {
        [ALIAS]: handler,
    };
};

const META: TMeta<TRule> = {
    docs: { description: DESC },
    messages: {
        defaultParam: MSG_DEFAULT,
        flatBranch: MSG_FLAT,
        unionCaseSplit: MSG_UNION,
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
