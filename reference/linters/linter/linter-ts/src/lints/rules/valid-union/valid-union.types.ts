import type {
    INativeChecker,
    INativeNode,
    INativeType,
} from "../../../engine/native/native.interfaces.ts";
import type {
    TFetchedTypes,
    TMaybeNativeType,
    TMaybeTypeProbeStep,
    TNativeFinding,
    TTypeProbeStep,
} from "../dedupe/dedupe.types.ts";
import type {
    TMaybeTypeOf,
} from "../../shared/type-bound.types.ts";
import type {
    TPeeledMaybeArgs,
} from "../parametric-flow/parametric-flow.types.ts";
import type {
    TDomainFactHeadArg,
    TFetchedItem,
} from "../valid-mapped-pi/valid-mapped-pi.types.ts";

type TUnderfilledFinding<TNode extends INativeNode> = TNativeFinding<
    TNode,
    "union with fewer than two constituents",
    "a one-constituent union is its constituent; drop the union"
>;

type TUndefinedArmFinding<TNode extends INativeNode> = TNativeFinding<
    TNode,
    "undefined as a union constituent",
    "rewrite undefined to null; null is the sole authored absence"
>;

type TVoidArmFinding<TNode extends INativeNode> = TNativeFinding<
    TNode,
    "void as a union constituent",
    "drop the constituent; absence in a union is the null case"
>;

type TDuplicateFinding<TNode extends INativeNode> = TNativeFinding<
    TNode,
    "duplicate union constituent",
    "remove the repeat; constituents are pairwise distinct"
>;

type TSubsumedFinding<TNode extends INativeNode> = TNativeFinding<
    TNode,
    "literal constituent already carried by a sibling alias",
    "drop the literal; the referenced alias already carries it"
>;

type TCoveredArgs = [INativeChecker, TMaybeNativeType, TFetchedTypes];

type TCoveredStep = (...args: TCoveredArgs) => boolean;

type TCoverStageArgs = [INativeChecker, TFetchedTypes];

type TCoverStage = (...args: TCoverStageArgs) => TMaybeTypeProbeStep;

type TCoverPairStage = (
    ...args: TPeeledMaybeArgs
) => TTypeProbeStep;

type TPresentTypeBatch<TMaybe extends TMaybeNativeType> = [
    Array<INativeType>,
    TMaybe,
];

type TPresentTypeStep = <TMaybe extends TMaybeNativeType>(
    ...args: TMaybeTypeOf<TMaybe>
) => TPresentTypeBatch<TMaybe>;


type TFetchedHoldStep = <TItem extends TFetchedItem>(
    ...args: TFetchedHoldArg<TItem>
) => TFetchedHoldBatch<TItem>;

type TFetchedHoldArg<TItem extends TFetchedItem> = [TItem];

type TFetchedHoldBatch<TItem extends TFetchedItem> = [
    TMaybeNativeType,
    TItem,
];

type TTypeHoldPair<TMaybe extends TMaybeNativeType> = [
    TMaybe,
    TFetchedItem,
];

type TTypeHoldDrainArg<TMaybe extends TMaybeNativeType> = [
    TTypeHoldPair<TMaybe>,
];

type TTypeHoldDrainStep = <TMaybe extends TMaybeNativeType>(
    ...args: TTypeHoldDrainArg<TMaybe>
) => TMaybe;

type TTypeDrainPair<TList extends Array<INativeType>> = [
    TList,
    TMaybeNativeType,
];

type TTypeDrainArg<TList extends Array<INativeType>> = [
    TTypeDrainPair<TList>,
];

type TTypeDrainStep = <TList extends Array<INativeType>>(
    ...args: TTypeDrainArg<TList>
) => TList;

type TSubsumedStep = <TNode extends INativeNode>(
    ...args: TDomainFactHeadArg<TNode>
) => TSubsumedFinding<TNode>;
export type {
    TCoveredArgs,
    TFetchedHoldArg,
    TFetchedHoldBatch,
    TFetchedHoldStep,
    TCoveredStep,
    TCoverPairStage,
    TCoverStage,
    TCoverStageArgs,
    TDuplicateFinding,
    TSubsumedFinding,
    TPresentTypeBatch,
    TPresentTypeStep,
    TSubsumedStep,
    TTypeDrainArg,
    TTypeHoldDrainArg,
    TTypeHoldPair,
    TTypeHoldDrainStep,
    TTypeDrainPair,
    TTypeDrainStep,
    TUnderfilledFinding,
    TUndefinedArmFinding,
    TVoidArmFinding,
};
