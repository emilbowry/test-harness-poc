import type { TSESTree } from "@typescript-eslint/utils";
import type { ESLintUtils } from "@typescript-eslint/utils";

type TMessageIds =
    | "literalWidening"
    | "returnStructure";

type TRule = ESLintUtils.RuleModule<TMessageIds>;

type TRuleContext = Parameters<TRule["create"]>[0];

type TNodeArgs = [TSESTree.VariableDeclarator];

type THandler = (...args: TNodeArgs) => void;

type TCheckNodeArgs = [
    TRuleContext,
    TSESTree.VariableDeclarator,
];

type TCheckNode = (
    ...args: TCheckNodeArgs
) => void;

type TIsBaseKeywordArgs = [TSESTree.TypeNode];

type TIsBaseKeyword = (
    ...args: TIsBaseKeywordArgs
) => boolean;

type TIsLiteralInitArgs = [TSESTree.Expression];

type TIsLiteralInit = (
    ...args: TIsLiteralInitArgs
) => boolean;

export type {
    TCheckNode,
    THandler,
    TIsBaseKeyword,
    TIsLiteralInit,
    TMessageIds,
    TRule,
    TRuleContext,
};
