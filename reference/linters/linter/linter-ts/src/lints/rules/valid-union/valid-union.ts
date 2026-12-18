import { SyntaxKind } from "typescript7/unstable/ast";
import type {
    INativeNode,
    INativeSourceFile,
    INativeType,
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
import type {
    TFetchedTypes,
    TFileFoldStep,
    TFormSite,
    TMaybeNativeType,
    TMaybeTypeProbeStep,
    TNativeFindingList,
    TTypeProbeStep,
    TNodeBagStep,
    TSpanSiblingStage,
} from "../dedupe/dedupe.types.ts";
import {
    heldParentOf,
    parentIsKind,
} from "../parametric-flow/parametric-flow.ts";
import type {
    THeldParentStep,
} from "../parametric-flow/parametric-flow.types.ts";
import type {
    TIsTextStep,
} from "../provenance-comments/provenance-comments.types.ts";
import { childBagOf, drainBagNodes } from "../refine/refine.ts";
import type { TNativeFileArmStep } from "../totality/totality.types.ts";
import { toRefSeed } from "../unify/unify.ts";
import { atDomainPath } from "../valid-mapped-pi/valid-mapped-pi.ts";
import type {
    TDomainFact,
    TDomainFactProbeStep,
    TTreeHeldStep,
} from "../valid-mapped-pi/valid-mapped-pi.types.ts";
import type {
    TAliasArmStep,
    TAliasFactsStep,
    TAliasFoldStep,
    TKeptAliasStep,
} from "../types-in-type-files/types-in-type-files.types.ts";
import type {
    TCoveredStep,
    TCoverPairStage,
    TCoverStage,
    TFetchedHoldStep,
    TTypeHoldDrainStep,
    TPresentTypeStep,
    TTypeDrainStep,
    TSubsumedStep,
} from "./valid-union.types.ts";
import type {
    TNodeFindingStep,
} from "../dedupe/dedupe.types.ts";

const parentIsUnion: TNativeIsNodeStep = (...args) => {
    const probe: TNativeIsNodeStep = parentIsKind(SyntaxKind.UnionType);
    return probe(args[0]);
};

const isUnderfilledUnion: TNativeIsNodeStep = (...args) => {
    const kids: Array<INativeNode> = childBagOf(args[0])[0];
    const thin: ReturnType<TNativeIsNodeStep> = kids.length < 2;
    return args[0].kind === SyntaxKind.UnionType && thin;
};

const isUndefinedConstituent: TNativeIsNodeStep = (...args) => {
    const bare: ReturnType<TNativeIsNodeStep> = args[0].kind ===
        SyntaxKind.UndefinedKeyword;
    return bare && parentIsUnion(args[0]);
};

const isVoidConstituent: TNativeIsNodeStep = (...args) => {
    const bare: ReturnType<TNativeIsNodeStep> = args[0].kind ===
        SyntaxKind.VoidKeyword;
    return bare && parentIsUnion(args[0]);
};

const isUnionLiteral: TNativeIsNodeStep = (...args) => {
    const literal: ReturnType<TNativeIsNodeStep> = args[0].kind ===
        SyntaxKind.LiteralType;
    return literal && parentIsUnion(args[0]);
};

const isBareRefNode: TNativeIsNodeStep = (...args) => {
    const kids: Array<INativeNode> = childBagOf(args[0])[0];
    const lone: ReturnType<TNativeIsNodeStep> = kids.length === 1;
    return args[0].kind === SyntaxKind.TypeReference && lone;
};

const siblingsOfNode: TNodeBagStep = (...args) => {
    const held: ReturnType<THeldParentStep> = heldParentOf(args[0]);
    const kids: ReturnType<TTreeHeldStep> = kidsOfHeld(held[0]);
    return [kids[0], args[0]];
};

const kidsOfHeld: TTreeHeldStep = (...args) =>
    args[0] === null ? [[], args[0]] : childBagOf(args[0]);

const otherSameText: TSpanSiblingStage = (...args) =>
    (...inner) => {
        const own: ReturnType<INativeNode["getText"]> = toRefSeed(
            args[0],
        )[0];
        const other: ReturnType<INativeNode["getText"]> = toRefSeed(
            inner[0],
        )[0];
        const elsewhere: ReturnType<TNativeIsNodeStep> = inner[0]
            .getStart() !== args[0].getStart();
        return elsewhere && other === own;
    };

const hasTwinConstituent: TNativeIsNodeStep = (...args) => {
    const siblings: ReturnType<TNodeBagStep> = siblingsOfNode(args[0]);
    const probe: TNativeIsNodeStep = otherSameText(args[0]);
    return siblings[0].some(probe);
};

const isDuplicateConstituent: TNativeIsNodeStep = (...args) =>
    parentIsUnion(args[0]) && hasTwinConstituent(args[0]);

const toUnderfilledFinding: TNodeFindingStep<
    "union with fewer than two constituents",
    "a one-constituent union is its constituent; drop the union"
> = (...args) => [
    args[0],
    "T5",
    "union with fewer than two constituents",
    "a one-constituent union is its constituent; drop the union",
    null,
];

const toUndefinedFinding: TNodeFindingStep<
    "undefined as a union constituent",
    "rewrite undefined to null; null is the sole authored absence"
> = (...args) => [
    args[0],
    "F-T",
    "undefined as a union constituent",
    "rewrite undefined to null; null is the sole authored absence",
    null,
];

const toVoidFinding: TNodeFindingStep<
    "void as a union constituent",
    "drop the constituent; absence in a union is the null case"
> = (...args) => [
    args[0],
    "F-T",
    "void as a union constituent",
    "drop the constituent; absence in a union is the null case",
    null,
];

const toDuplicateFinding: TNodeFindingStep<
    "duplicate union constituent",
    "remove the repeat; constituents are pairwise distinct"
> = (...args) => [
    args[0],
    "T5",
    "duplicate union constituent",
    "remove the repeat; constituents are pairwise distinct",
    null,
];

const toSubsumedFinding: TSubsumedStep = (...args) => [
    args[0][0],
    "T5",
    "literal constituent already carried by a sibling alias",
    "drop the literal; the referenced alias already carries it",
    null,
];

const underfilledArm: TNativeFileArmStep = (...args) => {
    const bag: Array<INativeNode> = nodesUnder(args[0])[0];
    const hits: Array<INativeNode> = bag.filter(isUnderfilledUnion);
    const found: TNativeFindingList = hits.map(toUnderfilledFinding);
    return [found, args[1]];
};

const undefinedArm: TNativeFileArmStep = (...args) => {
    const bag: Array<INativeNode> = nodesUnder(args[0])[0];
    const hits: Array<INativeNode> = bag.filter(isUndefinedConstituent);
    const found: TNativeFindingList = hits.map(toUndefinedFinding);
    return [found, args[1]];
};

const voidArm: TNativeFileArmStep = (...args) => {
    const bag: Array<INativeNode> = nodesUnder(args[0])[0];
    const hits: Array<INativeNode> = bag.filter(isVoidConstituent);
    const found: TNativeFindingList = hits.map(toVoidFinding);
    return [found, args[1]];
};

const duplicateArm: TNativeFileArmStep = (...args) => {
    const bag: Array<INativeNode> = nodesUnder(args[0])[0];
    const hits: Array<INativeNode> = bag.filter(isDuplicateConstituent);
    const found: TNativeFindingList = hits.map(toDuplicateFinding);
    return [found, args[1]];
};

const validUnionLint: TNativeFileArmStep = (...args) => {
    const thin: ReturnType<TNativeFileArmStep> = underfilledArm(
        args[0],
        args[1],
    );
    const undef: ReturnType<TNativeFileArmStep> = undefinedArm(
        args[0],
        args[1],
    );
    const voids: ReturnType<TNativeFileArmStep> = voidArm(args[0], args[1]);
    const dupes: ReturnType<TNativeFileArmStep> = duplicateArm(
        args[0],
        args[1],
    );
    const merged: TNativeFindingList = thin[0].concat(
        undef[0],
        voids[0],
        dupes[0],
    );
    return [merged, args[1]];
};

const foldSubsumedFact: TAliasFoldStep = (...args) => {
    const siblings: ReturnType<TNodeBagStep> = siblingsOfNode(args[1]);
    const refs: Array<INativeNode> = siblings[0].filter(isBareRefNode);
    const probes: Array<INativeNode> = [args[1]].concat(refs);
    const fetched: TFetchedTypes = args[0][0].getTypeAtLocation(probes);
    const own: TMaybeNativeType = fetched[0] ?? null;
    const targets: TFetchedTypes = fetched.slice(1);
    const subsumed: ReturnType<TNativeIsNodeStep> = coveredByAny(
        args[0][0],
        own,
        targets,
    );
    const home: ReturnType<INativeNode["getSourceFile"]> = args[1]
        .getSourceFile();
    const start: ReturnType<INativeNode["getStart"]> = args[1].getStart();
    const top: ReturnType<TNativeIsNodeStep> = parentKindOf(args[1]) ===
        SyntaxKind.SourceFile;
    const site: TFormSite = [home.fileName, start, top];
    const fact: TDomainFact = [args[1], site];
    const kept: Array<TDomainFact> = keptSubsumed(fact, subsumed);
    const grown: Array<TDomainFact> = args[0][1].concat(kept);
    return [args[0][0], grown];
};

const keptSubsumed: TKeptAliasStep = (...args) =>
    args[1] ? [args[0]] : [];

const coveredByAny: TCoveredStep = (...args) => {
    const probe: TMaybeTypeProbeStep = assignableIntoAny(args[0], args[2]);
    return probe(args[1]);
};

const assignableIntoAny: TCoverStage = (...args) =>
    (...held) => {
        const fetched: Array<TMaybeNativeType> = args[1]
            .map(heldTypeOf)
            .map(drainHeldType);
        const targets: Array<INativeType> = fetched
            .map(drainPresentType)
            .flatMap(drainTypeBatch);
        const probe: TTypeProbeStep = coversType(args[0], held[0]);
        return targets.some(probe);
    };

const heldTypeOf: TFetchedHoldStep = (...args) => {
    const got: TMaybeNativeType = args[0] ?? null;
    return [got, args[0]];
};

const drainHeldType: TTypeHoldDrainStep = (...args) => args[0][0];

const drainPresentType: TPresentTypeStep = (...args) => {
    const held: Array<INativeType> = args[0] === null ? [] : [args[0]];
    return [held, args[0]];
};

const drainTypeBatch: TTypeDrainStep = (...args) => args[0][0];

const coversType: TCoverPairStage = (...args) =>
    (...target) =>
        args[1] !== null &&
        args[0].isTypeAssignableTo(args[1], target[0]);

const collectSubsumedFacts: TAliasFactsStep = (...args) => {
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
    const literals: Array<INativeNode> = bags.filter(isUnionLiteral);
    const factSeed: ReturnType<TAliasFoldStep> = [args[0].checker, []];
    const factFold: ReturnType<TAliasFoldStep> = literals
        .reduce(foldSubsumedFact, factSeed);
    return [factFold[1], args[0]];
};

const subsumedLint: TAliasArmStep = (...args) => {
    const here: TDomainFactProbeStep = atDomainPath(args[1]);
    const mine: Array<TDomainFact> = args[0].filter(here);
    const found: TNativeFindingList = mine.map(toSubsumedFinding);
    return [found, args[1]];
};
export { collectSubsumedFacts, subsumedLint, validUnionLint };
