import { SyntaxKind } from "typescript7/unstable/ast";
import {
    isTypeParameterDeclaration,
} from "typescript7/unstable/ast/is";
import type {
    INativeNode,
} from "../../../engine/native/native.interfaces.ts";
import { nodesUnder } from "../dedupe/dedupe.ts";
import type { ITypeParamDecl } from "../dedupe/dedupe.interfaces.ts";
import type { TNativeFindingList } from "../dedupe/dedupe.types.ts";
import {
    heldParentOf,
    kindHeldFor,
} from "../parametric-flow/parametric-flow.ts";
import type {
    THeldParentStep,
} from "../parametric-flow/parametric-flow.types.ts";
import type { TNativeFileArmStep } from "../totality/totality.types.ts";
import { heldConstraintOf, heldDefaultOf } from "../unify/unify.ts";
import type { TParamProbeStep } from "../unify/unify.types.ts";
import type {
    TMaybeNodeProbeStep,
} from "../valid-mapped-pi/valid-mapped-pi.types.ts";
import type {
    TDefaultedParamStep,
    TUnboundedParamStep,
} from "./valid-type-params.types.ts";

const ownerDeclaresParam: TParamProbeStep = (...args) => {
    const held: ReturnType<THeldParentStep> = heldParentOf(args[0]);
    const mappedHeld: TMaybeNodeProbeStep = kindHeldFor(
        SyntaxKind.MappedType,
    );
    const inferHeld: TMaybeNodeProbeStep = kindHeldFor(
        SyntaxKind.InferType,
    );
    const onMapped: ReturnType<TMaybeNodeProbeStep> = mappedHeld(held[0]);
    const onInfer: ReturnType<TMaybeNodeProbeStep> = inferHeld(held[0]);
    const bound: ReturnType<TMaybeNodeProbeStep> = onMapped || onInfer;
    return !bound;
};

const isUnboundedParam: TParamProbeStep = (...args) => {
    const owned: ReturnType<TParamProbeStep> = ownerDeclaresParam(args[0]);
    return owned && !heldConstraintOf(args[0]);
};

const isDefaultedParam: TParamProbeStep = (...args) => {
    const owned: ReturnType<TParamProbeStep> = ownerDeclaresParam(args[0]);
    return owned && heldDefaultOf(args[0]);
};

const toUnboundedFinding: TUnboundedParamStep = (...args) => [
    args[0],
    "T3",
    "type parameter without an extends bound",
    "write the domain the parameter ranges over as its bound",
    null,
];

const toDefaultedFinding: TDefaultedParamStep = (...args) => [
    args[0],
    "T3",
    "type parameter declares a default value",
    "delete the default; write the argument at each use site",
    null,
];

const unboundedArm: TNativeFileArmStep = (...args) => {
    const bag: Array<INativeNode> = nodesUnder(args[0])[0];
    const params: Array<ITypeParamDecl> = bag
        .filter(isTypeParameterDeclaration);
    const hits: Array<ITypeParamDecl> = params.filter(isUnboundedParam);
    const found: TNativeFindingList = hits.map(toUnboundedFinding);
    return [found, args[1]];
};

const defaultedArm: TNativeFileArmStep = (...args) => {
    const bag: Array<INativeNode> = nodesUnder(args[0])[0];
    const params: Array<ITypeParamDecl> = bag
        .filter(isTypeParameterDeclaration);
    const hits: Array<ITypeParamDecl> = params.filter(isDefaultedParam);
    const found: TNativeFindingList = hits.map(toDefaultedFinding);
    return [found, args[1]];
};

const validTypeParamsLint: TNativeFileArmStep = (...args) => {
    const unbounded: ReturnType<TNativeFileArmStep> = unboundedArm(
        args[0],
        args[1],
    );
    const defaulted: ReturnType<TNativeFileArmStep> = defaultedArm(
        args[0],
        args[1],
    );
    const merged: TNativeFindingList = unbounded[0].concat(defaulted[0]);
    return [merged, args[1]];
};
export { validTypeParamsLint };
