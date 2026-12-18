import type {
    INativeNode,
} from "../../../engine/native/native.interfaces.ts";
import type {
    TNativeNodeArg,
} from "../../../engine/native/native.types.ts";
import type { TNativeFinding } from "../dedupe/dedupe.types.ts";

type THiddenAxisFinding<TNode extends INativeNode> = TNativeFinding<
    TNode,
    "generic alias hides a wide template hole axis",
    "declare the axis; write width at the instantiation"
>;

type THiddenAxisStep = <TNode extends INativeNode>(
    ...args: TNativeNodeArg<TNode>
) => THiddenAxisFinding<TNode>;
export type { THiddenAxisFinding, THiddenAxisStep };
