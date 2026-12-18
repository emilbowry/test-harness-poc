import type { TSESTree } from "@typescript-eslint/utils";
import type { ESLintUtils } from "@typescript-eslint/utils";
import type { TContext } from "../lints.types";

type TRule = ESLintUtils.RuleModule<
    "directTypeAlias" | "literalExtends"
>;

type TNodeArgs = [TSESTree.TSTypeAliasDeclaration];

type THandler = (...args: TNodeArgs) => void;

type TIsDirectAlias = (...args: TNodeArgs) => boolean;

type TCondArgs = [TSESTree.TSConditionalType];

type TCondHandler = (...args: TCondArgs) => void;

type TIsLiteralExtends = (...args: TCondArgs) => boolean;

type TCheckNodeArgs = [TContext<TRule>,
    TSESTree.TSTypeAliasDeclaration,
];

type TCheckNode = (...args: TCheckNodeArgs) => void;

type TMakeHandlerArgs = [TCheckNode, TContext<TRule>];

type TMakeHandler = (
    ...args: TMakeHandlerArgs
) => THandler;

type TBindHandlerArgs = [TCheckNode, TContext<TRule>];

type TBindHandler = (
    ...args: TBindHandlerArgs
) => THandler;

export type {
    TBindHandler,
    TCheckNode,
    TCondHandler,
    THandler,
    TIsDirectAlias,
    TIsLiteralExtends,
    TMakeHandler,
};
