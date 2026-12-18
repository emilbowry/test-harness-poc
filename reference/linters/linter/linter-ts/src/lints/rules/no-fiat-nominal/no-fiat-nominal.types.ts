import type {
    INativeNode,
} from "../../../engine/native/native.interfaces.ts";
import type {
    TNativeNodeArg,
} from "../../../engine/native/native.types.ts";
import type { TNativeFinding } from "../dedupe/dedupe.types.ts";

type TInteriorInterfaceFinding<TNode extends INativeNode> = TNativeFinding<
    TNode,
    "interface outside the boundary file class",
    "model interior data as witnessed aliases in the types file"
>;

type TEnumFinding<TNode extends INativeNode> = TNativeFinding<
    TNode,
    "enum mints labels with no structural witness",
    "declare a named literal union in the types file instead"
>;

type TClassFinding<TNode extends INativeNode> = TNativeFinding<
    TNode,
    "class mints nominal identity by declaration",
    "decompose into a named product type plus named arrows"
>;

type TModuleDeclFinding<TNode extends INativeNode> = TNativeFinding<
    TNode,
    "namespace or module declaration is a fiat scope device",
    "replace the scope with witnessed structure in the types file"
>;

type TModuleDeclStep = <TNode extends INativeNode>(
    ...args: TNativeNodeArg<TNode>
) => TModuleDeclFinding<TNode>;
export type {
    TClassFinding,
    TEnumFinding,
    TInteriorInterfaceFinding,
    TModuleDeclFinding,
    TModuleDeclStep,
};
