import type { TSESTree } from "@typescript-eslint/utils";
import type { ESLintUtils } from "@typescript-eslint/utils";
import type { TContext } from "../lints.types";

type TRule = ESLintUtils.RuleModule<"isoType">;

type TRuleContext = TContext<TRule>;

type TCollected = {
    readonly name: string;
    readonly file: string;
    readonly node: TSESTree.TSTypeAliasDeclaration;
    readonly canonical: string;
};

type TAlias = readonly [
    string,
    TSESTree.TypeNode,
    string,
];

type TAliases = Array<TAlias>;

type TNodeArgs = [TSESTree.TSTypeAliasDeclaration];

type THandler = (...args: TNodeArgs) => void;

type TProgramArgs = [TSESTree.Program];

type TProgramHandler = (
    ...args: TProgramArgs
) => void;

type TCanonicalArgs = [
    TSESTree.TypeNode,
    TAliases,
    Set<string>,
];

type TCanonical = (
    ...args: TCanonicalArgs
) => string;

type TCanonicalListArgs = [
    ReadonlyArray<TSESTree.TypeNode>,
    TAliases,
    Set<string>,
];

type TCanonicalList = (
    ...args: TCanonicalListArgs
) => Array<string>;

type TTryKeywordArgs = [TSESTree.TypeNode];

type TTryKeyword = (
    ...args: TTryKeywordArgs
) => string | undefined;

type TTryTypeRefArgs = [
    TSESTree.TypeNode,
    TAliases,
    Set<string>,
];

type TTryTypeRef = (
    ...args: TTryTypeRefArgs
) => string | undefined;

type TTypeRefBodyArgs = [
    string,
    TSESTree.TSTypeReference,
    TAliases,
    Set<string>,
];

type TTypeRefBody = (
    ...args: TTypeRefBodyArgs
) => string;

type TTryTupleArgs = [
    TSESTree.TypeNode,
    TAliases,
    Set<string>,
];

type TTryTuple = (
    ...args: TTryTupleArgs
) => string | undefined;

type TTryFunctionArgs = [
    TSESTree.TypeNode,
    TAliases,
    Set<string>,
];

type TTryFunction = (
    ...args: TTryFunctionArgs
) => string | undefined;

type TParamCanonicalArgs = [
    TSESTree.Parameter,
    TAliases,
    Set<string>,
];

type TParamCanonical = (
    ...args: TParamCanonicalArgs
) => string;

type TCanonicalParamsArgs = [
    ReadonlyArray<TSESTree.Parameter>,
    TAliases,
    Set<string>,
];

type TCanonicalParams = (
    ...args: TCanonicalParamsArgs
) => Array<string>;

type TFuncBodyArgs = [
    TSESTree.TSFunctionType,
    TAliases,
    Set<string>,
];

type TFuncBody = (
    ...args: TFuncBodyArgs
) => string;

type TTryUnionArgs = [
    TSESTree.TypeNode,
    TAliases,
    Set<string>,
];

type TTryUnion = (
    ...args: TTryUnionArgs
) => string | undefined;

type TTryIntersectionArgs = [
    TSESTree.TypeNode,
    TAliases,
    Set<string>,
];

type TTryIntersection = (
    ...args: TTryIntersectionArgs
) => string | undefined;

type TTryLiteralArgs = [TSESTree.TypeNode];

type TTryLiteral = (
    ...args: TTryLiteralArgs
) => string | undefined;

type TTryArrayArgs = [
    TSESTree.TypeNode,
    TAliases,
    Set<string>,
];

type TTryArray = (
    ...args: TTryArrayArgs
) => string | undefined;

type TTryConditionalArgs = [
    TSESTree.TypeNode,
    TAliases,
    Set<string>,
];

type TTryConditional = (
    ...args: TTryConditionalArgs
) => string | undefined;

type TCondBodyArgs = [
    TSESTree.TSConditionalType,
    TAliases,
    Set<string>,
];

type TCondBody = (
    ...args: TCondBodyArgs
) => string;

type TTryMappedArgs = [
    TSESTree.TypeNode,
    TAliases,
    Set<string>,
];

type TTryMapped = (
    ...args: TTryMappedArgs
) => string | undefined;

type TMappedBodyArgs = [
    TSESTree.TSMappedType,
    TAliases,
    Set<string>,
];

type TMappedBody = (
    ...args: TMappedBodyArgs
) => string;

type TTryInferArgs = [TSESTree.TypeNode];

type TTryInfer = (
    ...args: TTryInferArgs
) => string | undefined;

type TTryTypeOpArgs = [
    TSESTree.TypeNode,
    TAliases,
    Set<string>,
];

type TTryTypeOp = (
    ...args: TTryTypeOpArgs
) => string | undefined;

type TTryIndexAccessArgs = [
    TSESTree.TypeNode,
    TAliases,
    Set<string>,
];

type TTryIndexAccess = (
    ...args: TTryIndexAccessArgs
) => string | undefined;

type TIdxBodyArgs = [
    TSESTree.TSIndexedAccessType,
    TAliases,
    Set<string>,
];

type TIdxBody = (
    ...args: TIdxBodyArgs
) => string;

type TTryTypeQueryArgs = [TSESTree.TypeNode];

type TTryTypeQuery = (
    ...args: TTryTypeQueryArgs
) => string | undefined;

type TResolveAliasArgs = [string, TAliases];

type TResolveAlias = (
    ...args: TResolveAliasArgs
) => TSESTree.TypeNode | undefined;

type TAliasMatchArgs = [string];

type TAliasMatchPredArgs = [TAlias];

type TAliasMatchPred = (
    ...args: TAliasMatchPredArgs
) => boolean;

type TAliasMatch = (
    ...args: TAliasMatchArgs
) => TAliasMatchPred;

type TExpandAliasArgs = [
    string,
    TAliases,
    Set<string>,
];

type TExpandAlias = (
    ...args: TExpandAliasArgs
) => string | undefined;

type TExpandBodyArgs = [
    string,
    TSESTree.TypeNode,
    TAliases,
    Set<string>,
];

type TExpandBody = (
    ...args: TExpandBodyArgs
) => string;

type TFormatRefArgs = [
    string,
    ReadonlyArray<TSESTree.TypeNode>,
    TAliases,
    Set<string>,
];

type TFormatRef = (
    ...args: TFormatRefArgs
) => string;

type TDispatchArgs = [
    TSESTree.TypeNode,
    TAliases,
    Set<string>,
];

type TDispatch = (
    ...args: TDispatchArgs
) => string | undefined;

type TTemplateLitArgs = [
    TSESTree.TypeNode,
    TAliases,
    Set<string>,
];

type TTemplateLit = (
    ...args: TTemplateLitArgs
) => string | undefined;

type TRestArgs = [
    TSESTree.TypeNode,
    TAliases,
    Set<string>,
];

type TRest = (
    ...args: TRestArgs
) => string | undefined;

type TParamIndexArgs = [string];

type TParamIndex = (
    ...args: TParamIndexArgs
) => number;

type TExtractParamNamesArgs = [
    TSESTree.TSTypeAliasDeclaration,
];

type TExtractParamNames = (
    ...args: TExtractParamNamesArgs
) => Array<string>;

type TCollectNodeArgs = [
    TRuleContext,
    TSESTree.TSTypeAliasDeclaration,
    Array<TCollected>,
    TAliases,
];

type TCollectNode = (
    ...args: TCollectNodeArgs
) => void;

type TMakeCollectorArgs = [
    Array<TCollected>,
    TAliases,
    TRuleContext,
];

type TMakeCollector = (
    ...args: TMakeCollectorArgs
) => THandler;

type TCheckMatchArgs = [
    TCollected,
    ReadonlyArray<TCollected>,
];

type TCheckMatch = (
    ...args: TCheckMatchArgs
) => boolean;

type TReportMatchesArgs = [
    TRuleContext,
    ReadonlyArray<TCollected>,
];

type TReportMatches = (
    ...args: TReportMatchesArgs
) => void;

type TMakeExitArgs = [
    Array<TCollected>,
    TAliases,
    TRuleContext,
];

type TMakeExit = (
    ...args: TMakeExitArgs
) => TProgramHandler;

type TExitReportArgs = [
    ReadonlyArray<TCollected>,
    TAliases,
    TRuleContext,
];

type TExitReport = (
    ...args: TExitReportArgs
) => void;

type TRefNameArgs = [TSESTree.TypeNode];

type TRefName = (
    ...args: TRefNameArgs
) => string | undefined;

type TClearFileArgs = [string];

type TClearFile = (
    ...args: TClearFileArgs
) => void;

export type {
    TAlias,
    TAliases,
    TAliasMatch,
    TCanonical,
    TCanonicalList,
    TCanonicalParams,
    TCheckMatch,
    TClearFile,
    TCollectNode,
    TCollected,
    TCondBody,
    TDispatch,
    TExitReport,
    TExpandAlias,
    TExpandBody,
    TExtractParamNames,
    TFormatRef,
    TFuncBody,
    THandler,
    TIdxBody,
    TMakeCollector,
    TMakeExit,
    TMappedBody,
    TParamCanonical,
    TParamIndex,
    TProgramHandler,
    TRefName,
    TReportMatches,
    TResolveAlias,
    TRest,
    TRule,
    TRuleContext,
    TTemplateLit,
    TTryArray,
    TTryConditional,
    TTryFunction,
    TTryIndexAccess,
    TTryInfer,
    TTryIntersection,
    TTryKeyword,
    TTryLiteral,
    TTryMapped,
    TTryTuple,
    TTryTypeOp,
    TTryTypeQuery,
    TTryTypeRef,
    TTryUnion,
    TTypeRefBody,
};
