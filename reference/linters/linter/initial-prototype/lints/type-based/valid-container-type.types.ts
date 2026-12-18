import type { TSESTree } from "@typescript-eslint/utils";
import type { ESLintUtils } from "@typescript-eslint/utils";
import type { TContext } from "../lints.types";

type TRule = ESLintUtils.RuleModule<"constantProduct">;

type TRecordRefArgs = [TSESTree.TSTypeReference];

type TIsRecordRef = (...args: TRecordRefArgs) => boolean;

type TMappedConstArgs = [TContext<TRule>, TSESTree.TSMappedType];

type TIsMappedConst = (...args: TMappedConstArgs) => boolean;

type TRecordConstArgs = [TContext<TRule>, TSESTree.TSTypeReference,
    TSESTree.TSTypeParameterDeclaration | undefined,
];

type TIsRecordConst = (...args: TRecordConstArgs) => boolean;

type TIsConstantArgs = [TContext<TRule>, TSESTree.TSTypeAliasDeclaration,
];

type TIsConstant = (...args: TIsConstantArgs) => boolean;

type TNodeArgs = [TSESTree.TSTypeAliasDeclaration];

type THandler = (...args: TNodeArgs) => void;

type TCheckNodeArgs = [TContext<TRule>, TSESTree.TSTypeAliasDeclaration,
];

type TCheckNode = (...args: TCheckNodeArgs) => void;

type THasRecordArgsArgs = [TSESTree.TSTypeReference];

type THasRecordArgs = (...args: THasRecordArgsArgs) => boolean;

type TCheckRecordKeyArgs = [TContext<TRule>, TSESTree.TypeNode, TSESTree.TypeNode,
];

type TCheckRecordKey = (...args: TCheckRecordKeyArgs) => boolean;

type TBuildHandlerArgs = [TCheckNode, TContext<TRule>];

type TBuildHandler = (...args: TBuildHandlerArgs) => THandler;

type TMakeHandlerArgs = [TCheckNode, TContext<TRule>];

type TMakeHandler = (...args: TMakeHandlerArgs) => THandler;

type TIsRecordIdentityArgs = [
    TSESTree.TypeNode | undefined,
    TSESTree.TypeNode | undefined,
];

type TIsRecordIdentity = (
    ...args: TIsRecordIdentityArgs
) => boolean;

type THasConstrainedParamArgs = [
    TContext<TRule>,
    TSESTree.TSTypeParameterDeclaration | undefined,
    TSESTree.TypeNode,
];

type THasConstrainedParam = (
    ...args: THasConstrainedParamArgs
) => boolean;

type TParamIsConstrainedArgs = [
    TSESTree.TSTypeParameter,
    string,
];

type TParamIsConstrained = (
    ...args: TParamIsConstrainedArgs
) => boolean;

export type {
    TBuildHandler,
    TCheckNode,
    TCheckRecordKey,
    THasConstrainedParam,
    THasRecordArgs,
    TParamIsConstrained,
    THandler,
    TIsConstant,
    TIsMappedConst,
    TIsRecordConst,
    TIsRecordIdentity,
    TIsRecordRef,
    TMakeHandler,
};
