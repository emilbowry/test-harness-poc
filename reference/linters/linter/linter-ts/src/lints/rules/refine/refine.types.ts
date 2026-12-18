import type {
    INativeChecker,
    INativeNode,
    INativeProject,
} from "../../../engine/native/native.interfaces.ts";
import type {
    TNativeIsNodeStep,
} from "../../../engine/native/native.types.ts";
import type { ITypeParamDecl } from "../dedupe/dedupe.interfaces.ts";
import type {
    TDedupeBatch,
    TFormSite,
    TNativeFinding,
    TProjectOf,
} from "../dedupe/dedupe.types.ts";
import type {
    TTextArg,
} from "../provenance-comments/provenance-comments.types.ts";
import type { IRefEntry, IRefHandle } from "./refine.interfaces.ts";

type TMaybeNode = INativeNode | null;

type TMaybeNodeOf<TNode extends INativeNode> = TNode | null;

type TRefineFactG<TParam extends ITypeParamDecl> = [
    TParam,
    TFormSite,
    boolean,
    boolean,
];

type TRefineFact = TRefineFactG<ITypeParamDecl>;

type TUnrefinedFinding<TNode extends INativeNode> = TNativeFinding<
    TNode,
    "constraint is wider than every observed instantiation",
    "refine to the observed union or write one wide witness"
>;

type TRefineFactArg = [TRefineFact];

type TRefineFactHeadArg<TParam extends ITypeParamDecl> = [
    TRefineFactG<TParam>,
];

type TOrdinalPairArg = [Array<INativeNode>, number];

type TEntryOf<TEntry extends IRefEntry> = [TEntry];

type TEntriesSeedArgs<TName extends INativeNode> = [INativeChecker, TName];

type TEntriesBatch<TName extends INativeNode> = [Array<IRefEntry>, TName];

type TEntryRefsBatch<TEntry extends IRefEntry> = [Array<IRefHandle>, TEntry];

type TEntryRefsDrainPair<TList extends Array<IRefHandle>> = [
    TList,
    IRefEntry,
];

type TEntryRefsDrainArg<TList extends Array<IRefHandle>> = [
    TEntryRefsDrainPair<TList>,
];

type THandleFoldPair<TOwner extends INativeNode> = [
    TOwner,
    Array<INativeNode>,
];

type THandleFoldArgs<TOwner extends INativeNode> = [
    THandleFoldPair<TOwner>,
    IRefHandle,
];

type TNodeGrowArgs<TNode extends INativeNode> = [
    Array<TNode>,
    TMaybeNodeOf<TNode>,
];

type THeldEntriesArgs<TChecker extends INativeChecker> = [
    TChecker,
    TMaybeNode,
];

type THeldEntriesBatch<TChecker extends INativeChecker> = [
    Array<IRefEntry>,
    TChecker,
];

type TBagDrainPair<TList extends Array<INativeNode>> = [TList, INativeNode];

type TBagDrainArg<TList extends Array<INativeNode>> = [TBagDrainPair<TList>];

type TRefineFoldPair<TChecker extends INativeChecker> = [
    TChecker,
    Array<TRefineFact>,
];

type TRefineFoldArgs<TChecker extends INativeChecker> = [
    TRefineFoldPair<TChecker>,
    ITypeParamDecl,
];

type TRefineFactsBatch<TProject extends INativeProject> = [
    Array<TRefineFact>,
    TProject,
];

type TRefineArmArgs<TPath extends string> = [Array<TRefineFact>, TPath];

type TRefineFactProbeStep = (...args: TRefineFactArg) => boolean;

type TOrdinalMatchStage = (...args: TOrdinalPairArg) => TNativeIsNodeStep;

type TRefinePathStage = (...args: TTextArg) => TRefineFactProbeStep;

type TEntriesStep = <TName extends INativeNode>(
    ...args: TEntriesSeedArgs<TName>
) => TEntriesBatch<TName>;

type TEntryRefsStep = <TEntry extends IRefEntry>(
    ...args: TEntryOf<TEntry>
) => TEntryRefsBatch<TEntry>;

type TEntryRefsDrainStep = <TList extends Array<IRefHandle>>(
    ...args: TEntryRefsDrainArg<TList>
) => TList;

type TNodeGrowStep = <TNode extends INativeNode>(
    ...args: TNodeGrowArgs<TNode>
) => Array<TNode>;

type THeldEntriesStep = <TChecker extends INativeChecker>(
    ...args: THeldEntriesArgs<TChecker>
) => THeldEntriesBatch<TChecker>;

type TBagDrainStep = <TList extends Array<INativeNode>>(
    ...args: TBagDrainArg<TList>
) => TList;

type THandleFoldStep = <TOwner extends INativeNode>(
    ...args: THandleFoldArgs<TOwner>
) => THandleFoldPair<TOwner>;

type TRefineFoldStep = <TChecker extends INativeChecker>(
    ...args: TRefineFoldArgs<TChecker>
) => TRefineFoldPair<TChecker>;

type TRefineFactsStep = <TProject extends INativeProject>(
    ...args: TProjectOf<TProject>
) => TRefineFactsBatch<TProject>;

type TRefineArmStep = <TPath extends string>(
    ...args: TRefineArmArgs<TPath>
) => TDedupeBatch<TPath>;

type TUnrefinedStep = <TParam extends ITypeParamDecl>(
    ...args: TRefineFactHeadArg<TParam>
) => TUnrefinedFinding<TParam>;
export type {
    TBagDrainArg,
    TBagDrainPair,
    TBagDrainStep,
    TEntriesBatch,
    TEntriesSeedArgs,
    TEntriesStep,
    TEntryOf,
    TEntryRefsBatch,
    TEntryRefsDrainArg,
    TEntryRefsDrainPair,
    TEntryRefsDrainStep,
    TEntryRefsStep,
    THandleFoldArgs,
    THandleFoldPair,
    THandleFoldStep,
    THeldEntriesArgs,
    THeldEntriesBatch,
    THeldEntriesStep,
    TMaybeNode,
    TMaybeNodeOf,
    TNodeGrowArgs,
    TNodeGrowStep,
    TOrdinalMatchStage,
    TOrdinalPairArg,
    TRefineArmArgs,
    TRefineArmStep,
    TRefineFact,
    TRefineFactArg,
    TRefineFactG,
    TRefineFactHeadArg,
    TRefineFactProbeStep,
    TRefineFactsBatch,
    TRefineFactsStep,
    TRefineFoldArgs,
    TRefineFoldPair,
    TRefineFoldStep,
    TRefinePathStage,
    TUnrefinedFinding,
    TUnrefinedStep,
};
