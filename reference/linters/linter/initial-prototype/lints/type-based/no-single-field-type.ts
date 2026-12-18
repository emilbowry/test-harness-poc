import type { TSESTree } from "@typescript-eslint/utils";
import type { ESLintUtils } from "@typescript-eslint/utils";
import type {
    TBuildHandler,
    TCheckNode,
    THandler,
    TIsObjectLiteral,
    TMakeHandler,
} from "./no-single-field-type.types";
import type { TCreate, TLintMeta, TMeta } from "../lints.types";

import { AST_NODE_TYPES, ESLintUtils as Utils } from "@typescript-eslint/utils";

import { field, lintMetaToMsg } from "../lints";

const LINT_META: TLintMeta = {
    rule: "local/no-single-field-type",
    avoid: field(
        "avoid",
        "Plain object type literals. " +
            "Object types must use " +
            "mapped type form: " +
            "{ [K in T]: V<K> }",
    ),
    fix: field(
        "fix",
        "Use a mapped type, a " +
            "single type alias, or " +
            "a tuple instead of an " +
            "object literal type",
    ),
    flags: field(
        "flags",
        "A type alias whose body " +
            "is a TSTypeLiteral " +
            "regardless of member count",
    ),
    philosophy: field(
        "philosophy",
        "Object literals with named " +
            "keys are unstructured. " +
            "Mapped types make the " +
            "key-value dependency " +
            "explicit in the graph",
    ),
    pitfalls: field(
        "pitfalls",
        "Only checks TSTypeLiteral " +
            "bodies. Mapped types " +
            "and interfaces are " +
            "not flagged",
    ),
    related: field(
        "related",
        "valid-container-type, " + "no-direct-type-alias",
    ),
};

const MSG: string = lintMetaToMsg(LINT_META);

const DESC: string =
    "Disallow plain object " +
    "literal type aliases.";

const isObjectLiteral: TIsObjectLiteral = (node) =>
    node.typeAnnotation.type ===
    AST_NODE_TYPES.TSTypeLiteral;

const checkNode: TCheckNode = (...args) => {
    if (isObjectLiteral(args[1])) {
        args[0].report({
            messageId: "objectLiteral",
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

const create: TCreate<
    ESLintUtils.RuleModule<"objectLiteral">
> = (context) => {
    const handler: THandler =
        makeHandler(checkNode, context);
    return {
        [ALIAS]: handler,
    };
};

const META: TMeta<
    ESLintUtils.RuleModule<"objectLiteral">
> = {
    docs: { description: DESC },
    messages: { objectLiteral: MSG },
    schema: [],
    type: "suggestion",
};

const rule: ESLintUtils.RuleModule<"objectLiteral"> =
    Utils.RuleCreator.withoutDocs({
        create,
        meta: META,
    });

export { LINT_META };
export default rule;
