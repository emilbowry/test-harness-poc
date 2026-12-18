import { SyntaxKind } from "typescript7/unstable/ast";
import type {
    INativeNode,
} from "../../../engine/native/native.interfaces.ts";
import type {
    TNativeIsNodeStep,
} from "../../../engine/native/native.types.ts";
import { nodesUnder } from "../dedupe/dedupe.ts";
import type { TNativeFindingList } from "../dedupe/dedupe.types.ts";
import {
    orPairOf,
    parentIsKind,
} from "../parametric-flow/parametric-flow.ts";
import type { TNativeFileArmStep } from "../totality/totality.types.ts";
import type {
    TUndefinedStep,
} from "./no-absent-forms.types.ts";
import type {
    TNodeFindingStep,
} from "../dedupe/dedupe.types.ts";

const isContainerParent: TNativeIsNodeStep = (...args) => {
    const union: TNativeIsNodeStep = parentIsKind(SyntaxKind.UnionType);
    const cond: TNativeIsNodeStep = parentIsKind(
        SyntaxKind.ConditionalType,
    );
    return union(args[0]) || cond(args[0]);
};

const isDeclarationParent: TNativeIsNodeStep = (...args) => {
    const mapped: TNativeIsNodeStep = parentIsKind(SyntaxKind.MappedType);
    const alias: TNativeIsNodeStep = parentIsKind(
        SyntaxKind.TypeAliasDeclaration,
    );
    return mapped(args[0]) || alias(args[0]);
};

const isAnnotationParent: TNativeIsNodeStep = (...args) => {
    const param: TNativeIsNodeStep = parentIsKind(SyntaxKind.Parameter);
    const varDecl: TNativeIsNodeStep = parentIsKind(
        SyntaxKind.VariableDeclaration,
    );
    return param(args[0]) || varDecl(args[0]);
};

const isTypeParamParent: TNativeIsNodeStep = (...args) => {
    const probe: TNativeIsNodeStep = parentIsKind(SyntaxKind.TypeParameter);
    return probe(args[0]);
};

const isArrowOrFnParent: TNativeIsNodeStep = (...args) => {
    const fnType: TNativeIsNodeStep = parentIsKind(SyntaxKind.FunctionType);
    const arrow: TNativeIsNodeStep = parentIsKind(
        SyntaxKind.ArrowFunction,
    );
    return fnType(args[0]) || arrow(args[0]);
};

const isFnDeclParent: TNativeIsNodeStep = (...args) => {
    const fnDecl: TNativeIsNodeStep = parentIsKind(
        SyntaxKind.FunctionDeclaration,
    );
    const method: TNativeIsNodeStep = parentIsKind(
        SyntaxKind.MethodDeclaration,
    );
    return fnDecl(args[0]) || method(args[0]);
};

const isMethodSigParent: TNativeIsNodeStep = (...args) => {
    const sig: TNativeIsNodeStep = parentIsKind(SyntaxKind.MethodSignature);
    const ctor: TNativeIsNodeStep = parentIsKind(
        SyntaxKind.ConstructorType,
    );
    return sig(args[0]) || ctor(args[0]);
};

const isReturnParent: TNativeIsNodeStep = (...args) =>
    isArrowOrFnParent(args[0]) || isFnDeclParent(args[0]);

const isSignatureParent: TNativeIsNodeStep = (...args) =>
    isReturnParent(args[0]) || isMethodSigParent(args[0]);

const isOwnedSlot: TNativeIsNodeStep = (...args) =>
    isAnnotationParent(args[0]) || isTypeParamParent(args[0]);

const isOwnedDecl: TNativeIsNodeStep = (...args) =>
    isContainerParent(args[0]) || isDeclarationParent(args[0]);

const isOwnedHalf: TNativeIsNodeStep = (...args) =>
    isOwnedDecl(args[0]) || isOwnedSlot(args[0]);

const isOwnedPosition: TNativeIsNodeStep = (...args) =>
    isOwnedHalf(args[0]) || isSignatureParent(args[0]);

const isVoidApplication: TNativeIsNodeStep = (...args) =>
    args[0].kind === SyntaxKind.VoidExpression;

const isStrayVoidKeyword: TNativeIsNodeStep = (...args) => {
    const isVoid: ReturnType<TNativeIsNodeStep> = args[0].kind ===
        SyntaxKind.VoidKeyword;
    return isVoid && !isOwnedPosition(args[0]);
};

const isStrayVoid: TNativeIsNodeStep = (...args) => {
    const keyword: ReturnType<TNativeIsNodeStep> = isStrayVoidKeyword(
        args[0],
    );
    const applied: ReturnType<TNativeIsNodeStep> = isVoidApplication(
        args[0],
    );
    return orPairOf(keyword, applied);
};

const isStrayUndefined: TNativeIsNodeStep = (...args) => {
    const isUndef: ReturnType<TNativeIsNodeStep> = args[0].kind ===
        SyntaxKind.UndefinedKeyword;
    return isUndef && !isOwnedPosition(args[0]);
};

const toVoidFinding: TNodeFindingStep<
    "void in a type position erases the judgment",
    "author absence as TName | null through a named union"
> = (...args) => [
    args[0],
    "F-T",
    "void in a type position erases the judgment",
    "author absence as TName | null through a named union",
    null,
];

const toUndefinedFinding: TUndefinedStep = (...args) => [
    args[0],
    "F-T",
    "authored undefined travels as data with no witness",
    "author absence as TName | null through a named union",
    null,
];

const voidArm: TNativeFileArmStep = (...args) => {
    const bag: Array<INativeNode> = nodesUnder(args[0])[0];
    const hits: Array<INativeNode> = bag.filter(isStrayVoid);
    const found: TNativeFindingList = hits.map(toVoidFinding);
    return [found, args[1]];
};

const undefinedArm: TNativeFileArmStep = (...args) => {
    const bag: Array<INativeNode> = nodesUnder(args[0])[0];
    const hits: Array<INativeNode> = bag.filter(isStrayUndefined);
    const found: TNativeFindingList = hits.map(toUndefinedFinding);
    return [found, args[1]];
};

const noAbsentFormsLint: TNativeFileArmStep = (...args) => {
    const voids: ReturnType<TNativeFileArmStep> = voidArm(args[0], args[1]);
    const undefineds: ReturnType<TNativeFileArmStep> = undefinedArm(
        args[0],
        args[1],
    );
    const merged: TNativeFindingList = voids[0].concat(undefineds[0]);
    return [merged, args[1]];
};
export { noAbsentFormsLint };
