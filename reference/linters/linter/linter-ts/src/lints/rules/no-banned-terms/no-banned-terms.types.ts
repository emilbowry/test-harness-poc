import type {
    INativeNode,
} from "../../../engine/native/native.interfaces.ts";
import type {
    TNativeNodeArg,
} from "../../../engine/native/native.types.ts";
import type { TNativeFinding } from "../dedupe/dedupe.types.ts";
import type {
    TMaybeParentBatch,
} from "../parametric-flow/parametric-flow.types.ts";
import type {
    ICallExpr,
    IElementAccess,
    IFunctionDecl,
    IPropAccess,
    IVarStatement,
} from "./no-banned-terms.interfaces.ts";

type TModifiedDecl = IFunctionDecl | IVarStatement;

type TModifiedProbeStep = (
    ...args: TNativeNodeArg<TModifiedDecl>
) => boolean;

type TModifiedCountStep = (
    ...args: TNativeNodeArg<TModifiedDecl>
) => number;

type TChainHost = ICallExpr | IElementAccess | IPropAccess;

type TChainTokenStep = <TNode extends TChainHost>(
    ...args: TNativeNodeArg<TNode>
) => TMaybeParentBatch<TNode>;

type TFunctionKeywordFinding<TNode extends INativeNode> = TNativeFinding<
    TNode,
    "function keyword definition",
    "declare a named const arrow typed by a function alias"
>;

type TNestedArrowFinding<TNode extends INativeNode> = TNativeFinding<
    TNode,
    "arrow defined inside another definition",
    "lift the definition to a module-level named binding"
>;

type TIifeFinding<TNode extends INativeNode> = TNativeFinding<
    TNode,
    "anonymous morphism applied in place",
    "name the morphism; apply it in its own statement"
>;

type TSwitchFinding<TNode extends INativeNode> = TNativeFinding<
    TNode,
    "switch statement is unreified branching",
    "eliminate through a dispatch record over a key domain"
>;

type TBannedNewFinding<TNode extends INativeNode> = TNativeFinding<
    TNode,
    "banned container constructor",
    "use a declared union table or an array built whole"
>;

type TBannedTypeRefFinding<TNode extends INativeNode> = TNativeFinding<
    TNode,
    "banned container or readonly type vocabulary",
    "use a mapped product or array; immutability is term law"
>;

type TReadonlyOperatorFinding<TNode extends INativeNode> = TNativeFinding<
    TNode,
    "readonly type modifier is withdrawn vocabulary",
    "drop the modifier; mutation forms are banned directly"
>;

type TGlobalContainerFinding<TNode extends INativeNode> = TNativeFinding<
    TNode,
    "builtin container reached through globalThis",
    "the banned form does not launder through qualification"
>;

type TBindAccessFinding<TNode extends INativeNode> = TNativeFinding<
    TNode,
    "bind access introduces a closure by other means",
    "stage the arrow; supply early arguments as a stage"
>;

type TTryFinding<TNode extends INativeNode> = TNativeFinding<
    TNode,
    "try statement; the throw kernel is deferred",
    "encode failure as a tagged union in the codomain"
>;

type TInlineTermExportFinding<TNode extends INativeNode> = TNativeFinding<
    TNode,
    "inline export carrying a term declaration",
    "declare unexported; export in the one grouped statement"
>;

type TDefaultExportFinding<TNode extends INativeNode> = TNativeFinding<
    TNode,
    "default export has no name to key on",
    "bind a named const; export the name in the group"
>;

type TConstAssertionFinding<TNode extends INativeNode> = TNativeFinding<
    TNode,
    "const assertion infers the type from the value",
    "state the literal type and bind the value against it"
>;

type TWideningAssertionFinding<TNode extends INativeNode> = TNativeFinding<
    TNode,
    "type assertion launders phantom structure",
    "delete the assertion; bind at the named annotation"
>;

type TOptionalChainFinding<TNode extends INativeNode> = TNativeFinding<
    TNode,
    "optional chain forks access on absence",
    "guard absence first; access is total on the present value"
>;

export type {
    TChainHost,
    TModifiedCountStep,
    TModifiedDecl,
    TModifiedProbeStep,
    TChainTokenStep,
    TFunctionKeywordFinding,
    TNestedArrowFinding,
    TIifeFinding,
    TSwitchFinding,
    TBannedNewFinding,
    TBannedTypeRefFinding,
    TReadonlyOperatorFinding,
    TGlobalContainerFinding,
    TBindAccessFinding,
    TTryFinding,
    TInlineTermExportFinding,
    TDefaultExportFinding,
    TConstAssertionFinding,
    TWideningAssertionFinding,
    TOptionalChainFinding,
};
