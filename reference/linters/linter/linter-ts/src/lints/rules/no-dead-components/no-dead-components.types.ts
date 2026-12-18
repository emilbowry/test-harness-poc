import type {
    INativeChecker,
    INativeNode,
} from "../../../engine/native/native.interfaces.ts";
import type {
    TSymbolNodeArgs,
} from "../types-in-type-files/types-in-type-files.types.ts";
import type {
    TFactFindingStep,
} from "../valid-mapped-pi/valid-mapped-pi.types.ts";

type TDeadComponentStep = TFactFindingStep<
    "domain component the body never reads",
    "drop the dead slot from the tuple and the call sites"
>;

type TRefsHeld<TChecker extends INativeChecker> = [
    Array<INativeNode>,
    TChecker,
];

type TCtxRefsStep = <TChecker extends INativeChecker>(
    ...args: TSymbolNodeArgs<TChecker>
) => TRefsHeld<TChecker>;
export type { TCtxRefsStep, TRefsHeld, TDeadComponentStep };
