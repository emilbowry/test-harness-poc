import { SyntaxKind } from "typescript7/unstable/ast";
import { TypeFlags } from "typescript7/unstable/sync";
import type {
    INativeNode,
    INativeSourceFile,
    INativeType,
} from "../../../engine/native/native.interfaces.ts";
import {
    kindProbe,
    parentKindOf,
} from "../../../engine/native/native.ts";
import type {
    TNativeIsNodeStep,
} from "../../../engine/native/native.types.ts";
import type {
    TContextProbeStep,
} from "../defined-literals/defined-literals.types.ts";
import { foldFiles, nodesUnder, ownFileName } from "../dedupe/dedupe.ts";
import type {
    TFetchedTypes,
    TFileFoldStep,
    TFlagMaskStep,
    TFormSite,
    TMaybeNativeType,
    TMaybeTypeProbeStep,
    TNativeFindingList,
    TNodeBagStep,
    TNodeFindingStep,
    TTypeProbeStep,
} from "../dedupe/dedupe.types.ts";
import {
    andPairOf,
    orPairOf,
    parentIsKind,
} from "../parametric-flow/parametric-flow.ts";
import type {
    TIsTextStep,
} from "../provenance-comments/provenance-comments.types.ts";
import { childBagOf, drainBagNodes } from "../refine/refine.ts";
import type {
    TPeeledMaybeStep,
} from "../parametric-flow/parametric-flow.types.ts";
import type { TMaybeCountStep } from "../unify/unify.types.ts";
import type {
    TCssNodeStage,
} from "../styles-in-style-files/styles-in-style-files.types.ts";
import type { TNativeFileArmStep } from "../totality/totality.types.ts";

import type {
    TBoundStep,
    TCtxCountStep,
    TRestProductStep,
    TCtxTypesStep,
    TMaybeBoundStep,
    TMaybeTypesStep,
    TTypeBoundStep,
    TFactIdStage,
    TFactProbeStep,
    TFnArmStep,
    TFnFact,
    TFnFactsStep,
    TFnFoldStep,
    TFnFactFindingStep,
    TFnFactsPickStep,
    TFnPathStage,
    TKeptFnFactStep,
    TSiteStep,
    TNumPairStep,
    TRefTypesStep,
} from "./valid-fn-type.types.ts";

const isParameter: TNativeIsNodeStep = kindProbe(SyntaxKind.Parameter);

const isTypeReference: TNativeIsNodeStep = kindProbe(
    SyntaxKind.TypeReference,
);

const isTupleType: TNativeIsNodeStep = kindProbe(SyntaxKind.TupleType);

const isDotDotDotToken: TNativeIsNodeStep = kindProbe(
    SyntaxKind.DotDotDotToken,
);

const isFunctionType: TNativeIsNodeStep = (...args) => {
    const called: ReturnType<TNativeIsNodeStep> = args[0].kind ===
        SyntaxKind.FunctionType;
    const built: ReturnType<TNativeIsNodeStep> = args[0].kind ===
        SyntaxKind.ConstructorType;
    return orPairOf(called, built);
};

const isFnTypeParent: TNativeIsNodeStep = (...args) => {
    const called: ReturnType<TNativeIsNodeStep> = parentKindOf(args[0]) ===
        SyntaxKind.FunctionType;
    const built: ReturnType<TNativeIsNodeStep> = parentKindOf(args[0]) ===
        SyntaxKind.ConstructorType;
    return orPairOf(called, built);
};

const isExternalMirrorFile: TNativeIsNodeStep = (...args) => {
    const home: ReturnType<INativeNode["getSourceFile"]> = args[0]
        .getSourceFile();
    return home.fileName.endsWith(".interfaces.ts");
};

const isWriterForm: TNativeIsNodeStep = (...args) => {
    const empty: ReturnType<TNativeIsNodeStep> = args[0].kind ===
        SyntaxKind.VoidKeyword;
    const held: ReturnType<TNativeIsNodeStep> = isFnTypeParent(args[0]);
    return andPairOf(empty, held);
};

const isVoidCodomain: TNativeIsNodeStep = (...args) => {
    const writer: ReturnType<TNativeIsNodeStep> = isWriterForm(args[0]);
    const mirrored: ReturnType<TNativeIsNodeStep> = !isExternalMirrorFile(
        args[0],
    );
    return andPairOf(writer, mirrored);
};

const isUndefCodomain: TNativeIsNodeStep = (...args) => {
    const absent: ReturnType<TNativeIsNodeStep> = args[0].kind ===
        SyntaxKind.UndefinedKeyword;
    const held: ReturnType<TNativeIsNodeStep> = isFnTypeParent(args[0]);
    return andPairOf(absent, held);
};

const isFnParam: TNativeIsNodeStep = (...args) => {
    const param: ReturnType<TNativeIsNodeStep> = isParameter(args[0]);
    const held: ReturnType<TNativeIsNodeStep> = isFnTypeParent(args[0]);
    return andPairOf(param, held);
};

const hasRestToken: TNativeIsNodeStep = (...args) => {
    const kids: Array<INativeNode> = childBagOf(args[0])[0];
    return kids.some(isDotDotDotToken);
};

const isFnRestParam: TNativeIsNodeStep = (...args) => {
    const param: ReturnType<TNativeIsNodeStep> = isFnParam(args[0]);
    const rested: ReturnType<TNativeIsNodeStep> = hasRestToken(args[0]);
    return andPairOf(param, rested);
};

const isNamedParam: TNativeIsNodeStep = (...args) => {
    const param: ReturnType<TNativeIsNodeStep> = isFnParam(args[0]);
    const named: ReturnType<TNativeIsNodeStep> = !hasRestToken(args[0]);
    return andPairOf(param, named);
};

const hasParam: TNativeIsNodeStep = (...args) => {
    const kids: Array<INativeNode> = childBagOf(args[0])[0];
    return kids.some(isParameter);
};

const isReaderForm: TNativeIsNodeStep = (...args) => {
    const fn: ReturnType<TNativeIsNodeStep> = isFunctionType(args[0]);
    const bare: ReturnType<TNativeIsNodeStep> = !hasParam(args[0]);
    return andPairOf(fn, bare);
};

const isParamlessStage: TNativeIsNodeStep = (...args) => {
    const reader: ReturnType<TNativeIsNodeStep> = isReaderForm(args[0]);
    const mirrored: ReturnType<TNativeIsNodeStep> = !isExternalMirrorFile(
        args[0],
    );
    return andPairOf(reader, mirrored);
};

const hasMultiParam: TNativeIsNodeStep = (...args) => {
    const kids: Array<INativeNode> = childBagOf(args[0])[0];
    return kids.filter(isParameter).length > 1;
};

const isMultiParamStage: TNativeIsNodeStep = (...args) => {
    const fn: ReturnType<TNativeIsNodeStep> = isFunctionType(args[0]);
    const many: ReturnType<TNativeIsNodeStep> = hasMultiParam(args[0]);
    return andPairOf(fn, many);
};

const isBareRestParam: TNativeIsNodeStep = (...args) => {
    const rested: ReturnType<TNativeIsNodeStep> = isFnRestParam(args[0]);
    const kids: Array<INativeNode> = childBagOf(args[0])[0];
    const bare: ReturnType<TNativeIsNodeStep> = kids.length === 2;
    return andPairOf(rested, bare);
};

const isAnnotatedRest: TNativeIsNodeStep = (...args) => {
    const rested: ReturnType<TNativeIsNodeStep> = isFnRestParam(args[0]);
    const kids: Array<INativeNode> = childBagOf(args[0])[0];
    const annotated: ReturnType<TNativeIsNodeStep> = kids.length === 3;
    return andPairOf(rested, annotated);
};

const isParamChild: TNativeIsNodeStep = (...args) =>
    parentKindOf(args[0]) === SyntaxKind.Parameter;

const isLastForEachChild: TNativeIsNodeStep = (...args) => {
    const kids: Array<INativeNode> = childBagOf(args[0].parent)[0];
    return kids.slice(-1)[0] === args[0];
};

const parentIsAnnotatedRest: TNativeIsNodeStep = (...args) => {
    const held: ReturnType<TNativeIsNodeStep> = isParamChild(args[0]);
    const rested: ReturnType<TNativeIsNodeStep> = isAnnotatedRest(
        args[0].parent,
    );
    return andPairOf(held, rested);
};

const isDomainSlot: TNativeIsNodeStep = (...args) => {
    const held: ReturnType<TNativeIsNodeStep> = parentIsAnnotatedRest(
        args[0],
    );
    const last: ReturnType<TNativeIsNodeStep> = isLastForEachChild(args[0]);
    return andPairOf(held, last);
};

const isInlineTupleDomain: TNativeIsNodeStep = (...args) => {
    const tupled: ReturnType<TNativeIsNodeStep> = isTupleType(args[0]);
    const slot: ReturnType<TNativeIsNodeStep> = isDomainSlot(args[0]);
    return andPairOf(tupled, slot);
};

const isArrayHeadText: TNativeIsNodeStep = (...args) => {
    const listed: ReturnType<TNativeIsNodeStep> = args[0].getText() ===
        "Array";
    const held: ReturnType<TNativeIsNodeStep> = args[0].getText() ===
        "ReadonlyArray";
    return orPairOf(listed, held);
};

const isArrayRefName: TNativeIsNodeStep = (...args) => {
    const kids: Array<INativeNode> = childBagOf(args[0])[0];
    return kids.slice(0, 1).some(isArrayHeadText);
};

const isArrayRef: TNativeIsNodeStep = (...args) => {
    const named: ReturnType<TNativeIsNodeStep> = isTypeReference(args[0]);
    const listed: ReturnType<TNativeIsNodeStep> = isArrayRefName(args[0]);
    return andPairOf(named, listed);
};

const isArrayHeadDomain: TNativeIsNodeStep = (...args) => {
    const listed: ReturnType<TNativeIsNodeStep> = isArrayRef(args[0]);
    const slot: ReturnType<TNativeIsNodeStep> = isDomainSlot(args[0]);
    return andPairOf(listed, slot);
};

const isNamedOrTuple: TNativeIsNodeStep = (...args) => {
    const named: ReturnType<TNativeIsNodeStep> = isTypeReference(args[0]);
    const tupled: ReturnType<TNativeIsNodeStep> = isTupleType(args[0]);
    return orPairOf(named, tupled);
};

const isUnnamedDomain: TNativeIsNodeStep = (...args) => {
    const slot: ReturnType<TNativeIsNodeStep> = isDomainSlot(args[0]);
    const stray: ReturnType<TNativeIsNodeStep> = !isNamedOrTuple(args[0]);
    return andPairOf(slot, stray);
};

const isReturnTypeSlot: TNativeIsNodeStep = (...args) => {
    const held: ReturnType<TNativeIsNodeStep> = isFnTypeParent(args[0]);
    const last: ReturnType<TNativeIsNodeStep> = isLastForEachChild(args[0]);
    return andPairOf(held, last);
};

const isNamedDomain: TNativeIsNodeStep = (...args) => {
    const named: ReturnType<TNativeIsNodeStep> = isTypeReference(args[0]);
    const slot: ReturnType<TNativeIsNodeStep> = isDomainSlot(args[0]);
    return andPairOf(named, slot);
};

const anyMaskOf: TFlagMaskStep = (...args) => args[0].flags & TypeFlags.Any;

const isAnyType: TTypeProbeStep = (...args) => {
    const mask: ReturnType<TFlagMaskStep> = anyMaskOf(args[0]);
    return mask !== 0;
};

const isAnyMaybe: TMaybeTypeProbeStep = (...args) =>
    args[0] !== null && isAnyType(args[0]);

const isTupleMaybe: TPeeledMaybeStep = (...args) =>
    args[1] !== null && args[0].isTupleType(args[1]);

const isTypeParamMaybe: TMaybeTypeProbeStep = (...args) =>
    args[0] !== null && args[0].isTypeParameter();

const heldTypeAt: TContextProbeStep = (...args) => {
    const got: TFetchedTypes = args[0].getTypeAtLocation([args[1]]);
    const held: TMaybeNativeType = got[0] ?? null;
    return isAnyMaybe(held);
};

const resolvesTuple: TContextProbeStep = (...args) => {
    const got: TFetchedTypes = args[0].getTypeAtLocation([args[1]]);
    const held: TMaybeNativeType = got[0] ?? null;
    return isTupleMaybe(args[0], held);
};

const resolvesTypeParam: TContextProbeStep = (...args) => {
    const got: TFetchedTypes = args[0].getTypeAtLocation([args[1]]);
    const held: TMaybeNativeType = got[0] ?? null;
    return isTypeParamMaybe(held);
};

const isOpaqueDomain: TContextProbeStep = (...args) =>
    isNamedDomain(args[1]) && heldTypeAt(args[0], args[1]);

const isOpaqueCodomain: TContextProbeStep = (...args) =>
    isReturnTypeSlot(args[1]) && heldTypeAt(args[0], args[1]);

const resolvesDirect: TContextProbeStep = (...args) =>
    !heldTypeAt(args[0], args[1]) && !resolvesTypeParam(args[0], args[1]);

const isDirectDomain: TContextProbeStep = (...args) =>
    isNamedDomain(args[1]) && resolvesDirect(args[0], args[1]);

const isNonTupleDomain: TContextProbeStep = (...args) =>
    isDirectDomain(args[0], args[1]) && !resolvesTuple(args[0], args[1]);

const isTypeParamDomain: TContextProbeStep = (...args) =>
    isNamedDomain(args[1]) && resolvesTypeParam(args[0], args[1]);

const boundAt: TBoundStep = (...args) => {
    const got: TFetchedTypes = args[0].getTypeAtLocation([args[1]]);
    const held: TMaybeNativeType = got[0] ?? null;
    const bound: ReturnType<TMaybeBoundStep> = constraintOfMaybe(
        args[0],
        held,
    );
    return [bound[0], args[1]];
};

const constraintOfMaybe: TMaybeBoundStep = (...args) =>
    args[1] === null
        ? [args[1], args[1]]
        : namedConstraint(args[0], args[1]);

const namedConstraint: TTypeBoundStep = (...args) =>
    args[1].isTypeParameter()
        ? paramConstraint(args[0], args[1])
        : [null, args[1]];

const paramConstraint: TTypeBoundStep = (...args) => {
    const got: TMaybeNativeType = args[0]
        .getConstraintOfTypeParameter(args[1]) ?? null;
    return [got, args[1]];
};

const boundIsArrayAt: TContextProbeStep = (...args) => {
    const held: ReturnType<TBoundStep> = boundAt(args[0], args[1]);
    return arrayMaybe(args[0], held[0]);
};

const arrayMaybe: TPeeledMaybeStep = (...args) =>
    args[1] !== null && args[0].isArrayType(args[1]);

const boundIsTupleAt: TContextProbeStep = (...args) => {
    const held: ReturnType<TBoundStep> = boundAt(args[0], args[1]);
    return isTupleMaybe(args[0], held[0]);
};

const boundIsKnownAt: TContextProbeStep = (...args) => {
    const held: ReturnType<TBoundStep> = boundAt(args[0], args[1]);
    return held[0] !== null;
};

const boundIsPositional: TContextProbeStep = (...args) =>
    boundIsArrayAt(args[0], args[1]) || boundIsTupleAt(args[0], args[1]);

const hasNonPositionalBound: TContextProbeStep = (...args) =>
    boundIsKnownAt(args[0], args[1]) && !boundIsPositional(args[0], args[1]);

const isNonPositionalBound: TContextProbeStep = (...args) =>
    isTypeParamDomain(args[0], args[1]) &&
        hasNonPositionalBound(args[0], args[1]);

const typeArgsOf: TRefTypesStep = (...args) => {
    const got: Array<INativeType> = args[1].isTypeReference()
        ? args[0].getTypeArguments(args[1]).slice()
        : [];
    return [got, args[1]];
};

const elementsOfMaybe: TMaybeTypesStep = (...args) =>
    args[1] === null
        ? [[], args[1]]
        : [typeArgsOf(args[0], args[1])[0], args[1]];

const boundElementOpaque: TContextProbeStep = (...args) => {
    const held: ReturnType<TBoundStep> = boundAt(args[0], args[1]);
    const elems: ReturnType<TMaybeTypesStep> = elementsOfMaybe(
        args[0],
        held[0],
    );
    return elems[0].slice(0, 1).some(isAnyType);
};

const hasWideArrayBound: TContextProbeStep = (...args) =>
    boundIsArrayAt(args[0], args[1]) && boundElementOpaque(args[0], args[1]);

const isWideArrayBound: TContextProbeStep = (...args) =>
    isTypeParamDomain(args[0], args[1]) &&
        hasWideArrayBound(args[0], args[1]);

const isLiteralType: TTypeProbeStep = (...args) => args[0].isLiteralType();

const allMembersLiteral: TTypeProbeStep = (...args) => {
    const members: Array<INativeType> = args[0].isUnionType()
        ? args[0].getTypes().slice()
        : [];
    return members.every(isLiteralType);
};

const isFiniteUnion: TTypeProbeStep = (...args) => {
    const united: ReturnType<TTypeProbeStep> = args[0].isUnionType();
    const literal: ReturnType<TTypeProbeStep> = allMembersLiteral(args[0]);
    return andPairOf(united, literal);
};

const isFiniteType: TTypeProbeStep = (...args) => {
    const literal: ReturnType<TTypeProbeStep> = isLiteralType(args[0]);
    const united: ReturnType<TTypeProbeStep> = isFiniteUnion(args[0]);
    return orPairOf(literal, united);
};

const cardinalityOf: TFlagMaskStep = (...args) => {
    const members: Array<INativeType> = args[0].isUnionType()
        ? args[0].getTypes().slice()
        : [];
    return Math.max([args[0]].length, members.length);
};

const multiplyCounts: TNumPairStep = (...args) => args[0] * args[1];

const codomainFiniteOf: TContextProbeStep = (...args) => {
    const got: TFetchedTypes = args[0].getTypeAtLocation([args[1]]);
    const held: TMaybeNativeType = got[0] ?? null;
    return finiteMaybe(held);
};

const finiteMaybe: TMaybeTypeProbeStep = (...args) =>
    args[0] !== null && isFiniteType(args[0]);

const codomainCardOf: TCtxCountStep = (...args) => {
    const got: TFetchedTypes = args[0].getTypeAtLocation([args[1]]);
    const held: TMaybeNativeType = got[0] ?? null;
    return cardMaybe(held);
};

const cardMaybe: TMaybeCountStep = (...args) =>
    args[0] === null ? [args[0]].length : cardinalityOf(args[0]);

const restParamsOf: TNodeBagStep = (...args) => {
    const kids: Array<INativeNode> = childBagOf(args[0])[0];
    return [kids.filter(isFnRestParam), args[0]];
};

const restTupleElementsOf: TCtxTypesStep = (...args) => {
    const got: TFetchedTypes = args[0].getTypeAtLocation([args[1]]);
    const held: TMaybeNativeType = got[0] ?? null;
    const elems: ReturnType<TMaybeTypesStep> = tupleElementsOf(
        args[0],
        held,
    );
    return [elems[0], args[1]];
};

const tupleElementsOf: TMaybeTypesStep = (...args) => {
    const tupled: ReturnType<TPeeledMaybeStep> = isTupleMaybe(
        args[0],
        args[1],
    );
    const elems: ReturnType<TMaybeTypesStep> = elementsOfMaybe(
        args[0],
        args[1],
    );
    return tupled ? [elems[0], args[1]] : [[], args[1]];
};

const restParamIsTupleFor: TCssNodeStage = (...args) =>
    (...node) => resolvesTuple(args[0], node[0]);

const restElementsFiniteFor: TCssNodeStage = (...args) =>
    (...node) => {
        const elems: ReturnType<TCtxTypesStep> = restTupleElementsOf(
            args[0],
            node[0],
        );
        return elems[0].every(isFiniteType);
    };

const foldRestProduct: TRestProductStep = (...args) => {
    const elems: ReturnType<TCtxTypesStep> = restTupleElementsOf(
        args[0][0],
        args[1],
    );
    const counts: Array<number> = elems[0].map(cardinalityOf);
    const product: ReturnType<TNumPairStep> = counts
        .reduce(multiplyCounts, args[0][1]);
    return [args[0][0], product];
};

const fnDomainIsTuple: TContextProbeStep = (...args) => {
    const rests: ReturnType<TNodeBagStep> = restParamsOf(args[1].parent);
    const probe: TNativeIsNodeStep = restParamIsTupleFor(args[0]);
    return rests[0].some(probe);
};

const domainAllFiniteOf: TContextProbeStep = (...args) => {
    const rests: ReturnType<TNodeBagStep> = restParamsOf(args[1].parent);
    const probe: TNativeIsNodeStep = restElementsFiniteFor(args[0]);
    return rests[0].every(probe);
};

const domainProductOf: TCtxCountStep = (...args) => {
    const rests: ReturnType<TNodeBagStep> = restParamsOf(args[1].parent);
    const unit: ReturnType<TNumPairStep> = [args[0]].length;
    const seeded: ReturnType<TRestProductStep> = [args[0], unit];
    const folded: ReturnType<TRestProductStep> = rests[0]
        .reduce(foldRestProduct, seeded);
    return folded[1];
};

const isFiniteCodomain: TContextProbeStep = (...args) =>
    isReturnTypeSlot(args[1]) && codomainFiniteOf(args[0], args[1]);

const isFiniteTupleDomain: TContextProbeStep = (...args) =>
    fnDomainIsTuple(args[0], args[1]) &&
        domainAllFiniteOf(args[0], args[1]);

const isWidenScreen: TContextProbeStep = (...args) =>
    isFiniteCodomain(args[0], args[1]) &&
        isFiniteTupleDomain(args[0], args[1]);

const cardinalityExceeds: TContextProbeStep = (...args) => {
    const codomain: ReturnType<TCtxCountStep> = codomainCardOf(
        args[0],
        args[1],
    );
    const domain: ReturnType<TCtxCountStep> = domainProductOf(
        args[0],
        args[1],
    );
    return codomain > domain;
};

const isWidenedCodomain: TContextProbeStep = (...args) =>
    isWidenScreen(args[0], args[1]) && cardinalityExceeds(args[0], args[1]);

const toVoidCodomainFinding: TNodeFindingStep<
    "void codomain on a function type",
    "write the carried result; effects live at the boundary"
> = (...args) => [
    args[0],
    "F-T",
    "void codomain on a function type",
    "write the carried result; effects live at the boundary",
    null,
];

const toUndefCodomainFinding: TNodeFindingStep<
    "undefined codomain on a function type",
    "carry absence as a named null union, not undefined"
> = (...args) => [
    args[0],
    "F-T",
    "undefined codomain on a function type",
    "carry absence as a named null union, not undefined",
    null,
];

const toParamlessFinding: TNodeFindingStep<
    "stage declares no parameters",
    "a stage carries one rest tuple; merge or bind directly"
> = (...args) => [
    args[0],
    "T8",
    "stage declares no parameters",
    "a stage carries one rest tuple; merge or bind directly",
    null,
];

const toMultiParamFinding: TNodeFindingStep<
    "multiple parameters form an anonymous product",
    "declare the tuple as a named alias; take one rest stage"
> = (...args) => [
    args[0],
    "T8",
    "multiple parameters form an anonymous product",
    "declare the tuple as a named alias; take one rest stage",
    null,
];

const toNamedParamFinding: TNodeFindingStep<
    "named parameter is a one-slot anonymous product",
    "take one rest parameter over the named tuple alias"
> = (...args) => [
    args[0],
    "T8",
    "named parameter is a one-slot anonymous product",
    "take one rest parameter over the named tuple alias",
    null,
];

const toBareRestFinding: TNodeFindingStep<
    "rest parameter without a domain annotation",
    "annotate the rest with the named tuple domain"
> = (...args) => [
    args[0],
    "T8",
    "rest parameter without a domain annotation",
    "annotate the rest with the named tuple domain",
    null,
];

const toInlineTupleFinding: TNodeFindingStep<
    "inline tuple as a stage domain",
    "name the tuple in the types file and reference it"
> = (...args) => [
    args[0],
    "T8",
    "inline tuple as a stage domain",
    "name the tuple in the types file and reference it",
    null,
];

const toUnnamedFnDomainFinding: TNodeFindingStep<
    "domain is not a named tuple reference",
    "reference a named tuple alias as the stage domain"
> = (...args) => [
    args[0],
    "T8",
    "domain is not a named tuple reference",
    "reference a named tuple alias as the stage domain",
    null,
];

const toArrayHeadFinding: TNodeFindingStep<
    "rest over an unbounded container head",
    "a stage domain is a fixed positional named tuple"
> = (...args) => [
    args[0],
    "T8",
    "rest over an unbounded container head",
    "a stage domain is a fixed positional named tuple",
    null,
];

const toOpaqueDomainFinding: TFnFactFindingStep<
    "stage domain resolves to no decidable form",
    "reference a named alias resolving to a concrete tuple"
> = (...args) => [
    args[0][0],
    "T8",
    "stage domain resolves to no decidable form",
    "reference a named alias resolving to a concrete tuple",
    null,
];

const toOpaqueCodomainFinding: TFnFactFindingStep<
    "codomain resolves to no decidable form",
    "name a codomain that resolves to a concrete form"
> = (...args) => [
    args[0][0],
    "T8",
    "codomain resolves to no decidable form",
    "name a codomain that resolves to a concrete form",
    null,
];

const toWideArrayBoundFinding: TFnFactFindingStep<
    "variadic bound erases call-site literal inference",
    "bound the variadic by the kind it carries"
> = (...args) => [
    args[0][0],
    "T8",
    "variadic bound erases call-site literal inference",
    "bound the variadic by the kind it carries",
    null,
];

const toNonPositionalFinding: TFnFactFindingStep<
    "parameter domain bound is not a positional product",
    "bound the domain parameter by a tuple or array kind"
> = (...args) => [
    args[0][0],
    "T8",
    "parameter domain bound is not a positional product",
    "bound the domain parameter by a tuple or array kind",
    null,
];

const toNonTupleDomainFinding: TFnFactFindingStep<
    "stage domain does not resolve to a tuple",
    "declare the positional tuple and reference it by name"
> = (...args) => [
    args[0][0],
    "T8",
    "stage domain does not resolve to a tuple",
    "declare the positional tuple and reference it by name",
    null,
];

const toWidenedCodomainFinding: TFnFactFindingStep<
    "finite codomain exceeds the domain cardinality",
    "narrow the codomain to its realisable constituents"
> = (...args) => [
    args[0][0],
    "T8",
    "finite codomain exceeds the domain cardinality",
    "narrow the codomain to its realisable constituents",
    null,
];

const voidCodomainArm: TNativeFileArmStep = (...args) => {
    const bag: Array<INativeNode> = nodesUnder(args[0])[0];
    const hits: Array<INativeNode> = bag.filter(isVoidCodomain);
    const found: TNativeFindingList = hits.map(toVoidCodomainFinding);
    return [found, args[1]];
};

const undefCodomainArm: TNativeFileArmStep = (...args) => {
    const bag: Array<INativeNode> = nodesUnder(args[0])[0];
    const hits: Array<INativeNode> = bag.filter(isUndefCodomain);
    const found: TNativeFindingList = hits.map(toUndefCodomainFinding);
    return [found, args[1]];
};

const paramlessArm: TNativeFileArmStep = (...args) => {
    const bag: Array<INativeNode> = nodesUnder(args[0])[0];
    const hits: Array<INativeNode> = bag.filter(isParamlessStage);
    const found: TNativeFindingList = hits.map(toParamlessFinding);
    return [found, args[1]];
};

const multiParamArm: TNativeFileArmStep = (...args) => {
    const bag: Array<INativeNode> = nodesUnder(args[0])[0];
    const hits: Array<INativeNode> = bag.filter(isMultiParamStage);
    const found: TNativeFindingList = hits.map(toMultiParamFinding);
    return [found, args[1]];
};

const namedParamArm: TNativeFileArmStep = (...args) => {
    const bag: Array<INativeNode> = nodesUnder(args[0])[0];
    const hits: Array<INativeNode> = bag.filter(isNamedParam);
    const found: TNativeFindingList = hits.map(toNamedParamFinding);
    return [found, args[1]];
};

const bareRestArm: TNativeFileArmStep = (...args) => {
    const bag: Array<INativeNode> = nodesUnder(args[0])[0];
    const hits: Array<INativeNode> = bag.filter(isBareRestParam);
    const found: TNativeFindingList = hits.map(toBareRestFinding);
    return [found, args[1]];
};

const inlineTupleArm: TNativeFileArmStep = (...args) => {
    const bag: Array<INativeNode> = nodesUnder(args[0])[0];
    const hits: Array<INativeNode> = bag.filter(isInlineTupleDomain);
    const found: TNativeFindingList = hits.map(toInlineTupleFinding);
    return [found, args[1]];
};

const unnamedDomainArm: TNativeFileArmStep = (...args) => {
    const bag: Array<INativeNode> = nodesUnder(args[0])[0];
    const hits: Array<INativeNode> = bag.filter(isUnnamedDomain);
    const found: TNativeFindingList = hits.map(toUnnamedFnDomainFinding);
    return [found, args[1]];
};

const arrayHeadArm: TNativeFileArmStep = (...args) => {
    const bag: Array<INativeNode> = nodesUnder(args[0])[0];
    const hits: Array<INativeNode> = bag.filter(isArrayHeadDomain);
    const found: TNativeFindingList = hits.map(toArrayHeadFinding);
    return [found, args[1]];
};

const siteOfNode: TSiteStep = (...args) => {
    const home: ReturnType<INativeNode["getSourceFile"]> = args[0]
        .getSourceFile();
    const start: ReturnType<INativeNode["getStart"]> = args[0].getStart();
    const rooted: TNativeIsNodeStep = parentIsKind(SyntaxKind.SourceFile);
    const top: ReturnType<TNativeIsNodeStep> = rooted(args[0]);
    const site: TFormSite = [home.fileName, start, top];
    return [site, args[0]];
};

const keptFnFact: TKeptFnFactStep = (...args) =>
    args[1] ? [args[0]] : [];

const foldFnFact: TFnFoldStep = (...args) => {
    const held: ReturnType<TSiteStep> = siteOfNode(args[1]);
    const site: TFormSite = held[0];
    const opaqueDHit: ReturnType<TContextProbeStep> = isOpaqueDomain(
        args[0][0],
        args[1],
    );
    const opaqueD: Array<TFnFact> = keptFnFact(
        [args[1], site, "opaque-domain"],
        opaqueDHit,
    );
    const opaqueCHit: ReturnType<TContextProbeStep> = isOpaqueCodomain(
        args[0][0],
        args[1],
    );
    const opaqueC: Array<TFnFact> = keptFnFact(
        [args[1], site, "opaque-codomain"],
        opaqueCHit,
    );
    const wideHit: ReturnType<TContextProbeStep> = isWideArrayBound(
        args[0][0],
        args[1],
    );
    const wide: Array<TFnFact> = keptFnFact(
        [args[1], site, "wide-array-bound"],
        wideHit,
    );
    const positionalHit: ReturnType<TContextProbeStep> = isNonPositionalBound(
        args[0][0],
        args[1],
    );
    const positional: Array<TFnFact> = keptFnFact(
        [args[1], site, "non-positional"],
        positionalHit,
    );
    const tupledHit: ReturnType<TContextProbeStep> = isNonTupleDomain(
        args[0][0],
        args[1],
    );
    const tupled: Array<TFnFact> = keptFnFact(
        [args[1], site, "non-tuple"],
        tupledHit,
    );
    const widenedHit: ReturnType<TContextProbeStep> = isWidenedCodomain(
        args[0][0],
        args[1],
    );
    const widened: Array<TFnFact> = keptFnFact(
        [args[1], site, "widened-codomain"],
        widenedHit,
    );
    const grown: Array<TFnFact> = args[0][1].concat(
        opaqueD,
        opaqueC,
        wide,
        positional,
        tupled,
        widened,
    );
    return [args[0][0], grown];
};

const collectFnTypeFacts: TFnFactsStep = (...args) => {
    const names: Array<string> = args[0].program.getSourceFileNames()
        .slice();
    const owned: TIsTextStep = ownFileName(args[0].program);
    const kept: Array<string> = names.filter(owned);
    const seeded: ReturnType<TFileFoldStep> = [args[0].program, []];
    const folded: ReturnType<TFileFoldStep> = kept
        .reduce(foldFiles, seeded);
    const files: Array<INativeSourceFile> = folded[1];
    const bags: Array<INativeNode> = files
        .map(nodesUnder)
        .flatMap(drainBagNodes);
    const factSeed: ReturnType<TFnFoldStep> = [args[0].checker, []];
    const factFold: ReturnType<TFnFoldStep> = bags
        .reduce(foldFnFact, factSeed);
    return [factFold[1], args[0]];
};

const atFnPath: TFnPathStage = (...args) =>
    (...fact) => fact[0][1][0] === args[0];

const withArmId: TFactIdStage = (...args) =>
    (...fact) => fact[0][2] === args[0];

const factsFor: TFnFactsPickStep = (...args) => {
    const here: TFactProbeStep = atFnPath(args[1]);
    const tagged: TFactProbeStep = withArmId(args[2]);
    return args[0].filter(here).filter(tagged);
};

const opaqueDomainArm: TFnArmStep = (...args) => {
    const mine: Array<TFnFact> = factsFor(args[0], args[1], "opaque-domain");
    const found: TNativeFindingList = mine.map(toOpaqueDomainFinding);
    return [found, args[1]];
};

const opaqueCodomainArm: TFnArmStep = (...args) => {
    const mine: Array<TFnFact> = factsFor(
        args[0],
        args[1],
        "opaque-codomain",
    );
    const found: TNativeFindingList = mine.map(toOpaqueCodomainFinding);
    return [found, args[1]];
};

const wideArrayBoundArm: TFnArmStep = (...args) => {
    const mine: Array<TFnFact> = factsFor(
        args[0],
        args[1],
        "wide-array-bound",
    );
    const found: TNativeFindingList = mine.map(toWideArrayBoundFinding);
    return [found, args[1]];
};

const nonPositionalArm: TFnArmStep = (...args) => {
    const mine: Array<TFnFact> = factsFor(args[0], args[1], "non-positional");
    const found: TNativeFindingList = mine.map(toNonPositionalFinding);
    return [found, args[1]];
};

const nonTupleDomainArm: TFnArmStep = (...args) => {
    const mine: Array<TFnFact> = factsFor(args[0], args[1], "non-tuple");
    const found: TNativeFindingList = mine.map(toNonTupleDomainFinding);
    return [found, args[1]];
};

const widenedCodomainArm: TFnArmStep = (...args) => {
    const mine: Array<TFnFact> = factsFor(
        args[0],
        args[1],
        "widened-codomain",
    );
    const found: TNativeFindingList = mine.map(toWidenedCodomainFinding);
    return [found, args[1]];
};

const codomainFindings: TNativeFileArmStep = (...args) => {
    const empty: ReturnType<TNativeFileArmStep> = voidCodomainArm(
        args[0],
        args[1],
    );
    const absent: ReturnType<TNativeFileArmStep> = undefCodomainArm(
        args[0],
        args[1],
    );
    const bare: ReturnType<TNativeFileArmStep> = paramlessArm(
        args[0],
        args[1],
    );
    const many: ReturnType<TNativeFileArmStep> = multiParamArm(
        args[0],
        args[1],
    );
    const named: ReturnType<TNativeFileArmStep> = namedParamArm(
        args[0],
        args[1],
    );
    const merged: TNativeFindingList = empty[0].concat(
        absent[0],
        bare[0],
        many[0],
        named[0],
    );
    return [merged, args[1]];
};

const domainFindings: TNativeFileArmStep = (...args) => {
    const rested: ReturnType<TNativeFileArmStep> = bareRestArm(
        args[0],
        args[1],
    );
    const inlined: ReturnType<TNativeFileArmStep> = inlineTupleArm(
        args[0],
        args[1],
    );
    const unnamed: ReturnType<TNativeFileArmStep> = unnamedDomainArm(
        args[0],
        args[1],
    );
    const listed: ReturnType<TNativeFileArmStep> = arrayHeadArm(
        args[0],
        args[1],
    );
    const merged: TNativeFindingList = rested[0].concat(
        inlined[0],
        unnamed[0],
        listed[0],
    );
    return [merged, args[1]];
};

const validFnTypeLint: TNativeFileArmStep = (...args) => {
    const codomains: ReturnType<TNativeFileArmStep> = codomainFindings(
        args[0],
        args[1],
    );
    const domains: ReturnType<TNativeFileArmStep> = domainFindings(
        args[0],
        args[1],
    );
    const merged: TNativeFindingList = codomains[0].concat(domains[0]);
    return [merged, args[1]];
};

const carriedDomainFindings: TFnArmStep = (...args) => {
    const opaqueD: ReturnType<TFnArmStep> = opaqueDomainArm(
        args[0],
        args[1],
    );
    const opaqueC: ReturnType<TFnArmStep> = opaqueCodomainArm(
        args[0],
        args[1],
    );
    const wide: ReturnType<TFnArmStep> = wideArrayBoundArm(
        args[0],
        args[1],
    );
    const merged: TNativeFindingList = opaqueD[0].concat(
        opaqueC[0],
        wide[0],
    );
    return [merged, args[1]];
};

const carriedBoundFindings: TFnArmStep = (...args) => {
    const positional: ReturnType<TFnArmStep> = nonPositionalArm(
        args[0],
        args[1],
    );
    const tupled: ReturnType<TFnArmStep> = nonTupleDomainArm(
        args[0],
        args[1],
    );
    const widened: ReturnType<TFnArmStep> = widenedCodomainArm(
        args[0],
        args[1],
    );
    const merged: TNativeFindingList = positional[0].concat(
        tupled[0],
        widened[0],
    );
    return [merged, args[1]];
};

const validFnTypeCarriedLint: TFnArmStep = (...args) => {
    const domains: ReturnType<TFnArmStep> = carriedDomainFindings(
        args[0],
        args[1],
    );
    const bounds: ReturnType<TFnArmStep> = carriedBoundFindings(
        args[0],
        args[1],
    );
    const merged: TNativeFindingList = domains[0].concat(bounds[0]);
    return [merged, args[1]];
};
export { collectFnTypeFacts, validFnTypeCarriedLint, validFnTypeLint };
