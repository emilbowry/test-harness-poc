import type { TSESTree } from "@typescript-eslint/utils";
import type { ESLintUtils } from "@typescript-eslint/utils";
import type { TContext } from "../lints.types";

type TRule = ESLintUtils.RuleModule<"objectLiteral">;

type TNodeArgs = [TSESTree.TSTypeAliasDeclaration];

type THandler = (...args: TNodeArgs) => void;

type TIsObjectLiteral = (...args: TNodeArgs) => boolean;

type TCheckNodeArgs = [TContext<TRule>,
    TSESTree.TSTypeAliasDeclaration,
];

type TCheckNode = (...args: TCheckNodeArgs) => void;

type TMakeHandlerArgs = [TCheckNode, TContext<TRule>];

type TMakeHandler = (
    ...args: TMakeHandlerArgs
) => THandler;

type TBuildHandlerArgs = [TCheckNode, TContext<TRule>];

type TBuildHandler = (
    ...args: TBuildHandlerArgs
) => THandler;

export type {
    TBuildHandler,
    TCheckNode,
    THandler,
    TIsObjectLiteral,
    TMakeHandler,
};
