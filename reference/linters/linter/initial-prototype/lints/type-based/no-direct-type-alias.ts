import type { TSESTree } from "@typescript-eslint/utils";
import type { ESLintUtils } from "@typescript-eslint/utils";
import type {
    TBindHandler,
    TCheckNode,
    TCondHandler,
    THandler,
    TIsDirectAlias,
    TIsLiteralExtends,
    TMakeHandler,
} from "./no-direct-type-alias.types";
import type { TCreate, TLintMeta, TMeta } from "../lints.types";

import { AST_NODE_TYPES, ESLintUtils as Utils } from "@typescript-eslint/utils";

import { field, lintMetaToMsg } from "../lints";

const LINT_META: TLintMeta = {
    rule: "local/no-direct-type-alias",
    avoid: field(
        "avoid",
        "Direct type aliasing: " +
            "type T = U where the RHS " +
            "is a single non-composite " +
            "type. Renaming without " +
            "adding structure is noise",
    ),
    fix: field(
        "fix",
        "Use the original type " +
            "inline, or compose types " +
            "with unions, intersections, " +
            "tuples, object literals, " +
            "mapped types, or function " +
            "types",
    ),
    flags: field(
        "flags",
        "A type alias whose RHS " +
            "is a non-composite type " +
            "node, or a conditional " +
            "type with a literal in " +
            "the extends clause",
    ),
    philosophy: field(
        "philosophy",
        "A type alias must add " +
            "structural content. " +
            "Renaming a type is the " +
            "identity morphism — it " +
            "adds no edge to the " +
            "transport graph",
    ),
    pitfalls: field(
        "pitfalls",
        "Composite forms that are " +
            "NOT flagged: unions, " +
            "intersections, tuples, " +
            "object literals, mapped " +
            "types, function types, " +
            "conditional types, and " +
            "template literal types",
    ),
    related: field(
        "related",
        "no-single-field-type, " + "consistent-type-definitions",
    ),
};

const MSG: string = lintMetaToMsg(LINT_META);

const MSG_LIT: string =
    "Literal in conditional " +
    "extends is an inline alias. " +
    "Extract to a named type.";

const DESC: string =
    "Disallow direct type aliases " +
    "and literal extends clauses.";

const isDirectAlias: TIsDirectAlias = (node) => {
    const ann: TSESTree.TSTypeAliasDeclaration["typeAnnotation"] =
        node.typeAnnotation;
    return ann.type === AST_NODE_TYPES.TSTypeReference
        ? ann.typeArguments === undefined &&
              ann.typeName.type !== AST_NODE_TYPES.TSQualifiedName
        : false;
};

const checkNode: TCheckNode = (...args) => {
    if (isDirectAlias(args[1])) {
        args[0].report({
            messageId: "directTypeAlias",
            node: args[1],
        });
    }
};

const bindHandler: TBindHandler =
    (...args) =>
        (node: TSESTree.TSTypeAliasDeclaration) =>
            args[0](args[1], node);

const makeHandler: TMakeHandler = (...args) => bindHandler(args[0], args[1]);

const isLiteralExtends: TIsLiteralExtends = (...args) =>
    args[0].extendsType.type ===
    AST_NODE_TYPES.TSLiteralType;

const ALIAS: string = "TSTypeAliasDeclaration";
const COND: string = "TSConditionalType";

type TRule = ESLintUtils.RuleModule<
    "directTypeAlias" | "literalExtends"
>;

const create: TCreate<TRule> = (context) => {
    const handler: THandler =
        makeHandler(checkNode, context);
    const condHandler: TCondHandler = (
        ...args
    ) => {
        if (isLiteralExtends(args[0])) {
            context.report({
                messageId: "literalExtends",
                node: args[0].extendsType,
            });
        }
    };
    return {
        [ALIAS]: handler,
        [COND]: condHandler,
    };
};

const META: TMeta<TRule> = {
    docs: { description: DESC },
    messages: {
        directTypeAlias: MSG,
        literalExtends: MSG_LIT,
    },
    schema: [],
    type: "suggestion",
};

const rule: TRule = Utils.RuleCreator.withoutDocs({
    create,
    meta: META,
});

export { LINT_META };
export default rule;
