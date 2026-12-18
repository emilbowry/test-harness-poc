import type {
    INativeNode,
} from "../../../engine/native/native.interfaces.ts";
import type {
    TNativeNodeArg,
} from "../../../engine/native/native.types.ts";
import type { ITypeParamDecl } from "../dedupe/dedupe.interfaces.ts";
import type { TNativeFinding } from "../dedupe/dedupe.types.ts";

type TUnboundedParamFinding<TNode extends INativeNode> = TNativeFinding<
    TNode,
    "type parameter without an extends bound",
    "write the domain the parameter ranges over as its bound"
>;

type TDefaultedParamFinding<TNode extends INativeNode> = TNativeFinding<
    TNode,
    "type parameter declares a default value",
    "delete the default; write the argument at each use site"
>;

type TUnboundedParamStep = <TParam extends ITypeParamDecl>(
    ...args: TNativeNodeArg<TParam>
) => TUnboundedParamFinding<TParam>;

type TDefaultedParamStep = <TParam extends ITypeParamDecl>(
    ...args: TNativeNodeArg<TParam>
) => TDefaultedParamFinding<TParam>;
export type {
    TDefaultedParamFinding,
    TDefaultedParamStep,
    TUnboundedParamFinding,
    TUnboundedParamStep,
};
