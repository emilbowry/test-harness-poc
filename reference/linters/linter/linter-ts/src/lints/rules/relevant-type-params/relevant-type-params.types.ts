import type {
    INativeChecker,
    INativeNode,
    INativeProject,
} from "../../../engine/native/native.interfaces.ts";
import type { IAliasDecl } from "../dedupe/dedupe.interfaces.ts";
import type {
    TDedupeBatch,
    TFormSite,
    TNativeFinding,
    TProjectOf,
} from "../dedupe/dedupe.types.ts";
import type {
    TTextArg,
} from "../provenance-comments/provenance-comments.types.ts";

type TRelevantFactG<TAlias extends IAliasDecl> = [
    TAlias,
    TFormSite,
    boolean,
    boolean,
    boolean,
    boolean,
    boolean,
];

type TRelevantFact = TRelevantFactG<IAliasDecl>;

type TDeadParamFinding<TNode extends INativeNode> = TNativeFinding<
    TNode,
    "declared type parameter occurs nowhere",
    "delete the dead quantifier or give it a domain slot"
>;

type TCodomainOnlyFinding<TNode extends INativeNode> = TNativeFinding<
    TNode,
    "type parameter is uninferable at every call site",
    "give the variable a domain occurrence to pin it"
>;

type TVacuousParamFinding<TNode extends INativeNode> = TNativeFinding<
    TNode,
    "type parameter correlates nothing beyond its bound",
    "flow it to the codomain or drop the quantifier"
>;

type TPigeonHoleFinding<TNode extends INativeNode> = TNativeFinding<
    TNode,
    "quantified domain against the infinite floor codomain",
    "the floor licenses the monomorphic wide form only"
>;

type TFiatQuantifiedFinding<TNode extends INativeNode> = TNativeFinding<
    TNode,
    "no declared variable spans domain and codomain",
    "make the codomain a family over a domain variable"
>;

type TRelevantFactArg = [TRelevantFact];

type TRelevantFactHeadArg<TAlias extends IAliasDecl> = [
    TRelevantFactG<TAlias>,
];

type TRelevantFoldPair<TChecker extends INativeChecker> = [
    TChecker,
    Array<TRelevantFact>,
];

type TRelevantFoldArgs<TChecker extends INativeChecker> = [
    TRelevantFoldPair<TChecker>,
    IAliasDecl,
];

type TRelevantFactsBatch<TProject extends INativeProject> = [
    Array<TRelevantFact>,
    TProject,
];

type TRelevantArmArgs<TPath extends string> = [Array<TRelevantFact>, TPath];

type TRelevantFactProbeStep = (...args: TRelevantFactArg) => boolean;

type TRelevantPathStage = (...args: TTextArg) => TRelevantFactProbeStep;

type TRelevantFoldStep = <TChecker extends INativeChecker>(
    ...args: TRelevantFoldArgs<TChecker>
) => TRelevantFoldPair<TChecker>;

type TRelevantFactsStep = <TProject extends INativeProject>(
    ...args: TProjectOf<TProject>
) => TRelevantFactsBatch<TProject>;

type TRelevantArmStep = <TPath extends string>(
    ...args: TRelevantArmArgs<TPath>
) => TDedupeBatch<TPath>;

type TDeadParamStep = <TAlias extends IAliasDecl>(
    ...args: TRelevantFactHeadArg<TAlias>
) => TDeadParamFinding<TAlias>;

type TCodomainOnlyStep = <TAlias extends IAliasDecl>(
    ...args: TRelevantFactHeadArg<TAlias>
) => TCodomainOnlyFinding<TAlias>;

type TVacuousParamStep = <TAlias extends IAliasDecl>(
    ...args: TRelevantFactHeadArg<TAlias>
) => TVacuousParamFinding<TAlias>;

type TPigeonHoleStep = <TAlias extends IAliasDecl>(
    ...args: TRelevantFactHeadArg<TAlias>
) => TPigeonHoleFinding<TAlias>;

type TFiatQuantifiedStep = <TAlias extends IAliasDecl>(
    ...args: TRelevantFactHeadArg<TAlias>
) => TFiatQuantifiedFinding<TAlias>;
export type {
    TCodomainOnlyFinding,
    TCodomainOnlyStep,
    TDeadParamFinding,
    TDeadParamStep,
    TFiatQuantifiedFinding,
    TFiatQuantifiedStep,
    TPigeonHoleFinding,
    TPigeonHoleStep,
    TRelevantArmArgs,
    TRelevantArmStep,
    TRelevantFact,
    TRelevantFactArg,
    TRelevantFactG,
    TRelevantFactHeadArg,
    TRelevantFactProbeStep,
    TRelevantFactsBatch,
    TRelevantFactsStep,
    TRelevantFoldArgs,
    TRelevantFoldPair,
    TRelevantFoldStep,
    TRelevantPathStage,
    TVacuousParamFinding,
    TVacuousParamStep,
};
