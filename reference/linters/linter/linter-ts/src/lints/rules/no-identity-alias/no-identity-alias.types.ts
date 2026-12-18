import type {
    INativeNode,
} from "../../../engine/native/native.interfaces.ts";
import type {
    TNativeNodeArg,
} from "../../../engine/native/native.types.ts";
import type { TNativeFinding } from "../dedupe/dedupe.types.ts";

type TIdentityRefFinding<TNode extends INativeNode> = TNativeFinding<
    TNode,
    "alias body is a bare reference: two names, one form",
    "use the referenced name; a distinction needs a witness"
>;

type TIdentityKeywordFinding<TNode extends INativeNode> = TNativeFinding<
    TNode,
    "alias body is a bare keyword with no witness",
    "use the keyword directly; a subtype needs an image witness"
>;

type TIdentityKeywordStep = <TNode extends INativeNode>(
    ...args: TNativeNodeArg<TNode>
) => TIdentityKeywordFinding<TNode>;
export type {
    TIdentityKeywordFinding,
    TIdentityKeywordStep,
    TIdentityRefFinding,
};
