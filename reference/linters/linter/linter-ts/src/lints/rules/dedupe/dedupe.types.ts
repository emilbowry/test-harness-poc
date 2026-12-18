import type {
    INativeChecker,
    INativeNode,
    INativeProgram,
    INativeProject,
    INativeSourceFile,
    INativeType,
} from "../../../engine/native/native.interfaces.ts";
import type {
    TNativeIsNodeStep,
    TNativeNodeArg,
} from "../../../engine/native/native.types.ts";
import type {
    TMaybeCounterpart,
    TProductionId,
} from "../../core/finding/finding.types.ts";
import type {
    TIsTextStep,
    TTextArg,
} from "../provenance-comments/provenance-comments.types.ts";
import type {
    IAliasDecl,
    ISourceMeta,
    ITemplateHeadToken,
    ITemplateSpanDecl,
    ITypeParamDecl,
    ITypeParamList,
    IWrapDecl,
} from "./dedupe.interfaces.ts";

type TMaybeNativeType = INativeType | null;

type TMaybeFile = INativeSourceFile | null;

type TMaybeMeta = ISourceMeta | null;

type TMaybeParamList = ITypeParamList | null;

type TFormDecl = IAliasDecl | IWrapDecl;

type TFormSite = [string, number, boolean];

type TSpanShape = [number, string];

type TTemplateShape = [Array<TSpanShape>, Array<string>, Array<string>];

type TMaybeTemplateShape = TTemplateShape | null;

type TLocalShape = [string, string, TFormSite];

type TAliasPreG<TAlias extends IAliasDecl> = [
    TAlias,
    TFormSite,
    string,
    boolean,
    TMaybeTemplateShape,
];

type TAliasPre = TAliasPreG<IAliasDecl>;

type TWrapPreG<TWrap extends IWrapDecl> = [
    TWrap,
    TFormSite,
    string,
    boolean,
    string,
    boolean,
];

type TWrapPre = TWrapPreG<IWrapDecl>;

type TAliasFactG<TAlias extends IAliasDecl> = [
    TAlias,
    TFormSite,
    string,
    boolean,
    TMaybeNativeType,
    TMaybeTemplateShape,
];

type TAliasFact = TAliasFactG<IAliasDecl>;

type TWrapFactG<TWrap extends IWrapDecl> = [
    TWrap,
    TFormSite,
    string,
    boolean,
    TMaybeNativeType,
    string,
    boolean,
];

type TWrapFact = TWrapFactG<IWrapDecl>;

type TTwinCand = [TFormSite, string, boolean, TMaybeNativeType];

type TWrapCand = [TFormSite, string];

type TDedupeFacts = [
    INativeChecker,
    Array<TAliasFact>,
    Array<TWrapFact>,
    Array<TTwinCand>,
    Array<TWrapCand>,
];

type TFetchedTypes = ReturnType<INativeChecker["getTypeAtLocation"]>;

type TNativeFinding<
    TNode extends INativeNode,
    TConstruct extends string,
    TRewrite extends string,
> = [TNode, TProductionId, TConstruct, TRewrite, TMaybeCounterpart];

type TNativeFindingList = Array<TNativeFinding<INativeNode, string, string>>;

type TNodeFindingStep<
    TConstruct extends string,
    TRewrite extends string,
> = <TNode extends INativeNode>(
    ...args: TNativeNodeArg<TNode>
) => TNativeFinding<TNode, TConstruct, TRewrite>;

type TWideNodeFinding = ReturnType<TNodeFindingStep<string, string>>;

type TDuplicateAliasFinding<TNode extends INativeNode> = TNativeFinding<
    TNode,
    "two aliases share one canonical form",
    "keep one name; rename every use to the survivor"
>;

type TDuplicateWrapFinding<TNode extends INativeNode> = TNativeFinding<
    TNode,
    "boundary wrap repeats a shape already named in the codebase",
    "reference the existing name; do not re-wrap the same external shape"
>;

type TFamilyInstanceFinding<TNode extends INativeNode> = TNativeFinding<
    TNode,
    "alias is the longhand expansion of a family instance",
    "reference the written family instantiation instead"
>;

type TDedupeBatch<TPath extends string> = [TNativeFindingList, TPath];

type TArmArgs<TPath extends string> = [TDedupeFacts, TPath];

type TMetaArg = [ISourceMeta];

type TMaybeMetaArg = [TMaybeMeta];

type TSiteArg = [TFormSite];

type TSitePairArg = [TFormSite, TFormSite];

type TLocalArg = [TLocalShape];

type TSpanShapeArg = [TSpanShape];

type TSpanListArg = [Array<TSpanShape>];

type TShapeArg = [TTemplateShape];

type TShapePairArg = [TTemplateShape, TTemplateShape];

type TMaybeShapeArg = [TMaybeTemplateShape];

type TMaybeNativeTypeArg = [TMaybeNativeType];

type TTypeOnlyArg = [INativeType];

type TCandArg = [TTwinCand];

type TAliasFactArg = [TAliasFact];

type TWrapFactArg = [TWrapFact];

type TWrapCandArg = [TWrapCand];

type TDeclPlainArg = [TFormDecl];

type TOrdinalArg = [Array<INativeNode>, INativeNode];

type TPeerListArg = [Array<TMaybeTemplateShape>];

type TPeerScanArg = [Array<TMaybeTemplateShape>, TTemplateShape];

type TTextListArg = [Array<string>];

type TWrapListArg = [Array<TWrapCand>];

type TProgramArg = [INativeProgram];

type TTwinSeedArg = [INativeChecker, TTwinCand];

type TScanSeedArg = [INativeChecker, Array<TTwinCand>];

type TFormalPairArgs = [INativeChecker, INativeType, INativeType];

type TFormalWithArgs = [INativeChecker, INativeType, TMaybeNativeType];

type TFormalMaybeArgs = [
    INativeChecker,
    TMaybeNativeType,
    TMaybeNativeType,
];

type TProjectOf<TProject extends INativeProject> = [TProject];

type TFileOf<TFile extends INativeSourceFile> = [TFile];

type TDeclOf<TDecl extends TFormDecl> = [TDecl];

type TAliasOf<TAlias extends IAliasDecl> = [TAlias];

type TWrapOf<TWrap extends IWrapDecl> = [TWrap];

type THeadOf<THead extends ITemplateHeadToken> = [THead];

type TAliasFactOf<TFact extends TAliasFact> = [TFact];

type TWrapFactOf<TFact extends TWrapFact> = [TFact];

type TFactsBatch<TProject extends INativeProject> = [TDedupeFacts, TProject];

type TMaybeGrownOf<TFile extends INativeSourceFile> = TFile | null;

type TFileGrowArgs<TFile extends INativeSourceFile> = [
    Array<TFile>,
    TMaybeGrownOf<TFile>,
];

type TFileFoldPair<TProgram extends INativeProgram> = [
    TProgram,
    Array<INativeSourceFile>,
];

type TFileFoldArgs<TProgram extends INativeProgram> = [
    TFileFoldPair<TProgram>,
    string,
];

type TDeclText<TDecl extends TFormDecl> = [string, TDecl];

type TDeclSite<TDecl extends TFormDecl> = [TFormSite, TDecl];

type TDeclParams<TDecl extends TFormDecl> = [Array<ITypeParamDecl>, TDecl];

type TDeclParamsHeld<TDecl extends TFormDecl> = [TMaybeParamList, TDecl];

type TParamFoldArgs<TDecl extends TFormDecl> = [
    TDeclText<TDecl>,
    ITypeParamDecl,
    number,
];

type TFlatPair<TLocals extends Array<TLocalShape>> = [string, TLocals];

type TFlatFoldArgs<TLocals extends Array<TLocalShape>> = [
    TFlatPair<TLocals>,
    TLocalShape,
];

type TRoundsArgs<TLocals extends Array<TLocalShape>> = [TLocals, number];

type TRoundsBatch<TLocals extends Array<TLocalShape>> = [
    Array<TLocalShape>,
    TLocals,
];

type TFlattenOf<TWrap extends IWrapDecl> = [TWrap, Array<TLocalShape>];

type TLocalBatch<TWrap extends IWrapDecl> = [TLocalShape, TWrap];

type TLocalBatchList = Array<TLocalBatch<IWrapDecl>>;

type TLocalDrainPair<TLocal extends TLocalShape> = [TLocal, IWrapDecl];

type TLocalDrainArg<TLocal extends TLocalShape> = [TLocalDrainPair<TLocal>];

type TLocalsBatch<TFile extends INativeSourceFile> = [
    Array<TLocalShape>,
    TFile,
];

type TBagBatch<TNode extends INativeNode> = [Array<INativeNode>, TNode];

type TShapeBatch<TAlias extends IAliasDecl> = [TMaybeTemplateShape, TAlias];

type TShapeBuilt<TAlias extends IAliasDecl> = [TTemplateShape, TAlias];

type TSpanFoldPair<TBag extends Array<INativeNode>> = [
    Array<TSpanShape>,
    TBag,
];

type TSpanFoldArgs<TBag extends Array<INativeNode>> = [
    TSpanFoldPair<TBag>,
    ITemplateSpanDecl,
];

type TTextBatch<TNode extends INativeNode> = [string, TNode];

type TTextDrainPair<TText extends string> = [TText, INativeNode];

type TTextDrainArg<TText extends string> = [TTextDrainPair<TText>];

type TAliasPreHeadArg<TAlias extends IAliasDecl> = [TAliasPreG<TAlias>];

type TWrapPreHeadArg<TWrap extends IWrapDecl> = [TWrapPreG<TWrap>];

type TAliasFactHeadArg<TAlias extends IAliasDecl> = [TAliasFactG<TAlias>];

type TWrapFactHeadArg<TWrap extends IWrapDecl> = [TWrapFactG<TWrap>];

type TAliasPresBatch<TFile extends INativeSourceFile> = [
    Array<TAliasPre>,
    TFile,
];

type TWrapPresBatch<TFile extends INativeSourceFile> = [
    Array<TWrapPre>,
    TFile,
];

type TAliasPresDrainPair<TList extends Array<TAliasPre>> = [
    TList,
    INativeSourceFile,
];

type TAliasPresDrainArg<TList extends Array<TAliasPre>> = [
    TAliasPresDrainPair<TList>,
];

type TWrapPresDrainPair<TList extends Array<TWrapPre>> = [
    TList,
    INativeSourceFile,
];

type TWrapPresDrainArg<TList extends Array<TWrapPre>> = [
    TWrapPresDrainPair<TList>,
];

type TWrapPreFoldPair<TLocal extends TLocalShape> = [
    Array<TWrapPre>,
    Array<TLocal>,
];

type TWrapPreFoldArgs<TLocal extends TLocalShape> = [
    TWrapPreFoldPair<TLocal>,
    IWrapDecl,
];

type TAliasZipAcc<TGot extends TFetchedTypes> = [
    Array<TAliasFact>,
    Array<TTwinCand>,
    TGot,
];

type TAliasZipArgs<TGot extends TFetchedTypes> = [
    TAliasZipAcc<TGot>,
    TAliasPre,
];

type TWrapZipAcc<TGot extends TFetchedTypes> = [
    Array<TWrapFact>,
    Array<TTwinCand>,
    TGot,
];

type TWrapZipArgs<TGot extends TFetchedTypes> = [TWrapZipAcc<TGot>, TWrapPre];

type TWrapCandBatch<TFact extends TWrapFact> = [TWrapCand, TFact];

type TWrapCandDrainPair<TCand extends TWrapCand> = [TCand, TWrapFact];

type TWrapCandDrainArg<TCand extends TWrapCand> = [TWrapCandDrainPair<TCand>];

type TShapeFactBatch<TFact extends TAliasFact> = [TMaybeTemplateShape, TFact];

type TShapeDrainPair<TShape extends TMaybeTemplateShape> = [
    TShape,
    TAliasFact,
];

type TShapeDrainArg<TShape extends TMaybeTemplateShape> = [
    TShapeDrainPair<TShape>,
];

type TMetaKeptStep = (...args: TMetaArg) => boolean;

type TMaybeMetaProbeStep = (...args: TMaybeMetaArg) => boolean;

type TSitePairStep = (...args: TSitePairArg) => boolean;

type TSiteProbeStep = (...args: TSiteArg) => boolean;

type TLocalProbeStep = (...args: TLocalArg) => boolean;

type TSpanShapeProbeStep = (...args: TSpanShapeArg) => boolean;

type TShapePairStep = (...args: TShapePairArg) => boolean;

type TMaybeShapeProbeStep = (...args: TMaybeShapeArg) => boolean;

type TMaybeTypeProbeStep = (...args: TMaybeNativeTypeArg) => boolean;

type TTypeProbeStep = (...args: TTypeOnlyArg) => boolean;

type TCandProbeStep = (...args: TCandArg) => boolean;

type TAliasFactProbeStep = (...args: TAliasFactArg) => boolean;

type TWrapFactProbeStep = (...args: TWrapFactArg) => boolean;

type TWrapCandProbeStep = (...args: TWrapCandArg) => boolean;

type TDeclBoolStep = (...args: TDeclPlainArg) => boolean;

type TOrdinalStep = (...args: TOrdinalArg) => number;

type TPeerScanStep = (...args: TPeerScanArg) => boolean;

type TOwnNameStage = (...args: TProgramArg) => TIsTextStep;

type TSiteSeedStage = (...args: TSiteArg) => TLocalProbeStep;

type TSpanSiblingStage = (
    ...args: TNativeNodeArg<INativeNode>
) => TNativeIsNodeStep;

type TSpanSeedStage = (...args: TSpanShapeArg) => TSpanShapeProbeStep;

type TSpanListStage = (...args: TSpanListArg) => TSpanShapeProbeStep;

type TTextListStage = (...args: TTextListArg) => TIsTextStep;

type TShapeSeedStage = (...args: TShapeArg) => TMaybeShapeProbeStep;

type TFamilyScanStage = (...args: TPeerListArg) => TAliasFactProbeStep;

type TFormalPairStep = (...args: TFormalPairArgs) => boolean;

type TFormalWithStep = (...args: TFormalWithArgs) => boolean;

type TFormalMaybeStep = (...args: TFormalMaybeArgs) => boolean;

type TFlagMaskStep = (...args: TTypeOnlyArg) => number;

type TTwinStage = (...args: TTwinSeedArg) => TCandProbeStep;

type TCandSeedStage = (...args: TCandArg) => TCandProbeStep;

type TTwinScanStage = (...args: TScanSeedArg) => TAliasFactProbeStep;

type TWrapSeedStage = (...args: TWrapFactArg) => TWrapCandProbeStep;

type TWrapScanStage = (...args: TWrapListArg) => TWrapFactProbeStep;

type TAliasPathStage = (...args: TTextArg) => TAliasFactProbeStep;

type TWrapPathStage = (...args: TTextArg) => TWrapFactProbeStep;

type TFactsStep = <TProject extends INativeProject>(
    ...args: TProjectOf<TProject>
) => TFactsBatch<TProject>;

type TArmStep = <TPath extends string>(
    ...args: TArmArgs<TPath>
) => TDedupeBatch<TPath>;

type TFileGrowStep = <TFile extends INativeSourceFile>(
    ...args: TFileGrowArgs<TFile>
) => Array<TFile>;

type TFileFoldStep = <TProgram extends INativeProgram>(
    ...args: TFileFoldArgs<TProgram>
) => TFileFoldPair<TProgram>;

type TAliasPresStep = <TFile extends INativeSourceFile>(
    ...args: TFileOf<TFile>
) => TAliasPresBatch<TFile>;

type TWrapPresStep = <TFile extends INativeSourceFile>(
    ...args: TFileOf<TFile>
) => TWrapPresBatch<TFile>;

type TAliasPresDrainStep = <TList extends Array<TAliasPre>>(
    ...args: TAliasPresDrainArg<TList>
) => TList;

type TWrapPresDrainStep = <TList extends Array<TWrapPre>>(
    ...args: TWrapPresDrainArg<TList>
) => TList;

type TLocalsStep = <TFile extends INativeSourceFile>(
    ...args: TFileOf<TFile>
) => TLocalsBatch<TFile>;

type TLocalBatchStep = <TWrap extends IWrapDecl>(
    ...args: TWrapOf<TWrap>
) => TLocalBatch<TWrap>;

type TLocalDrainStep = <TLocal extends TLocalShape>(
    ...args: TLocalDrainArg<TLocal>
) => TLocal;

type TNodeBagStep = <TNode extends INativeNode>(
    ...args: TNativeNodeArg<TNode>
) => TBagBatch<TNode>;

type TDeclTextStep = <TDecl extends TFormDecl>(
    ...args: TDeclOf<TDecl>
) => TDeclText<TDecl>;

type TTextEchoStep = <TDecl extends TFormDecl>(
    ...args: TDeclText<TDecl>
) => TDeclText<TDecl>;

type TFlatEchoStep = <TLocals extends Array<TLocalShape>>(
    ...args: TFlatPair<TLocals>
) => TFlatPair<TLocals>;

type TDeclSiteStep = <TDecl extends TFormDecl>(
    ...args: TDeclOf<TDecl>
) => TDeclSite<TDecl>;

type TDeclParamsStep = <TDecl extends TFormDecl>(
    ...args: TDeclOf<TDecl>
) => TDeclParams<TDecl>;

type TDeclHeldStep = <TDecl extends TFormDecl>(
    ...args: TDeclOf<TDecl>
) => TDeclParamsHeld<TDecl>;

type TParamFoldStep = <TDecl extends TFormDecl>(
    ...args: TParamFoldArgs<TDecl>
) => TDeclText<TDecl>;

type TFlatFoldStep = <TLocals extends Array<TLocalShape>>(
    ...args: TFlatFoldArgs<TLocals>
) => TFlatPair<TLocals>;

type TRoundsStep = <TLocals extends Array<TLocalShape>>(
    ...args: TRoundsArgs<TLocals>
) => TRoundsBatch<TLocals>;

type TFlattenStep = <TWrap extends IWrapDecl>(
    ...args: TFlattenOf<TWrap>
) => TDeclText<TWrap>;

type TWrapPreStep = <TWrap extends IWrapDecl>(
    ...args: TFlattenOf<TWrap>
) => TWrapPreG<TWrap>;

type TWrapPreFoldStep = <TLocal extends TLocalShape>(
    ...args: TWrapPreFoldArgs<TLocal>
) => TWrapPreFoldPair<TLocal>;

type TAliasPreStep = <TAlias extends IAliasDecl>(
    ...args: TAliasOf<TAlias>
) => TAliasPreG<TAlias>;

type TShapeStep = <TAlias extends IAliasDecl>(
    ...args: TAliasOf<TAlias>
) => TShapeBatch<TAlias>;

type TShapeBuildStep = <TAlias extends IAliasDecl>(
    ...args: TAliasOf<TAlias>
) => TShapeBuilt<TAlias>;

type TSpanFoldStep = <TBag extends Array<INativeNode>>(
    ...args: TSpanFoldArgs<TBag>
) => TSpanFoldPair<TBag>;

type THeadBatchStep = <THead extends ITemplateHeadToken>(
    ...args: THeadOf<THead>
) => TTextBatch<THead>;

type TTailBatchStep = <TNode extends INativeNode>(
    ...args: TNativeNodeArg<TNode>
) => TTextBatch<TNode>;

type TTextDrainStep = <TText extends string>(
    ...args: TTextDrainArg<TText>
) => TText;

type TAliasNodeDrainStep = <TAlias extends IAliasDecl>(
    ...args: TAliasPreHeadArg<TAlias>
) => TAlias;

type TWrapNodeDrainStep = <TWrap extends IWrapDecl>(
    ...args: TWrapPreHeadArg<TWrap>
) => TWrap;

type TAliasZipStep = <TGot extends TFetchedTypes>(
    ...args: TAliasZipArgs<TGot>
) => TAliasZipAcc<TGot>;

type TWrapZipStep = <TGot extends TFetchedTypes>(
    ...args: TWrapZipArgs<TGot>
) => TWrapZipAcc<TGot>;

type TWrapCandBatchStep = <TFact extends TWrapFact>(
    ...args: TWrapFactOf<TFact>
) => TWrapCandBatch<TFact>;

type TWrapCandDrainStep = <TCand extends TWrapCand>(
    ...args: TWrapCandDrainArg<TCand>
) => TCand;

type TShapeFactBatchStep = <TFact extends TAliasFact>(
    ...args: TAliasFactOf<TFact>
) => TShapeFactBatch<TFact>;

type TShapeDrainStep = <TShape extends TMaybeTemplateShape>(
    ...args: TShapeDrainArg<TShape>
) => TShape;

type TDuplicateAliasStep = <TAlias extends IAliasDecl>(
    ...args: TAliasFactHeadArg<TAlias>
) => TDuplicateAliasFinding<TAlias>;

type TDuplicateWrapStep = <TWrap extends IWrapDecl>(
    ...args: TWrapFactHeadArg<TWrap>
) => TDuplicateWrapFinding<TWrap>;

type TFamilyInstanceStep = <TAlias extends IAliasDecl>(
    ...args: TAliasFactHeadArg<TAlias>
) => TFamilyInstanceFinding<TAlias>;
export type {
    TAliasFact,
    TAliasFactArg,
    TAliasFactG,
    TAliasFactHeadArg,
    TAliasFactOf,
    TAliasFactProbeStep,
    TAliasNodeDrainStep,
    TAliasOf,
    TAliasPathStage,
    TAliasPre,
    TAliasPreG,
    TAliasPreHeadArg,
    TAliasPresBatch,
    TAliasPresDrainArg,
    TAliasPresDrainStep,
    TAliasPresStep,
    TAliasPreStep,
    TAliasZipAcc,
    TAliasZipArgs,
    TAliasZipStep,
    TArmArgs,
    TArmStep,
    TBagBatch,
    TCandArg,
    TCandProbeStep,
    TCandSeedStage,
    TDeclBoolStep,
    TDeclHeldStep,
    TDeclOf,
    TDeclParams,
    TDeclParamsHeld,
    TDeclParamsStep,
    TDeclPlainArg,
    TDeclSite,
    TDeclSiteStep,
    TDeclText,
    TDeclTextStep,
    TDedupeBatch,
    TDedupeFacts,
    TDuplicateAliasFinding,
    TDuplicateAliasStep,
    TDuplicateWrapFinding,
    TDuplicateWrapStep,
    TFactsBatch,
    TFactsStep,
    TFamilyInstanceFinding,
    TFamilyInstanceStep,
    TFamilyScanStage,
    TFetchedTypes,
    TFileFoldArgs,
    TFileFoldPair,
    TFileFoldStep,
    TFileGrowArgs,
    TFileGrowStep,
    TFileOf,
    TFlattenOf,
    TFlattenStep,
    TFlagMaskStep,
    TFlatEchoStep,
    TFlatFoldArgs,
    TFlatFoldStep,
    TFlatPair,
    TFormalMaybeArgs,
    TFormalMaybeStep,
    TFormalPairArgs,
    TFormalPairStep,
    TFormalWithArgs,
    TFormalWithStep,
    TFormDecl,
    TFormSite,
    THeadBatchStep,
    THeadOf,
    TLocalArg,
    TLocalBatch,
    TLocalBatchList,
    TLocalBatchStep,
    TLocalDrainArg,
    TLocalDrainStep,
    TLocalProbeStep,
    TLocalsBatch,
    TLocalShape,
    TLocalsStep,
    TMaybeFile,
    TMaybeGrownOf,
    TMaybeMeta,
    TMaybeMetaArg,
    TMaybeMetaProbeStep,
    TMaybeNativeType,
    TMaybeNativeTypeArg,
    TMaybeParamList,
    TMaybeShapeArg,
    TMaybeShapeProbeStep,
    TMaybeTemplateShape,
    TMaybeTypeProbeStep,
    TMetaArg,
    TMetaKeptStep,
    TNativeFinding,
    TNativeFindingList,
    TNodeFindingStep,
    TWideNodeFinding,
    TNodeBagStep,
    TOrdinalArg,
    TOrdinalStep,
    TOwnNameStage,
    TParamFoldArgs,
    TParamFoldStep,
    TPeerListArg,
    TPeerScanArg,
    TPeerScanStep,
    TProgramArg,
    TProjectOf,
    TRoundsArgs,
    TRoundsBatch,
    TRoundsStep,
    TScanSeedArg,
    TShapeArg,
    TShapeBatch,
    TShapeBuildStep,
    TShapeBuilt,
    TShapeDrainArg,
    TShapeDrainStep,
    TShapeFactBatch,
    TShapeFactBatchStep,
    TShapePairArg,
    TShapePairStep,
    TShapeSeedStage,
    TShapeStep,
    TSiteArg,
    TSitePairArg,
    TSitePairStep,
    TSiteProbeStep,
    TSiteSeedStage,
    TSpanFoldArgs,
    TSpanFoldPair,
    TSpanFoldStep,
    TSpanListArg,
    TSpanListStage,
    TSpanShape,
    TSpanShapeArg,
    TSpanShapeProbeStep,
    TSpanSeedStage,
    TSpanSiblingStage,
    TTailBatchStep,
    TTemplateShape,
    TTextBatch,
    TTextDrainArg,
    TTextDrainStep,
    TTextEchoStep,
    TTextListArg,
    TTextListStage,
    TTwinCand,
    TTwinScanStage,
    TTwinSeedArg,
    TTwinStage,
    TTypeOnlyArg,
    TTypeProbeStep,
    TWrapCand,
    TWrapCandArg,
    TWrapCandBatch,
    TWrapCandBatchStep,
    TWrapCandDrainArg,
    TWrapCandDrainStep,
    TWrapCandProbeStep,
    TWrapFact,
    TWrapFactArg,
    TWrapFactG,
    TWrapFactHeadArg,
    TWrapFactOf,
    TWrapFactProbeStep,
    TWrapListArg,
    TWrapNodeDrainStep,
    TWrapOf,
    TWrapPathStage,
    TWrapPre,
    TWrapPreFoldArgs,
    TWrapPreFoldPair,
    TWrapPreFoldStep,
    TWrapPreG,
    TWrapPreHeadArg,
    TWrapPresBatch,
    TWrapPresDrainArg,
    TWrapPresDrainStep,
    TWrapPreStep,
    TWrapPresStep,
    TWrapScanStage,
    TWrapSeedStage,
    TWrapZipAcc,
    TWrapZipArgs,
    TWrapZipStep,
};
