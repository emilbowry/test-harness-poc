import type {
    INativeChecker,
    INativeNode,
    INativeType,
} from "../../../engine/native/native.interfaces.ts";
import type {
    TCheckerArg,
    TNativeIsNodeStep,
} from "../../../engine/native/native.types.ts";
import type {
    TNativeFinding,
    TTypeProbeStep,
} from "../dedupe/dedupe.types.ts";
import type {
    TDomainFactHeadArg,
} from "../valid-mapped-pi/valid-mapped-pi.types.ts";
import type {
    TMaybeTypeOf,
} from "../../shared/type-bound.types.ts";
import type { TMaybeNode } from "../refine/refine.types.ts";
import type {
    THandleProbeStep,
    TMaybeSymbol,
    TMaybeSymbolOf as TPresentSymbolsArg,
} from "../types-in-type-files/types-in-type-files.types.ts";
import type { IRefHandle } from "../refine/refine.interfaces.ts";

type TStylePlacementFinding<TNode extends INativeNode> = TNativeFinding<
    TNode,
    "CSS properties term outside the style stratum",
    "move it to the sibling styles file; pass closure values as args"
>;

type TCssTypeStage = (...args: TCheckerArg) => TTypeProbeStep;

type TTypeSymbolBatch<TType extends INativeType> = [TMaybeSymbol, TType];

type TTypeSymbolStep = <TType extends INativeType>(
    ...args: TMaybeTypeOf<TType>
) => TTypeSymbolBatch<TType>;

type TSymbolDeclsBatch<TMaybe extends TMaybeSymbol> = [
    Array<IRefHandle>,
    TMaybe,
];

type TSymbolDeclsStep = <TMaybe extends TMaybeSymbol>(
    ...args: TPresentSymbolsArg<TMaybe>
) => TSymbolDeclsBatch<TMaybe>;

type TCssNodeStage = (...args: TCheckerArg) => TNativeIsNodeStep;

type TCssHandleStage = (...args: TCheckerArg) => THandleProbeStep;

type TCssMaybeNodeArgs = [INativeChecker, TMaybeNode];

type TCssMaybeNodeStep = (...args: TCssMaybeNodeArgs) => boolean;

type TStylePlacementStep = <TNode extends INativeNode>(
    ...args: TDomainFactHeadArg<TNode>
) => TStylePlacementFinding<TNode>;
export type {
    TCssHandleStage,
    TCssNodeStage,
    TSymbolDeclsBatch,
    TSymbolDeclsStep,
    TTypeSymbolBatch,
    TTypeSymbolStep,
    TCssMaybeNodeArgs,
    TCssMaybeNodeStep,
    TCssTypeStage,
    TStylePlacementFinding,
    TStylePlacementStep,
};
