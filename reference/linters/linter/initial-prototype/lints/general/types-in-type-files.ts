import type { TCreate, TLintMeta, TMeta } from "../lints.types";
import type {
    TApplyCheck,
    TCheckNode,
    THandler,
    TIsTypeFile,
    TMakeHandler,
    TRule,
} from "./types-in-type-files.types";

import { ESLintUtils } from "@typescript-eslint/utils";

import { field, lintMetaToMsg } from "../lints";

const LINT_META: TLintMeta = {
    rule: "local/types-in-type-files",
    avoid: field(
        "avoid",
        "Type declarations in " +
            "implementation files. " +
            "Mixing types and runtime " +
            "code in the same module",
    ),
    fix: field(
        "fix",
        "Move type declarations to " +
            "a file with suffix " +
            ".types.ts, .types.tsx, " +
            "or .d.ts",
    ),
    flags: field(
        "flags",
        "Type alias or interface " +
            "declaration in a file " +
            "without a type-file suffix",
    ),
    philosophy: field(
        "philosophy",
        "Types are specifications, " +
            "code is implementation. " +
            "Separating them enforces " +
            "the boundary between " +
            "design and execution",
    ),
    pitfalls: field(
        "pitfalls",
        "Files ending in .d.ts are " +
            "ambient — no runtime code " +
            "allowed. .types.ts files " +
            "can re-export values but " +
            "should primarily contain " +
            "type declarations",
    ),
    related: field(
        "related",
        "consistent-type-imports, " + "consistent-type-exports",
    ),
};

const MSG: string = lintMetaToMsg(LINT_META);

const DESC: string =
    "Require type declarations " +
    "to live in .types.ts, " +
    ".types.tsx, or .d.ts files.";

const isTypeFile: TIsTypeFile = (filename) =>
    filename.endsWith(".types.ts") ||
    filename.endsWith(".types.tsx") ||
    filename.endsWith(".d.ts");

const checkNode: TCheckNode = (context, node) => {
    context.report({
        messageId: "typesInTypeFiles",
        node,
    });
};

const applyCheck: TApplyCheck = (chk, ctx, node) => chk(ctx, node);

const makeHandler: TMakeHandler = (chk, ctx) =>
    (node) => applyCheck(chk, ctx, node);

const IFACE: string = "TSInterfaceDeclaration";
const ALIAS: string = "TSTypeAliasDeclaration";

const create: TCreate<TRule> = (context) =>
    isTypeFile(context.filename)
        ? {}
        : {
            [IFACE]: makeHandler(checkNode, context),
            [ALIAS]: makeHandler(checkNode, context),
        };

const META: TMeta<TRule> = {
    docs: { description: DESC },
    messages: { typesInTypeFiles: MSG },
    schema: [],
    type: "suggestion",
};

const rule: TRule = ESLintUtils.RuleCreator.withoutDocs({
    create,
    meta: META,
});

export { LINT_META };
export default rule;
