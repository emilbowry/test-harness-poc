import type {
    INativeNode,
} from "../../../engine/native/native.interfaces.ts";
import type {
    INativeProject,
} from "../../../engine/native/native.interfaces.ts";
import type {
    TNativeFinding,
    TProjectOf,
} from "../dedupe/dedupe.types.ts";
import type {
    TDomainFactHeadArg,
} from "../valid-mapped-pi/valid-mapped-pi.types.ts";

type TArrowsBatch<TProject extends INativeProject> = [
    Array<INativeNode>,
    TProject,
];

type TArrowsStep = <TProject extends INativeProject>(
    ...args: TProjectOf<TProject>
) => TArrowsBatch<TProject>;

type TNonConstFinding<TNode extends INativeNode> = TNativeFinding<
    TNode,
    "let or var declaration is not a production",
    "declare const; mutable state lives in the one cell form"
>;

type TUnannotatedFinding<TNode extends INativeNode> = TNativeFinding<
    TNode,
    "binding without an explicit type annotation",
    "annotate every binding with a declared TName"
>;

type TWidenedLiteralFinding<TNode extends INativeNode> = TNativeFinding<
    TNode,
    "literal initialiser bound at a widened bare keyword",
    "bind at the literal type or a literal-carrying alias"
>;

type TKeywordAnnotFinding<TNode extends INativeNode> = TNativeFinding<
    TNode,
    "bare keyword annotation on a binding",
    "annotate with a declared TName carrying a witness"
>;

type TCompositeAnnotFinding<TNode extends INativeNode> = TNativeFinding<
    TNode,
    "inline composite annotation on a binding",
    "name the composite in the types file; annotate the name"
>;

type TLostStructureFinding<TNode extends INativeNode> = TNativeFinding<
    TNode,
    "arrow builds literal structure the codomain loses",
    "carry the construction in a witnessing codomain type"
>;

type TUnresolvableFinding<TNode extends INativeNode> = TNativeFinding<
    TNode,
    "binding annotation resolves to no return position",
    "point the annotation at a declared function alias"
>;

type TUnresolvableStep = <TNode extends INativeNode>(
    ...args: TDomainFactHeadArg<TNode>
) => TUnresolvableFinding<TNode>;
export type {
    TArrowsBatch,
    TArrowsStep,
    TCompositeAnnotFinding,
    TKeywordAnnotFinding,
    TLostStructureFinding,
    TNonConstFinding,
    TUnannotatedFinding,
    TUnresolvableFinding,
    TUnresolvableStep,
    TWidenedLiteralFinding,
};
