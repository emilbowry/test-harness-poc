import type {
    INativeChecker,
    INativeNode,
    INativeProject,
    INativeType,
} from "../../../engine/native/native.interfaces.ts";
import type {
    TSymbolNodeArgs,
} from "../types-in-type-files/types-in-type-files.types.ts";
import type {
    TNativeNodeArg,
} from "../../../engine/native/native.types.ts";
import type {
    TTextArg,
} from "../provenance-comments/provenance-comments.types.ts";
import type {
    TDedupeBatch,
    TFormSite,
    TMaybeNativeType,
    TNativeFinding,
    TProjectOf,
} from "../dedupe/dedupe.types.ts";

type TVoidCodomainFinding<TNode extends INativeNode> = TNativeFinding<
    TNode,
    "void codomain on a function type",
    "write the carried result; effects live at the boundary"
>;

type TUndefCodomainFinding<TNode extends INativeNode> = TNativeFinding<
    TNode,
    "undefined codomain on a function type",
    "carry absence as a named null union, not undefined"
>;

type TParamlessFinding<TNode extends INativeNode> = TNativeFinding<
    TNode,
    "stage declares no parameters",
    "a stage carries one rest tuple; merge or bind directly"
>;

type TMultiParamFinding<TNode extends INativeNode> = TNativeFinding<
    TNode,
    "multiple parameters form an anonymous product",
    "declare the tuple as a named alias; take one rest stage"
>;

type TNamedParamFinding<TNode extends INativeNode> = TNativeFinding<
    TNode,
    "named parameter is a one-slot anonymous product",
    "take one rest parameter over the named tuple alias"
>;

type TBareRestFinding<TNode extends INativeNode> = TNativeFinding<
    TNode,
    "rest parameter without a domain annotation",
    "annotate the rest with the named tuple domain"
>;

type TInlineTupleFinding<TNode extends INativeNode> = TNativeFinding<
    TNode,
    "inline tuple as a stage domain",
    "name the tuple in the types file and reference it"
>;

type TUnnamedFnDomainFinding<TNode extends INativeNode> = TNativeFinding<
    TNode,
    "domain is not a named tuple reference",
    "reference a named tuple alias as the stage domain"
>;

type TArrayHeadFinding<TNode extends INativeNode> = TNativeFinding<
    TNode,
    "rest over an unbounded container head",
    "a stage domain is a fixed positional named tuple"
>;

type TOpaqueDomainFinding<TNode extends INativeNode> = TNativeFinding<
    TNode,
    "stage domain resolves to no decidable form",
    "reference a named alias resolving to a concrete tuple"
>;

type TOpaqueCodomainFinding<TNode extends INativeNode> = TNativeFinding<
    TNode,
    "codomain resolves to no decidable form",
    "name a codomain that resolves to a concrete form"
>;

type TWideArrayBoundFinding<TNode extends INativeNode> = TNativeFinding<
    TNode,
    "variadic bound erases call-site literal inference",
    "bound the variadic by the kind it carries"
>;

type TNonPositionalFinding<TNode extends INativeNode> = TNativeFinding<
    TNode,
    "parameter domain bound is not a positional product",
    "bound the domain parameter by a tuple or array kind"
>;

type TNonTupleDomainFinding<TNode extends INativeNode> = TNativeFinding<
    TNode,
    "stage domain does not resolve to a tuple",
    "declare the positional tuple and reference it by name"
>;

type TWidenedCodomainFinding<TNode extends INativeNode> = TNativeFinding<
    TNode,
    "finite codomain exceeds the domain cardinality",
    "narrow the codomain to its realisable constituents"
>;

type TVoidCodomainStep = <TNode extends INativeNode>(
    ...args: TFnFactHeadArg<TNode>
) => TVoidCodomainFinding<TNode>;

type TUndefCodomainStep = <TNode extends INativeNode>(
    ...args: TFnFactHeadArg<TNode>
) => TUndefCodomainFinding<TNode>;

type TParamlessStep = <TNode extends INativeNode>(
    ...args: TFnFactHeadArg<TNode>
) => TParamlessFinding<TNode>;

type TMultiParamStep = <TNode extends INativeNode>(
    ...args: TFnFactHeadArg<TNode>
) => TMultiParamFinding<TNode>;

type TNamedParamStep = <TNode extends INativeNode>(
    ...args: TFnFactHeadArg<TNode>
) => TNamedParamFinding<TNode>;

type TBareRestStep = <TNode extends INativeNode>(
    ...args: TFnFactHeadArg<TNode>
) => TBareRestFinding<TNode>;

type TInlineTupleStep = <TNode extends INativeNode>(
    ...args: TFnFactHeadArg<TNode>
) => TInlineTupleFinding<TNode>;

type TUnnamedFnDomainStep = <TNode extends INativeNode>(
    ...args: TFnFactHeadArg<TNode>
) => TUnnamedFnDomainFinding<TNode>;

type TArrayHeadStep = <TNode extends INativeNode>(
    ...args: TFnFactHeadArg<TNode>
) => TArrayHeadFinding<TNode>;

type TOpaqueDomainStep = <TNode extends INativeNode>(
    ...args: TFnFactHeadArg<TNode>
) => TOpaqueDomainFinding<TNode>;

type TOpaqueCodomainStep = <TNode extends INativeNode>(
    ...args: TFnFactHeadArg<TNode>
) => TOpaqueCodomainFinding<TNode>;

type TWideArrayBoundStep = <TNode extends INativeNode>(
    ...args: TFnFactHeadArg<TNode>
) => TWideArrayBoundFinding<TNode>;

type TNonPositionalStep = <TNode extends INativeNode>(
    ...args: TFnFactHeadArg<TNode>
) => TNonPositionalFinding<TNode>;

type TNonTupleDomainStep = <TNode extends INativeNode>(
    ...args: TFnFactHeadArg<TNode>
) => TNonTupleDomainFinding<TNode>;

type TWidenedCodomainStep = <TNode extends INativeNode>(
    ...args: TFnFactHeadArg<TNode>
) => TWidenedCodomainFinding<TNode>;

type TFnFactConstruct =
    | "codomain resolves to no decidable form"
    | "finite codomain exceeds the domain cardinality"
    | "parameter domain bound is not a positional product"
    | "stage domain does not resolve to a tuple"
    | "stage domain resolves to no decidable form"
    | "variadic bound erases call-site literal inference";

type TFnFactRewrite =
    | "bound the domain parameter by a tuple or array kind"
    | "bound the variadic by the kind it carries"
    | "declare the positional tuple and reference it by name"
    | "name a codomain that resolves to a concrete form"
    | "narrow the codomain to its realisable constituents"
    | "reference a named alias resolving to a concrete tuple";

type TFnFactFindingStep<
    TConstruct extends TFnFactConstruct,
    TRewrite extends TFnFactRewrite,
> = <TNode extends INativeNode>(
    ...args: TFnFactHeadArg<TNode>
) => TNativeFinding<TNode, TConstruct, TRewrite>;

type TFnArmId =
    | "array-head"
    | "bare-rest"
    | "inline-tuple"
    | "multi-param"
    | "named-param"
    | "non-positional"
    | "non-tuple"
    | "opaque-codomain"
    | "opaque-domain"
    | "paramless"
    | "undef-codomain"
    | "unnamed-domain"
    | "void-codomain"
    | "wide-array-bound"
    | "widened-codomain";

type TSiteBatch<TNode extends INativeNode> = [TFormSite, TNode];

type TSiteStep = <TNode extends INativeNode>(
    ...args: TNativeNodeArg<TNode>
) => TSiteBatch<TNode>;

type TKeptFnFactArgs<TFact extends TFnFact> = [TFact, boolean];

type TKeptFnFactStep = <TFact extends TFnFact>(
    ...args: TKeptFnFactArgs<TFact>
) => Array<TFact>;

type TFnFactsPickArgs<TFact extends TFnFact> = [
    Array<TFact>,
    string,
    TFnArmId,
];

type TFnFactsPickStep = <TFact extends TFnFact>(
    ...args: TFnFactsPickArgs<TFact>
) => Array<TFact>;

type TNumPairArgs = [number, number];

type TNumPairStep = (...args: TNumPairArgs) => number;

type TBoundCarrier = INativeNode | INativeType | null;

type TCtxCarrierArgs<TCarried extends TBoundCarrier> = [
    INativeChecker,
    TCarried,
];

type TCarriedTypesBatch<TCarried extends TBoundCarrier> = [
    Array<INativeType>,
    TCarried,
];

type TRefTypesStep = <TType extends INativeType>(
    ...args: TCtxCarrierArgs<TType>
) => TCarriedTypesBatch<TType>;

type TMaybeTypesStep = <TMaybe extends TMaybeNativeType>(
    ...args: TCtxCarrierArgs<TMaybe>
) => TCarriedTypesBatch<TMaybe>;

type TBoundHeld<TCarried extends TBoundCarrier> = [TMaybeNativeType, TCarried];

type TMaybeBoundStep = <TMaybe extends TMaybeNativeType>(
    ...args: TCtxCarrierArgs<TMaybe>
) => TBoundHeld<TMaybe>;

type TTypeBoundStep = <TType extends INativeType>(
    ...args: TCtxCarrierArgs<TType>
) => TBoundHeld<TType>;

type TBoundStep = <TNode extends INativeNode>(
    ...args: TCtxCarrierArgs<TNode>
) => TBoundHeld<TNode>;

type TCtxCountStep = (
    ...args: TSymbolNodeArgs<INativeChecker>
) => number;

type TCtxTypesStep = <TNode extends INativeNode>(
    ...args: TCtxCarrierArgs<TNode>
) => TCarriedTypesBatch<TNode>;

type TRestProductPair<TChecker extends INativeChecker> = [
    TChecker,
    number,
];

type TRestProductArgs<TChecker extends INativeChecker> = [
    TRestProductPair<TChecker>,
    INativeNode,
];

type TRestProductStep = <TChecker extends INativeChecker>(
    ...args: TRestProductArgs<TChecker>
) => TRestProductPair<TChecker>;

type TFnFactOf<TNode extends INativeNode> = [TNode, TFormSite, TFnArmId];

type TFnFact = TFnFactOf<INativeNode>;

type TFnFactHeadArg<TNode extends INativeNode> = [TFnFactOf<TNode>];

type TFnFactsBatch<TProject extends INativeProject> = [
    Array<TFnFact>,
    TProject,
];

type TFnFactsStep = <TProject extends INativeProject>(
    ...args: TProjectOf<TProject>
) => TFnFactsBatch<TProject>;

type TFnArmArgs<TPath extends string> = [Array<TFnFact>, TPath];

type TFnArmStep = <TPath extends string>(
    ...args: TFnArmArgs<TPath>
) => TDedupeBatch<TPath>;

type TFnFoldPair<TChecker extends INativeChecker> = [
    TChecker,
    Array<TFnFact>,
];

type TFnFoldArgs<TChecker extends INativeChecker> = [
    TFnFoldPair<TChecker>,
    INativeNode,
];

type TFnFoldStep = <TChecker extends INativeChecker>(
    ...args: TFnFoldArgs<TChecker>
) => TFnFoldPair<TChecker>;

type TFnArmIdArg = [TFnArmId];

type TFactArg = [TFnFact];

type TFactProbeStep = (...args: TFactArg) => boolean;

type TFactIdStage = (...args: TFnArmIdArg) => TFactProbeStep;

type TFnPathStage = (...args: TTextArg) => TFactProbeStep;

export type {
    TFactArg,
    TFactIdStage,
    TFactProbeStep,
    TFnArmArgs,
    TFnArmId,
    TFnArmIdArg,
    TFnArmStep,
    TFnFact,
    TFnFactHeadArg,
    TFnFactOf,
    TFnFactsBatch,
    TFnFactsStep,
    TFnFoldArgs,
    TFnFoldPair,
    TFnFoldStep,
    TFnPathStage,
    TBoundStep,
    TBoundHeld,
    TCtxCountStep,
    TBoundCarrier,
    TCtxCarrierArgs,
    TSiteBatch,
    TRestProductArgs,
    TRestProductPair,
    TRestProductStep,
    TCtxTypesStep,
    TMaybeBoundStep,
    TMaybeTypesStep,
    TFnFactFindingStep,
    TFnFactsPickArgs,
    TFnFactsPickStep,
    TKeptFnFactArgs,
    TKeptFnFactStep,
    TNumPairArgs,
    TSiteStep,
    TNumPairStep,
    TRefTypesStep,
    TTypeBoundStep,
    TCarriedTypesBatch,
    TArrayHeadFinding,
    TArrayHeadStep,
    TBareRestFinding,
    TBareRestStep,
    TInlineTupleFinding,
    TInlineTupleStep,
    TMultiParamFinding,
    TMultiParamStep,
    TNamedParamFinding,
    TNamedParamStep,
    TNonPositionalFinding,
    TNonPositionalStep,
    TNonTupleDomainFinding,
    TNonTupleDomainStep,
    TOpaqueCodomainFinding,
    TOpaqueCodomainStep,
    TOpaqueDomainFinding,
    TOpaqueDomainStep,
    TParamlessFinding,
    TParamlessStep,
    TUndefCodomainFinding,
    TUndefCodomainStep,
    TUnnamedFnDomainFinding,
    TUnnamedFnDomainStep,
    TVoidCodomainFinding,
    TVoidCodomainStep,
    TWideArrayBoundFinding,
    TWideArrayBoundStep,
    TWidenedCodomainFinding,
    TWidenedCodomainStep,
};
