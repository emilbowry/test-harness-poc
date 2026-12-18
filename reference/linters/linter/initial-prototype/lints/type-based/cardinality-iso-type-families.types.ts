import type { TSESTree } from "@typescript-eslint/utils";
import type { ESLintUtils } from "@typescript-eslint/utils";
import type { TContext } from "../lints.types";

type TRule = ESLintUtils.RuleModule<"cardinalityIso">;

type TRuleContext = TContext<TRule>;

type TEntry = {
    readonly node: TSESTree.TSTypeAliasDeclaration;
    readonly constraintNames: ReadonlyArray<string>;
    readonly signature: string;
    readonly bodyText: string;
    readonly file: string;
};

type TAlias = readonly [string, string, string];

type TAliases = Array<TAlias>;

type TTextArgs = [string];

type TNames = ReadonlyArray<string>;

type TExtractNames = (...args: TTextArgs) => TNames;

type TTypeCardArgs = [TSESTree.TypeNode];

type TTypeCard = (...args: TTypeCardArgs) => number;

type TFiberSigArgs = [TSESTree.TypeNode];

type TFiberSig = (...args: TFiberSigArgs) => string;

type TGetParamsArgs = [TSESTree.TSTypeAliasDeclaration];

type TParamList = ReadonlyArray<TSESTree.TSTypeParameter>;

type TGetParams = (...args: TGetParamsArgs) => TParamList;

type TGetConstraintArgs = [TSESTree.TSTypeAliasDeclaration];

type TGetConstraint = (
    ...args: TGetConstraintArgs
) => TSESTree.TypeNode | undefined;

type TIsConditionalAnnArgs = [TSESTree.TypeNode];

type TIsConditionalAnn = (...args: TIsConditionalAnnArgs) => boolean;

type TBuildEntryArgs = [TRuleContext, TSESTree.TSTypeAliasDeclaration, TSESTree.TypeNode,
];

type TBuildEntry = (...args: TBuildEntryArgs) => TEntry;

type TExtractEntryArgs = [TRuleContext, TSESTree.TSTypeAliasDeclaration,
];

type TExtractEntry = (...args: TExtractEntryArgs) => TEntry | null;

type TCanExtractArgs = [TSESTree.TSTypeAliasDeclaration];

type TCanExtract = (...args: TCanExtractArgs) => TSESTree.TypeNode | undefined;

type TTryBuildEntryArgs = [TRuleContext, TSESTree.TSTypeAliasDeclaration, TSESTree.TypeNode | undefined,
];

type TTryBuildEntry = (...args: TTryBuildEntryArgs) => TEntry | null;

type TFindBodyArgs = [string, TAliases];

type TFindBody = (...args: TFindBodyArgs) => string;

type TAddBodyRefsArgs = [string, Set<string>];

type TAddBodyRefs = (...args: TAddBodyRefsArgs) => void;

type TExpandArgs = [ReadonlyArray<string>, TAliases];

type TExpandRefs = (...args: TExpandArgs) => Set<string>;

type TSharesRefArgs = [Set<string>, Set<string>];

type TSharesRef = (...args: TSharesRefArgs) => boolean;

type TConstraintCardArgs = [
    TRuleContext,
    TSESTree.Node,
];

type TConstraintCard = (
    ...args: TConstraintCardArgs
) => number;

type TSameConstraintCardArgs = [
    TRuleContext,
    TEntry,
    TEntry,
];

type TSameConstraintCard = (
    ...args: TSameConstraintCardArgs
) => boolean;

type TMatchesAnyArgs = [
    TEntry,
    ReadonlyArray<TEntry>,
    TAliases,
    TRuleContext,
];

type TMatchesAny = (
    ...args: TMatchesAnyArgs
) => boolean;

type TReportMatchesArgs = [
    TRuleContext,
    ReadonlyArray<TEntry>,
    TAliases,
    TRuleContext,
];

type TReportMatches = (
    ...args: TReportMatchesArgs
) => void;

type TNodeArgs = [TSESTree.TSTypeAliasDeclaration];

type THandler = (...args: TNodeArgs) => void;

type TCollectNodeArgs = [TRuleContext, TSESTree.TSTypeAliasDeclaration, Array<TEntry>, TAliases,
];

type TCollectNode = (...args: TCollectNodeArgs) => void;

type THandleAliasArgs = [TRuleContext, Array<TEntry>, TAliases, TSESTree.TSTypeAliasDeclaration,
];

type THandleAlias = (...args: THandleAliasArgs) => void;

type TMakeCollectorArgs = [Array<TEntry>, TAliases, TRuleContext,
];

type TMakeCollector = (...args: TMakeCollectorArgs) => THandler;

type TProgramArgs = [TSESTree.Program];

type TProgramHandler = (...args: TProgramArgs) => void;

type TMakeExitArgs = [ReadonlyArray<TEntry>, TAliases, TRuleContext,
];

type TMakeExit = (...args: TMakeExitArgs) => TProgramHandler;

type TExitReportArgs = [ReadonlyArray<TEntry>, TAliases, TRuleContext,
];

type TExitReport = (...args: TExitReportArgs) => void;

export type {
    TAddBodyRefs,
    TAlias,
    TAliases,
    TBuildEntry,
    TCanExtract,
    TCollectNode,
    TConstraintCard,
    TEntry,
    TExitReport,
    TExpandRefs,
    TExtractEntry,
    TExtractNames,
    TFiberSig,
    TFindBody,
    TGetConstraint,
    TGetParams,
    THandleAlias,
    THandler,
    TIsConditionalAnn,
    TMakeCollector,
    TMakeExit,
    TMatchesAny,
    TNames,
    TProgramHandler,
    TReportMatches,
    TRuleContext,
    TSameConstraintCard,
    TSharesRef,
    TRule,
    TTryBuildEntry,
    TTypeCard,
};
