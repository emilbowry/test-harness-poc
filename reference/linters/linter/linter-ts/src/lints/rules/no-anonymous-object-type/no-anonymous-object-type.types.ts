import type {
    INativeNode,
} from "../../../engine/native/native.interfaces.ts";
import type {
    TNativeNodeArg,
} from "../../../engine/native/native.types.ts";
import type { TNativeFinding } from "../dedupe/dedupe.types.ts";

type TBrandFinding<TNode extends INativeNode> = TNativeFinding<
    TNode,
    "object literal intersected with a primitive denotes never",
    "replace the brand with an image or tagged tuple witness"
>;

type TAnonymousFinding<TNode extends INativeNode> = TNativeFinding<
    TNode,
    "anonymous object type names no shape",
    "name the shape: a mapped product, tuple, or tagged tuple"
>;

type TAnonymousStep = <TNode extends INativeNode>(
    ...args: TNativeNodeArg<TNode>
) => TAnonymousFinding<TNode>;
export type {
    TAnonymousFinding,
    TAnonymousStep,
    TBrandFinding,
};
