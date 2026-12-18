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
    TNativeWalkStage,
} from "../../../engine/native/native.types.ts";
import type {
    TContextProbeStep,
} from "../defined-literals/defined-literals.types.ts";
import { foldFiles, nodesUnder, ownFileName } from "../dedupe/dedupe.ts";
import type {
    TFetchedTypes,
    TFileFoldStep,
    TFormSite,
    TMaybeNativeType,
    TNativeFindingList,
    TNodeBagStep,
    TSpanSiblingStage,
} from "../dedupe/dedupe.types.ts";
import { andPairOf } from "../parametric-flow/parametric-flow.ts";
import type {
    TPeeledMaybeStep,
} from "../parametric-flow/parametric-flow.types.ts";
import type {
    TIsTextStep,
} from "../provenance-comments/provenance-comments.types.ts";
import {
    childBagOf,
    drainBagNodes,
    drainEntryRefs,
    foldHandles,
    toEntryRefs,
} from "../refine/refine.ts";
import type { IRefEntry, IRefHandle } from "../refine/refine.interfaces.ts";
import type { THandleFoldStep } from "../refine/refine.types.ts";
import type {
    TAliasArmStep,
    TAliasFactsStep,
    TAliasFoldStep,
    TKeptAliasStep,
} from "../types-in-type-files/types-in-type-files.types.ts";
import type {
    TCtxCountStep,
    TMaybeTypesStep,
    TRefTypesStep,
} from "../valid-fn-type/valid-fn-type.types.ts";
import { atDomainPath } from "../valid-mapped-pi/valid-mapped-pi.ts";
import type {
    TDomainFact,
    TDomainFactProbeStep,
} from "../valid-mapped-pi/valid-mapped-pi.types.ts";
import type {
    TCtxRefsStep,
    TDeadComponentStep,
} from "./no-dead-components.types.ts";

const isIdentifier: TNativeIsNodeStep = kindProbe(SyntaxKind.Identifier);

const isParameter: TNativeIsNodeStep = kindProbe(SyntaxKind.Parameter);

const isDotDotDotToken: TNativeIsNodeStep = kindProbe(
    SyntaxKind.DotDotDotToken,
);

const parentIsParameter: TNativeIsNodeStep = (...args) =>
    parentKindOf(args[0]) === SyntaxKind.Parameter;

const parentIsElementAccess: TNativeIsNodeStep = (...args) =>
    parentKindOf(args[0]) === SyntaxKind.ElementAccessExpression;

const hasRestToken: TNativeIsNodeStep = (...args) => {
    const kids: Array<INativeNode> = childBagOf(args[0])[0];
    return kids.some(isDotDotDotToken);
};

const isRestParam: TNativeIsNodeStep = (...args) => {
    const param: ReturnType<TNativeIsNodeStep> = isParameter(args[0]);
    const rested: ReturnType<TNativeIsNodeStep> = hasRestToken(args[0]);
    return andPairOf(param, rested);
};

const ownerFnIsValue: TNativeIsNodeStep = (...args) =>
    parentKindOf(args[0]) === SyntaxKind.ArrowFunction;

const isValueRestParam: TNativeIsNodeStep = (...args) => {
    const rested: ReturnType<TNativeIsNodeStep> = isRestParam(args[0]);
    const owned: ReturnType<TNativeIsNodeStep> = ownerFnIsValue(args[0]);
    return andPairOf(rested, owned);
};

const resolvesTuple: TContextProbeStep = (...args) => {
    const got: TFetchedTypes = args[0].getTypeAtLocation([args[1]]);
    const held: TMaybeNativeType = got[0] ?? null;
    return isTupleMaybe(args[0], held);
};

const isTupleMaybe: TPeeledMaybeStep = (...args) =>
    args[1] !== null && args[0].isTupleType(args[1]);

const parentIsTupleParam: TContextProbeStep = (...args) =>
    isValueRestParam(args[1].parent) &&
        resolvesTuple(args[0], args[1].parent);

const isComponentName: TContextProbeStep = (...args) =>
    isIdentifier(args[1]) && parentIsTupleParam(args[0], args[1]);

const arityOf: TCtxCountStep = (...args) => {
    const got: TFetchedTypes = args[0].getTypeAtLocation([args[1].parent]);
    const held: TMaybeNativeType = got[0] ?? null;
    const elems: ReturnType<TMaybeTypesStep> = tupleArityOf(args[0], held);
    return elems[0].length;
};

const tupleArityOf: TMaybeTypesStep = (...args) =>
    args[1] === null
        ? [[], args[1]]
        : [heldArguments(args[0], args[1])[0], args[1]];

const heldArguments: TRefTypesStep = (...args) => {
    const got: Array<INativeType> = args[1].isTypeReference()
        ? args[0].getTypeArguments(args[1]).slice()
        : [];
    return [got, args[1]];
};

const isBodyRead: TNativeIsNodeStep = (...args) =>
    !parentIsParameter(args[0]);

const isIndexRead: TNativeIsNodeStep = (...args) => {
    const read: ReturnType<TNativeIsNodeStep> = isBodyRead(args[0]);
    const indexed: ReturnType<TNativeIsNodeStep> = parentIsElementAccess(
        args[0],
    );
    return andPairOf(read, indexed);
};

const isNonIndexRead: TNativeIsNodeStep = (...args) => {
    const read: ReturnType<TNativeIsNodeStep> = isBodyRead(args[0]);
    const bare: ReturnType<TNativeIsNodeStep> = !parentIsElementAccess(
        args[0],
    );
    return andPairOf(read, bare);
};

const sameNodeText: TSpanSiblingStage = (...args) =>
    (...inner) => inner[0].getText() === args[0].getText();

const textIn: TNativeWalkStage = (...args) =>
    (...inner) => {
        const same: TNativeIsNodeStep = sameNodeText(inner[0]);
        return args[0].some(same);
    };

const indexSlotOf: TNodeBagStep = (...args) => {
    const kids: Array<INativeNode> = childBagOf(args[0].parent)[0];
    return [kids.slice(-1), args[0]];
};

const sameIndexAs: TSpanSiblingStage = (...args) =>
    (...inner) => {
        const target: ReturnType<TNodeBagStep> = indexSlotOf(args[0]);
        const held: ReturnType<TNodeBagStep> = indexSlotOf(inner[0]);
        const inIndex: TNativeIsNodeStep = textIn(target[0]);
        return held[0].some(inIndex);
    };

const isEarlierSameIndex: TSpanSiblingStage = (...args) =>
    (...inner) => {
        const same: TNativeIsNodeStep = sameIndexAs(args[0]);
        const earlier: ReturnType<TNativeIsNodeStep> = inner[0].getStart() <
            args[0].getStart();
        const matched: ReturnType<TNativeIsNodeStep> = same(inner[0]);
        return andPairOf(earlier, matched);
    };

const isFirstIndex: TNativeWalkStage = (...args) =>
    (...inner) => {
        const earlier: TNativeIsNodeStep = isEarlierSameIndex(inner[0]);
        return !args[0].some(earlier);
    };

const refNodesOf: TCtxRefsStep = (...args) => {
    const start: ReturnType<INativeNode["getStart"]> = args[1].getStart();
    const entries: Array<IRefEntry> = args[0]
        .getReferencedSymbolsForNode(args[1], start)
        .slice();
    const handles: Array<IRefHandle> = entries
        .map(toEntryRefs)
        .flatMap(drainEntryRefs);
    const seed: ReturnType<THandleFoldStep> = [args[1], []];
    const folded: ReturnType<THandleFoldStep> = handles
        .reduce(foldHandles, seed);
    return [folded[1], args[0]];
};

const isDead: TContextProbeStep = (...args) => {
    const refs: ReturnType<TCtxRefsStep> = refNodesOf(args[0], args[1]);
    const reads: Array<INativeNode> = refs[0].filter(isIndexRead);
    const first: TNativeIsNodeStep = isFirstIndex(reads);
    const bare: ReturnType<TNativeIsNodeStep> = refs[0]
        .some(isNonIndexRead);
    const arity: ReturnType<TCtxCountStep> = arityOf(args[0], args[1]);
    const short: ReturnType<TNativeIsNodeStep> = reads.filter(first)
        .length < arity;
    return andPairOf(!bare, short);
};

const isDeadComponent: TContextProbeStep = (...args) =>
    isComponentName(args[0], args[1]) && isDead(args[0], args[1]);

const keptDeadFact: TKeptAliasStep = (...args) => args[1] ? [args[0]] : [];

const foldDeadFact: TAliasFoldStep = (...args) => {
    const hit: ReturnType<TContextProbeStep> = isDeadComponent(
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
    const kept: Array<TDomainFact> = keptDeadFact(fact, hit);
    const grown: Array<TDomainFact> = args[0][1].concat(kept);
    return [args[0][0], grown];
};

const collectDeadFacts: TAliasFactsStep = (...args) => {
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
    const ids: Array<INativeNode> = bags.filter(isIdentifier);
    const factSeed: ReturnType<TAliasFoldStep> = [args[0].checker, []];
    const factFold: ReturnType<TAliasFoldStep> = ids
        .reduce(foldDeadFact, factSeed);
    return [factFold[1], args[0]];
};

const toDeadComponentFinding: TDeadComponentStep = (...args) => [
    args[0][0],
    "T8",
    "domain component the body never reads",
    "drop the dead slot from the tuple and the call sites",
    null,
];

const noDeadComponentsLint: TAliasArmStep = (...args) => {
    const here: TDomainFactProbeStep = atDomainPath(args[1]);
    const mine: Array<TDomainFact> = args[0].filter(here);
    const found: TNativeFindingList = mine.map(toDeadComponentFinding);
    return [found, args[1]];
};
export { collectDeadFacts, noDeadComponentsLint };
