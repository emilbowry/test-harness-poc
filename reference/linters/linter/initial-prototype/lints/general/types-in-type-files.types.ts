import type { TSESTree } from "@typescript-eslint/utils";
import type { ESLintUtils } from "@typescript-eslint/utils";
import type { TContext } from "../lints.types";

type TRule = ESLintUtils.RuleModule<"typesInTypeFiles">;

type TSuffixArgs = [string];

type TIsTypeFile = (...args: TSuffixArgs) => boolean;

type TTypeNode =
    | TSESTree.TSInterfaceDeclaration
    | TSESTree.TSTypeAliasDeclaration;

type TTypeNodeArgs = [TTypeNode];

type THandler = (...args: TTypeNodeArgs) => void;

type TCheckArgs = [TContext<TRule>, TTypeNode];

type TCheckNode = (...args: TCheckArgs) => void;

type TMakeHandlerArgs = [TCheckNode, TContext<TRule>];

type TMakeHandler = (...args: TMakeHandlerArgs) => THandler;

type TApplyCheckArgs = [TCheckNode, TContext<TRule>, TTypeNode];

type TApplyCheck = (...args: TApplyCheckArgs) => void;

export type {
    TApplyCheck,
    TCheckNode,
    THandler,
    TIsTypeFile,
    TMakeHandler,
    TRule,
    TTypeNode,
};
