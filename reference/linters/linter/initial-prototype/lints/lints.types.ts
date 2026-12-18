import type { ESLintUtils, TSESTree } from "@typescript-eslint/utils";

type TBaseRule = ESLintUtils.RuleModule<string, ReadonlyArray<unknown>>;

type TContext<TRule extends TBaseRule> = Parameters<TRule["create"]>[0];

type TCreate<TRule extends TBaseRule> = TRule["create"];

type TMeta<TRule extends TBaseRule> = TRule["meta"];

type THandlerArgs = [TSESTree.TSTypeAliasDeclaration];

type THandler = (...args: THandlerArgs) => void;

type TNodeHandlerArgs = [TSESTree.Node];

type TNodeHandler = (...args: TNodeHandlerArgs) => void;

type TCheckNodeArgs<TRule extends TBaseRule> = [
    TContext<TRule>,
    TSESTree.TSTypeAliasDeclaration,
];

type TCheckNode<TRule extends TBaseRule> = (
    ...args: TCheckNodeArgs<TRule>
) => void;

type TMakeHandlerArgs<TRule extends TBaseRule> = [
    TCheckNode<TRule>,
    TContext<TRule>,
];

type TMakeHandler<TRule extends TBaseRule> = (
    ...args: TMakeHandlerArgs<TRule>
) => THandler;

type TSchema<TRule extends TBaseRule> = TMeta<TRule>["schema"];

type TReportFnArgs<TRule extends TBaseRule> = [
    TContext<TRule>,
    TSESTree.Node,
    number,
    number,
];

type TReportFn<TRule extends TBaseRule> = (
    ...args: TReportFnArgs<TRule>
) => void;

type TTypeNodeArgs = [TSESTree.TypeNode];

type TCanonical = (...args: TTypeNodeArgs) => string;

type TRefIdentNameArgs = [TSESTree.TSTypeReference];

type TRefIdentName = (...args: TRefIdentNameArgs) => string;

type TTypeNodePredicate = (...args: TTypeNodeArgs) => boolean;

type TLintKeys = readonly [
    "flags",
    "fix",
    "pitfalls",
    "avoid",
    "related",
    "philosophy",
];

type TLintKey = TLintKeys[number];

type TLintValue<T extends TLintKey> = `<${T}>${string}</${T}>`;

type TLintMeta = {
    [K in TLintKey]: TLintValue<K>;
} & {
    readonly rule: `local/${string}`;
};

type TFieldArgs<T extends TLintKey> = [T, string];

type TField = <T extends TLintKey>(...args: TFieldArgs<T>) => TLintValue<T>;

type TLintMetaToMsgArgs = [TLintMeta];

type TLintMetaToMsg = (...args: TLintMetaToMsgArgs) => string;

export type {
    TCanonical,
    TCheckNode,
    TContext,
    TCreate,
    TField,
    THandler,
    TLintKey,
    TLintMeta,
    TLintMetaToMsg,
    TLintValue,
    TMakeHandler,
    TMeta,
    TNodeHandler,
    TRefIdentName,
    TReportFn,
    TSchema,
    TTypeNodePredicate,
};
