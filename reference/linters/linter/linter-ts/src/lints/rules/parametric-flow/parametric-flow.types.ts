import type {
    INativeChecker,
    INativeNode,
    INativeProject,
    INativeType,
} from "../../../engine/native/native.interfaces.ts";
import type {
    TCheckerArg,
    TNativeKindArg,
    TNativeListArg,
    TNativeNodeArg,
} from "../../../engine/native/native.types.ts";
import type { IAliasDecl } from "../dedupe/dedupe.interfaces.ts";
import type {
    TDedupeBatch,
    TFormSite,
    TMaybeNativeType,
    TNativeFinding,
    TProjectOf,
} from "../dedupe/dedupe.types.ts";
import type {
    TTextArg,
} from "../provenance-comments/provenance-comments.types.ts";
import type { TMaybeNode, TOrdinalPairArg } from "../refine/refine.types.ts";
import type {
    TMaybeNodeProbeStep,
} from "../valid-mapped-pi/valid-mapped-pi.types.ts";
import type { ISigKind } from "./parametric-flow.interfaces.ts";

type TFlowFactG<TAlias extends IAliasDecl> = [
    TAlias,
    TFormSite,
    boolean,
    boolean,
];

type TFlowFact = TFlowFactG<IAliasDecl>;

type TUnquantifiedFinding<TNode extends INativeNode> = TNativeFinding<
    TNode,
    "unquantified arrow alias erases its flow correlation",
    "quantify the flow; bind the axis and index both sides"
>;

type TChannelFinding<TNode extends INativeNode> = TNativeFinding<
    TNode,
    "wide base flows beside every declared quantifier",
    "quantify the channel or write the width as an argument"
>;

type TFlowFactArg = [TFlowFact];

type TFlowFactHeadArg<TAlias extends IAliasDecl> = [TFlowFactG<TAlias>];

type TSigOnlyArg = [ISigKind];

type TSigListBatch<TType extends INativeType> = [Array<ISigKind>, TType];

type TCallSigsArgs<TType extends INativeType> = [INativeChecker, TType];

type THeldReturnBatch<TChecker extends INativeChecker> = [
    TMaybeNativeType,
    TChecker,
];

type THeldReturnArgs<TChecker extends INativeChecker> = [TChecker, ISigKind];

type TPeeledMaybeArgs = [INativeChecker, TMaybeNativeType];

type TPeeledTypeArgs = [INativeChecker, INativeType];

type TMaybeParentBatch<TNode extends INativeNode> = [TMaybeNode, TNode];

type TFlowFoldPair<TChecker extends INativeChecker> = [
    TChecker,
    Array<TFlowFact>,
];

type TFlowFoldArgs<TChecker extends INativeChecker> = [
    TFlowFoldPair<TChecker>,
    IAliasDecl,
];

type TFlowFactsBatch<TProject extends INativeProject> = [
    Array<TFlowFact>,
    TProject,
];

type TFlowArmArgs<TPath extends string> = [Array<TFlowFact>, TPath];

type TFlowFactProbeStep = (...args: TFlowFactArg) => boolean;

type TFlowPathStage = (...args: TTextArg) => TFlowFactProbeStep;

type TSigProbeStep = (...args: TSigOnlyArg) => boolean;

type TSigFloorStage = (...args: TCheckerArg) => TSigProbeStep;

type TPeeledMaybeStep = (...args: TPeeledMaybeArgs) => boolean;

type TPeeledTypeStep = (...args: TPeeledTypeArgs) => boolean;

type TMaybeKindStage = (
    ...args: TNativeKindArg<INativeNode["kind"]>
) => TMaybeNodeProbeStep;

type TBagKindStep = (...args: TOrdinalPairArg) => boolean;

type TBagProbeStep = (...args: TNativeListArg<INativeNode>) => boolean;

type TCallSigsStep = <TType extends INativeType>(
    ...args: TCallSigsArgs<TType>
) => TSigListBatch<TType>;

type THeldReturnStep = <TChecker extends INativeChecker>(
    ...args: THeldReturnArgs<TChecker>
) => THeldReturnBatch<TChecker>;

type THeldParentStep = <TNode extends INativeNode>(
    ...args: TNativeNodeArg<TNode>
) => TMaybeParentBatch<TNode>;

type TFlowFoldStep = <TChecker extends INativeChecker>(
    ...args: TFlowFoldArgs<TChecker>
) => TFlowFoldPair<TChecker>;

type TFlowFactsStep = <TProject extends INativeProject>(
    ...args: TProjectOf<TProject>
) => TFlowFactsBatch<TProject>;

type TFlowArmStep = <TPath extends string>(
    ...args: TFlowArmArgs<TPath>
) => TDedupeBatch<TPath>;

type TUnquantifiedStep = <TAlias extends IAliasDecl>(
    ...args: TFlowFactHeadArg<TAlias>
) => TUnquantifiedFinding<TAlias>;

type TChannelStep = <TAlias extends IAliasDecl>(
    ...args: TFlowFactHeadArg<TAlias>
) => TChannelFinding<TAlias>;
export type {
    TBagKindStep,
    TBagProbeStep,
    TCallSigsArgs,
    TCallSigsStep,
    TChannelFinding,
    TChannelStep,
    TFlowArmArgs,
    TFlowArmStep,
    TFlowFact,
    TFlowFactArg,
    TFlowFactG,
    TFlowFactHeadArg,
    TFlowFactProbeStep,
    TFlowFactsBatch,
    TFlowFactsStep,
    TFlowFoldArgs,
    TFlowFoldPair,
    TFlowFoldStep,
    TFlowPathStage,
    THeldParentStep,
    THeldReturnArgs,
    THeldReturnBatch,
    THeldReturnStep,
    TMaybeKindStage,
    TMaybeParentBatch,
    TPeeledMaybeArgs,
    TPeeledMaybeStep,
    TPeeledTypeArgs,
    TPeeledTypeStep,
    TSigFloorStage,
    TSigListBatch,
    TSigOnlyArg,
    TSigProbeStep,
    TUnquantifiedFinding,
    TUnquantifiedStep,
};
