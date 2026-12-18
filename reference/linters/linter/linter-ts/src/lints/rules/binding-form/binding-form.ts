import { NodeFlags, SyntaxKind } from "typescript7/unstable/ast";
import { isVariableDeclaration } from "typescript7/unstable/ast/is";
import type {
    INativeNode,
    INativeSourceFile,
} from "../../../engine/native/native.interfaces.ts";
import {
    kindProbe,
    parentKindOf,
} from "../../../engine/native/native.ts";
import type {
    TNativeIsNodeStep,
    TNativeNodeNumStep,
} from "../../../engine/native/native.types.ts";
import type {
    TContextProbeStep,
} from "../defined-literals/defined-literals.types.ts";
import {
    foldFiles,
    isOpaqueFlags,
    nodesUnder,
    ownFileName,
} from "../dedupe/dedupe.ts";
import type {
    TFetchedTypes,
    TNodeFindingStep,
    TFileFoldStep,
    TFormSite,
    TMaybeNativeType,
    TMaybeTypeProbeStep,
    TNativeFindingList,
} from "../dedupe/dedupe.types.ts";
import { isKeywordKind } from "../no-identity-alias/no-identity-alias.ts";
import {
    sigCountOfMaybe,
} from "../no-overloads/no-overloads.ts";
import type {
    TMaybeSigCountStep,
} from "../../shared/type-bound.types.ts";
import {
    andPairOf,
    orPairOf,
} from "../parametric-flow/parametric-flow.ts";
import type {
    TIsTextStep,
} from "../provenance-comments/provenance-comments.types.ts";
import { childBagOf, drainBagNodes } from "../refine/refine.ts";
import type {
    TCssNodeStage,
} from "../styles-in-style-files/styles-in-style-files.types.ts";
import type { TNativeFileArmStep } from "../totality/totality.types.ts";
import type {
} from "../staged-arrow/staged-arrow.types.ts";
import type {
    TAliasArmStep,
    TAliasFactsStep,
    TAliasFoldStep,
    TKeptAliasStep,
} from "../types-in-type-files/types-in-type-files.types.ts";
import { atDomainPath } from "../valid-mapped-pi/valid-mapped-pi.ts";
import type {
    TDomainFact,
    TDomainFactProbeStep,
} from "../valid-mapped-pi/valid-mapped-pi.types.ts";
import type {
    TArrowsStep,
    TUnresolvableStep,
} from "./binding-form.types.ts";
import type {
    TFactFindingStep,
} from "../valid-mapped-pi/valid-mapped-pi.types.ts";

const constMaskOf: TNativeNodeNumStep = (...args) =>
    args[0].flags & NodeFlags.Const;

const isMutableList: TNativeIsNodeStep = (...args) => {
    const mask: ReturnType<TNativeNodeNumStep> = constMaskOf(args[0].parent);
    return mask === 0;
};

const isInDeclarationList: TNativeIsNodeStep = (...args) =>
    parentKindOf(args[0]) === SyntaxKind.VariableDeclarationList;

const isListedDeclaration: TNativeIsNodeStep = (...args) => {
    const decl: ReturnType<TNativeIsNodeStep> = isVariableDeclaration(
        args[0],
    );
    const listed: ReturnType<TNativeIsNodeStep> = isInDeclarationList(
        args[0],
    );
    return andPairOf(decl, listed);
};

const isNonConstDeclaration: TNativeIsNodeStep = (...args) => {
    const decl: ReturnType<TNativeIsNodeStep> = isListedDeclaration(args[0]);
    const mutable: ReturnType<TNativeIsNodeStep> = isMutableList(args[0]);
    return andPairOf(decl, mutable);
};

const namesDeclaration: TNativeIsNodeStep = (...args) =>
    isVariableDeclaration(args[0].parent) &&
        args[0].parent.name === args[0];

const namesBindingIdentifier: TNativeIsNodeStep = (...args) => {
    const named: ReturnType<TNativeIsNodeStep> = namesDeclaration(args[0]);
    const plain: ReturnType<TNativeIsNodeStep> = args[0].kind ===
        SyntaxKind.Identifier;
    return andPairOf(named, plain);
};

const declHasAnnotation: TNativeIsNodeStep = (...args) =>
    isVariableDeclaration(args[0].parent) &&
        args[0].parent.type !== undefined;

const isBindingAnnotation: TNativeIsNodeStep = (...args) =>
    isVariableDeclaration(args[0].parent) &&
        args[0].parent.type === args[0];

const isBareBindingId: TNativeIsNodeStep = (...args) => {
    const named: ReturnType<TNativeIsNodeStep> = namesBindingIdentifier(
        args[0],
    );
    const bare: ReturnType<TNativeIsNodeStep> = !declHasAnnotation(args[0]);
    return andPairOf(named, bare);
};

const isUnannotatedBinding: TNativeIsNodeStep = (...args) =>
    isBareBindingId(args[0]);

const isWideScalarNode: TNativeIsNodeStep = (...args) => {
    const text: ReturnType<TNativeIsNodeStep> = args[0].kind ===
        SyntaxKind.StringKeyword;
    const count: ReturnType<TNativeIsNodeStep> = args[0].kind ===
        SyntaxKind.NumberKeyword;
    return orPairOf(text, count);
};

const isLiteralExpr: TNativeIsNodeStep = (...args) => {
    const text: ReturnType<TNativeIsNodeStep> = args[0].kind ===
        SyntaxKind.StringLiteral;
    const count: ReturnType<TNativeIsNodeStep> = args[0].kind ===
        SyntaxKind.NumericLiteral;
    return orPairOf(text, count);
};

const hasLiteralInit: TNativeIsNodeStep = (...args) => {
    const kids: Array<INativeNode> = childBagOf(args[0].parent)[0];
    return kids.some(isLiteralExpr);
};

const isScalarAnnotation: TNativeIsNodeStep = (...args) => {
    const annot: ReturnType<TNativeIsNodeStep> = isBindingAnnotation(
        args[0],
    );
    const wide: ReturnType<TNativeIsNodeStep> = isWideScalarNode(args[0]);
    return andPairOf(annot, wide);
};

const isWidenedLiteral: TNativeIsNodeStep = (...args) => {
    const scalar: ReturnType<TNativeIsNodeStep> = isScalarAnnotation(
        args[0],
    );
    const seeded: ReturnType<TNativeIsNodeStep> = hasLiteralInit(args[0]);
    return andPairOf(scalar, seeded);
};

const isKeywordAnnotation: TNativeIsNodeStep = (...args) => {
    const annot: ReturnType<TNativeIsNodeStep> = isBindingAnnotation(
        args[0],
    );
    const keyword: ReturnType<TNativeIsNodeStep> = isKeywordKind(args[0]);
    return andPairOf(annot, keyword);
};

const isPlainKeywordAnnot: TNativeIsNodeStep = (...args) => {
    const keyword: ReturnType<TNativeIsNodeStep> = isKeywordAnnotation(
        args[0],
    );
    const plain: ReturnType<TNativeIsNodeStep> = !isWidenedLiteral(args[0]);
    return andPairOf(keyword, plain);
};

const isLegalAnnotShape: TNativeIsNodeStep = (...args) => {
    const named: ReturnType<TNativeIsNodeStep> = args[0].kind ===
        SyntaxKind.TypeReference;
    const literal: ReturnType<TNativeIsNodeStep> = args[0].kind ===
        SyntaxKind.LiteralType;
    return orPairOf(named, literal);
};

const isIllegalAnnotation: TNativeIsNodeStep = (...args) => {
    const annot: ReturnType<TNativeIsNodeStep> = isBindingAnnotation(
        args[0],
    );
    const stray: ReturnType<TNativeIsNodeStep> = !isLegalAnnotShape(args[0]);
    return andPairOf(annot, stray);
};

const isCompositeAnnotation: TNativeIsNodeStep = (...args) => {
    const stray: ReturnType<TNativeIsNodeStep> = isIllegalAnnotation(
        args[0],
    );
    const shaped: ReturnType<TNativeIsNodeStep> = !isKeywordAnnotation(
        args[0],
    );
    return andPairOf(stray, shaped);
};

const isLiteralBuild: TNativeIsNodeStep = (...args) => {
    const record: ReturnType<TNativeIsNodeStep> = args[0].kind ===
        SyntaxKind.ObjectLiteralExpression;
    const list: ReturnType<TNativeIsNodeStep> = args[0].kind ===
        SyntaxKind.ArrayLiteralExpression;
    return orPairOf(record, list);
};

const buildsLiteral: TNativeIsNodeStep = (...args) => {
    const bag: Array<INativeNode> = nodesUnder(args[0])[0];
    return bag.some(isLiteralBuild);
};

const isVdInitArrow: TNativeIsNodeStep = (...args) => {
    const arrow: ReturnType<TNativeIsNodeStep> = args[0].kind ===
        SyntaxKind.ArrowFunction;
    const owned: ReturnType<TNativeIsNodeStep> = parentKindOf(args[0]) ===
        SyntaxKind.VariableDeclaration;
    return andPairOf(arrow, owned);
};

const isConstructingArrow: TNativeIsNodeStep = (...args) => {
    const init: ReturnType<TNativeIsNodeStep> = isVdInitArrow(args[0]);
    const built: ReturnType<TNativeIsNodeStep> = buildsLiteral(args[0]);
    return andPairOf(init, built);
};

const isWideMaybeType: TMaybeTypeProbeStep = (...args) =>
    args[0] !== null && isOpaqueFlags(args[0]);

const resolvesWide: TContextProbeStep = (...args) => {
    const got: TFetchedTypes = args[0].getTypeAtLocation([args[1]]);
    const held: TMaybeNativeType = got[0] ?? null;
    return isWideMaybeType(held);
};

const isWideTypeFor: TCssNodeStage = (...args) =>
    (...node) => {
        const opaque: ReturnType<TNativeIsNodeStep> = resolvesWide(
            args[0],
            node[0],
        );
        const record: ReturnType<TNativeIsNodeStep> = node[0].kind ===
            SyntaxKind.ObjectKeyword;
        return orPairOf(opaque, record);
    };

const hasWideCodomainFor: TCssNodeStage = (...args) =>
    (...node) => {
        const kids: Array<INativeNode> = childBagOf(node[0])[0];
        const last: Array<INativeNode> = kids.slice(-1);
        const probe: TNativeIsNodeStep = isWideTypeFor(args[0]);
        return last.some(probe);
    };

const isFnAnnotation: TNativeIsNodeStep = (...args) => {
    const annot: ReturnType<TNativeIsNodeStep> = isBindingAnnotation(
        args[0],
    );
    const fn: ReturnType<TNativeIsNodeStep> = args[0].kind ===
        SyntaxKind.FunctionType;
    return andPairOf(annot, fn);
};

const isWideCodomainFnFor: TCssNodeStage = (...args) =>
    (...node) => {
        const fn: ReturnType<TNativeIsNodeStep> = isFnAnnotation(node[0]);
        const probe: TNativeIsNodeStep = hasWideCodomainFor(args[0]);
        const wide: ReturnType<TNativeIsNodeStep> = probe(node[0]);
        return andPairOf(fn, wide);
    };

const emptySigsFor: TContextProbeStep = (...args) => {
    const got: TFetchedTypes = args[0].getTypeAtLocation([args[1]]);
    const held: TMaybeNativeType = got[0] ?? null;
    const count: ReturnType<TMaybeSigCountStep> = sigCountOfMaybe(
        args[0],
        held,
    );
    return count === 0;
};

const isUnresolvableAnnotFor: TCssNodeStage = (...args) =>
    (...node) => {
        const annot: ReturnType<TNativeIsNodeStep> = isBindingAnnotation(
            node[0],
        );
        const bare: ReturnType<TNativeIsNodeStep> = emptySigsFor(
            args[0],
            node[0],
        );
        return andPairOf(annot, bare);
    };

const hasWideCodomainSibling: TContextProbeStep = (...args) => {
    const kids: Array<INativeNode> = childBagOf(args[1].parent)[0];
    const probe: TNativeIsNodeStep = isWideCodomainFnFor(args[0]);
    return kids.some(probe);
};

const hasUnresolvableSibling: TContextProbeStep = (...args) => {
    const kids: Array<INativeNode> = childBagOf(args[1].parent)[0];
    const probe: TNativeIsNodeStep = isUnresolvableAnnotFor(args[0]);
    return kids.some(probe);
};

const toNonConstFinding: TNodeFindingStep<
    "let or var declaration is not a production",
    "declare const; mutable state lives in the one cell form"
> = (...args) => [
    args[0],
    "E1",
    "let or var declaration is not a production",
    "declare const; mutable state lives in the one cell form",
    null,
];

const toUnannotatedFinding: TNodeFindingStep<
    "binding without an explicit type annotation",
    "annotate every binding with a declared TName"
> = (...args) => [
    args[0],
    "E1",
    "binding without an explicit type annotation",
    "annotate every binding with a declared TName",
    null,
];

const toWidenedLiteralFinding: TNodeFindingStep<
    "literal initialiser bound at a widened bare keyword",
    "bind at the literal type or a literal-carrying alias"
> = (...args) => [
    args[0],
    "E1",
    "literal initialiser bound at a widened bare keyword",
    "bind at the literal type or a literal-carrying alias",
    null,
];

const toKeywordAnnotFinding: TNodeFindingStep<
    "bare keyword annotation on a binding",
    "annotate with a declared TName carrying a witness"
> = (...args) => [
    args[0],
    "E1",
    "bare keyword annotation on a binding",
    "annotate with a declared TName carrying a witness",
    null,
];

const toCompositeAnnotFinding: TNodeFindingStep<
    "inline composite annotation on a binding",
    "name the composite in the types file; annotate the name"
> = (...args) => [
    args[0],
    "E1",
    "inline composite annotation on a binding",
    "name the composite in the types file; annotate the name",
    null,
];

const toLostStructureFinding: TFactFindingStep<
    "arrow builds literal structure the codomain loses",
    "carry the construction in a witnessing codomain type"
> = (...args) => [
    args[0][0],
    "E1",
    "arrow builds literal structure the codomain loses",
    "carry the construction in a witnessing codomain type",
    null,
];

const toUnresolvableFinding: TUnresolvableStep = (...args) => [
    args[0][0],
    "E1",
    "binding annotation resolves to no return position",
    "point the annotation at a declared function alias",
    null,
];

const nonConstArm: TNativeFileArmStep = (...args) => {
    const bag: Array<INativeNode> = nodesUnder(args[0])[0];
    const hits: Array<INativeNode> = bag.filter(isNonConstDeclaration);
    const found: TNativeFindingList = hits.map(toNonConstFinding);
    return [found, args[1]];
};

const unannotatedArm: TNativeFileArmStep = (...args) => {
    const bag: Array<INativeNode> = nodesUnder(args[0])[0];
    const hits: Array<INativeNode> = bag.filter(isUnannotatedBinding);
    const found: TNativeFindingList = hits.map(toUnannotatedFinding);
    return [found, args[1]];
};

const widenedLiteralArm: TNativeFileArmStep = (...args) => {
    const bag: Array<INativeNode> = nodesUnder(args[0])[0];
    const hits: Array<INativeNode> = bag.filter(isWidenedLiteral);
    const found: TNativeFindingList = hits.map(toWidenedLiteralFinding);
    return [found, args[1]];
};

const keywordAnnotArm: TNativeFileArmStep = (...args) => {
    const bag: Array<INativeNode> = nodesUnder(args[0])[0];
    const hits: Array<INativeNode> = bag.filter(isPlainKeywordAnnot);
    const found: TNativeFindingList = hits.map(toKeywordAnnotFinding);
    return [found, args[1]];
};

const compositeAnnotArm: TNativeFileArmStep = (...args) => {
    const bag: Array<INativeNode> = nodesUnder(args[0])[0];
    const hits: Array<INativeNode> = bag.filter(isCompositeAnnotation);
    const found: TNativeFindingList = hits.map(toCompositeAnnotFinding);
    return [found, args[1]];
};

const bindingFormLint: TNativeFileArmStep = (...args) => {
    const consts: ReturnType<TNativeFileArmStep> = nonConstArm(
        args[0],
        args[1],
    );
    const bare: ReturnType<TNativeFileArmStep> = unannotatedArm(
        args[0],
        args[1],
    );
    const widened: ReturnType<TNativeFileArmStep> = widenedLiteralArm(
        args[0],
        args[1],
    );
    const keywords: ReturnType<TNativeFileArmStep> = keywordAnnotArm(
        args[0],
        args[1],
    );
    const composites: ReturnType<TNativeFileArmStep> = compositeAnnotArm(
        args[0],
        args[1],
    );
    const merged: TNativeFindingList = consts[0].concat(
        bare[0],
        widened[0],
        keywords[0],
        composites[0],
    );
    return [merged, args[1]];
};

const keptArrowFact: TKeptAliasStep = (...args) =>
    args[1] ? [args[0]] : [];

const foldLostFact: TAliasFoldStep = (...args) => {
    const hit: ReturnType<TContextProbeStep> = hasWideCodomainSibling(
        args[0][0],
        args[1],
    );
    const home: ReturnType<INativeNode["getSourceFile"]> = args[1]
        .getSourceFile();
    const start: ReturnType<INativeNode["getStart"]> = args[1].getStart();
    const top: ReturnType<TNativeIsNodeStep> = parentKindOf(args[1]) ===
        SyntaxKind.SourceFile;
    const site: TFormSite = [home.fileName, start, top];
    const fact: TDomainFact = [args[1], site];
    const kept: Array<TDomainFact> = keptArrowFact(fact, hit);
    const grown: Array<TDomainFact> = args[0][1].concat(kept);
    return [args[0][0], grown];
};

const foldUnresolvableFact: TAliasFoldStep = (...args) => {
    const hit: ReturnType<TContextProbeStep> = hasUnresolvableSibling(
        args[0][0],
        args[1],
    );
    const home: ReturnType<INativeNode["getSourceFile"]> = args[1]
        .getSourceFile();
    const start: ReturnType<INativeNode["getStart"]> = args[1].getStart();
    const top: ReturnType<TNativeIsNodeStep> = parentKindOf(args[1]) ===
        SyntaxKind.SourceFile;
    const site: TFormSite = [home.fileName, start, top];
    const fact: TDomainFact = [args[1], site];
    const kept: Array<TDomainFact> = keptArrowFact(fact, hit);
    const grown: Array<TDomainFact> = args[0][1].concat(kept);
    return [args[0][0], grown];
};

const constructingArrowsIn: TArrowsStep = (...args) => {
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
    const arrowProbe: TNativeIsNodeStep = kindProbe(
        SyntaxKind.ArrowFunction,
    );
    const arrows: Array<INativeNode> = bags.filter(arrowProbe);
    return [arrows.filter(isConstructingArrow), args[0]];
};

const collectLostFacts: TAliasFactsStep = (...args) => {
    const arrows: ReturnType<TArrowsStep> = constructingArrowsIn(args[0]);
    const seed: ReturnType<TAliasFoldStep> = [args[0].checker, []];
    const folded: ReturnType<TAliasFoldStep> = arrows[0]
        .reduce(foldLostFact, seed);
    return [folded[1], args[0]];
};

const collectUnresolvableFacts: TAliasFactsStep = (...args) => {
    const arrows: ReturnType<TArrowsStep> = constructingArrowsIn(args[0]);
    const seed: ReturnType<TAliasFoldStep> = [args[0].checker, []];
    const folded: ReturnType<TAliasFoldStep> = arrows[0]
        .reduce(foldUnresolvableFact, seed);
    return [folded[1], args[0]];
};

const lostStructureLint: TAliasArmStep = (...args) => {
    const here: TDomainFactProbeStep = atDomainPath(args[1]);
    const mine: Array<TDomainFact> = args[0].filter(here);
    const found: TNativeFindingList = mine.map(toLostStructureFinding);
    return [found, args[1]];
};

const unresolvableLint: TAliasArmStep = (...args) => {
    const here: TDomainFactProbeStep = atDomainPath(args[1]);
    const mine: Array<TDomainFact> = args[0].filter(here);
    const found: TNativeFindingList = mine.map(toUnresolvableFinding);
    return [found, args[1]];
};
export {
    bindingFormLint,
    collectLostFacts,
    collectUnresolvableFacts,
    lostStructureLint,
    unresolvableLint,
};
