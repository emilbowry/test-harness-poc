import type {
    INativeApi,
    INativeChecker,
    INativeNode,
    INativeProject,
    INativeSnapshot,
    INativeSnapshotParams,
    INativeType,
} from "./native.interfaces.ts";

type TNativeNodeArg<TNode extends INativeNode> = [TNode];

type TNativeListArg<TNode extends INativeNode> = [Array<TNode>];

type TOpenArgs<TParams extends INativeSnapshotParams> = [TParams];

type TMaybeProject = INativeProject | null;

type TSessionParts<TParams extends INativeSnapshotParams> = [
    INativeApi,
    INativeSnapshot,
    TMaybeProject,
    TParams,
];

type TOpenStep = <TParams extends INativeSnapshotParams>(
    ...params: TOpenArgs<TParams>
) => TSessionParts<TParams>;

type TNativeIsNodeStep = (...node: TNativeNodeArg<INativeNode>) => boolean;

type TNativeNodeNumStep = (...node: TNativeNodeArg<INativeNode>) => number;

type TNativeWalkStage = (
    ...cell: TNativeListArg<INativeNode>
) => TNativeIsNodeStep;

type TNativeKindArg<TKind extends INativeNode["kind"]> = [TKind];

type TNativeKindStage = (
    ...kind: TNativeKindArg<INativeNode["kind"]>
) => TNativeIsNodeStep;

type TCheckerArg = [INativeChecker];

type TTypePairArg = [INativeType, INativeType];

type TTypePairStep = (...pair: TTypePairArg) => boolean;

type TTypeMatchStage = (...checker: TCheckerArg) => TTypePairStep;

type TTypedNode = [INativeNode, INativeType];

type TTypedNodeList = Array<TTypedNode>;

type TGroupList = Array<TTypedNodeList>;

type TGroupFoldArgs<TTyped extends TTypedNode> = [
    INativeChecker,
    Array<TTyped>,
    Array<Array<TTyped>>,
];

type TGroupFoldStep = <TTyped extends TTypedNode>(
    ...args: TGroupFoldArgs<TTyped>
) => Array<Array<TTyped>>;

type TTypedListArg = [TTypedNodeList];

type TTypedListProbeStep = (...group: TTypedListArg) => boolean;

type TGroupSeed = [INativeChecker, TTypedNode];

type TGroupProbeStage = (...seed: TGroupSeed) => TTypedListProbeStep;

type TGroupPlaceArgs<TTyped extends TTypedNode> = [
    Array<Array<TTyped>>,
    number,
    TTyped,
];

type TGroupPlaceStep = <TTyped extends TTypedNode>(
    ...args: TGroupPlaceArgs<TTyped>
) => Array<Array<TTyped>>;

type TGroupIndex = TGroupPlaceArgs<TTypedNode>[1];

type TMaybeTypedOf<TTyped extends TTypedNode> = TTyped | null;

type TMaybeGroupOf<TTyped extends TTypedNode> = Array<TTyped> | null;

type TBucketGrowArgs<TTyped extends TTypedNode> = [
    TMaybeGroupOf<TTyped>,
    TTyped,
];

type TBucketGrowStep = <TTyped extends TTypedNode>(
    ...args: TBucketGrowArgs<TTyped>
) => Array<TTyped>;

type TTypedListOf<TTyped extends TTypedNode> = [Array<TTyped>];

type THeadStep = <TTyped extends TTypedNode>(
    ...list: TTypedListOf<TTyped>
) => TMaybeTypedOf<TTyped>;

type TGroupSeededArgs<TTyped extends TTypedNode> = [
    INativeChecker,
    TTyped,
    Array<TTyped>,
    Array<Array<TTyped>>,
];

type TGroupSeededStep = <TTyped extends TTypedNode>(
    ...args: TGroupSeededArgs<TTyped>
) => Array<Array<TTyped>>;
export type {
    TBucketGrowArgs,
    TBucketGrowStep,
    TCheckerArg,
    TGroupFoldArgs,
    TGroupFoldStep,
    TGroupIndex,
    TGroupList,
    TGroupPlaceArgs,
    TGroupPlaceStep,
    TGroupProbeStage,
    TGroupSeed,
    TGroupSeededArgs,
    TGroupSeededStep,
    THeadStep,
    TMaybeGroupOf,
    TMaybeProject,
    TMaybeTypedOf,
    TNativeIsNodeStep,
    TNativeKindArg,
    TNativeKindStage,
    TNativeListArg,
    TNativeNodeArg,
    TNativeNodeNumStep,
    TNativeWalkStage,
    TOpenArgs,
    TOpenStep,
    TSessionParts,
    TTypedListArg,
    TTypedListOf,
    TTypedListProbeStep,
    TTypedNode,
    TTypedNodeList,
    TTypeMatchStage,
    TTypePairArg,
    TTypePairStep,
};
