import type {
    INativeChecker,
    INativeNode,
    INativeProject,
} from "../../../engine/native/native.interfaces.ts";
import type {
    TDedupeBatch,
    TFormSite,
    TNativeFinding,
    TProjectOf,
} from "../dedupe/dedupe.types.ts";
import type {
    TTextArg,
} from "../provenance-comments/provenance-comments.types.ts";

type TConstFactG<TNode extends INativeNode> = [
    TNode,
    TFormSite,
    boolean,
    boolean,
];

type TConstFact = TConstFactG<INativeNode>;

type TConstPlacementFinding<TNode extends INativeNode> = TNativeFinding<
    TNode,
    "literal primitive term outside the const stratum",
    "move the binding to the sibling consts file"
>;

type TConstNameFinding<TNode extends INativeNode> = TNativeFinding<
    TNode,
    "literal primitive const name is not upper snake case",
    "rename the const in capital snake case"
>;

type TConstFactArg = [TConstFact];

type TConstFactHeadArg<TNode extends INativeNode> = [TConstFactG<TNode>];

type TConstFoldPair<TChecker extends INativeChecker> = [
    TChecker,
    Array<TConstFact>,
];

type TConstFoldArgs<TChecker extends INativeChecker> = [
    TConstFoldPair<TChecker>,
    INativeNode,
];

type TConstFactsBatch<TProject extends INativeProject> = [
    Array<TConstFact>,
    TProject,
];

type TConstArmArgs<TPath extends string> = [Array<TConstFact>, TPath];

type TConstFactProbeStep = (...args: TConstFactArg) => boolean;

type TConstPathStage = (...args: TTextArg) => TConstFactProbeStep;

type TConstFoldStep = <TChecker extends INativeChecker>(
    ...args: TConstFoldArgs<TChecker>
) => TConstFoldPair<TChecker>;

type TConstFactsStep = <TProject extends INativeProject>(
    ...args: TProjectOf<TProject>
) => TConstFactsBatch<TProject>;

type TConstArmStep = <TPath extends string>(
    ...args: TConstArmArgs<TPath>
) => TDedupeBatch<TPath>;

type TConstPlacementStep = <TNode extends INativeNode>(
    ...args: TConstFactHeadArg<TNode>
) => TConstPlacementFinding<TNode>;

type TConstNameStep = <TNode extends INativeNode>(
    ...args: TConstFactHeadArg<TNode>
) => TConstNameFinding<TNode>;
export type {
    TConstArmArgs,
    TConstArmStep,
    TConstFact,
    TConstFactArg,
    TConstFactG,
    TConstFactHeadArg,
    TConstFactProbeStep,
    TConstFactsBatch,
    TConstFactsStep,
    TConstFoldArgs,
    TConstFoldPair,
    TConstFoldStep,
    TConstNameFinding,
    TConstNameStep,
    TConstPathStage,
    TConstPlacementFinding,
    TConstPlacementStep,
};
