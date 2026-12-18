import type { TSESTree } from "@typescript-eslint/utils";
import type { ESLintUtils } from "@typescript-eslint/utils";
import type { TContext } from "../lints.types";

type TRule = ESLintUtils.RuleModule<"fibreCoherence">;

type TTypeEntry = {
    name: string;
    file: string;
    node: TSESTree.TSTypeAliasDeclaration;
    ann: TSESTree.TypeNode;
};

type TFuncEntry = {
    name: string;
    file: string;
    domain: string;
    codomain: string;
    node: TSESTree.TSTypeAliasDeclaration;
};

type TTypeEntries = Array<TTypeEntry>;

type TFuncEntries = Array<TFuncEntry>;

type TNodeArgs = [TSESTree.TSTypeAliasDeclaration];

type THandler = (...args: TNodeArgs) => void;

type TExitHandler = () => void;

type TGetRefNameArgs = [TSESTree.TypeNode];

type TGetRefName = (...args: TGetRefNameArgs) => string | undefined;

type TResolveTupleArgs = [TSESTree.TypeNode];

type TResolveTuple = (...args: TResolveTupleArgs) => string | undefined;

type TResolveDomainArgs = [TTypeEntries, string];

type TResolveDomain = (...args: TResolveDomainArgs) => string | undefined;

type TGetArgsRefArgs = [TSESTree.TSFunctionType];

type TGetArgsRef = (...args: TGetArgsRefArgs) => string | undefined;

type TGetCodomainArgs = [TSESTree.TSFunctionType];

type TGetCodomain = (...args: TGetCodomainArgs) => string | undefined;

type TExtractFuncArgs = [TTypeEntries, TSESTree.TSTypeAliasDeclaration,
];

type TExtractFunc = (...args: TExtractFuncArgs) => TFuncEntry | undefined;

type TExtractFuncsArgs = [TTypeEntries];

type TExtractFuncs = (...args: TExtractFuncsArgs) => TFuncEntries;

type TCountMemberArgs = [TSESTree.TypeNode, TTypeEntries];

type TCountMember = (
    ...args: TCountMemberArgs
) => number;

type TSumMembersArgs = [
    ReadonlyArray<TSESTree.TypeNode>,
    TTypeEntries,
];

type TSumMembers = (
    ...args: TSumMembersArgs
) => number;

type TCountMembersArgs = [TSESTree.TypeNode, TTypeEntries];

type TCountMembers = (...args: TCountMembersArgs) => number;

type TGetCardArgs = [TTypeEntries, string];

type TGetCard = (...args: TGetCardArgs) => number;

type TFindInverseArgs = [TFuncEntries, TFuncEntry];

type TFindInverse = (...args: TFindInverseArgs) => TFuncEntry | undefined;

type TShouldReportArgs = [TTypeEntries, TFuncEntry];

type TShouldReport = (...args: TShouldReportArgs) => boolean;

type TReportPairArgs = [TContext<TRule>, TFuncEntry, TFuncEntry,
];

type TReportPair = (...args: TReportPairArgs) => void;

type TCheckCoherenceArgs = [TContext<TRule>, TTypeEntries];

type TCheckCoherence = (...args: TCheckCoherenceArgs) => void;

type TFindByNameArgs = [TTypeEntries, string];

type TFindByName = (...args: TFindByNameArgs) => TTypeEntry | undefined;

type TBuildFromFuncArgs = [TSESTree.TSTypeAliasDeclaration, TSESTree.TSFunctionType, TTypeEntries,
];

type TBuildFromFunc = (...args: TBuildFromFuncArgs) => TFuncEntry | undefined;

type TBuildFuncEntryArgs = [TSESTree.TSTypeAliasDeclaration, TSESTree.TypeNode, TTypeEntries,
];

type TBuildFuncEntry = (...args: TBuildFuncEntryArgs) => TFuncEntry | undefined;

type TNameEqualsArgs = [string];

type TNameEqualsPredArgs = [TTypeEntry];

type TNameEqualsPred = (...args: TNameEqualsPredArgs) => boolean;

type TNameEquals = (...args: TNameEqualsArgs) => TNameEqualsPred;

type TInverseMatchesArgs = [TFuncEntry];

type TInverseMatchesPredArgs = [TFuncEntry];

type TInverseMatchesPred = (...args: TInverseMatchesPredArgs) => boolean;

type TInverseMatches = (...args: TInverseMatchesArgs) => TInverseMatchesPred;

type TShouldCheckArgs = [TFuncEntry, TFuncEntry, string];

type TShouldCheck = (...args: TShouldCheckArgs) => boolean;

type TMakeHandlerArgs = [TTypeEntries, string];

type TMakeHandler = (...args: TMakeHandlerArgs) => THandler;

type TMakeExitArgs = [TContext<TRule>, TTypeEntries];

type TMakeExit = (...args: TMakeExitArgs) => TExitHandler;

type TGetInlineDomainArgs = [TSESTree.TSFunctionType];

type TGetInlineDomain = (
    ...args: TGetInlineDomainArgs
) => string | undefined;

export type {
    TBuildFromFunc,
    TBuildFuncEntry,
    TCheckCoherence,
    TCountMember,
    TCountMembers,
    TExitHandler,
    TExtractFunc,
    TExtractFuncs,
    TFindByName,
    TFindInverse,
    TFuncEntries,
    TFuncEntry,
    TGetArgsRef,
    TGetCard,
    TGetCodomain,
    TGetInlineDomain,
    TGetRefName,
    THandler,
    TInverseMatches,
    TMakeExit,
    TMakeHandler,
    TNameEquals,
    TReportPair,
    TResolveDomain,
    TResolveTuple,
    TRule,
    TShouldCheck,
    TShouldReport,
    TSumMembers,
    TTypeEntries,
    TTypeEntry,
};
