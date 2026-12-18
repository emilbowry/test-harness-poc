import { SyntaxKind } from "typescript7/unstable/ast";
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
import {
    foldFiles,
    nodesUnder,
    ownFileName,
} from "../dedupe/dedupe.ts";
import type {
    TFileFoldStep,
    TFormSite,
    TNodeBagStep,
    TNativeFindingList,
    TSpanSiblingStage,
} from "../dedupe/dedupe.types.ts";
import type {
    TIsTextStep,
} from "../provenance-comments/provenance-comments.types.ts";
import {
    ancestorsFrom,
    heldParentOf,
    parentIsKind,
} from "../parametric-flow/parametric-flow.ts";
import type {
    THeldParentStep,
} from "../parametric-flow/parametric-flow.types.ts";
import {
    childBagOf,
    drainBagNodes,
    drainEntryRefs,
    foldHandles,
    toEntryRefs,
} from "../refine/refine.ts";
import type { IRefEntry, IRefHandle } from "../refine/refine.interfaces.ts";
import type { THandleFoldStep } from "../refine/refine.types.ts";
import { atDomainPath } from "../valid-mapped-pi/valid-mapped-pi.ts";
import type {
    TDomainFact,
    TDomainFactProbeStep,
} from "../valid-mapped-pi/valid-mapped-pi.types.ts";
import type {
    TContextProbeStep,
} from "../defined-literals/defined-literals.types.ts";
import type {
    TCssNodeStage,
} from "../styles-in-style-files/styles-in-style-files.types.ts";
import type {
    TAliasArmStep,
    TAliasFactsStep,
    TAliasFoldStep,
    TKeptAliasStep,
} from "../types-in-type-files/types-in-type-files.types.ts";
import type { TNativeFileArmStep } from "../totality/totality.types.ts";
import type {
    TTreeHeldStep,
} from "../valid-mapped-pi/valid-mapped-pi.types.ts";
import type {
    TGratuitousFactStep,
    TStagedCtxStage,
} from "./staged-arrow.types.ts";
import type {
    TNodeFindingStep,
} from "../dedupe/dedupe.types.ts";

const isArrowKind: TNativeIsNodeStep = (...args) =>
    args[0].kind === SyntaxKind.ArrowFunction;

const isParameter: TNativeIsNodeStep = (...args) =>
    args[0].kind === SyntaxKind.Parameter;

const isCallExpression: TNativeIsNodeStep = (...args) =>
    args[0].kind === SyntaxKind.CallExpression;

const isBindingPattern: TNativeIsNodeStep = (...args) =>
    args[0].kind === SyntaxKind.ArrayBindingPattern ||
        args[0].kind === SyntaxKind.ObjectBindingPattern;

const isArrowParam: TNativeIsNodeStep = (...args) => {
    const arrow: TNativeIsNodeStep = parentIsKind(SyntaxKind.ArrowFunction);
    return isParameter(args[0]) && arrow(args[0]);
};

const hasRestToken: TNativeIsNodeStep = (...args) => {
    const kids: Array<INativeNode> = childBagOf(args[0])[0];
    const probe: TNativeIsNodeStep = kindProbe(SyntaxKind.DotDotDotToken);
    return kids.some(probe);
};

const isArrowRestParam: TNativeIsNodeStep = (...args) =>
    isArrowParam(args[0]) && hasRestToken(args[0]);

const isNamedArrowParam: TNativeIsNodeStep = (...args) =>
    isArrowParam(args[0]) && !hasRestToken(args[0]);

const hasBindingPattern: TNativeIsNodeStep = (...args) => {
    const kids: Array<INativeNode> = childBagOf(args[0])[0];
    return kids.some(isBindingPattern);
};

const isDestructuredRest: TNativeIsNodeStep = (...args) =>
    isArrowRestParam(args[0]) && hasBindingPattern(args[0]);

const isAnnotatedArrowRest: TNativeIsNodeStep = (...args) => {
    const kids: Array<INativeNode> = childBagOf(args[0])[0];
    const three: ReturnType<TNativeIsNodeStep> = kids.length === 3;
    return isArrowRestParam(args[0]) && three;
};

const isBareArrowRest: TNativeIsNodeStep = (...args) => {
    const kids: Array<INativeNode> = childBagOf(args[0])[0];
    const two: ReturnType<TNativeIsNodeStep> = kids.length === 2;
    return isArrowRestParam(args[0]) && two;
};

const isEmptyParamsArrow: TNativeIsNodeStep = (...args) => {
    const kids: Array<INativeNode> = childBagOf(args[0])[0];
    const held: ReturnType<TNativeIsNodeStep> = kids.some(isParameter);
    return isArrowKind(args[0]) && !held;
};

const isMultiParamsArrow: TNativeIsNodeStep = (...args) => {
    const kids: Array<INativeNode> = childBagOf(args[0])[0];
    const params: Array<INativeNode> = kids.filter(isParameter);
    const many: ReturnType<TNativeIsNodeStep> = params.length > 1;
    return isArrowKind(args[0]) && many;
};

const parentSlotsOf: TNodeBagStep = (...args) => {
    const held: ReturnType<THeldParentStep> = heldParentOf(args[0]);
    const kids: Array<INativeNode> = held[0] === null
        ? []
        : childBagOf(held[0])[0];
    return [kids, args[0]];
};

const isAnnotatedInitArrow: TNativeIsNodeStep = (...args) => {
    const decl: TNativeIsNodeStep = parentIsKind(
        SyntaxKind.VariableDeclaration,
    );
    const slots: ReturnType<TNodeBagStep> = parentSlotsOf(args[0]);
    const three: ReturnType<TNativeIsNodeStep> = slots[0].length === 3;
    return decl(args[0]) && three;
};

const ctxBound: TNativeIsNodeStep = (...args) => {
    const assigned: TNativeIsNodeStep = parentIsKind(
        SyntaxKind.PropertyAssignment,
    );
    return isAnnotatedInitArrow(args[0]) || assigned(args[0]);
};

const ctxReturned: TNativeIsNodeStep = (...args) => {
    const arrow: TNativeIsNodeStep = parentIsKind(SyntaxKind.ArrowFunction);
    const returned: TNativeIsNodeStep = parentIsKind(
        SyntaxKind.ReturnStatement,
    );
    return arrow(args[0]) || returned(args[0]);
};

const isContextualArrow: TNativeIsNodeStep = (...args) =>
    ctxBound(args[0]) || ctxReturned(args[0]);

const paramArrowIsContextual: TNativeIsNodeStep = (...args) => {
    const held: ReturnType<THeldParentStep> = heldParentOf(args[0]);
    return held[0] !== null && isContextualArrow(held[0]);
};

const isRedundantAnnotation: TNativeIsNodeStep = (...args) =>
    isAnnotatedArrowRest(args[0]) && paramArrowIsContextual(args[0]);

const isResidueBareRest: TNativeIsNodeStep = (...args) =>
    isBareArrowRest(args[0]) && !paramArrowIsContextual(args[0]);

const isSaturatedCall: TNativeIsNodeStep = (...args) => {
    const kids: Array<INativeNode> = childBagOf(args[0])[0];
    const head: ReturnType<TNativeIsNodeStep> = kids.slice(0, 1)
        .some(isCallExpression);
    return isCallExpression(args[0]) && head;
};

const toEmptyParamsFinding: TNodeFindingStep<
    "arrow with an empty parameter list",
    "a constant is bound directly; a stage carries a rest"
> = (...args) => [
    args[0],
    "E3",
    "arrow with an empty parameter list",
    "a constant is bound directly; a stage carries a rest",
    null,
];

const toMultiParamsFinding: TNodeFindingStep<
    "multiple named parameters on an arrow",
    "take one rest parameter over the declared tuple"
> = (...args) => [
    args[0],
    "E3",
    "multiple named parameters on an arrow",
    "take one rest parameter over the declared tuple",
    null,
];

const toNamedParamFinding: TNodeFindingStep<
    "named parameter is an anonymous one-slot product",
    "take one bare rest parameter; project positionally"
> = (...args) => [
    args[0],
    "E3",
    "named parameter is an anonymous one-slot product",
    "take one bare rest parameter; project positionally",
    null,
];

const toDestructuredFinding: TNodeFindingStep<
    "destructuring pattern in rest position",
    "bind the rest tuple whole; project in the body"
> = (...args) => [
    args[0],
    "E3",
    "destructuring pattern in rest position",
    "bind the rest tuple whole; project in the body",
    null,
];

const toRedundantFinding: TNodeFindingStep<
    "rest re-annotation under a contextual type",
    "state the domain once, in the function alias"
> = (...args) => [
    args[0],
    "E3",
    "rest re-annotation under a contextual type",
    "state the domain once, in the function alias",
    null,
];

const toResidueFinding: TNodeFindingStep<
    "bare rest parameter with no contextual type",
    "annotate the rest with the named tuple domain here"
> = (...args) => [
    args[0],
    "E3",
    "bare rest parameter with no contextual type",
    "annotate the rest with the named tuple domain here",
    null,
];

const toSaturatedFinding: TNodeFindingStep<
    "every stage of a staged call supplied at one site",
    "merge same-time stages into one tuple stage"
> = (...args) => [
    args[0],
    "E3",
    "every stage of a staged call supplied at one site",
    "merge same-time stages into one tuple stage",
    null,
];

const toGratuitousFinding: TGratuitousFactStep = (...args) => [
    args[0][0],
    "E3",
    "staged definition whose inner arrow never escapes",
    "collapse the stage; staging needs a later supply time",
    null,
];

const isBodyArrow: TNativeIsNodeStep = (...args) => {
    const arrow: TNativeIsNodeStep = parentIsKind(SyntaxKind.ArrowFunction);
    return isArrowKind(args[0]) && arrow(args[0]);
};

const bodyLastIsArrow: TNativeIsNodeStep = (...args) => {
    const kids: Array<INativeNode> = childBagOf(args[0])[0];
    return kids.slice(-1).some(isArrowKind);
};

const isOuterStagedShape: TNativeIsNodeStep = (...args) => {
    const decl: TNativeIsNodeStep = parentIsKind(
        SyntaxKind.VariableDeclaration,
    );
    return decl(args[0]) && bodyLastIsArrow(args[0]);
};

const isStagedOuter: TNativeIsNodeStep = (...args) =>
    isArrowKind(args[0]) && isOuterStagedShape(args[0]);

const isStageArrow: TNativeIsNodeStep = (...args) =>
    isStagedOuter(args[0]) || isBodyArrow(args[0]);

const stageCountOf: TNativeNodeNumStep = (...args) => {
    const bag: Array<INativeNode> = nodesUnder(args[0])[0];
    return bag.filter(isStageArrow).length;
};

const isNotCall: TNativeIsNodeStep = (...args) =>
    !isCallExpression(args[0]);

const leadingCallCountOf: TNativeNodeNumStep = (...args) => {
    const held: ReturnType<THeldParentStep> = heldParentOf(args[0]);
    const climbed: ReturnType<TTreeHeldStep> = ancestorsFrom(held[0]);
    return climbed[0].findIndex(isNotCall);
};

const isFirstChildNode: TNativeIsNodeStep = (...args) => {
    const slots: ReturnType<TNodeBagStep> = parentSlotsOf(args[0]);
    const head: Array<INativeNode> = slots[0].slice(0, 1);
    return head.includes(args[0]);
};

const isCalleeOfCall: TNativeIsNodeStep = (...args) => {
    const call: TNativeIsNodeStep = parentIsKind(
        SyntaxKind.CallExpression,
    );
    return call(args[0]) && isFirstChildNode(args[0]);
};

const saturatesStages: TSpanSiblingStage = (...args) =>
    (...inner) => {
        const stages: ReturnType<TNativeNodeNumStep> = stageCountOf(args[0]);
        const leading: ReturnType<TNativeNodeNumStep> = leadingCallCountOf(
            inner[0],
        );
        return isCalleeOfCall(inner[0]) && leading >= stages;
    };

const stagedArrowLint: TNativeFileArmStep = (...args) => {
    const bag: Array<INativeNode> = nodesUnder(args[0])[0];
    const empties: TNativeFindingList = bag
        .filter(isEmptyParamsArrow)
        .map(toEmptyParamsFinding);
    const multis: TNativeFindingList = bag
        .filter(isMultiParamsArrow)
        .map(toMultiParamsFinding);
    const named: TNativeFindingList = bag
        .filter(isNamedArrowParam)
        .map(toNamedParamFinding);
    const patterns: TNativeFindingList = bag
        .filter(isDestructuredRest)
        .map(toDestructuredFinding);
    const redundant: TNativeFindingList = bag
        .filter(isRedundantAnnotation)
        .map(toRedundantFinding);
    const residue: TNativeFindingList = bag
        .filter(isResidueBareRest)
        .map(toResidueFinding);
    const saturated: TNativeFindingList = bag
        .filter(isSaturatedCall)
        .map(toSaturatedFinding);
    const merged: TNativeFindingList = empties.concat(
        multis,
        named,
        patterns,
        redundant,
        residue,
        saturated,
    );
    return [merged, args[1]];
};
const paramIsRead: TContextProbeStep = (...args) => {
    const kids: Array<INativeNode> = childBagOf(args[1])[0];
    const identProbe: TNativeIsNodeStep = kindProbe(SyntaxKind.Identifier);
    const names: Array<INativeNode> = kids.filter(identProbe);
    const probe: TNativeIsNodeStep = hasRefsFor(args[0]);
    return names.some(probe);
};

const hasRefsFor: TCssNodeStage = (...args) =>
    (...node) => {
        const start: ReturnType<INativeNode["getStart"]> = node[0]
            .getStart();
        const held: Array<IRefEntry> = args[0]
            .getReferencedSymbolsForNode(node[0], start)
            .slice();
        return held.length > 0;
    };

const hasReads: TContextProbeStep = (...args) => {
    const bag: Array<INativeNode> = nodesUnder(args[1])[0];
    const rests: Array<INativeNode> = bag.filter(isArrowRestParam);
    const probe: TNativeIsNodeStep = readParamFor(args[0]);
    return rests.some(probe);
};

const readParamFor: TCssNodeStage = (...args) =>
    (...node) => paramIsRead(args[0], node[0]);

const referencesSaturate: TContextProbeStep = (...args) => {
    const slots: ReturnType<TNodeBagStep> = parentSlotsOf(args[1]);
    const heads: Array<INativeNode> = slots[0].slice(0, 1);
    const probe: TNativeIsNodeStep = refsSaturateFor(args[0], args[1]);
    return heads.every(probe);
};

const refsSaturateFor: TStagedCtxStage = (...args) =>
    (...head) => {
        const start: ReturnType<INativeNode["getStart"]> = head[0]
            .getStart();
        const entries: Array<IRefEntry> = args[0]
            .getReferencedSymbolsForNode(head[0], start)
            .slice();
        const handles: Array<IRefHandle> = entries
            .map(toEntryRefs)
            .flatMap(drainEntryRefs);
        const seed: ReturnType<THandleFoldStep> = [head[0], []];
        const folded: ReturnType<THandleFoldStep> = handles
            .reduce(foldHandles, seed);
        const probe: TNativeIsNodeStep = saturatesStages(args[1]);
        return folded[1].every(probe);
    };

const stagedWithReads: TContextProbeStep = (...args) =>
    isStagedOuter(args[1]) && hasReads(args[0], args[1]);

const isGratuitousStaged: TContextProbeStep = (...args) => {
    const real: ReturnType<TContextProbeStep> = stagedWithReads(
        args[0],
        args[1],
    );
    return real && referencesSaturate(args[0], args[1]);
};

const foldGratuitousFact: TAliasFoldStep = (...args) => {
    const hit: ReturnType<TContextProbeStep> = isGratuitousStaged(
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
    const kept: Array<TDomainFact> = keptStagedFact(fact, hit);
    const grown: Array<TDomainFact> = args[0][1].concat(kept);
    return [args[0][0], grown];
};

const keptStagedFact: TKeptAliasStep = (...args) =>
    args[1] ? [args[0]] : [];

const collectStagedFacts: TAliasFactsStep = (...args) => {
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
    const arrows: Array<INativeNode> = bags.filter(isStagedOuter);
    const factSeed: ReturnType<TAliasFoldStep> = [args[0].checker, []];
    const factFold: ReturnType<TAliasFoldStep> = arrows
        .reduce(foldGratuitousFact, factSeed);
    return [factFold[1], args[0]];
};

const gratuitousLint: TAliasArmStep = (...args) => {
    const here: TDomainFactProbeStep = atDomainPath(args[1]);
    const mine: Array<TDomainFact> = args[0].filter(here);
    const found: TNativeFindingList = mine.map(toGratuitousFinding);
    return [found, args[1]];
};
export { collectStagedFacts, gratuitousLint, stagedArrowLint };
