import type { TSESTree } from "@typescript-eslint/utils";
import type { ESLintUtils } from "@typescript-eslint/utils";
import type {
    ParserServicesWithTypeInformation,
} from "@typescript-eslint/utils";
import type { Type, UnionType } from "typescript";
import type { TContext } from "../lints.types";

type TRule = ESLintUtils.RuleModule<"returnWidening">;

type TTypeArgs = [Type];

type TCardinality = (...args: TTypeArgs) => number | undefined;

type TCardFromFlags = (...args: TTypeArgs) => number | undefined;

type TUnionTypeArgs = [UnionType];

type TCardFromUnion = (...args: TUnionTypeArgs) => number | undefined;

type TSumCardsArgs = [ReadonlyArray<Type>];

type TSumCards = (...args: TSumCardsArgs) => number | undefined;

type TReduceCardArgs = [number | undefined, Type];

type TReduceCard = (...args: TReduceCardArgs) => number | undefined;

type TCardForMemberArgs = [number, Type];

type TCardForMember = (...args: TCardForMemberArgs) => number | undefined;

type TCardFromConstraint = (...args: TTypeArgs) => number | undefined;

type TParserServices = [ParserServicesWithTypeInformation];

type TConstraintProductArgs = [ReadonlyArray<TSESTree.TSTypeParameter>, TParserServices,
];

type TConstraintProduct = (
    ...args: TConstraintProductArgs
) => number | undefined;

type TCheckNodeArgs = [TContext<TRule>, TParserServices, TSESTree.TSTypeAliasDeclaration,
];

type TCheckNode = (...args: TCheckNodeArgs) => void;

type TNodeArgs = [TSESTree.TSTypeAliasDeclaration];

type TGetAnnotation = (
    ...args: TNodeArgs
) => TSESTree.TSFunctionType | undefined;

type TGetTypeParams = (
    ...args: TNodeArgs
) => ReadonlyArray<TSESTree.TSTypeParameter> | undefined;

type TGetReturnCardArgs = [TParserServices, TSESTree.TSFunctionType,
];

type TGetReturnCard = (...args: TGetReturnCardArgs) => number | undefined;

type TShouldReportArgs = [number | undefined, number];

type TShouldReport = (...args: TShouldReportArgs) => boolean;

type TReportIfWiderArgs = [TContext<TRule>, TParserServices, TSESTree.TSTypeAliasDeclaration, TSESTree.TSFunctionType, number,
];

type TReportIfWider = (...args: TReportIfWiderArgs) => void;

type TProcessCheckedArgs = [TContext<TRule>, TParserServices, TSESTree.TSTypeAliasDeclaration, TSESTree.TSFunctionType, ReadonlyArray<TSESTree.TSTypeParameter>,
];

type TProcessChecked = (...args: TProcessCheckedArgs) => void;

type THandler = (...args: TNodeArgs) => void;

type TMakeHandlerArgs = [TContext<TRule>, TParserServices];

type TMakeHandler = (...args: TMakeHandlerArgs) => THandler;

export type {
    TCardinality,
    TCardForMember,
    TCardFromConstraint,
    TCardFromFlags,
    TCardFromUnion,
    TCheckNode,
    TConstraintProduct,
    TGetAnnotation,
    TGetReturnCard,
    TGetTypeParams,
    THandler,
    TMakeHandler,
    TParserServices,
    TProcessChecked,
    TReduceCard,
    TReportIfWider,
    TRule,
    TShouldReport,
    TSumCards,
};
