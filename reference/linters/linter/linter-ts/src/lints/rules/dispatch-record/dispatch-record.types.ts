import type {
    INativeNode,
} from "../../../engine/native/native.interfaces.ts";
import type {
    TNativeNodeArg,
} from "../../../engine/native/native.types.ts";
import type { TNativeFinding } from "../dedupe/dedupe.types.ts";

type TUndeclaredKeyFinding<TNode extends INativeNode> = TNativeFinding<
    TNode,
    "dispatch key domain is not a declared named union",
    "declare the key domain as a named literal union alias"
>;

type TUndeclaredKeyStep = <TNode extends INativeNode>(
    ...args: TNativeNodeArg<TNode>
) => TUndeclaredKeyFinding<TNode>;
export type { TUndeclaredKeyFinding, TUndeclaredKeyStep };
