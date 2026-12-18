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
    TPeeledTypeArgs,
} from "../parametric-flow/parametric-flow.types.ts";
import type {
    TTextArg,
} from "../provenance-comments/provenance-comments.types.ts";

type TOverloadFactG<TAlias extends IAliasDecl> = [TAlias, TFormSite];

type TOverloadFact = TOverloadFactG<IAliasDecl>;

type TOverloadFinding<TNode extends INativeNode> = TNativeFinding<
    TNode,
    "alias resolves to more than one call signature",
    "one signature; reify the cases as a dispatch record"
>;

type TOverloadFactArg = [TOverloadFact];

type TOverloadFactHeadArg<TAlias extends IAliasDecl> = [
    TOverloadFactG<TAlias>,
];

type TOverloadFoldPair<TChecker extends INativeChecker> = [
    TChecker,
    Array<TOverloadFact>,
];

type TOverloadFoldArgs<TChecker extends INativeChecker> = [
    TOverloadFoldPair<TChecker>,
    IAliasDecl,
];

type TOverloadFactsBatch<TProject extends INativeProject> = [
    Array<TOverloadFact>,
    TProject,
];

type TOverloadArmArgs<TPath extends string> = [Array<TOverloadFact>, TPath];

type TOverloadFactProbeStep = (...args: TOverloadFactArg) => boolean;

type TSigCountStep = (...args: TPeeledTypeArgs) => number;

type TKeptFactArgs<TFact extends TOverloadFact> = [TFact, number];

type TKeptFactStep = <TFact extends TOverloadFact>(
    ...args: TKeptFactArgs<TFact>
) => Array<TFact>;

type TOverloadPathStage = (...args: TTextArg) => TOverloadFactProbeStep;

type TOverloadFoldStep = <TChecker extends INativeChecker>(
    ...args: TOverloadFoldArgs<TChecker>
) => TOverloadFoldPair<TChecker>;

type TOverloadFactsStep = <TProject extends INativeProject>(
    ...args: TProjectOf<TProject>
) => TOverloadFactsBatch<TProject>;

type TOverloadArmStep = <TPath extends string>(
    ...args: TOverloadArmArgs<TPath>
) => TDedupeBatch<TPath>;

type TOverloadStep = <TAlias extends IAliasDecl>(
    ...args: TOverloadFactHeadArg<TAlias>
) => TOverloadFinding<TAlias>;
export type {
    TOverloadArmArgs,
    TOverloadArmStep,
    TOverloadFact,
    TOverloadFactArg,
    TOverloadFactG,
    TOverloadFactHeadArg,
    TOverloadFactProbeStep,
    TOverloadFactsBatch,
    TOverloadFactsStep,
    TOverloadFinding,
    TOverloadFoldArgs,
    TOverloadFoldPair,
    TOverloadFoldStep,
    TOverloadPathStage,
    TOverloadStep,
    TKeptFactArgs,
    TKeptFactStep,
    TSigCountStep,
};
