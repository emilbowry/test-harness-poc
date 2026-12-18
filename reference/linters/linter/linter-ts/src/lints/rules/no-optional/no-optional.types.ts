import type {
    INativeNode,
} from "../../../engine/native/native.interfaces.ts";
import type {
    TNativeNodeArg,
} from "../../../engine/native/native.types.ts";
import type { TNativeFinding } from "../dedupe/dedupe.types.ts";

type TMemberFinding<TNode extends INativeNode> = TNativeFinding<
    TNode,
    "optional member modifier on a product field",
    "make the field total; model absence as a named union case"
>;

type TMemberStep = <TNode extends INativeNode>(
    ...args: TNativeNodeArg<TNode>
) => TMemberFinding<TNode>;
export type { TMemberFinding, TMemberStep };
