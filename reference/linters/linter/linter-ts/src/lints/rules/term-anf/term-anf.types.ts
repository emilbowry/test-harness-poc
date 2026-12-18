import type {
    INativeNode,
} from "../../../engine/native/native.interfaces.ts";
import type { TNativeFinding } from "../dedupe/dedupe.types.ts";
import type {
    TListOf,
} from "../valid-mapped-pi/valid-mapped-pi.types.ts";

type TNestedCallFinding<TNode extends INativeNode> = TNativeFinding<
    TNode,
    "nested call in argument position",
    "name the operand first; pass the identifier"
>;

type TBinaryArgFinding<TNode extends INativeNode> = TNativeFinding<
    TNode,
    "binary expression in argument position",
    "name the composite operand before passing it"
>;

type TDecisionArgFinding<TNode extends INativeNode> = TNativeFinding<
    TNode,
    "decision expression in argument position",
    "bind the decided value; pass the identifier"
>;

type TNestedBinaryFinding<TNode extends INativeNode> = TNativeFinding<
    TNode,
    "binary expression nested inside a binary",
    "name the inner operand as its own binding"
>;

type TNoConclusionFinding<TNode extends INativeNode> = TNativeFinding<
    TNode,
    "block body that never concludes",
    "a body concludes exactly once with a final return"
>;

type TEarlyReturnFinding<TNode extends INativeNode> = TNativeFinding<
    TNode,
    "early return is a second conclusion",
    "one conclusion; reify the branch as one decision"
>;

type TCollapsibleFinding<TNode extends INativeNode> = TNativeFinding<
    TNode,
    "block wrapping a single return",
    "collapse to the expression body form"
>;

type TMergeShapeFinding<TNode extends INativeNode> = TNativeFinding<
    TNode,
    "nullish merge of two same-operand applications",
    "name the decision; merge joins absent values only"
>;

type TNodeTextsBatch<TList extends Array<INativeNode>> = [
    Array<string>,
    TList,
];

type TNodeTextsStep = <TList extends Array<INativeNode>>(
    ...args: TListOf<TList>
) => TNodeTextsBatch<TList>;
export type {
    TNodeTextsBatch,
    TNodeTextsStep,
    TBinaryArgFinding,
    TCollapsibleFinding,
    TDecisionArgFinding,
    TEarlyReturnFinding,
    TMergeShapeFinding,
    TNestedBinaryFinding,
    TNestedCallFinding,
    TNoConclusionFinding,
};
