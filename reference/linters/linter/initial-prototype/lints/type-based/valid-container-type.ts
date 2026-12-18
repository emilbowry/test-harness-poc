import type { TSESTree } from "@typescript-eslint/utils";
import type { ESLintUtils } from "@typescript-eslint/utils";
import type {
    TBuildHandler,
    TCheckNode,
    TCheckRecordKey,
    THasRecordArgs,
    THandler,
    THasConstrainedParam,
    TParamIsConstrained,
    TIsConstant,
    TIsMappedConst,
    TIsRecordConst,
    TIsRecordIdentity,
    TIsRecordRef,
    TMakeHandler,
} from "./valid-container-type.types";
import type { TCreate, TLintMeta, TMeta } from "../lints.types";

import { AST_NODE_TYPES, ESLintUtils as Utils } from "@typescript-eslint/utils";

import { field, lintMetaToMsg } from "../lints";

const LINT_META: TLintMeta = {
    rule: "local/valid-container-type",
    avoid: field(
        "avoid",
        "Constant products: containers " +
            "where the value type does " +
            "not depend on the key. " +
            "Record<T, V> or " +
            "{ [K in T]: V } with V " +
            "independent of the key",
    ),
    fix: field(
        "fix",
        "Use a tuple for finite " +
            "constant products, or " +
            "make the value depend " +
            "on the key: " +
            "Record<T, V<T>> or " +
            "{ [K in T]: V<K> }",
    ),
    flags: field(
        "flags",
        "A type alias whose body " +
            "is a constant mapped type " +
            "or a Record<T, V> where " +
            "the value type does not " +
            "reference the key type",
    ),
    philosophy: field(
        "philosophy",
        "A constant product " +
            "Record<T, V> is isomorphic " +
            "to V^|T| and carries no " +
            "indexing information. The " +
            "key adds no structural " +
            "content",
    ),
    pitfalls: field(
        "pitfalls",
        "Only checks top-level type " +
            "alias annotations. Uses " +
            "source text matching to " +
            "detect key references in " +
            "the value type",
    ),
    related: field(
        "related",
        "no-single-field-type, " + "no-direct-type-alias",
    ),
};

const MSG: string = lintMetaToMsg(LINT_META);

const DESC: string = "Disallow constant product " + "container types.";

const isMappedConst: TIsMappedConst = (...args) =>
    !args[1].typeAnnotation
        ? false
        : !new RegExp("\\b" + args[1].key.name + "\\b").test(
            args[0].sourceCode.getText(args[1].typeAnnotation),
        );

const isRecordRef: TIsRecordRef = (node) =>
    node.typeName.type === AST_NODE_TYPES.Identifier &&
    node.typeName.name === "Record" &&
    (node.typeArguments?.params.length ?? 0) === 2;

const hasRecordArgs: THasRecordArgs = (...args) =>
    !!args[0].typeArguments && args[0].typeArguments.params.length === 2;

const checkRecordKey: TCheckRecordKey = (...args) =>
    args[1].type !== AST_NODE_TYPES.TSTypeReference
        ? true
        : args[1].typeName.type !== AST_NODE_TYPES.Identifier
            ? false
            : !new RegExp("\\b" + args[1].typeName.name + "\\b").test(
                args[0].sourceCode.getText(args[2]),
            );

const isRecordIdentity: TIsRecordIdentity = (
    ...args
) => {
    const k: TSESTree.TypeNode | undefined =
        args[0];
    const v: TSESTree.TypeNode | undefined =
        args[1];
    if (k === undefined || v === undefined) {
        return false;
    }
    return (
        k.type ===
            AST_NODE_TYPES.TSTypeReference &&
        k.typeName.type ===
            AST_NODE_TYPES.Identifier &&
        v.type ===
            AST_NODE_TYPES.TSTypeReference &&
        v.typeName.type ===
            AST_NODE_TYPES.Identifier &&
        k.typeName.name === v.typeName.name
    );
};

const paramIsConstrained: TParamIsConstrained = (
    ...args
) =>
    !!args[0].constraint &&
    args[0].constraint.type ===
        AST_NODE_TYPES.TSTypeReference &&
    new RegExp(
        "\\b" + args[0].name.name + "\\b",
    ).test(args[1]);

const hasConstrainedParam: THasConstrainedParam = (
    ...args
) => {
    let found: boolean = false;
    if (args[1]) {
        const valueText: string =
            args[0].sourceCode.getText(args[2]);
        for (const param of args[1].params) {
            if (paramIsConstrained(param, valueText)) {
                found = true;
            }
        }
    }
    return found;
};

const isRecordConst: TIsRecordConst = (...args) =>
    !hasRecordArgs(args[1])
        ? false
        : isRecordIdentity(
            args[1].typeArguments?.params[0],
            args[1].typeArguments?.params[1],
        ) ||
        (
            !!args[1].typeArguments &&
            !hasConstrainedParam(
                args[0],
                args[2],
                args[1].typeArguments.params[1],
            ) &&
            checkRecordKey(
                args[0],
                args[1].typeArguments.params[0],
                args[1].typeArguments.params[1],
            )
        );

const isConstant: TIsConstant = (...args) =>
    args[1].typeAnnotation.type === AST_NODE_TYPES.TSMappedType
        ? isMappedConst(args[0], args[1].typeAnnotation)
        : args[1].typeAnnotation.type === AST_NODE_TYPES.TSTypeReference &&
          isRecordRef(args[1].typeAnnotation) &&
          isRecordConst(
              args[0],
              args[1].typeAnnotation,
              args[1].typeParameters,
          );

const checkNode: TCheckNode = (...args) => {
    if (isConstant(args[0], args[1])) {
        args[0].report({
            messageId: "constantProduct",
            node: args[1],
        });
    }
};

const buildHandler: TBuildHandler =
    (...args) =>
        (node: TSESTree.TSTypeAliasDeclaration) =>
            args[0](args[1], node);

const makeHandler: TMakeHandler = (...args) => buildHandler(args[0], args[1]);

const ALIAS: string = "TSTypeAliasDeclaration";

const create: TCreate<ESLintUtils.RuleModule<"constantProduct">> = (
    context,
) => {
    const handler: THandler = makeHandler(checkNode, context);
    return {
        [ALIAS]: handler,
    };
};

const META: TMeta<ESLintUtils.RuleModule<"constantProduct">> = {
    docs: { description: DESC },
    messages: { constantProduct: MSG },
    schema: [],
    type: "suggestion",
};

const rule: ESLintUtils.RuleModule<"constantProduct"> =
    Utils.RuleCreator.withoutDocs({
        create,
        meta: META,
    });

export { LINT_META };
export default rule;
