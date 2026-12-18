import type {
    INativeNode,
} from "../../../engine/native/native.interfaces.ts";
import type {
    TNativeNodeArg,
} from "../../../engine/native/native.types.ts";
import type { TNativeFinding } from "../dedupe/dedupe.types.ts";

type TExtractFinding<TNode extends INativeNode> = TNativeFinding<
    TNode,
    "composite directly inside a composite container",
    "extract the part as its own named alias and reference it"
>;

type TCodomainFinding<TNode extends INativeNode> = TNativeFinding<
    TNode,
    "composite codomain on a function type",
    "name the codomain; the arrow returns a declared TName"
>;

type TRemapFinding<TNode extends INativeNode> = TNativeFinding<
    TNode,
    "composite in the mapped as-remap position",
    "name the remap image as a generic alias over the key"
>;

type TPatternFinding<TNode extends INativeNode> = TNativeFinding<
    TNode,
    "composite extends pattern in a conditional",
    "match through a named former applied to infer variables"
>;

type TPatternStep = <TNode extends INativeNode>(
    ...args: TNativeNodeArg<TNode>
) => TPatternFinding<TNode>;
export type {
    TCodomainFinding,
    TExtractFinding,
    TPatternFinding,
    TPatternStep,
    TRemapFinding,
};
