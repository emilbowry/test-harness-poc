import { SyntaxKind } from "typescript7/unstable/ast";
import { isMappedTypeNode } from "typescript7/unstable/ast/is";
import { TypeFlags } from "typescript7/unstable/sync";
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
} from "../../../engine/native/native.types.ts";
import {
    foldFiles,
    nodesUnder,
    ownFileName,
} from "../dedupe/dedupe.ts";
import type {
    TFetchedTypes,
    TFileFoldStep,
    TFlagMaskStep,
    TFormSite,
    TMaybeNativeType,
    TMaybeTypeProbeStep,
    TNativeFindingList,
    TTypeProbeStep,
} from "../dedupe/dedupe.types.ts";
import type {
    TIsTextStep,
} from "../provenance-comments/provenance-comments.types.ts";
import { childBagOf, drainBagNodes } from "../refine/refine.ts";
import type { TMaybeNode } from "../refine/refine.types.ts";
import { headTextsOf } from "../totality/totality.ts";
import type {
    THeadDrainStep,
    TTextsNodeStage,
} from "../totality/totality.types.ts";
import { inTexts } from "../unify/unify.ts";
import type { IMappedDecl } from "./valid-mapped-pi.interfaces.ts";
import type {
    TDomainCandsStep,
    TDomainFact,
    TDomainFactProbeStep,
    TDomainFactStep,
    TDomainPathStage,
    TFetchedProbeStep,
    TFlagPairStep,
    THeldNodeStep,
    TMappedArmStep,
    TMappedFact,
    TMappedFactProbeStep,
    TMappedFactsStep,
    TMappedFoldStep,
    TMappedPathStage,
    TMappedPiFacts,
    TMappedProbeStep,
    TMaybeNodeProbeStep,
    TTreeHeldStep,
} from "./valid-mapped-pi.types.ts";
import type {
    TConstantRemapStep,
    TConstantValueStep,
    TMissingValueStep,
    TStripModifierStep,
} from "./valid-mapped-pi.types.ts";
import type {
    TFactFindingStep,
} from "../valid-mapped-pi/valid-mapped-pi.types.ts";

const isNotReferenceNode: TNativeIsNodeStep = (...args) =>
    args[0].kind !== SyntaxKind.TypeReference;

const isMinusMaybe: TMaybeNodeProbeStep = (...args) =>
    args[0] !== null && args[0].kind === SyntaxKind.MinusToken;

const minusQuestionOf: TMappedProbeStep = (...args) => {
    const held: TMaybeNode = args[0].questionToken ?? null;
    return isMinusMaybe(held);
};

const isParamMaybeNode: TMaybeNodeProbeStep = (...args) =>
    args[0] !== null && args[0].kind === SyntaxKind.TypeParameter;

const paramMaskOf: TFlagMaskStep = (...args) =>
    args[0].flags & TypeFlags.TypeParameter;

const isParamFlags: TTypeProbeStep = (...args) => {
    const bit: ReturnType<TFlagMaskStep> = paramMaskOf(args[0]);
    return bit !== 0;
};

const isParamMaybe: TMaybeTypeProbeStep = (...args) =>
    args[0] !== null && isParamFlags(args[0]);

const isParamFetched: TFetchedProbeStep = (...args) => {
    const held: TMaybeNativeType = args[0] ?? null;
    return isParamMaybe(held);
};

const notAndOf: TFlagPairStep = (...args) => args[0] && !args[1];

const heldSecondOf: THeldNodeStep = (...args) => {
    const got: TMaybeNode = args[0][1] ?? null;
    return [got, args[0]];
};

const heldLastOf: THeldNodeStep = (...args) => {
    const got: TMaybeNode = args[0].slice(-1)[0] ?? null;
    return [got, args[0]];
};

const remapCandOf: THeldNodeStep = (...args) => {
    const held: ReturnType<THeldNodeStep> = heldSecondOf(args[0]);
    const got: TMaybeNode = args[0].length < 3 ? null : held[0];
    return [got, args[0]];
};

const treeUnderHeld: TTreeHeldStep = (...args) =>
    args[0] === null ? [[], args[0]] : nodesUnder(args[0]);

const nodeTextIn: TTextsNodeStage = (...args) =>
    (...node) => {
        const text: ReturnType<INativeNode["getText"]> = node[0].getText();
        const probe: TIsTextStep = inTexts(args[0]);
        return probe(text);
    };

const domainCandsOf: TDomainCandsStep = (...args) => {
    const kids: Array<INativeNode> = childBagOf(args[0])[0];
    const paramProbe: TNativeIsNodeStep = kindProbe(
        SyntaxKind.TypeParameter,
    );
    const params: Array<INativeNode> = kids.filter(paramProbe);
    const head: Array<INativeNode> = params.slice(0, 1);
    const paramKids: Array<INativeNode> = head
        .map(childBagOf)
        .flatMap(drainBagNodes);
    const cands: Array<INativeNode> = paramKids.slice(1, 2);
    return [cands, args[0]];
};

const toDomainFact: TDomainFactStep = (...args) => {
    const home: ReturnType<INativeNode["getSourceFile"]> = args[0]
        .getSourceFile();
    const start: ReturnType<INativeNode["getStart"]> = args[0].getStart();
    const top: ReturnType<TNativeIsNodeStep> = parentKindOf(args[0]) ===
        SyntaxKind.SourceFile;
    const site: TFormSite = [home.fileName, start, top];
    return [args[0], site];
};

const foldMappedFact: TMappedFoldStep = (...args) => {
    const kids: Array<INativeNode> = childBagOf(args[1])[0];
    const paramProbe: TNativeIsNodeStep = kindProbe(
        SyntaxKind.TypeParameter,
    );
    const params: Array<INativeNode> = kids.filter(paramProbe);
    const heads: Array<string> = params
        .map(headTextsOf)
        .flatMap(drainHeadTextList);
    const lastHeld: ReturnType<THeldNodeStep> = heldLastOf(kids);
    const missing: ReturnType<TMaybeNodeProbeStep> = isParamMaybeNode(
        lastHeld[0],
    );
    const strip: ReturnType<TMappedProbeStep> = minusQuestionOf(args[1]);
    const remapHeld: ReturnType<THeldNodeStep> = remapCandOf(kids);
    const valueTree: ReturnType<TTreeHeldStep> = treeUnderHeld(lastHeld[0]);
    const remapTree: ReturnType<TTreeHeldStep> = treeUnderHeld(remapHeld[0]);
    const nodeProbe: TNativeIsNodeStep = nodeTextIn(heads);
    const valueMatches: Array<INativeNode> = valueTree[0].filter(nodeProbe);
    const remapMatches: Array<INativeNode> = remapTree[0].filter(nodeProbe);
    const allMatches: Array<INativeNode> = valueMatches
        .concat(remapMatches);
    const fetched: TFetchedTypes = args[0][0]
        .getTypeAtLocation(allMatches);
    const valueGot: TFetchedTypes = fetched.slice(0, valueMatches.length);
    const remapGot: TFetchedTypes = fetched.slice(valueMatches.length);
    const valueHasKey: ReturnType<TFetchedProbeStep> = valueGot
        .some(isParamFetched);
    const remapHasKey: ReturnType<TFetchedProbeStep> = remapGot
        .some(isParamFetched);
    const valued: ReturnType<TMaybeNodeProbeStep> = !missing;
    const remapped: ReturnType<TMaybeNodeProbeStep> = remapHeld[0] !== null;
    const constValue: ReturnType<TFlagPairStep> = notAndOf(
        valued,
        valueHasKey,
    );
    const constRemap: ReturnType<TFlagPairStep> = notAndOf(
        remapped,
        remapHasKey,
    );
    const domBatch: ReturnType<TDomainCandsStep> = domainCandsOf(args[1]);
    const unnamed: Array<INativeNode> = domBatch[0]
        .filter(isNotReferenceNode);
    const domFacts: Array<TDomainFact> = unnamed.map(toDomainFact);
    const home: ReturnType<INativeNode["getSourceFile"]> = args[1]
        .getSourceFile();
    const start: ReturnType<INativeNode["getStart"]> = args[1].getStart();
    const top: ReturnType<TNativeIsNodeStep> = parentKindOf(args[1]) ===
        SyntaxKind.SourceFile;
    const site: TFormSite = [home.fileName, start, top];
    const fact: TMappedFact = [
        args[1],
        site,
        strip,
        missing,
        constValue,
        constRemap,
    ];
    const grownD: Array<TDomainFact> = args[0][1].concat(domFacts);
    const grownM: Array<TMappedFact> = args[0][2].concat([fact]);
    return [args[0][0], grownD, grownM];
};

const drainHeadTextList: THeadDrainStep = (...args) => args[0][0];

const collectMappedPiFacts: TMappedFactsStep = (...args) => {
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
    const mappeds: Array<IMappedDecl> = bags.filter(isMappedTypeNode);
    const factSeed: ReturnType<TMappedFoldStep> = [args[0].checker, [], []];
    const factFold: ReturnType<TMappedFoldStep> = mappeds
        .reduce(foldMappedFact, factSeed);
    const facts: TMappedPiFacts = [factFold[1], factFold[2]];
    return [facts, args[0]];
};

const atDomainPath: TDomainPathStage = (...args) =>
    (...fact) => fact[0][1][0] === args[0];

const atMappedPath: TMappedPathStage = (...args) =>
    (...fact) => fact[0][1][0] === args[0];

const isStripFact: TMappedFactProbeStep = (...args) => args[0][2];

const isMissingFact: TMappedFactProbeStep = (...args) => args[0][3];

const isConstantValueFact: TMappedFactProbeStep = (...args) => args[0][4];

const isConstantRemapFact: TMappedFactProbeStep = (...args) => args[0][5];

const toUnnamedDomainFinding: TFactFindingStep<
    "mapped key constraint is not a named alias reference",
    "declare the key domain as a named literal union alias"
> = (...args) => [
    args[0][0],
    "T7",
    "mapped key constraint is not a named alias reference",
    "declare the key domain as a named literal union alias",
    null,
];

const toStripModifierFinding: TStripModifierStep = (...args) => [
    args[0][0],
    "T7",
    "strip-optional modifier on a mapped type",
    "drop the modifier; the mapped product is already total",
    null,
];

const toMissingValueFinding: TMissingValueStep = (...args) => [
    args[0][0],
    "T7",
    "mapped type assigns its keys no value",
    "write the value; a product assigns every key a value",
    null,
];

const toConstantValueFinding: TConstantValueStep = (...args) => [
    args[0][0],
    "F-T",
    "mapped value never references the key",
    "index a declared value family by the key parameter",
    null,
];

const toConstantRemapFinding: TConstantRemapStep = (...args) => [
    args[0][0],
    "F-T",
    "mapped key remap never references the key",
    "index the remap family by the key parameter",
    null,
];

const validMappedPiLint: TMappedArmStep = (...args) => {
    const hereD: TDomainFactProbeStep = atDomainPath(args[1]);
    const hereM: TMappedFactProbeStep = atMappedPath(args[1]);
    const mineD: Array<TDomainFact> = args[0][0].filter(hereD);
    const mineM: Array<TMappedFact> = args[0][1].filter(hereM);
    const domainFound: TNativeFindingList = mineD
        .map(toUnnamedDomainFinding);
    const stripFound: TNativeFindingList = mineM
        .filter(isStripFact)
        .map(toStripModifierFinding);
    const missingFound: TNativeFindingList = mineM
        .filter(isMissingFact)
        .map(toMissingValueFinding);
    const constValueFound: TNativeFindingList = mineM
        .filter(isConstantValueFact)
        .map(toConstantValueFinding);
    const constRemapFound: TNativeFindingList = mineM
        .filter(isConstantRemapFact)
        .map(toConstantRemapFinding);
    const merged: TNativeFindingList = domainFound.concat(
        stripFound,
        missingFound,
        constValueFound,
        constRemapFound,
    );
    return [merged, args[1]];
};
export {
    atDomainPath,
    collectMappedPiFacts,
    notAndOf,
    treeUnderHeld,
    validMappedPiLint,
};
