import { SyntaxKind } from "typescript7/unstable/ast";
import {
    isTypeParameterDeclaration,
} from "typescript7/unstable/ast/is";
import type {
    INativeNode,
    INativeSourceFile,
} from "../../../engine/native/native.interfaces.ts";
import {
    holdInto,
    kindProbe,
    parentKindOf,
} from "../../../engine/native/native.ts";
import type {
    TNativeIsNodeStep,
    TNativeKindStage,
} from "../../../engine/native/native.types.ts";
import type {
    TFileFoldStep,
    TNativeFindingList,
    TNodeBagStep,
    TOrdinalStep,
    TSpanSiblingStage,
} from "../dedupe/dedupe.types.ts";
import type {
    TIsTextStep,
} from "../provenance-comments/provenance-comments.types.ts";
import {
    foldFiles,
    nodesUnder,
    ownFileName,
} from "../dedupe/dedupe.ts";
import type {
    ITypeParamDecl,
} from "../dedupe/dedupe.interfaces.ts";
import type {
    TParamProbeStep,
} from "../unify/unify.types.ts";
import type { IRefEntry, IRefHandle } from "./refine.interfaces.ts";
import type {
    TBagDrainStep,
    TEntriesStep,
    TEntryRefsDrainStep,
    TEntryRefsStep,
    THandleFoldStep,
    THeldEntriesStep,
    TMaybeNode,
    TNodeGrowStep,
    TOrdinalMatchStage,
    TRefineArmStep,
    TRefineFact,
    TRefineFactProbeStep,
    TRefineFactsStep,
    TRefineFoldStep,
    TRefinePathStage,
    TUnrefinedStep,
} from "./refine.types.ts";

const isWideKeywordNode: TNativeIsNodeStep = (...args) =>
    args[0].kind === SyntaxKind.StringKeyword ||
        args[0].kind === SyntaxKind.NumberKeyword;

const childBagOf: TNodeBagStep = (...args) => {
    const bag: Array<INativeNode> = [];
    const step: TNativeIsNodeStep = holdInto(bag);
    args[0].forEachChild(step);
    return [bag, args[0]];
};

const earlierNodeThan: TSpanSiblingStage = (...args) =>
    (...node) => node[0].getStart() < args[0].getStart();

const paramOrdinalOf: TOrdinalStep = (...args) => {
    const before: TNativeIsNodeStep = earlierNodeThan(args[1]);
    const paramProbe: TNativeIsNodeStep = kindProbe(
        SyntaxKind.TypeParameter,
    );
    const params: Array<INativeNode> = args[0].filter(paramProbe);
    return params.filter(before).length;
};

const argOrdinalOf: TOrdinalStep = (...args) => {
    const before: TNativeIsNodeStep = earlierNodeThan(args[1]);
    return args[0].filter(before).length - 1;
};

const ordinalMatchFor: TOrdinalMatchStage = (...args) =>
    (...node) => argOrdinalOf(args[0], node[0]) === args[1];

const literalWitnessFor: TNativeKindStage = (...args) =>
    (...ref) => {
        const kids: Array<INativeNode> = childBagOf(ref[0].parent)[0];
        const litProbe: TNativeIsNodeStep = kindProbe(
            SyntaxKind.LiteralType,
        );
        const lits: Array<INativeNode> = kids.filter(litProbe);
        const atProbe: TNativeIsNodeStep = ordinalMatchFor(kids, args[0]);
        return lits.some(atProbe);
    };

const wideWitnessFor: TNativeKindStage = (...args) =>
    (...ref) => {
        const kids: Array<INativeNode> = childBagOf(ref[0].parent)[0];
        const wides: Array<INativeNode> = kids.filter(isWideKeywordNode);
        const atProbe: TNativeIsNodeStep = ordinalMatchFor(kids, args[0]);
        return wides.some(atProbe);
    };

const isWideParamNode: TParamProbeStep = (...args) => {
    const kids: Array<INativeNode> = childBagOf(args[0])[0];
    const held: Array<INativeNode> = kids.slice(1, 2);
    return held.some(isWideKeywordNode);
};

const entriesFor: TEntriesStep = (...args) => {
    const start: ReturnType<INativeNode["getStart"]> = args[1].getStart();
    const got: Array<IRefEntry> = args[0]
        .getReferencedSymbolsForNode(args[1], start)
        .slice();
    return [got, args[1]];
};

const toEntryRefs: TEntryRefsStep = (...args) => {
    const held: Array<IRefHandle> = args[0].references.slice();
    return [held, args[0]];
};

const drainEntryRefs: TEntryRefsDrainStep = (...args) => args[0][0];

const growNodes: TNodeGrowStep = (...args) =>
    args[1] === null ? args[0] : args[0].concat([args[1]]);

const foldHandles: THandleFoldStep = (...args) => {
    const got: TMaybeNode = args[1].resolve() ?? null;
    const grown: Array<INativeNode> = growNodes(args[0][1], got);
    return [args[0][0], grown];
};

const heldEntriesFor: THeldEntriesStep = (...args) => {
    const got: Array<IRefEntry> = args[1] === null
        ? []
        : entriesFor(args[0], args[1])[0];
    return [got, args[0]];
};

const foldRefineFact: TRefineFoldStep = (...args) => {
    const declKids: Array<INativeNode> = childBagOf(args[1].parent)[0];
    const pOrd: ReturnType<TOrdinalStep> = paramOrdinalOf(
        declKids,
        args[1],
    );
    const identProbe: TNativeIsNodeStep = kindProbe(SyntaxKind.Identifier);
    const named: TMaybeNode = declKids.filter(identProbe)[0] ?? null;
    const entries: Array<IRefEntry> = heldEntriesFor(
        args[0][0],
        named,
    )[0];
    const handles: Array<IRefHandle> = entries
        .map(toEntryRefs)
        .flatMap(drainEntryRefs);
    const seedH: ReturnType<THandleFoldStep> = [args[1], []];
    const foldedH: ReturnType<THandleFoldStep> = handles
        .reduce(foldHandles, seedH);
    const refs: Array<INativeNode> = foldedH[1];
    const litProbe: TNativeIsNodeStep = literalWitnessFor(pOrd);
    const sawLit: ReturnType<TNativeIsNodeStep> = refs.some(litProbe);
    const wideProbe: TNativeIsNodeStep = wideWitnessFor(pOrd);
    const sawWide: ReturnType<TNativeIsNodeStep> = refs.some(wideProbe);
    const home: ReturnType<INativeNode["getSourceFile"]> = args[1]
        .getSourceFile();
    const start: ReturnType<INativeNode["getStart"]> = args[1].getStart();
    const top: ReturnType<TNativeIsNodeStep> = parentKindOf(args[1]) ===
        SyntaxKind.SourceFile;
    const fact: TRefineFact = [
        args[1],
        [home.fileName, start, top],
        sawLit,
        sawWide,
    ];
    const facts: Array<TRefineFact> = args[0][1].concat([fact]);
    return [args[0][0], facts];
};

const collectRefineFacts: TRefineFactsStep = (...args) => {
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
    const params: Array<ITypeParamDecl> = bags
        .filter(isTypeParameterDeclaration);
    const wides: Array<ITypeParamDecl> = params.filter(isWideParamNode);
    const factSeed: ReturnType<TRefineFoldStep> = [args[0].checker, []];
    const factFold: ReturnType<TRefineFoldStep> = wides
        .reduce(foldRefineFact, factSeed);
    return [factFold[1], args[0]];
};

const drainBagNodes: TBagDrainStep = (...args) => args[0][0];

const atRefinePath: TRefinePathStage = (...args) =>
    (...fact) => fact[0][1][0] === args[0];

const isUnrefinedFact: TRefineFactProbeStep = (...args) =>
    !args[0][3] && args[0][2];

const toUnrefinedFinding: TUnrefinedStep = (...args) => [
    args[0][0],
    "G7",
    "constraint is wider than every observed instantiation",
    "refine to the observed union or write one wide witness",
    null,
];

const refineLint: TRefineArmStep = (...args) => {
    const here: TRefineFactProbeStep = atRefinePath(args[1]);
    const mine: Array<TRefineFact> = args[0].filter(here);
    const hits: Array<TRefineFact> = mine.filter(isUnrefinedFact);
    const found: TNativeFindingList = hits.map(toUnrefinedFinding);
    return [found, args[1]];
};
export {
    childBagOf,
    collectRefineFacts,
    drainBagNodes,
    drainEntryRefs,
    foldHandles,
    growNodes,
    refineLint,
    toEntryRefs,
};
