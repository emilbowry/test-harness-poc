import type {
    INativeChecker,
    INativeNode,
    INativeType,
} from "../../../engine/native/native.interfaces.ts";
import type {
    TPeeledMaybeArgs,
    TSigProbeStep,
} from "../../rules/parametric-flow/parametric-flow.types.ts";

type TCtxPairSigStage = (...args: TPeeledMaybeArgs) => TSigProbeStep;

type TCtxNodeArgs = [INativeChecker, INativeNode];

type TIndexProbeStage = (...args: TTextArg) => TNativeIsNodeStep;

type TCtxNodeTypeArgs = [INativeChecker, INativeNode, INativeType];

type TCtxNodeTypeStep = (...args: TCtxNodeTypeArgs) => boolean;
import type {
    TNativeIsNodeStep,
} from "../../../engine/native/native.types.ts";
import type {
    TTextArg,
} from "../../rules/provenance-comments/provenance-comments.types.ts";
export type {
    TCtxNodeArgs,
    TIndexProbeStage,
    TCtxNodeTypeArgs,
    TCtxNodeTypeStep,
    TCtxPairSigStage,
};
