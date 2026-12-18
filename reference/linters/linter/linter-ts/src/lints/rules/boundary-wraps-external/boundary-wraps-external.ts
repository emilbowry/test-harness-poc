import { SyntaxKind } from "typescript7/unstable/ast";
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
    TNativeFindingList,
    TNodeBagStep,
    TTypeProbeStep,
} from "../dedupe/dedupe.types.ts";
import type { TMaybeNode } from "../refine/refine.types.ts";
import type {
    TIsTextStep,
} from "../provenance-comments/provenance-comments.types.ts";
import {
    heldParentOf,
    parentIsKind,
} from "../parametric-flow/parametric-flow.ts";
import type {
    THeldParentStep,
} from "../parametric-flow/parametric-flow.types.ts";
import { childBagOf, drainBagNodes } from "../refine/refine.ts";
import type { TNativeFileArmStep } from "../totality/totality.types.ts";
import type {
    TAliasArmStep,
    TAliasFactsStep,
    TAliasFoldStep,
    TKeptAliasStep,
    TMaybeSymbol,
    TNodeSymbolStep,
    TSymbolAtStep,
} from "../types-in-type-files/types-in-type-files.types.ts";
import { atDomainPath } from "../valid-mapped-pi/valid-mapped-pi.ts";
import type {
    TDomainFact,
    TDomainFactProbeStep,
    THeldNodeStep,
    TTreeHeldStep,
} from "../valid-mapped-pi/valid-mapped-pi.types.ts";
import type {
    TBaseTypesStep,
} from "../../shared/type-bound.types.ts";
import type {
    TMaybeBasesStep,
    TBasesCarryStep,
    TFetchedHoldHeadStep,
    TInheritedStep,
    TMemberStage,
    TMintedFactStep,
} from "./boundary-wraps-external.types.ts";
import type {
    TNodeFindingStep,
} from "../dedupe/dedupe.types.ts";

const isBoundaryFile: TNativeIsNodeStep = (...args) => {
    const home: ReturnType<INativeNode["getSourceFile"]> = args[0]
        .getSourceFile();
    return home.fileName.endsWith(".interfaces.ts");
};

const isMemberSignature: TNativeIsNodeStep = (...args) =>
    args[0].kind === SyntaxKind.PropertySignature ||
        args[0].kind === SyntaxKind.MethodSignature;

const hasHeritage: TNativeIsNodeStep = (...args) => {
    const kids: Array<INativeNode> = childBagOf(args[0])[0];
    const probe: TNativeIsNodeStep = kindProbe(SyntaxKind.HeritageClause);
    return kids.some(probe);
};

const isBoundaryInterface: TNativeIsNodeStep = (...args) => {
    const decl: ReturnType<TNativeIsNodeStep> = args[0].kind ===
        SyntaxKind.InterfaceDeclaration;
    return decl && isBoundaryFile(args[0]);
};

const isUnanchored: TNativeIsNodeStep = (...args) =>
    isBoundaryInterface(args[0]) && !hasHeritage(args[0]);

const parentIsBoundaryInterface: TNativeIsNodeStep = (...args) => {
    const probe: TNativeIsNodeStep = parentIsKind(
        SyntaxKind.InterfaceDeclaration,
    );
    return probe(args[0]) && isBoundaryFile(args[0]);
};

const isBoundaryMember: TNativeIsNodeStep = (...args) =>
    isMemberSignature(args[0]) && parentIsBoundaryInterface(args[0]);

const ownerIsAnchored: TNativeIsNodeStep = (...args) => {
    const held: ReturnType<THeldParentStep> = heldParentOf(args[0]);
    return held[0] !== null && hasHeritage(held[0]);
};

const isAnchoredMember: TNativeIsNodeStep = (...args) =>
    isBoundaryMember(args[0]) && ownerIsAnchored(args[0]);

const toUnanchoredFinding: TNodeFindingStep<
    "boundary interface does not wrap an external type",
    "extend an imported external type; wrap or narrow, never mint"
> = (...args) => [
    args[0],
    "F-T",
    "boundary interface does not wrap an external type",
    "extend an imported external type; wrap or narrow, never mint",
    null,
];

const toMintedFinding: TNodeFindingStep<
    "boundary interface adds a member absent from the external type",
    "remove it or move the shape to an interior type; wrap or narrow only"
> = (...args) => [
    args[0],
    "F-T",
    "boundary interface adds a member absent from the external type",
    "remove it or move the shape to an interior type; wrap or narrow only",
    null,
];
const baseTypesOf: TBaseTypesStep = (...args) => {
    const held: ReturnType<INativeType["getBaseTypes"]> = args[0]
        .getBaseTypes();
    const got: Array<INativeType> = held === undefined ? [] : held.slice();
    return [got, args[0]];
};

const maybeBasesOf: TMaybeBasesStep = (...args) => {
    const held: Array<INativeType> = args[0] === null
        ? []
        : baseTypesOf(args[0])[0];
    const seed: Array<typeof args[0]> = [args[0]];
    return [held, seed];
};

const carriesMember: TMemberStage = (...args) =>
    (...base) => {
        const got: TMaybeSymbol = args[0]
            .getPropertyOfType(base[0], args[1]) ?? null;
        return got !== null;
    };

const heldFetched: TFetchedHoldHeadStep = (...args) => {
    const got: TMaybeNativeType = args[0][0] ?? null;
    return [got, args[0]];
};

const basesCarry: TBasesCarryStep = (...args) => {
    const probe: TTypeProbeStep = carriesMember(args[0], args[1].name);
    return args[2].some(probe);
};

const inheritedFor: TInheritedStep = (...args) =>
    args[1] !== null && basesCarry(args[0], args[1], args[2]);

const memberNamesOf: TNodeBagStep = (...args) => {
    const kids: Array<INativeNode> = childBagOf(args[0])[0];
    return [kids.slice(0, 1), args[0]];
};

const heldMemberName: THeldNodeStep = (...args) => {
    const got: TMaybeNode = args[0][0] ?? null;
    return [got, args[0]];
};

const symbolOfNode: TNodeSymbolStep = (...args) => {
    const got: TMaybeSymbol = args[0].getSymbolAtLocation(args[1]) ?? null;
    return [got, args[0]];
};

const symbolAtMaybe: TSymbolAtStep = (...args) =>
    args[1] === null
        ? [null, args[0]]
        : symbolOfNode(args[0], args[1]);

const foldMintedFact: TAliasFoldStep = (...args) => {
    const held: ReturnType<THeldParentStep> = heldParentOf(args[1]);
    const probes: Array<INativeNode> = ownerProbes(held[0])[0];
    const fetched: TFetchedTypes = args[0][0].getTypeAtLocation(probes);
    const ownerType: TMaybeNativeType = heldFetched(fetched)[0];
    const bases: ReturnType<TMaybeBasesStep> = maybeBasesOf(ownerType);
    const names: ReturnType<TNodeBagStep> = memberNamesOf(args[1]);
    const named: ReturnType<THeldNodeStep> = heldMemberName(names[0]);
    const symbol: TMaybeSymbol = symbolAtMaybe(args[0][0], named[0])[0];
    const inherited: ReturnType<TTypeProbeStep> = inheritedFor(
        args[0][0],
        symbol,
        bases[0],
    );
    const home: ReturnType<INativeNode["getSourceFile"]> = args[1]
        .getSourceFile();
    const start: ReturnType<INativeNode["getStart"]> = args[1].getStart();
    const top: ReturnType<TNativeIsNodeStep> = parentKindOf(args[1]) ===
        SyntaxKind.SourceFile;
    const site: TFormSite = [home.fileName, start, top];
    const fact: TDomainFact = [args[1], site];
    const kept: Array<TDomainFact> = keptMinted(fact, inherited);
    const grown: Array<TDomainFact> = args[0][1].concat(kept);
    return [args[0][0], grown];
};

const ownerProbes: TTreeHeldStep = (...args) => {
    const held: Array<INativeNode> = args[0] === null ? [] : [args[0]];
    return [held, args[0]];
};

const keptMinted: TKeptAliasStep = (...args) =>
    args[1] ? [] : [args[0]];

const collectMintedFacts: TAliasFactsStep = (...args) => {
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
    const members: Array<INativeNode> = bags.filter(isAnchoredMember);
    const factSeed: ReturnType<TAliasFoldStep> = [args[0].checker, []];
    const factFold: ReturnType<TAliasFoldStep> = members
        .reduce(foldMintedFact, factSeed);
    return [factFold[1], args[0]];
};

const unanchoredArm: TNativeFileArmStep = (...args) => {
    const bag: Array<INativeNode> = nodesUnder(args[0])[0];
    const hits: Array<INativeNode> = bag.filter(isUnanchored);
    const found: TNativeFindingList = hits.map(toUnanchoredFinding);
    return [found, args[1]];
};

const mintedLint: TAliasArmStep = (...args) => {
    const here: TDomainFactProbeStep = atDomainPath(args[1]);
    const mine: Array<TDomainFact> = args[0].filter(here);
    const found: TNativeFindingList = mine.map(toMintedFactFinding);
    return [found, args[1]];
};

const toMintedFactFinding: TMintedFactStep = (...args) =>
    toMintedFinding(args[0][0]);
export {
    baseTypesOf,
    collectMintedFacts,
    mintedLint,
    unanchoredArm,
};
