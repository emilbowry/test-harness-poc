import type {
    INativeNode,
} from "../../../engine/native/native.interfaces.ts";
import type {
    TNativeIsNodeStep,
    TNativeNodeArg,
} from "../../../engine/native/native.types.ts";
import type {
    INativeChecker,
} from "../../../engine/native/native.interfaces.ts";
import type {
    TSymbolNodeArgs,
} from "../types-in-type-files/types-in-type-files.types.ts";
import type { TNativeFinding } from "../dedupe/dedupe.types.ts";
import type {
    TDomainFactHeadArg,
} from "../valid-mapped-pi/valid-mapped-pi.types.ts";

type TEmptyParamsFinding<TNode extends INativeNode> = TNativeFinding<
    TNode,
    "arrow with an empty parameter list",
    "a constant is bound directly; a stage carries a rest"
>;

type TMultiParamsFinding<TNode extends INativeNode> = TNativeFinding<
    TNode,
    "multiple named parameters on an arrow",
    "take one rest parameter over the declared tuple"
>;

type TNamedArrowParamFinding<TNode extends INativeNode> = TNativeFinding<
    TNode,
    "named parameter is an anonymous one-slot product",
    "take one bare rest parameter; project positionally"
>;

type TDestructuredRestFinding<TNode extends INativeNode> = TNativeFinding<
    TNode,
    "destructuring pattern in rest position",
    "bind the rest tuple whole; project in the body"
>;

type TRedundantAnnotFinding<TNode extends INativeNode> = TNativeFinding<
    TNode,
    "rest re-annotation under a contextual type",
    "state the domain once, in the function alias"
>;

type TResidueRestFinding<TNode extends INativeNode> = TNativeFinding<
    TNode,
    "bare rest parameter with no contextual type",
    "annotate the rest with the named tuple domain here"
>;

type TSaturatedCallFinding<TNode extends INativeNode> = TNativeFinding<
    TNode,
    "every stage of a staged call supplied at one site",
    "merge same-time stages into one tuple stage"
>;

type TGratuitousFinding<TNode extends INativeNode> = TNativeFinding<
    TNode,
    "staged definition whose inner arrow never escapes",
    "collapse the stage; staging needs a later supply time"
>;

type TGratuitousStep = <TNode extends INativeNode>(
    ...args: TNativeNodeArg<TNode>
) => TGratuitousFinding<TNode>;

type TStagedCtxStage = (
    ...args: TSymbolNodeArgs<INativeChecker>
) => TNativeIsNodeStep;

type TGratuitousFactStep = <TNode extends INativeNode>(
    ...args: TDomainFactHeadArg<TNode>
) => TGratuitousFinding<TNode>;
export type {
    TGratuitousFactStep,
    TStagedCtxStage,
    TGratuitousFinding,
    TGratuitousStep,
    TDestructuredRestFinding,
    TEmptyParamsFinding,
    TMultiParamsFinding,
    TNamedArrowParamFinding,
    TRedundantAnnotFinding,
    TResidueRestFinding,
    TSaturatedCallFinding,
};
