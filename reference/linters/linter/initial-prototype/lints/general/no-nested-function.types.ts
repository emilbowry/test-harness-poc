import type { TSESTree, ESLintUtils } from "@typescript-eslint/utils";

import type { TContext } from "../lints.types";

type TRule = ESLintUtils.RuleModule<"nestedFunction">;

type TFunctionNode =
    | TSESTree.ArrowFunctionExpression
    | TSESTree.FunctionDeclaration
    | TSESTree.FunctionExpression;

type TMaybeNode = TSESTree.Node | undefined;

type TNodeArgs = [TSESTree.Node];

type TIsFunctionNode = (...args: TNodeArgs) => boolean;

type TIsCallee = (...args: TNodeArgs) => boolean;

type TMaybeNodeArgs = [TMaybeNode];

type THasAncestorFunction = (...args: TMaybeNodeArgs) => boolean;

type TFunctionNodeArgs = [TFunctionNode];

type TFunctionPredicate = (...args: TFunctionNodeArgs) => boolean;

type TCheckNodeArgs = [TContext<TRule> | undefined, TFunctionNode,
];

type TCheckNode = (...args: TCheckNodeArgs) => void;

type THandler = (...args: TFunctionNodeArgs) => void;

type TBound = [TCheckNode, TContext<TRule> | undefined];

export type {
    TBound,
    TCheckNode,
    TCheckNodeArgs,
    TFunctionNode,
    TFunctionNodeArgs,
    TFunctionPredicate,
    THasAncestorFunction,
    THandler,
    TIsCallee,
    TIsFunctionNode,
    TMaybeNode,
    TMaybeNodeArgs,
    TNodeArgs,
    TRule,
};
