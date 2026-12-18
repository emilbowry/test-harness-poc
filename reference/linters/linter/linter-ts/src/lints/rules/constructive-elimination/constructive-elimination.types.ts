import type {
    INativeNode,
} from "../../../engine/native/native.interfaces.ts";
import type {
    TNativeNodeArg,
} from "../../../engine/native/native.types.ts";
import type { TNativeFinding } from "../dedupe/dedupe.types.ts";

type TArrayHead = "Array";

type TReadonlyHead = "ReadonlyArray";

type TForeignSplitFinding<TNode extends INativeNode> = TNativeFinding<
    TNode,
    "case split against a foreign named type assumes LEM",
    "split on the own constraint, infer, or pair the query"
>;

type TShapeSplitFinding<TNode extends INativeNode> = TNativeFinding<
    TNode,
    "extends pattern is not a sanctioned constructive form",
    "use own-constraint, infer patterns, or a swapped pair"
>;

type TAmbientBranchFinding<TNode extends INativeNode> = TNativeFinding<
    TNode,
    "ambient keyword in a conditional branch",
    "build branches from the checked input or never"
>;

type TLiteralBranchFinding<TNode extends INativeNode> = TNativeFinding<
    TNode,
    "literal constant in a conditional branch",
    "a labelled per-case output is a mapped product by key"
>;

type TTemplateBranchFinding<TNode extends INativeNode> = TNativeFinding<
    TNode,
    "constant template in a conditional branch",
    "interpolate checked structure or map the cases by key"
>;

type TForeignBranchFinding<TNode extends INativeNode> = TNativeFinding<
    TNode,
    "foreign named alias in a conditional branch",
    "lift the alias to a constrained type parameter"
>;

type TQueryBranchFinding<TNode extends INativeNode> = TNativeFinding<
    TNode,
    "term or import reference in a conditional branch",
    "lift the referent to a constrained type parameter"
>;

type TQueryBranchStep = <TNode extends INativeNode>(
    ...args: TNativeNodeArg<TNode>
) => TQueryBranchFinding<TNode>;
export type {
    TArrayHead,
    TReadonlyHead,
    TAmbientBranchFinding,
    TForeignBranchFinding,
    TForeignSplitFinding,
    TLiteralBranchFinding,
    TQueryBranchFinding,
    TQueryBranchStep,
    TShapeSplitFinding,
    TTemplateBranchFinding,
};
