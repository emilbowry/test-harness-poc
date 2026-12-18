import type {
    INativeNode,
} from "../../../engine/native/native.interfaces.ts";
import type {
    TNativeNodeArg,
} from "../../../engine/native/native.types.ts";
import type { TNativeFinding } from "../dedupe/dedupe.types.ts";

type TUnknownFinding<TNode extends INativeNode> = TNativeFinding<
    TNode,
    "authored unknown outside the boundary file class",
    "write the claimed kind; unknown is boundary vocabulary"
>;

type TUnknownStep = <TNode extends INativeNode>(
    ...args: TNativeNodeArg<TNode>
) => TUnknownFinding<TNode>;
export type { TUnknownFinding, TUnknownStep };
