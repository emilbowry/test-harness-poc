import { SyntaxKind } from "typescript7/unstable/ast";
import type {
    INativeNode,
} from "../../../engine/native/native.interfaces.ts";
import type {
    TNativeIsNodeStep,
} from "../../../engine/native/native.types.ts";
import { childBagOf } from "../refine/refine.ts";
import { nodesUnder } from "../dedupe/dedupe.ts";
import type { TNativeFindingList } from "../dedupe/dedupe.types.ts";
import {
    heldParentOf,
    kindHeldFor,
    lastChildOf,
} from "../parametric-flow/parametric-flow.ts";
import type {
    THeldParentStep,
} from "../parametric-flow/parametric-flow.types.ts";
import type { TNativeFileArmStep } from "../totality/totality.types.ts";
import type {
    TMaybeNodeProbeStep,
} from "../valid-mapped-pi/valid-mapped-pi.types.ts";
import type {
    TIdentityKeywordStep,
} from "./no-identity-alias.types.ts";
import type {
    TNodeFindingStep,
} from "../dedupe/dedupe.types.ts";

const isAliasBody: TNativeIsNodeStep = (...args) => {
    const held: ReturnType<THeldParentStep> = heldParentOf(args[0]);
    const probe: TMaybeNodeProbeStep = kindHeldFor(
        SyntaxKind.TypeAliasDeclaration,
    );
    const onAlias: ReturnType<TMaybeNodeProbeStep> = probe(held[0]);
    return onAlias && lastChildOf(args[0]);
};

const isBareReference: TNativeIsNodeStep = (...args) => {
    const kids: Array<INativeNode> = childBagOf(args[0])[0];
    return args[0].kind === SyntaxKind.TypeReference && kids.length === 0;
};

const isKeywordKind: TNativeIsNodeStep = (...args) =>
    args[0].kind >= SyntaxKind.FirstKeyword &&
        args[0].kind <= SyntaxKind.LastKeyword;

const isReferenceIdentity: TNativeIsNodeStep = (...args) =>
    isAliasBody(args[0]) && isBareReference(args[0]);

const isKeywordIdentity: TNativeIsNodeStep = (...args) =>
    isAliasBody(args[0]) && isKeywordKind(args[0]);

const toRefFinding: TNodeFindingStep<
    "alias body is a bare reference: two names, one form",
    "use the referenced name; a distinction needs a witness"
> = (...args) => [
    args[0],
    "F-T",
    "alias body is a bare reference: two names, one form",
    "use the referenced name; a distinction needs a witness",
    null,
];

const toKeywordFinding: TIdentityKeywordStep = (...args) => [
    args[0],
    "F-T",
    "alias body is a bare keyword with no witness",
    "use the keyword directly; a subtype needs an image witness",
    null,
];

const refIdentityArm: TNativeFileArmStep = (...args) => {
    const bag: Array<INativeNode> = nodesUnder(args[0])[0];
    const hits: Array<INativeNode> = bag.filter(isReferenceIdentity);
    const found: TNativeFindingList = hits.map(toRefFinding);
    return [found, args[1]];
};

const keywordIdentityArm: TNativeFileArmStep = (...args) => {
    const bag: Array<INativeNode> = nodesUnder(args[0])[0];
    const hits: Array<INativeNode> = bag.filter(isKeywordIdentity);
    const found: TNativeFindingList = hits.map(toKeywordFinding);
    return [found, args[1]];
};

const noIdentityAliasLint: TNativeFileArmStep = (...args) => {
    const refs: ReturnType<TNativeFileArmStep> = refIdentityArm(
        args[0],
        args[1],
    );
    const keywords: ReturnType<TNativeFileArmStep> = keywordIdentityArm(
        args[0],
        args[1],
    );
    const merged: TNativeFindingList = refs[0].concat(keywords[0]);
    return [merged, args[1]];
};
export { isKeywordKind, noIdentityAliasLint };
