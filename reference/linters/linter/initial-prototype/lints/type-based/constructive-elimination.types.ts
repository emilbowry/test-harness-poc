import type { TSESTree } from "@typescript-eslint/utils";
import type { ESLintUtils } from "@typescript-eslint/utils";
import type { TContext } from "../lints.types";

type TMessageIds =
    | "unionCaseSplit"
    | "defaultParam"
    | "flatBranch";

type TRule = ESLintUtils.RuleModule<TMessageIds>;

type TRuleContext = TContext<TRule>;

type TNodeArgs = [TSESTree.TSTypeAliasDeclaration];

type THandler = (...args: TNodeArgs) => void;

type TCheckNodeArgs = [
    TRuleContext,
    TSESTree.TSTypeAliasDeclaration,
];

type TCheckNode = (
    ...args: TCheckNodeArgs
) => void;

type TCollectCondArgs = [
    TSESTree.TypeNode,
    Array<TSESTree.TSConditionalType>,
];

type TCollectCond = (
    ...args: TCollectCondArgs
) => void;

type TContainsInferArgs = [TSESTree.TypeNode];

type TContainsInfer = (
    ...args: TContainsInferArgs
) => boolean;

type TCollectInferArgs = [TSESTree.TypeNode];

type TCollectInferNames = (
    ...args: TCollectInferArgs
) => Array<string>;

type TAllowedBranchArgs = [
    TSESTree.TypeNode,
    ReadonlySet<string>,
    ReadonlySet<string>,
];

type TIsAllowedBranch = (
    ...args: TAllowedBranchArgs
) => boolean;

type TGetConstraintNameArgs = [
    TSESTree.TSTypeParameter,
];

type TGetConstraintName = (
    ...args: TGetConstraintNameArgs
) => string | undefined;

type TParamNamesArgs = [
    TSESTree.TSTypeAliasDeclaration,
];

type TGetParamNames = (
    ...args: TParamNamesArgs
) => ReadonlySet<string>;

type TIsCheckTypeParamArgs = [
    TSESTree.TSConditionalType,
    ReadonlySet<string>,
];

type TIsCheckTypeParam = (
    ...args: TIsCheckTypeParamArgs
) => boolean;

type TIsCaseSplitArgs = [
    TSESTree.TSConditionalType,
    ReadonlySet<string>,
    ReadonlyMap<string, string>,
];

type TIsCaseSplit = (
    ...args: TIsCaseSplitArgs
) => boolean;

type TGetConstraintsArgs = [
    TSESTree.TSTypeAliasDeclaration,
];

type TGetConstraints = (
    ...args: TGetConstraintsArgs
) => ReadonlyMap<string, string>;

type TExtendsRefNameArgs = [
    TSESTree.TypeNode,
];

type TExtendsRefName = (
    ...args: TExtendsRefNameArgs
) => string | undefined;

export type {
    TCheckNode,
    TCollectCond,
    TCollectInferNames,
    TContainsInfer,
    TExtendsRefName,
    TGetConstraintName,
    TGetConstraints,
    TGetParamNames,
    THandler,
    TIsAllowedBranch,
    TIsCaseSplit,
    TIsCheckTypeParam,
    TMessageIds,
    TRule,
    TRuleContext,
};
