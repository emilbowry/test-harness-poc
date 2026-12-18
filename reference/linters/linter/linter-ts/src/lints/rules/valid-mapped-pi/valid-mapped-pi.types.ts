import type {
    INativeChecker,
    INativeNode,
    INativeProject,
} from "../../../engine/native/native.interfaces.ts";
import type {
    TNativeNodeArg,
} from "../../../engine/native/native.types.ts";
import type {
    TDedupeBatch,
    TFetchedTypes,
    TFormSite,
    TNativeFinding,
    TProjectOf,
} from "../dedupe/dedupe.types.ts";
import type {
    TTextArg,
} from "../provenance-comments/provenance-comments.types.ts";
import type { TMaybeNode } from "../refine/refine.types.ts";
import type { IMappedDecl } from "./valid-mapped-pi.interfaces.ts";

type TDomainFactG<TNode extends INativeNode> = [TNode, TFormSite];

type TDomainFact = TDomainFactG<INativeNode>;

type TMappedFactG<TMapped extends IMappedDecl> = [
    TMapped,
    TFormSite,
    boolean,
    boolean,
    boolean,
    boolean,
];

type TMappedFact = TMappedFactG<IMappedDecl>;

type TMappedPiFacts = [Array<TDomainFact>, Array<TMappedFact>];

type TUnnamedDomainFinding<TNode extends INativeNode> = TNativeFinding<
    TNode,
    "mapped key constraint is not a named alias reference",
    "declare the key domain as a named literal union alias"
>;

type TStripModifierFinding<TNode extends INativeNode> = TNativeFinding<
    TNode,
    "strip-optional modifier on a mapped type",
    "drop the modifier; the mapped product is already total"
>;

type TMissingValueFinding<TNode extends INativeNode> = TNativeFinding<
    TNode,
    "mapped type assigns its keys no value",
    "write the value; a product assigns every key a value"
>;

type TConstantValueFinding<TNode extends INativeNode> = TNativeFinding<
    TNode,
    "mapped value never references the key",
    "index a declared value family by the key parameter"
>;

type TConstantRemapFinding<TNode extends INativeNode> = TNativeFinding<
    TNode,
    "mapped key remap never references the key",
    "index the remap family by the key parameter"
>;

type TMappedOf<TMapped extends IMappedDecl> = [TMapped];

type TMappedFactArg = [TMappedFact];

type TDomainFactArg = [TDomainFact];

type TMaybeOnlyOf<TMaybe extends TMaybeNode> = [TMaybe];

type TListOf<TList extends Array<INativeNode>> = [TList];

type TFlagPairArg = [boolean, boolean];

type TFetchedItem = TFetchedTypes[number];

type TFetchedItemArg = [TFetchedItem];

type TDomainFactHeadArg<TNode extends INativeNode> = [TDomainFactG<TNode>];

type TFactConstruct =
    | "arrow builds literal structure the codomain loses"
    | "constant sits at a wide scalar position"
    | "domain component the body never reads"
    | "mapped key constraint is not a named alias reference";

type TFactRewrite =
    | "carry the construction in a witnessing codomain type"
    | "carry the constant at its position in the declared type"
    | "declare the key domain as a named literal union alias"
    | "drop the dead slot from the tuple and the call sites";

type TFactFindingStep<
    TConstruct extends TFactConstruct,
    TRewrite extends TFactRewrite,
> = <TNode extends INativeNode>(
    ...args: TDomainFactHeadArg<TNode>
) => TNativeFinding<TNode, TConstruct, TRewrite>;

type TMappedFactHeadArg<TMapped extends IMappedDecl> = [
    TMappedFactG<TMapped>,
];

type THeldNodeBatch<TList extends Array<INativeNode>> = [TMaybeNode, TList];

type TTreeHeldBatch<TMaybe extends TMaybeNode> = [
    Array<INativeNode>,
    TMaybe,
];

type TDomainCandsBatch<TMapped extends IMappedDecl> = [
    Array<INativeNode>,
    TMapped,
];

type TMappedFoldAcc<TChecker extends INativeChecker> = [
    TChecker,
    Array<TDomainFact>,
    Array<TMappedFact>,
];

type TMappedFoldArgs<TChecker extends INativeChecker> = [
    TMappedFoldAcc<TChecker>,
    IMappedDecl,
];

type TMappedFactsBatch<TProject extends INativeProject> = [
    TMappedPiFacts,
    TProject,
];

type TMappedArmArgs<TPath extends string> = [TMappedPiFacts, TPath];

type TMappedProbeStep = (...args: TMappedOf<IMappedDecl>) => boolean;

type TMappedFactProbeStep = (...args: TMappedFactArg) => boolean;

type TDomainFactProbeStep = (...args: TDomainFactArg) => boolean;

type TMaybeNodeProbeStep = (...args: TMaybeOnlyOf<TMaybeNode>) => boolean;

type TFlagPairStep = (...args: TFlagPairArg) => boolean;

type TFetchedProbeStep = (...args: TFetchedItemArg) => boolean;

type TMappedPathStage = (...args: TTextArg) => TMappedFactProbeStep;

type TDomainPathStage = (...args: TTextArg) => TDomainFactProbeStep;

type THeldNodeStep = <TList extends Array<INativeNode>>(
    ...args: TListOf<TList>
) => THeldNodeBatch<TList>;

type TTreeHeldStep = <TMaybe extends TMaybeNode>(
    ...args: TMaybeOnlyOf<TMaybe>
) => TTreeHeldBatch<TMaybe>;

type TDomainCandsStep = <TMapped extends IMappedDecl>(
    ...args: TMappedOf<TMapped>
) => TDomainCandsBatch<TMapped>;

type TDomainFactStep = <TNode extends INativeNode>(
    ...args: TNativeNodeArg<TNode>
) => TDomainFactG<TNode>;

type TMappedFoldStep = <TChecker extends INativeChecker>(
    ...args: TMappedFoldArgs<TChecker>
) => TMappedFoldAcc<TChecker>;

type TMappedFactsStep = <TProject extends INativeProject>(
    ...args: TProjectOf<TProject>
) => TMappedFactsBatch<TProject>;

type TMappedArmStep = <TPath extends string>(
    ...args: TMappedArmArgs<TPath>
) => TDedupeBatch<TPath>;

type TStripModifierStep = <TMapped extends IMappedDecl>(
    ...args: TMappedFactHeadArg<TMapped>
) => TStripModifierFinding<TMapped>;

type TMissingValueStep = <TMapped extends IMappedDecl>(
    ...args: TMappedFactHeadArg<TMapped>
) => TMissingValueFinding<TMapped>;

type TConstantValueStep = <TMapped extends IMappedDecl>(
    ...args: TMappedFactHeadArg<TMapped>
) => TConstantValueFinding<TMapped>;

type TConstantRemapStep = <TMapped extends IMappedDecl>(
    ...args: TMappedFactHeadArg<TMapped>
) => TConstantRemapFinding<TMapped>;
export type {
    TConstantRemapFinding,
    TConstantRemapStep,
    TConstantValueFinding,
    TConstantValueStep,
    TDomainCandsBatch,
    TDomainCandsStep,
    TDomainFact,
    TDomainFactArg,
    TDomainFactG,
    TDomainFactHeadArg,
    TFactFindingStep,
    TDomainFactProbeStep,
    TDomainFactStep,
    TDomainPathStage,
    TFetchedItem,
    TFetchedItemArg,
    TFetchedProbeStep,
    TFlagPairArg,
    TFlagPairStep,
    THeldNodeBatch,
    THeldNodeStep,
    TListOf,
    TMappedArmArgs,
    TMappedArmStep,
    TMappedFact,
    TMappedFactArg,
    TMappedFactG,
    TMappedFactHeadArg,
    TMappedFactProbeStep,
    TMappedFactsBatch,
    TMappedFactsStep,
    TMappedFoldAcc,
    TMappedFoldArgs,
    TMappedFoldStep,
    TMappedOf,
    TMappedPathStage,
    TMappedPiFacts,
    TMappedProbeStep,
    TMaybeNodeProbeStep,
    TMaybeOnlyOf,
    TMissingValueFinding,
    TMissingValueStep,
    TStripModifierFinding,
    TStripModifierStep,
    TTreeHeldBatch,
    TTreeHeldStep,
    TUnnamedDomainFinding,
};
