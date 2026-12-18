import type {
    INativeNode,
} from "../../../engine/native/native.interfaces.ts";
import type {
    TNativeNodeArg,
} from "../../../engine/native/native.types.ts";
import type { TNativeFinding } from "../dedupe/dedupe.types.ts";

type TVoidFinding<TNode extends INativeNode> = TNativeFinding<
    TNode,
    "void in a type position erases the judgment",
    "author absence as TName | null through a named union"
>;

type TUndefinedFinding<TNode extends INativeNode> = TNativeFinding<
    TNode,
    "authored undefined travels as data with no witness",
    "author absence as TName | null through a named union"
>;

type TUndefinedStep = <TNode extends INativeNode>(
    ...args: TNativeNodeArg<TNode>
) => TUndefinedFinding<TNode>;
export type {
    TUndefinedFinding,
    TUndefinedStep,
    TVoidFinding,
};
