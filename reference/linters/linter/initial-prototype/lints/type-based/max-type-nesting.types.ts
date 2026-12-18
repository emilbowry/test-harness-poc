import type { TSESTree } from "@typescript-eslint/utils";
import type { ESLintUtils } from "@typescript-eslint/utils";
import type { TContext } from "../lints.types";

type TRule = ESLintUtils.RuleModule<"nestedContainer">;

type TNodeArgs = [TSESTree.TSTypeAliasDeclaration];

type THandler = (...args: TNodeArgs) => void;

type TDepthArgs = [TSESTree.TypeNode];

type TTypeNodes = ReadonlyArray<TSESTree.TypeNode>;

type TTypeNodeArray = Array<TSESTree.TypeNode>;

type TContainerDepth = (...args: TDepthArgs) => number;

type TMaxChildArgs = [TTypeNodes];

type TMaxChildDepth = (...args: TMaxChildArgs) => number;

type TCheckNodeArgs = [TContext<TRule>,
    TSESTree.TSTypeAliasDeclaration,
];

type TCheckNode = (...args: TCheckNodeArgs) => void;

type TBuildHandlerArgs = [TCheckNode,
    TContext<TRule>,
    TSESTree.TSTypeAliasDeclaration,
];

type TBuildHandler = (
    ...args: TBuildHandlerArgs
) => void;

type TMakeHandlerArgs = [TCheckNode, TContext<TRule>];

type TMakeHandler = (
    ...args: TMakeHandlerArgs
) => THandler;

type TIsTupleNode = (...args: TDepthArgs) => boolean;

type TIsMappedNode = (...args: TDepthArgs) => boolean;

type TIsFunctionNode = (...args: TDepthArgs) => boolean;

type TIsContainerRef = (...args: TDepthArgs) => boolean;

type TIsContainer = (...args: TDepthArgs) => boolean;

type TIsConditionalNode = (
    ...args: TDepthArgs
) => boolean;

type TIsUnionNode = (...args: TDepthArgs) => boolean;

type TIsIntersectionNode = (
    ...args: TDepthArgs
) => boolean;

type TChildTypes = (...args: TDepthArgs) => TTypeNodes;

type TMappedChildren = (
    ...args: TDepthArgs
) => TTypeNodes;

type TTupleChildren = (
    ...args: TDepthArgs
) => TTypeNodes;

type TRefChildren = (...args: TDepthArgs) => TTypeNodes;

type TFunctionChildren = (
    ...args: TDepthArgs
) => TTypeNodes;

type TConditionalChildren = (
    ...args: TDepthArgs
) => TTypeNodes;

type TSetChildren = (
    ...args: TDepthArgs
) => TTypeNodes;

type THasOppositeSet = (
    ...args: TDepthArgs
) => boolean;

type TParamArgs = [TSESTree.Parameter];

type TParamTypeNode = (
    ...args: TParamArgs
) => TSESTree.TypeNode | undefined;

type TParamListArgs = [
    ReadonlyArray<TSESTree.Parameter>,
];

type TCollectParamTypes = (
    ...args: TParamListArgs
) => TTypeNodeArray;

type TAppendReturnArgs = [
    TTypeNodeArray,
    TSESTree.TSFunctionType,
];

type TAppendReturn = (
    ...args: TAppendReturnArgs
) => TTypeNodeArray;

export type {
    TAppendReturn,
    TBuildHandler,
    TCheckNode,
    TChildTypes,
    TCollectParamTypes,
    TConditionalChildren,
    TContainerDepth,
    TFunctionChildren,
    THasOppositeSet,
    TIsConditionalNode,
    TIsContainer,
    TIsContainerRef,
    TIsFunctionNode,
    TIsIntersectionNode,
    TIsMappedNode,
    TIsTupleNode,
    TIsUnionNode,
    TMakeHandler,
    TMappedChildren,
    TMaxChildDepth,
    TParamTypeNode,
    TRefChildren,
    TSetChildren,
    TTupleChildren,
};
