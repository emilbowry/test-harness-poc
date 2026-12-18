import type {
    INativeChecker,
    INativeNode,
    INativeSymbol,
    INativeType,
} from "../../../engine/native/native.interfaces.ts";
import type {
    TFetchedTypes,
    TMaybeNativeType,
    TNativeFinding,
    TTypeProbeStep,
} from "../dedupe/dedupe.types.ts";
import type {
    TMaybeSymbol,
} from "../types-in-type-files/types-in-type-files.types.ts";
import type {
    TDomainFactHeadArg,
} from "../valid-mapped-pi/valid-mapped-pi.types.ts";
import type {
    TMaybeTypeOf,
} from "../../shared/type-bound.types.ts";

type TUnanchoredFinding<TNode extends INativeNode> = TNativeFinding<
    TNode,
    "boundary interface does not wrap an external type",
    "extend an imported external type; wrap or narrow, never mint"
>;

type TMintedFinding<TNode extends INativeNode> = TNativeFinding<
    TNode,
    "boundary interface adds a member absent from the external type",
    "remove it or move the shape to an interior type; wrap or narrow only"
>;

type TNamedMemberArgs = [INativeChecker, string];

type TMemberStage = (...args: TNamedMemberArgs) => TTypeProbeStep;

type TFetchedHeadBatch<TList extends TFetchedTypes> = [
    TMaybeNativeType,
    TList,
];

type TFetchedHoldHeadStep = <TList extends TFetchedTypes>(
    ...args: TFetchedListOf<TList>
) => TFetchedHeadBatch<TList>;

type TFetchedListOf<TList extends TFetchedTypes> = [TList];

type TBasesCarryArgs = [INativeChecker, INativeSymbol, Array<INativeType>];

type TBasesCarryStep = (...args: TBasesCarryArgs) => boolean;

type TInheritedArgs = [INativeChecker, TMaybeSymbol, Array<INativeType>];

type TInheritedStep = (...args: TInheritedArgs) => boolean;

type TMaybeBasesBatch<TMaybe extends TMaybeNativeType> = [
    Array<INativeType>,
    Array<TMaybe>,
];

type TMaybeBasesStep = <TMaybe extends TMaybeNativeType>(
    ...args: TMaybeTypeOf<TMaybe>
) => TMaybeBasesBatch<TMaybe>;

type TMintedFactStep = <TNode extends INativeNode>(
    ...args: TDomainFactHeadArg<TNode>
) => TMintedFinding<TNode>;
export type {
    TMaybeBasesBatch,
    TMaybeBasesStep,
    TMaybeTypeOf,
    TBasesCarryArgs,
    TFetchedHeadBatch,
    TFetchedHoldHeadStep,
    TFetchedListOf,
    TBasesCarryStep,
    TInheritedArgs,
    TInheritedStep,
    TMemberStage,
    TMintedFinding,
    TMintedFactStep,
    TNamedMemberArgs,
    TUnanchoredFinding,
};
