import type { ESLintUtils, TSESTree } from "@typescript-eslint/utils";

import type { TContext } from "../type-based/type-based.types";

type TRule = ESLintUtils.RuleModule<"nonTupleParams">;

type TRuntimeFunctionNode =
    | TSESTree.ArrowFunctionExpression
    | TSESTree.FunctionDeclaration
    | TSESTree.FunctionExpression;

type TTypeFunctionNode =
    | TSESTree.TSFunctionType
    | TSESTree.TSCallSignatureDeclaration;

type TFunctionNode = TRuntimeFunctionNode | TTypeFunctionNode;

type TRuntimeFunctionNodeArgs = [TRuntimeFunctionNode];

type THasTypeAnnotation = (...args: TRuntimeFunctionNodeArgs) => boolean;

type TFunctionNodeArgs = [TFunctionNode];

type TIsValidSignature = (...args: TFunctionNodeArgs) => boolean;

type TIsTupleRefArgs = [TContext<TRule>, TFunctionNode];

type TIsTupleRef = (...args: TIsTupleRefArgs) => boolean;

type TCheckNodeArgs = [TContext<TRule>, TFunctionNode];

type TCheckNode = (...args: TCheckNodeArgs) => void;

type TCheckRuntimeNodeArgs = [TContext<TRule>, TRuntimeFunctionNode,
];

type TCheckRuntimeNode = (...args: TCheckRuntimeNodeArgs) => void;

type TTypeHandlerArgs = [TTypeFunctionNode];

type TTypeHandler = (...args: TTypeHandlerArgs) => void;

type TRuntimeHandler = (...args: TRuntimeFunctionNodeArgs) => void;

type TMakeTypeHandlerArgs = [TContext<TRule>];

type TMakeTypeHandler = (...args: TMakeTypeHandlerArgs) => TTypeHandler;

type TMakeRuntimeHandlerArgs = [TContext<TRule>];

type TMakeRuntimeHandler = (
    ...args: TMakeRuntimeHandlerArgs
) => TRuntimeHandler;

export type {
    TCheckNode,
    TCheckNodeArgs,
    TCheckRuntimeNode,
    TCheckRuntimeNodeArgs,
    TFunctionNode,
    TFunctionNodeArgs,
    THasTypeAnnotation,
    TIsValidSignature,
    TIsTupleRef,
    TMakeRuntimeHandler,
    TMakeRuntimeHandlerArgs,
    TMakeTypeHandler,
    TMakeTypeHandlerArgs,
    TRule,
    TRuntimeFunctionNode,
    TRuntimeFunctionNodeArgs,
    TRuntimeHandler,
    TTypeHandler,
    TTypeHandlerArgs,
    TTypeFunctionNode,
};
