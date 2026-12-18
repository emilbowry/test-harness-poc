import { SyntaxKind } from "typescript7/unstable/ast";
import { isTypeAliasDeclaration } from "typescript7/unstable/ast/is";
import type {
    INativeNode,
    INativeSourceFile,
} from "../../../engine/native/native.interfaces.ts";
import { parentKindOf } from "../../../engine/native/native.ts";
import type {
    TNativeIsNodeStep,
} from "../../../engine/native/native.types.ts";
import {
    foldFiles,
    nodesUnder,
    ownFileName,
} from "../dedupe/dedupe.ts";
import type { IAliasDecl } from "../dedupe/dedupe.interfaces.ts";
import type {
    TFetchedTypes,
    TFileFoldStep,
    TFormSite,
    TMaybeNativeType,
    TMaybeTypeProbeStep,
    TNativeFindingList,
    TOrdinalStep,
} from "../dedupe/dedupe.types.ts";
import type {
    TIsTextStep,
} from "../provenance-comments/provenance-comments.types.ts";
import { drainBagNodes } from "../refine/refine.ts";
import { headMatchesIn } from "../totality/totality.ts";
import { isArrowAlias } from "../unify/unify.ts";
import {
    andPairOf,
    hasAncestorKindFor,
    heldParentOf,
    isCodomainNodeProbe,
    isFloorAtomType,
    kindHeldFor,
    orPairOf,
} from "../parametric-flow/parametric-flow.ts";
import type {
    THeldParentStep,
} from "../parametric-flow/parametric-flow.types.ts";
import { notAndOf, treeUnderHeld } from "../valid-mapped-pi/valid-mapped-pi.ts";
import type {
    TFetchedProbeStep,
    TFlagPairStep,
    TMaybeNodeProbeStep,
    TTreeHeldStep,
} from "../valid-mapped-pi/valid-mapped-pi.types.ts";
import { headTextsOf } from "../totality/totality.ts";
import type {
    TCodomainOnlyStep,
    TDeadParamStep,
    TFiatQuantifiedStep,
    TPigeonHoleStep,
    TRelevantArmStep,
    TRelevantFact,
    TRelevantFactProbeStep,
    TRelevantFactsStep,
    TRelevantFoldStep,
    TRelevantPathStage,
    TVacuousParamStep,
} from "./relevant-type-params.types.ts";

const isDomainRefDeep: TNativeIsNodeStep = (...args) => {
    const up: TNativeIsNodeStep = hasAncestorKindFor(SyntaxKind.Parameter);
    const isRef: ReturnType<TNativeIsNodeStep> = args[0].kind ===
        SyntaxKind.TypeReference;
    return isRef && up(args[0]);
};

const isInFnRefDeep: TNativeIsNodeStep = (...args) => {
    const up: TNativeIsNodeStep = hasAncestorKindFor(
        SyntaxKind.FunctionType,
    );
    const isRef: ReturnType<TNativeIsNodeStep> = args[0].kind ===
        SyntaxKind.TypeReference;
    return isRef && up(args[0]);
};

const isCodomainRefDeep: TNativeIsNodeStep = (...args) => {
    const up: TNativeIsNodeStep = hasAncestorKindFor(SyntaxKind.Parameter);
    const inFn: ReturnType<TNativeIsNodeStep> = isInFnRefDeep(args[0]);
    return inFn && !up(args[0]);
};

const parentAliasOrFn: TNativeIsNodeStep = (...args) => {
    const held: ReturnType<THeldParentStep> = heldParentOf(args[0]);
    const aliasHeld: TMaybeNodeProbeStep = kindHeldFor(
        SyntaxKind.TypeAliasDeclaration,
    );
    const fnHeld: TMaybeNodeProbeStep = kindHeldFor(
        SyntaxKind.FunctionType,
    );
    const onAlias: ReturnType<TMaybeNodeProbeStep> = aliasHeld(held[0]);
    return onAlias || fnHeld(held[0]);
};

const isRelevantParamNode: TNativeIsNodeStep = (...args) => {
    const isParam: ReturnType<TNativeIsNodeStep> = args[0].kind ===
        SyntaxKind.TypeParameter;
    return isParam && parentAliasOrFn(args[0]);
};

const isDeclaredInnerNode: TNativeIsNodeStep = (...args) => {
    const held: ReturnType<THeldParentStep> = heldParentOf(args[0]);
    const fnHeld: TMaybeNodeProbeStep = kindHeldFor(
        SyntaxKind.FunctionType,
    );
    return fnHeld(held[0]);
};

const domainCountOf: TOrdinalStep = (...args) => {
    const heads: Array<string> = headTextsOf(args[1])[0];
    const headProbe: TNativeIsNodeStep = headMatchesIn(heads);
    const doms: Array<INativeNode> = args[0].filter(isDomainRefDeep);
    const matched: Array<INativeNode> = doms.filter(headProbe);
    return matched.length;
};

const codomainCountOf: TOrdinalStep = (...args) => {
    const heads: Array<string> = headTextsOf(args[1])[0];
    const headProbe: TNativeIsNodeStep = headMatchesIn(heads);
    const cods: Array<INativeNode> = args[0].filter(isCodomainRefDeep);
    const matched: Array<INativeNode> = cods.filter(headProbe);
    return matched.length;
};

const deadParamProbe: TNativeIsNodeStep = (...args) => {
    const held: ReturnType<THeldParentStep> = heldParentOf(args[0]);
    const scope: ReturnType<TTreeHeldStep> = treeUnderHeld(held[0]);
    const doms: ReturnType<TOrdinalStep> = domainCountOf(scope[0], args[0]);
    const cods: ReturnType<TOrdinalStep> = codomainCountOf(
        scope[0],
        args[0],
    );
    return doms === 0 && cods === 0;
};

const codomainOnlyRecordProbe: TNativeIsNodeStep = (...args) => {
    const held: ReturnType<THeldParentStep> = heldParentOf(args[0]);
    const scope: ReturnType<TTreeHeldStep> = treeUnderHeld(held[0]);
    const doms: ReturnType<TOrdinalStep> = domainCountOf(scope[0], args[0]);
    const cods: ReturnType<TOrdinalStep> = codomainCountOf(
        scope[0],
        args[0],
    );
    return doms === 0 && cods > 0;
};

const codomainOnlyProbe: TNativeIsNodeStep = (...args) =>
    isDeclaredInnerNode(args[0]) && codomainOnlyRecordProbe(args[0]);

const vacuousRecordProbe: TNativeIsNodeStep = (...args) => {
    const held: ReturnType<THeldParentStep> = heldParentOf(args[0]);
    const scope: ReturnType<TTreeHeldStep> = treeUnderHeld(held[0]);
    const doms: ReturnType<TOrdinalStep> = domainCountOf(scope[0], args[0]);
    const cods: ReturnType<TOrdinalStep> = codomainCountOf(
        scope[0],
        args[0],
    );
    return doms === 1 && cods === 0;
};

const vacuousProbe: TNativeIsNodeStep = (...args) =>
    isDeclaredInnerNode(args[0]) && vacuousRecordProbe(args[0]);

const familialProbe: TNativeIsNodeStep = (...args) => {
    const held: ReturnType<THeldParentStep> = heldParentOf(args[0]);
    const scope: ReturnType<TTreeHeldStep> = treeUnderHeld(held[0]);
    const doms: ReturnType<TOrdinalStep> = domainCountOf(scope[0], args[0]);
    const cods: ReturnType<TOrdinalStep> = codomainCountOf(
        scope[0],
        args[0],
    );
    return doms > 0 && cods > 0;
};

const terminalReturnProbe: TNativeIsNodeStep = (...args) => {
    const isCod: ReturnType<TNativeIsNodeStep> = isCodomainNodeProbe(
        args[0],
    );
    const notFn: ReturnType<TNativeIsNodeStep> = args[0].kind !==
        SyntaxKind.FunctionType;
    return isCod && notFn;
};

const floorMaybeOf: TMaybeTypeProbeStep = (...args) =>
    args[0] !== null && isFloorAtomType(args[0]);

const isFloorFetched: TFetchedProbeStep = (...args) => {
    const held: TMaybeNativeType = args[0] ?? null;
    return floorMaybeOf(held);
};

const foldRelevantFact: TRelevantFoldStep = (...args) => {
    const bag: Array<INativeNode> = nodesUnder(args[1])[0];
    const params: Array<INativeNode> = bag.filter(isRelevantParamNode);
    const dead: ReturnType<TNativeIsNodeStep> = params
        .some(deadParamProbe);
    const codomainOnly: ReturnType<TNativeIsNodeStep> = params
        .some(codomainOnlyProbe);
    const vacuous: ReturnType<TNativeIsNodeStep> = params
        .some(vacuousProbe);
    const familial: ReturnType<TNativeIsNodeStep> = params
        .some(familialProbe);
    const paramed: ReturnType<TNativeIsNodeStep> = params.length > 0;
    const issueA: ReturnType<TFlagPairStep> = orPairOf(dead, codomainOnly);
    const issue: ReturnType<TFlagPairStep> = orPairOf(issueA, vacuous);
    const clean: ReturnType<TFlagPairStep> = notAndOf(paramed, issue);
    const nonFamily: ReturnType<TFlagPairStep> = notAndOf(clean, familial);
    const terms: Array<INativeNode> = bag.filter(terminalReturnProbe);
    const fetched: TFetchedTypes = args[0][0].getTypeAtLocation(terms);
    const floorCod: ReturnType<TFetchedProbeStep> = fetched
        .some(isFloorFetched);
    const pigeon: ReturnType<TFlagPairStep> = andPairOf(
        nonFamily,
        floorCod,
    );
    const fiat: ReturnType<TFlagPairStep> = notAndOf(nonFamily, floorCod);
    const home: ReturnType<INativeNode["getSourceFile"]> = args[1]
        .getSourceFile();
    const start: ReturnType<INativeNode["getStart"]> = args[1].getStart();
    const top: ReturnType<TNativeIsNodeStep> = parentKindOf(args[1]) ===
        SyntaxKind.SourceFile;
    const site: TFormSite = [home.fileName, start, top];
    const fact: TRelevantFact = [
        args[1],
        site,
        dead,
        codomainOnly,
        vacuous,
        pigeon,
        fiat,
    ];
    const facts: Array<TRelevantFact> = args[0][1].concat([fact]);
    return [args[0][0], facts];
};

const collectRelevantFacts: TRelevantFactsStep = (...args) => {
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
    const aliases: Array<IAliasDecl> = bags.filter(isTypeAliasDeclaration);
    const arrows: Array<IAliasDecl> = aliases.filter(isArrowAlias);
    const factSeed: ReturnType<TRelevantFoldStep> = [args[0].checker, []];
    const factFold: ReturnType<TRelevantFoldStep> = arrows
        .reduce(foldRelevantFact, factSeed);
    return [factFold[1], args[0]];
};

const atRelevantPath: TRelevantPathStage = (...args) =>
    (...fact) => fact[0][1][0] === args[0];

const isDeadFact: TRelevantFactProbeStep = (...args) => args[0][2];

const isCodomainOnlyFact: TRelevantFactProbeStep = (...args) => args[0][3];

const isVacuousFact: TRelevantFactProbeStep = (...args) => args[0][4];

const isPigeonFact: TRelevantFactProbeStep = (...args) => args[0][5];

const isFiatFact: TRelevantFactProbeStep = (...args) => args[0][6];

const toDeadFinding: TDeadParamStep = (...args) => [
    args[0][0],
    "T8",
    "declared type parameter occurs nowhere",
    "delete the dead quantifier or give it a domain slot",
    null,
];

const toCodomainOnlyFinding: TCodomainOnlyStep = (...args) => [
    args[0][0],
    "T8",
    "type parameter is uninferable at every call site",
    "give the variable a domain occurrence to pin it",
    null,
];

const toVacuousFinding: TVacuousParamStep = (...args) => [
    args[0][0],
    "T8",
    "type parameter correlates nothing beyond its bound",
    "flow it to the codomain or drop the quantifier",
    null,
];

const toPigeonHoleFinding: TPigeonHoleStep = (...args) => [
    args[0][0],
    "T8",
    "quantified domain against the infinite floor codomain",
    "the floor licenses the monomorphic wide form only",
    null,
];

const toFiatQuantifiedFinding: TFiatQuantifiedStep = (...args) => [
    args[0][0],
    "T8",
    "no declared variable spans domain and codomain",
    "make the codomain a family over a domain variable",
    null,
];

const relevantTypeParamsLint: TRelevantArmStep = (...args) => {
    const here: TRelevantFactProbeStep = atRelevantPath(args[1]);
    const mine: Array<TRelevantFact> = args[0].filter(here);
    const deadFound: TNativeFindingList = mine
        .filter(isDeadFact)
        .map(toDeadFinding);
    const codomainFound: TNativeFindingList = mine
        .filter(isCodomainOnlyFact)
        .map(toCodomainOnlyFinding);
    const vacuousFound: TNativeFindingList = mine
        .filter(isVacuousFact)
        .map(toVacuousFinding);
    const pigeonFound: TNativeFindingList = mine
        .filter(isPigeonFact)
        .map(toPigeonHoleFinding);
    const fiatFound: TNativeFindingList = mine
        .filter(isFiatFact)
        .map(toFiatQuantifiedFinding);
    const merged: TNativeFindingList = deadFound.concat(
        codomainFound,
        vacuousFound,
        pigeonFound,
        fiatFound,
    );
    return [merged, args[1]];
};
export { collectRelevantFacts, relevantTypeParamsLint };
