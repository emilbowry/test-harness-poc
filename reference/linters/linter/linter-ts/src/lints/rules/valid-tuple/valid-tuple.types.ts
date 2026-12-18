import type {
    INativeNode,
} from "../../../engine/native/native.interfaces.ts";
import type {
    TNativeNodeArg,
} from "../../../engine/native/native.types.ts";
import type { TNativeFinding } from "../dedupe/dedupe.types.ts";

type TNamedMemberFinding<TNode extends INativeNode> = TNativeFinding<
    TNode,
    "label on a positional product component",
    "drop the label; named products are the mapped form"
>;

type TEmptyTupleFinding<TNode extends INativeNode> = TNativeFinding<
    TNode,
    "empty tuple is a product of nothing",
    "delete the empty product; a unit marker is a named atom"
>;

type TEmptyTupleStep = <TNode extends INativeNode>(
    ...args: TNativeNodeArg<TNode>
) => TEmptyTupleFinding<TNode>;
export type {
    TEmptyTupleFinding,
    TEmptyTupleStep,
    TNamedMemberFinding,
};
