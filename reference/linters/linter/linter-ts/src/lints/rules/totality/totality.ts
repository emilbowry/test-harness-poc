import { SyntaxKind } from "typescript7/unstable/ast";
import { isTypeAliasDeclaration } from "typescript7/unstable/ast/is";
import type {
    INativeNode,
} from "../../../engine/native/native.interfaces.ts";
import {
    kindProbe,
    parentKindOf,
} from "../../../engine/native/native.ts";
import type {
    TNativeIsNodeStep,
} from "../../../engine/native/native.types.ts";
import { drainText, nodesUnder } from "../dedupe/dedupe.ts";
import type { IAliasDecl } from "../dedupe/dedupe.interfaces.ts";
import type {
    TNativeFindingList,
    TNodeBagStep,
} from "../dedupe/dedupe.types.ts";
import { childBagOf } from "../refine/refine.ts";
import { inTexts, toRefSeed } from "../unify/unify.ts";
import type { TAliasProbeStep } from "../unify/unify.types.ts";
import type {
    TIsTextStep,
} from "../provenance-comments/provenance-comments.types.ts";
import type {
    TCrossProductStep,
    TDistributiveStep,
    THeadDrainStep,
    THeadTextsStep,
    TNativeFileArmStep,
    TNonConsumingStep,
    TTextsNodeStage,
} from "./totality.types.ts";

const isRestInferNode: TNativeIsNodeStep = (...args) =>
    args[0].kind === SyntaxKind.InferType &&
        parentKindOf(args[0]) === SyntaxKind.RestType;

const headTextsOf: THeadTextsStep = (...args) => {
    const kids: Array<INativeNode> = childBagOf(args[0])[0];
    const heads: Array<INativeNode> = kids.slice(0, 1);
    const texts: Array<string> = heads.map(toRefSeed).map(drainText);
    return [texts, args[0]];
};

const drainHeadTexts: THeadDrainStep = (...args) => args[0][0];

const headMatchesIn: TTextsNodeStage = (...args) =>
    (...node) => {
        const own: Array<string> = headTextsOf(node[0])[0];
        const probe: TIsTextStep = inTexts(args[0]);
        return own.some(probe);
    };

const selfRefsOf: TNodeBagStep = (...args) => {
    const bag: Array<INativeNode> = nodesUnder(args[0])[0];
    const refProbe: TNativeIsNodeStep = kindProbe(SyntaxKind.TypeReference);
    const refs: Array<INativeNode> = bag.filter(refProbe);
    const heads: Array<string> = headTextsOf(args[0])[0];
    const selfProbe: TNativeIsNodeStep = headMatchesIn(heads);
    return [refs.filter(selfProbe), args[0]];
};

const isAppliedNode: TNativeIsNodeStep = (...args) => {
    const kids: Array<INativeNode> = childBagOf(args[0])[0];
    return kids.length > 1;
};

const isRecursiveAliasNode: TAliasProbeStep = (...args) => {
    const selfs: Array<INativeNode> = selfRefsOf(args[0])[0];
    return selfs.length > 0;
};

const everySelfRefAppliedOf: TAliasProbeStep = (...args) => {
    const selfs: Array<INativeNode> = selfRefsOf(args[0])[0];
    return selfs.every(isAppliedNode);
};

const hasRestInferOf: TAliasProbeStep = (...args) => {
    const bag: Array<INativeNode> = nodesUnder(args[0])[0];
    return bag.some(isRestInferNode);
};

const hasConsumingShapeOf: TAliasProbeStep = (...args) =>
    hasRestInferOf(args[0]) && everySelfRefAppliedOf(args[0]);

const isNonConsumingAlias: TAliasProbeStep = (...args) =>
    isRecursiveAliasNode(args[0]) && !hasConsumingShapeOf(args[0]);

const paramHeadsOf: THeadTextsStep = (...args) => {
    const kids: Array<INativeNode> = childBagOf(args[0])[0];
    const paramProbe: TNativeIsNodeStep = kindProbe(
        SyntaxKind.TypeParameter,
    );
    const params: Array<INativeNode> = kids.filter(paramProbe);
    const heads: Array<string> = params
        .map(headTextsOf)
        .flatMap(drainHeadTexts);
    return [heads, args[0]];
};

const checkRefsParamIn: TTextsNodeStage = (...args) =>
    (...node) => {
        const kids: Array<INativeNode> = childBagOf(node[0])[0];
        const checks: Array<INativeNode> = kids.slice(0, 1);
        const probe: TNativeIsNodeStep = headMatchesIn(args[0]);
        return checks.some(probe);
    };

const extendsIsUnionNode: TNativeIsNodeStep = (...args) => {
    const kids: Array<INativeNode> = childBagOf(args[0])[0];
    const held: Array<INativeNode> = kids.slice(1, 2);
    const unionProbe: TNativeIsNodeStep = kindProbe(SyntaxKind.UnionType);
    return held.some(unionProbe);
};

const distributiveSplitWith: TTextsNodeStage = (...args) =>
    (...node) => {
        const condProbe: TNativeIsNodeStep = kindProbe(
            SyntaxKind.ConditionalType,
        );
        const checkProbe: TNativeIsNodeStep = checkRefsParamIn(args[0]);
        return condProbe(node[0]) && checkProbe(node[0]);
    };

const splitUnionWith: TTextsNodeStage = (...args) =>
    (...node) => {
        const base: TNativeIsNodeStep = distributiveSplitWith(args[0]);
        return base(node[0]) && extendsIsUnionNode(node[0]);
    };

const hasDistributiveSplitOf: TAliasProbeStep = (...args) => {
    const heads: Array<string> = paramHeadsOf(args[0])[0];
    const probe: TNativeIsNodeStep = splitUnionWith(heads);
    const bag: Array<INativeNode> = nodesUnder(args[0])[0];
    return bag.some(probe);
};

const isDistributiveAlias: TAliasProbeStep = (...args) =>
    isRecursiveAliasNode(args[0]) && hasDistributiveSplitOf(args[0]);

const isUnconstrainedNode: TNativeIsNodeStep = (...args) => {
    const kids: Array<INativeNode> = childBagOf(args[0])[0];
    return kids.length < 2;
};

const looseParamHeadsOf: THeadTextsStep = (...args) => {
    const kids: Array<INativeNode> = childBagOf(args[0])[0];
    const paramProbe: TNativeIsNodeStep = kindProbe(
        SyntaxKind.TypeParameter,
    );
    const params: Array<INativeNode> = kids.filter(paramProbe);
    const loose: Array<INativeNode> = params.filter(isUnconstrainedNode);
    const heads: Array<string> = loose
        .map(headTextsOf)
        .flatMap(drainHeadTexts);
    return [heads, args[0]];
};

const crossSpanWith: TTextsNodeStage = (...args) =>
    (...node) => {
        const matches: TNativeIsNodeStep = headMatchesIn(args[0]);
        const holder: INativeNode = node[0].parent;
        const spanned: ReturnType<TNativeIsNodeStep> =
            holder.kind === SyntaxKind.TemplateLiteralTypeSpan;
        return spanned && matches(node[0]);
    };

const hasCrossProductOf: TAliasProbeStep = (...args) => {
    const heads: Array<string> = looseParamHeadsOf(args[0])[0];
    const probe: TNativeIsNodeStep = crossSpanWith(heads);
    const bag: Array<INativeNode> = nodesUnder(args[0])[0];
    return bag.some(probe);
};

const isCrossProductAlias: TAliasProbeStep = (...args) =>
    isRecursiveAliasNode(args[0]) && hasCrossProductOf(args[0]);

const toNonConsumingFinding: TNonConsumingStep = (...args) => [
    args[0],
    "G4",
    "recursive step never consumes tuple structure",
    "recurse on the tuple spine so unfolding shrinks it",
    null,
];

const toDistributiveFinding: TDistributiveStep = (...args) => [
    args[0],
    "G4",
    "distributive case split inside a recursive cycle",
    "lift the union analysis out of the cycle",
    null,
];

const toCrossProductFinding: TCrossProductStep = (...args) => [
    args[0],
    "G4",
    "unbounded template image inside a recursive cycle",
    "bound the substituted parameter to a finite union",
    null,
];

const nonConsumingArm: TNativeFileArmStep = (...args) => {
    const bag: Array<INativeNode> = nodesUnder(args[0])[0];
    const aliases: Array<IAliasDecl> = bag.filter(isTypeAliasDeclaration);
    const cycles: Array<IAliasDecl> = aliases.filter(isNonConsumingAlias);
    const found: TNativeFindingList = cycles.map(toNonConsumingFinding);
    return [found, args[1]];
};

const distributiveArm: TNativeFileArmStep = (...args) => {
    const bag: Array<INativeNode> = nodesUnder(args[0])[0];
    const aliases: Array<IAliasDecl> = bag.filter(isTypeAliasDeclaration);
    const cycles: Array<IAliasDecl> = aliases.filter(isDistributiveAlias);
    const found: TNativeFindingList = cycles.map(toDistributiveFinding);
    return [found, args[1]];
};

const crossProductArm: TNativeFileArmStep = (...args) => {
    const bag: Array<INativeNode> = nodesUnder(args[0])[0];
    const aliases: Array<IAliasDecl> = bag.filter(isTypeAliasDeclaration);
    const cycles: Array<IAliasDecl> = aliases.filter(isCrossProductAlias);
    const found: TNativeFindingList = cycles.map(toCrossProductFinding);
    return [found, args[1]];
};

const totalityLint: TNativeFileArmStep = (...args) => {
    const spine: ReturnType<TNativeFileArmStep> = nonConsumingArm(
        args[0],
        args[1],
    );
    const split: ReturnType<TNativeFileArmStep> = distributiveArm(
        args[0],
        args[1],
    );
    const cross: ReturnType<TNativeFileArmStep> = crossProductArm(
        args[0],
        args[1],
    );
    const merged: TNativeFindingList = spine[0].concat(
        split[0],
        cross[0],
    );
    return [merged, args[1]];
};
export { drainHeadTexts, headMatchesIn, headTextsOf, totalityLint };
