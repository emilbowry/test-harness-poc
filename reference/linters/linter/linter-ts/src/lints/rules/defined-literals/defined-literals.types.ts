import type {
    INativeChecker,
    INativeNode,
    INativeProject,
} from "../../../engine/native/native.interfaces.ts";
import type {
    TDedupeBatch,
    TMaybeNativeType,
    TNativeFinding,
    TProjectOf,
    TTypeProbeStep,
} from "../dedupe/dedupe.types.ts";
import type {
    TNativeIsNodeStep,
    TNativeNodeArg,
} from "../../../engine/native/native.types.ts";
import type {
    TSymbolNodeArgs,
} from "../types-in-type-files/types-in-type-files.types.ts";
import type { IExprNode } from "./defined-literals.interfaces.ts";

import type {
    TDomainFact,
    TDomainFactHeadArg,
} from "../valid-mapped-pi/valid-mapped-pi.types.ts";

type TLiteralFacts = [Array<TDomainFact>, Array<TDomainFact>];

type TWideConstantFinding<TNode extends INativeNode> = TNativeFinding<
    TNode,
    "constant sits at a wide scalar position",
    "carry the constant at its position in the declared type"
>;

type TCollapseFinding<TNode extends INativeNode> = TNativeFinding<
    TNode,
    "constant text collapses into a wide string position",
    "the position wants a template image carrying the text"
>;

type TLiteralFoldPair<TChecker extends INativeChecker> = [
    TChecker,
    TLiteralFacts,
];

type TLiteralFoldArgs<TChecker extends INativeChecker> = [
    TLiteralFoldPair<TChecker>,
    INativeNode,
];

type TLiteralFactsBatch<TProject extends INativeProject> = [
    TLiteralFacts,
    TProject,
];

type TLiteralArmArgs<TPath extends string> = [TLiteralFacts, TPath];

type TExprBagBatch<TNode extends INativeNode> = [
    Array<IExprNode>,
    TNode,
];

type TExprBagStep = <TNode extends INativeNode>(
    ...args: TNativeNodeArg<TNode>
) => TExprBagBatch<TNode>;

type TExprOnlyOf<TExpr extends IExprNode> = [TExpr];

type TExprProbeStep = (...args: TExprOnlyOf<IExprNode>) => boolean;

type TCtxExprStage = (...args: TCtxStageArgs) => TExprProbeStep;

type TCtxStageArgs = [INativeChecker, TTypeProbeStep];

type TCtxProbeStage = (...args: TCtxStageArgs) => TNativeIsNodeStep;

type TCtxHoldArgs = [TMaybeNativeType, TTypeProbeStep];

type TCtxHoldStep = (...args: TCtxHoldArgs) => boolean;

type TContextProbeStep = (
    ...args: TSymbolNodeArgs<INativeChecker>
) => boolean;

type TLiteralFoldStep = <TChecker extends INativeChecker>(
    ...args: TLiteralFoldArgs<TChecker>
) => TLiteralFoldPair<TChecker>;

type TLiteralFactsStep = <TProject extends INativeProject>(
    ...args: TProjectOf<TProject>
) => TLiteralFactsBatch<TProject>;

type TLiteralArmStep = <TPath extends string>(
    ...args: TLiteralArmArgs<TPath>
) => TDedupeBatch<TPath>;

type TCollapseStep = <TNode extends INativeNode>(
    ...args: TDomainFactHeadArg<TNode>
) => TCollapseFinding<TNode>;
export type {
    TCollapseFinding,
    TCollapseStep,
    TContextProbeStep,
    TCtxExprStage,
    TCtxHoldArgs,
    TExprBagBatch,
    TExprProbeStep,
    TExprOnlyOf,
    TExprBagStep,
    TCtxHoldStep,
    TCtxProbeStage,
    TCtxStageArgs,
    TLiteralArmArgs,
    TLiteralArmStep,
    TLiteralFacts,
    TLiteralFactsBatch,
    TLiteralFactsStep,
    TLiteralFoldArgs,
    TLiteralFoldPair,
    TLiteralFoldStep,
    TWideConstantFinding,
};
