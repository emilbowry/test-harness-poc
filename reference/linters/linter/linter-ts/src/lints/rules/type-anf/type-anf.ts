import { SyntaxKind } from "typescript7/unstable/ast";
import type {
    INativeNode,
} from "../../../engine/native/native.interfaces.ts";
import type {
    TNativeIsNodeStep,
    TNativeKindStage,
} from "../../../engine/native/native.types.ts";
import { nodesUnder } from "../dedupe/dedupe.ts";
import type {
    TNativeFindingList,
    TNodeBagStep,
} from "../dedupe/dedupe.types.ts";
import {
    ancestorsFrom,
    heldParentOf,
    parentIsKind,
} from "../parametric-flow/parametric-flow.ts";
import type {
    THeldParentStep,
} from "../parametric-flow/parametric-flow.types.ts";
import { childBagOf } from "../refine/refine.ts";
import type { TOrdinalMatchStage } from "../refine/refine.types.ts";
import type { TNativeFileArmStep } from "../totality/totality.types.ts";
import type {
    TTreeHeldStep,
} from "../valid-mapped-pi/valid-mapped-pi.types.ts";
import type {
    TPatternStep,
} from "./type-anf.types.ts";
import type {
    TNodeFindingStep,
} from "../dedupe/dedupe.types.ts";

const isPairA: TNativeIsNodeStep = (...args) =>
    args[0].kind === SyntaxKind.UnionType ||
        args[0].kind === SyntaxKind.IntersectionType;

const isPairB: TNativeIsNodeStep = (...args) =>
    args[0].kind === SyntaxKind.TupleType ||
        args[0].kind === SyntaxKind.MappedType;

const isPairC: TNativeIsNodeStep = (...args) =>
    args[0].kind === SyntaxKind.ConditionalType ||
        args[0].kind === SyntaxKind.FunctionType;

const isPlainComposite: TNativeIsNodeStep = (...args) =>
    isPairA(args[0]) || isPairB(args[0]);

const isFormerComposite: TNativeIsNodeStep = (...args) =>
    isPairC(args[0]) || args[0].kind === SyntaxKind.ConstructorType;

const isStructuralComposite: TNativeIsNodeStep = (...args) =>
    isPlainComposite(args[0]) || isFormerComposite(args[0]);

const isHoleyTemplate: TNativeIsNodeStep = (...args) => {
    const kids: Array<INativeNode> = childBagOf(args[0])[0];
    const holed: ReturnType<TNativeIsNodeStep> = kids.length > 0;
    return args[0].kind === SyntaxKind.TemplateLiteralType && holed;
};

const isCompositeReference: TNativeIsNodeStep = (...args) => {
    const kids: Array<INativeNode> = childBagOf(args[0])[0];
    const inner: ReturnType<TNativeIsNodeStep> = kids.some(isCompositeNode);
    return args[0].kind === SyntaxKind.TypeReference && inner;
};

const isCompositeArray: TNativeIsNodeStep = (...args) => {
    const kids: Array<INativeNode> = childBagOf(args[0])[0];
    const inner: ReturnType<TNativeIsNodeStep> = kids.some(isCompositeNode);
    return args[0].kind === SyntaxKind.ArrayType && inner;
};

const isDeepComposite: TNativeIsNodeStep = (...args) =>
    isCompositeReference(args[0]) || isCompositeArray(args[0]);

const isBasicComposite: TNativeIsNodeStep = (...args) =>
    isStructuralComposite(args[0]) || isHoleyTemplate(args[0]);

const isCompositeNode: TNativeIsNodeStep = (...args) =>
    isBasicComposite(args[0]) || isDeepComposite(args[0]);

const siblingsOf: TTreeHeldStep = (...args) =>
    args[0] === null ? [[], args[0]] : childBagOf(args[0]);

const slotsOfNode: TNodeBagStep = (...args) => {
    const held: ReturnType<THeldParentStep> = heldParentOf(args[0]);
    const kids: ReturnType<TTreeHeldStep> = siblingsOf(held[0]);
    return [kids[0], args[0]];
};

const isSlotAt: TOrdinalMatchStage = (...args) =>
    (...node) => args[0][args[1]] === node[0];

const isChildAt: TNativeKindStage = (...args) =>
    (...node) => {
        const slots: ReturnType<TNodeBagStep> = slotsOfNode(node[0]);
        const probe: TNativeIsNodeStep = isSlotAt(slots[0], args[0]);
        return probe(node[0]);
    };

const isLastChild: TNativeIsNodeStep = (...args) => {
    const slots: ReturnType<TNodeBagStep> = slotsOfNode(args[0]);
    const last: Array<INativeNode> = slots[0].slice(-1);
    return last.includes(args[0]);
};

const hasThreeChildren: TNativeIsNodeStep = (...args) => {
    const slots: ReturnType<TNodeBagStep> = slotsOfNode(args[0]);
    return slots[0].length === 3;
};
const isBranchSlot: TNativeIsNodeStep = (...args) => {
    const inCond: TNativeIsNodeStep = parentIsKind(
        SyntaxKind.ConditionalType,
    );
    const branch: ReturnType<TNativeIsNodeStep> = isBranchIndex(args[0]);
    return inCond(args[0]) && branch;
};

const isBranchIndex: TNativeIsNodeStep = (...args) => {
    const third: TNativeIsNodeStep = isChildAt(2);
    const fourth: TNativeIsNodeStep = isChildAt(3);
    return third(args[0]) || fourth(args[0]);
};

const isInBranchPath: TNativeIsNodeStep = (...args) => {
    const held: ReturnType<THeldParentStep> = heldParentOf(args[0]);
    const climbed: ReturnType<TTreeHeldStep> = ancestorsFrom(held[0]);
    const above: ReturnType<TNativeIsNodeStep> = climbed[0]
        .some(isBranchSlot);
    return isBranchSlot(args[0]) || above;
};

const isFlaggableComposite: TNativeIsNodeStep = (...args) =>
    isCompositeNode(args[0]) && !isInBranchPath(args[0]);

const isInPairContainer: TNativeIsNodeStep = (...args) => {
    const union: TNativeIsNodeStep = parentIsKind(SyntaxKind.UnionType);
    const inter: TNativeIsNodeStep = parentIsKind(
        SyntaxKind.IntersectionType,
    );
    return union(args[0]) || inter(args[0]);
};

const isInListContainer: TNativeIsNodeStep = (...args) => {
    const tuple: TNativeIsNodeStep = parentIsKind(SyntaxKind.TupleType);
    const template: TNativeIsNodeStep = parentIsKind(
        SyntaxKind.TemplateLiteralType,
    );
    return tuple(args[0]) || template(args[0]);
};

const isInHeadContainer: TNativeIsNodeStep = (...args) => {
    const ref: TNativeIsNodeStep = parentIsKind(SyntaxKind.TypeReference);
    const array: TNativeIsNodeStep = parentIsKind(SyntaxKind.ArrayType);
    return ref(args[0]) || array(args[0]);
};

const isMappedValueSlot: TNativeIsNodeStep = (...args) => {
    const mapped: TNativeIsNodeStep = parentIsKind(SyntaxKind.MappedType);
    return mapped(args[0]) && isLastChild(args[0]);
};

const isMappedValueComposite: TNativeIsNodeStep = (...args) => {
    const cond: ReturnType<TNativeIsNodeStep> = args[0].kind ===
        SyntaxKind.ConditionalType;
    return isMappedValueSlot(args[0]) && !cond;
};

const isConditionalCheckSlot: TNativeIsNodeStep = (...args) => {
    const cond: TNativeIsNodeStep = parentIsKind(
        SyntaxKind.ConditionalType,
    );
    const first: TNativeIsNodeStep = isChildAt(0);
    return cond(args[0]) && first(args[0]);
};

const isInGroupedContainer: TNativeIsNodeStep = (...args) =>
    isInPairContainer(args[0]) || isInListContainer(args[0]);

const isInAppliedContainer: TNativeIsNodeStep = (...args) =>
    isInHeadContainer(args[0]) || isMappedValueComposite(args[0]);

const isInAnyContainer: TNativeIsNodeStep = (...args) =>
    isInGroupedContainer(args[0]) || isInAppliedContainer(args[0]);

const isExtractPosition: TNativeIsNodeStep = (...args) =>
    isInAnyContainer(args[0]) || isConditionalCheckSlot(args[0]);

const isExtractTarget: TNativeIsNodeStep = (...args) =>
    isExtractPosition(args[0]) && isFlaggableComposite(args[0]);

const isPatternSlot: TNativeIsNodeStep = (...args) => {
    const cond: TNativeIsNodeStep = parentIsKind(
        SyntaxKind.ConditionalType,
    );
    const second: TNativeIsNodeStep = isChildAt(1);
    return cond(args[0]) && second(args[0]);
};

const isPatternTarget: TNativeIsNodeStep = (...args) =>
    isPatternSlot(args[0]) && isFlaggableComposite(args[0]);

const isFnParentKind: TNativeIsNodeStep = (...args) => {
    const fn: TNativeIsNodeStep = parentIsKind(SyntaxKind.FunctionType);
    const ctor: TNativeIsNodeStep = parentIsKind(
        SyntaxKind.ConstructorType,
    );
    return fn(args[0]) || ctor(args[0]);
};

const isFnReturnSlot: TNativeIsNodeStep = (...args) =>
    isFnParentKind(args[0]) && isLastChild(args[0]);

const isFnKind: TNativeIsNodeStep = (...args) =>
    args[0].kind === SyntaxKind.FunctionType ||
        args[0].kind === SyntaxKind.ConstructorType;

const isNonFnComposite: TNativeIsNodeStep = (...args) =>
    isFlaggableComposite(args[0]) && !isFnKind(args[0]);

const isCodomainTarget: TNativeIsNodeStep = (...args) =>
    isFnReturnSlot(args[0]) && isNonFnComposite(args[0]);

const isRemapSlot: TNativeIsNodeStep = (...args) => {
    const mapped: TNativeIsNodeStep = parentIsKind(SyntaxKind.MappedType);
    const positioned: ReturnType<TNativeIsNodeStep> = isRemapIndex(args[0]);
    return mapped(args[0]) && positioned;
};

const isRemapIndex: TNativeIsNodeStep = (...args) => {
    const second: TNativeIsNodeStep = isChildAt(1);
    return second(args[0]) && hasThreeChildren(args[0]);
};

const isRemapTarget: TNativeIsNodeStep = (...args) =>
    isRemapSlot(args[0]) && isFlaggableComposite(args[0]);

const isMemberSlot: TNativeIsNodeStep = (...args) => {
    const prop: TNativeIsNodeStep = parentIsKind(
        SyntaxKind.PropertySignature,
    );
    const index: TNativeIsNodeStep = parentIsKind(
        SyntaxKind.IndexSignature,
    );
    return prop(args[0]) || index(args[0]);
};

const isInLiteralMember: TNativeIsNodeStep = (...args) => {
    const member: ReturnType<TNativeIsNodeStep> = isMemberSlot(args[0]);
    return member && memberOwnerIsLiteral(args[0]);
};

const memberOwnerIsLiteral: TNativeIsNodeStep = (...args) => {
    const held: ReturnType<THeldParentStep> = heldParentOf(args[0]);
    const literal: TNativeIsNodeStep = parentIsKind(
        SyntaxKind.TypeLiteral,
    );
    return held[0] !== null && literal(held[0]);
};

const isLiteralMemberAnnotation: TNativeIsNodeStep = (...args) =>
    isInLiteralMember(args[0]) && isLastChild(args[0]);

const isMemberAnnotationTarget: TNativeIsNodeStep = (...args) =>
    isLiteralMemberAnnotation(args[0]) && isFlaggableComposite(args[0]);

const toExtractFinding: TNodeFindingStep<
    "composite directly inside a composite container",
    "extract the part as its own named alias and reference it"
> = (...args) => [
    args[0],
    "F-T",
    "composite directly inside a composite container",
    "extract the part as its own named alias and reference it",
    null,
];

const toCodomainFinding: TNodeFindingStep<
    "composite codomain on a function type",
    "name the codomain; the arrow returns a declared TName"
> = (...args) => [
    args[0],
    "F-T",
    "composite codomain on a function type",
    "name the codomain; the arrow returns a declared TName",
    null,
];

const toRemapFinding: TNodeFindingStep<
    "composite in the mapped as-remap position",
    "name the remap image as a generic alias over the key"
> = (...args) => [
    args[0],
    "F-T",
    "composite in the mapped as-remap position",
    "name the remap image as a generic alias over the key",
    null,
];

const toPatternFinding: TPatternStep = (...args) => [
    args[0],
    "F-T",
    "composite extends pattern in a conditional",
    "match through a named former applied to infer variables",
    null,
];

const typeAnfLint: TNativeFileArmStep = (...args) => {
    const bag: Array<INativeNode> = nodesUnder(args[0])[0];
    const extracts: TNativeFindingList = bag
        .filter(isExtractTarget)
        .map(toExtractFinding);
    const members: TNativeFindingList = bag
        .filter(isMemberAnnotationTarget)
        .map(toExtractFinding);
    const codomains: TNativeFindingList = bag
        .filter(isCodomainTarget)
        .map(toCodomainFinding);
    const remaps: TNativeFindingList = bag
        .filter(isRemapTarget)
        .map(toRemapFinding);
    const patterns: TNativeFindingList = bag
        .filter(isPatternTarget)
        .map(toPatternFinding);
    const merged: TNativeFindingList = extracts.concat(
        members,
        codomains,
        remaps,
        patterns,
    );
    return [merged, args[1]];
};
export { typeAnfLint };
