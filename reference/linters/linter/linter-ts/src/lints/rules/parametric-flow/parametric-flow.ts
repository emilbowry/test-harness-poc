import { SyntaxKind } from "typescript7/unstable/ast";
import { isTypeAliasDeclaration } from "typescript7/unstable/ast/is";
import { SignatureKind, TypeFlags } from "typescript7/unstable/sync";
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
    TNativeKindStage,
} from "../../../engine/native/native.types.ts";
import {
    foldFiles,
    nodesUnder,
    ownFileName,
} from "../dedupe/dedupe.ts";
import type { IAliasDecl } from "../dedupe/dedupe.interfaces.ts";
import type {
    TNodeBagStep,
    TFetchedTypes,
    TFileFoldStep,
    TFlagMaskStep,
    TFormSite,
    TMaybeNativeType,
    TNativeFindingList,
    TSpanSiblingStage,
    TTypeProbeStep,
} from "../dedupe/dedupe.types.ts";
import type {
    TIsTextStep,
} from "../provenance-comments/provenance-comments.types.ts";
import { childBagOf, drainBagNodes } from "../refine/refine.ts";
import type { TMaybeNode } from "../refine/refine.types.ts";
import { isArrowAlias } from "../unify/unify.ts";
import { notAndOf } from "../valid-mapped-pi/valid-mapped-pi.ts";
import type {
    TFlagPairStep,
    TMaybeNodeProbeStep,
    TTreeHeldStep,
} from "../valid-mapped-pi/valid-mapped-pi.types.ts";
import type { ISigKind } from "./parametric-flow.interfaces.ts";
import type {
    TBagKindStep,
    TBagProbeStep,
    TCallSigsStep,
    TChannelStep,
    TFlowArmStep,
    TFlowFact,
    TFlowFactProbeStep,
    TFlowFactsStep,
    TFlowFoldStep,
    TFlowPathStage,
    THeldParentStep,
    THeldReturnStep,
    TMaybeKindStage,
    TPeeledMaybeStep,
    TPeeledTypeStep,
    TSigFloorStage,
    TSigProbeStep,
    TUnquantifiedStep,
} from "./parametric-flow.types.ts";

const numberMaskOf: TFlagMaskStep = (...args) =>
    args[0].flags & TypeFlags.Number;

const booleanMaskOf: TFlagMaskStep = (...args) =>
    args[0].flags & TypeFlags.Boolean;

const isFloorAtomType: TTypeProbeStep = (...args) => {
    const numberBit: ReturnType<TFlagMaskStep> = numberMaskOf(args[0]);
    const booleanBit: ReturnType<TFlagMaskStep> = booleanMaskOf(args[0]);
    return numberBit !== 0 || booleanBit !== 0;
};

const callSigsOf: TCallSigsStep = (...args) => {
    const got: Array<ISigKind> = args[0]
        .getSignaturesOfType(args[1], SignatureKind.Call)
        .slice();
    return [got, args[1]];
};

const heldReturnOf: THeldReturnStep = (...args) => {
    const got: TMaybeNativeType = args[0]
        .getReturnTypeOfSignature(args[1]) ?? null;
    return [got, args[0]];
};

const sigFloorFor: TSigFloorStage = (...args) =>
    (...sig) => {
        const held: ReturnType<THeldReturnStep> = heldReturnOf(
            args[0],
            sig[0],
        );
        return peeledMaybeFloor(args[0], held[0]);
    };

const peeledMaybeFloor: TPeeledMaybeStep = (...args) =>
    args[1] !== null && peeledTypeFloor(args[0], args[1]);

const peeledTypeFloor: TPeeledTypeStep = (...args) => {
    const sigBatch: ReturnType<TCallSigsStep> = callSigsOf(
        args[0],
        args[1],
    );
    const firsts: Array<ISigKind> = sigBatch[0].slice(0, 1);
    const probe: TSigProbeStep = sigFloorFor(args[0]);
    return firsts.length === 0
        ? isFloorAtomType(args[1])
        : firsts.some(probe);
};

const heldParentOf: THeldParentStep = (...args) => {
    const got: TMaybeNode = args[0].parent ?? null;
    return [got, args[0]];
};

const kindHeldFor: TMaybeKindStage = (...args) =>
    (...held) => held[0] !== null && held[0].kind === args[0];

const nodeOrAboveFor: TNativeKindStage = (...args) =>
    (...node) => {
        const own: TNativeIsNodeStep = kindProbe(args[0]);
        const climb: TMaybeNodeProbeStep = maybeOrAboveFor(args[0]);
        const held: ReturnType<THeldParentStep> = heldParentOf(node[0]);
        const hit: ReturnType<TNativeIsNodeStep> = own(node[0]);
        return hit || climb(held[0]);
    };

const maybeOrAboveFor: TMaybeKindStage = (...args) =>
    (...held) => {
        const probe: TNativeIsNodeStep = nodeOrAboveFor(args[0]);
        return held[0] !== null && probe(held[0]);
    };

const ancestorsOf: TNodeBagStep = (...args) => {
    const held: ReturnType<THeldParentStep> = heldParentOf(args[0]);
    const climbed: ReturnType<TTreeHeldStep> = ancestorsFrom(held[0]);
    const seeded: Array<INativeNode> = [args[0]];
    const grown: Array<INativeNode> = seeded.concat(climbed[0]);
    return [grown, args[0]];
};

const ancestorsFrom: TTreeHeldStep = (...args) =>
    args[0] === null ? [[], args[0]] : ancestorsOf(args[0]);

const parentIsKind: TNativeKindStage = (...args) =>
    (...node) => {
        const held: ReturnType<THeldParentStep> = heldParentOf(node[0]);
        const probe: TMaybeNodeProbeStep = kindHeldFor(args[0]);
        return probe(held[0]);
    };

const hasAncestorKindFor: TNativeKindStage = (...args) =>
    (...node) => {
        const held: ReturnType<THeldParentStep> = heldParentOf(node[0]);
        const probe: TMaybeNodeProbeStep = maybeOrAboveFor(args[0]);
        return probe(held[0]);
    };

const sameNodeAs: TSpanSiblingStage = (...args) =>
    (...inner) => inner[0] === args[0];

const kidsUnderHeld: TTreeHeldStep = (...args) =>
    args[0] === null ? [[], args[0]] : childBagOf(args[0]);

const lastChildOf: TNativeIsNodeStep = (...args) => {
    const held: ReturnType<THeldParentStep> = heldParentOf(args[0]);
    const kids: ReturnType<TTreeHeldStep> = kidsUnderHeld(held[0]);
    const last: Array<INativeNode> = kids[0].slice(-1);
    const probe: TNativeIsNodeStep = sameNodeAs(args[0]);
    return last.some(probe);
};

const isCodomainNodeProbe: TNativeIsNodeStep = (...args) => {
    const held: ReturnType<THeldParentStep> = heldParentOf(args[0]);
    const fnHeld: TMaybeNodeProbeStep = kindHeldFor(SyntaxKind.FunctionType);
    const inFn: ReturnType<TMaybeNodeProbeStep> = fnHeld(held[0]);
    const isLast: ReturnType<TNativeIsNodeStep> = lastChildOf(args[0]);
    return inFn && isLast;
};
const keywordDomainFor: TNativeKindStage = (...args) =>
    (...node) => {
        const own: TNativeIsNodeStep = kindProbe(args[0]);
        const up: TNativeIsNodeStep = hasAncestorKindFor(
            SyntaxKind.Parameter,
        );
        const hit: ReturnType<TNativeIsNodeStep> = own(node[0]);
        return hit && up(node[0]);
    };

const keywordCodomainFor: TNativeKindStage = (...args) =>
    (...node) => {
        const own: TNativeIsNodeStep = kindProbe(args[0]);
        const hit: ReturnType<TNativeIsNodeStep> = own(node[0]);
        return hit && isCodomainNodeProbe(node[0]);
    };

const sharedKindOf: TBagKindStep = (...args) => {
    const dom: TNativeIsNodeStep = keywordDomainFor(args[1]);
    const cod: TNativeIsNodeStep = keywordCodomainFor(args[1]);
    const hasDom: ReturnType<TNativeIsNodeStep> = args[0].some(dom);
    const hasCod: ReturnType<TNativeIsNodeStep> = args[0].some(cod);
    return hasDom && hasCod;
};

const sharedWideBaseOf: TBagProbeStep = (...args) => {
    const viaString: ReturnType<TBagKindStep> = sharedKindOf(
        args[0],
        SyntaxKind.StringKeyword,
    );
    const viaNumber: ReturnType<TBagKindStep> = sharedKindOf(
        args[0],
        SyntaxKind.NumberKeyword,
    );
    return viaString || viaNumber;
};

const andPairOf: TFlagPairStep = (...args) => args[0] && args[1];

const orPairOf: TFlagPairStep = (...args) => args[0] || args[1];

const foldFlowFact: TFlowFoldStep = (...args) => {
    const bag: Array<INativeNode> = nodesUnder(args[1])[0];
    const paramProbe: TNativeIsNodeStep = kindProbe(
        SyntaxKind.TypeParameter,
    );
    const generic: ReturnType<TNativeIsNodeStep> = bag.some(paramProbe);
    const got: TFetchedTypes = args[0][0]
        .getTypeAtLocation([args[1].type]);
    const heldType: TMaybeNativeType = got[0] ?? null;
    const floorCod: ReturnType<TPeeledMaybeStep> = peeledMaybeFloor(
        args[0][0],
        heldType,
    );
    const governed: ReturnType<TPeeledMaybeStep> = !floorCod;
    const unquantified: ReturnType<TFlagPairStep> = notAndOf(
        governed,
        generic,
    );
    const quantified: ReturnType<TFlagPairStep> = andPairOf(
        governed,
        generic,
    );
    const shared: ReturnType<TBagProbeStep> = sharedWideBaseOf(bag);
    const channel: ReturnType<TFlagPairStep> = andPairOf(
        quantified,
        shared,
    );
    const home: ReturnType<INativeNode["getSourceFile"]> = args[1]
        .getSourceFile();
    const start: ReturnType<INativeNode["getStart"]> = args[1].getStart();
    const top: ReturnType<TNativeIsNodeStep> = parentKindOf(args[1]) ===
        SyntaxKind.SourceFile;
    const site: TFormSite = [home.fileName, start, top];
    const fact: TFlowFact = [args[1], site, unquantified, channel];
    const facts: Array<TFlowFact> = args[0][1].concat([fact]);
    return [args[0][0], facts];
};

const collectFlowFacts: TFlowFactsStep = (...args) => {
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
    const factSeed: ReturnType<TFlowFoldStep> = [args[0].checker, []];
    const factFold: ReturnType<TFlowFoldStep> = arrows
        .reduce(foldFlowFact, factSeed);
    return [factFold[1], args[0]];
};

const atFlowPath: TFlowPathStage = (...args) =>
    (...fact) => fact[0][1][0] === args[0];

const isUnquantifiedFact: TFlowFactProbeStep = (...args) => args[0][2];

const isChannelFact: TFlowFactProbeStep = (...args) => args[0][3];

const toUnquantifiedFinding: TUnquantifiedStep = (...args) => [
    args[0][0],
    "T8",
    "unquantified arrow alias erases its flow correlation",
    "quantify the flow; bind the axis and index both sides",
    null,
];

const toChannelFinding: TChannelStep = (...args) => [
    args[0][0],
    "T8",
    "wide base flows beside every declared quantifier",
    "quantify the channel or write the width as an argument",
    null,
];

const parametricFlowLint: TFlowArmStep = (...args) => {
    const here: TFlowFactProbeStep = atFlowPath(args[1]);
    const mine: Array<TFlowFact> = args[0].filter(here);
    const unquantFound: TNativeFindingList = mine
        .filter(isUnquantifiedFact)
        .map(toUnquantifiedFinding);
    const channelFound: TNativeFindingList = mine
        .filter(isChannelFact)
        .map(toChannelFinding);
    const merged: TNativeFindingList = unquantFound.concat(channelFound);
    return [merged, args[1]];
};
export {
    ancestorsFrom,
    andPairOf,
    callSigsOf,
    collectFlowFacts,
    lastChildOf,
    hasAncestorKindFor,
    heldParentOf,
    heldReturnOf,
    isCodomainNodeProbe,
    isFloorAtomType,
    kindHeldFor,
    orPairOf,
    parametricFlowLint,
    parentIsKind,
    peeledMaybeFloor,
};
