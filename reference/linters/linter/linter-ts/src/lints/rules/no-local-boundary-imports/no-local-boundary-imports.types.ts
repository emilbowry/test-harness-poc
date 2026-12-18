import type {
    INativeNode,
} from "../../../engine/native/native.interfaces.ts";
import type {
    TNativeNodeArg,
} from "../../../engine/native/native.types.ts";
import type { TNativeFinding } from "../dedupe/dedupe.types.ts";

type TLocalImportFinding<TNode extends INativeNode> = TNativeFinding<
    TNode,
    "non-external import in the boundary file",
    "the boundary holds external imports only"
>;

type TLocalImportStep = <TNode extends INativeNode>(
    ...args: TNativeNodeArg<TNode>
) => TLocalImportFinding<TNode>;
export type { TLocalImportFinding, TLocalImportStep };
