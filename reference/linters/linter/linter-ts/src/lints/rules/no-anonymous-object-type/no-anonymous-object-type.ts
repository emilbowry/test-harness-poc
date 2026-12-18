import { SyntaxKind } from "typescript7/unstable/ast";
import type {
    INativeNode,
} from "../../../engine/native/native.interfaces.ts";
import type {
    TNativeIsNodeStep,
} from "../../../engine/native/native.types.ts";
import { nodesUnder } from "../dedupe/dedupe.ts";
import type { TNativeFindingList } from "../dedupe/dedupe.types.ts";
import {
    heldParentOf,
    kindHeldFor,
} from "../parametric-flow/parametric-flow.ts";
import type {
    THeldParentStep,
} from "../parametric-flow/parametric-flow.types.ts";
import type { TNativeFileArmStep } from "../totality/totality.types.ts";
import { childBagOf } from "../refine/refine.ts";
import type {
    TMaybeNodeProbeStep,
    TTreeHeldStep,
} from "../valid-mapped-pi/valid-mapped-pi.types.ts";
import type {
    TAnonymousStep,
} from "./no-anonymous-object-type.types.ts";
import type {
    TNodeFindingStep,
} from "../dedupe/dedupe.types.ts";

const isScalarKeywordA: TNativeIsNodeStep = (...args) =>
    args[0].kind === SyntaxKind.StringKeyword ||
        args[0].kind === SyntaxKind.NumberKeyword;

const isScalarKeywordB: TNativeIsNodeStep = (...args) =>
    args[0].kind === SyntaxKind.BooleanKeyword ||
        args[0].kind === SyntaxKind.BigIntKeyword;

const isScalarKeywordC: TNativeIsNodeStep = (...args) =>
    args[0].kind === SyntaxKind.SymbolKeyword ||
        args[0].kind === SyntaxKind.LiteralType;

const isScalarKeyword: TNativeIsNodeStep = (...args) =>
    isScalarKeywordA(args[0]) || isScalarKeywordB(args[0]);

const isLiteralLike: TNativeIsNodeStep = (...args) =>
    isScalarKeywordC(args[0]) ||
        args[0].kind === SyntaxKind.TemplateLiteralType;

const isPrimitiveLike: TNativeIsNodeStep = (...args) =>
    isScalarKeyword(args[0]) || isLiteralLike(args[0]);

const isBrandIntersection: TNativeIsNodeStep = (...args) => {
    const held: ReturnType<THeldParentStep> = heldParentOf(args[0]);
    const probe: TMaybeNodeProbeStep = kindHeldFor(
        SyntaxKind.IntersectionType,
    );
    const framed: ReturnType<TMaybeNodeProbeStep> = probe(held[0]);
    const kids: ReturnType<TTreeHeldStep> = kidsOfHeld(held[0]);
    const branded: ReturnType<TNativeIsNodeStep> = kids[0]
        .some(isPrimitiveLike);
    return framed && branded;
};

const kidsOfHeld: TTreeHeldStep = (...args) =>
    args[0] === null ? [[], args[0]] : childBagOf(args[0]);

const isBrandedLiteral: TNativeIsNodeStep = (...args) =>
    args[0].kind === SyntaxKind.TypeLiteral && isBrandIntersection(args[0]);

const isPlainAnonymous: TNativeIsNodeStep = (...args) =>
    args[0].kind === SyntaxKind.TypeLiteral &&
        !isBrandIntersection(args[0]);

const toBrandFinding: TNodeFindingStep<
    "object literal intersected with a primitive denotes never",
    "replace the brand with an image or tagged tuple witness"
> = (...args) => [
    args[0],
    "F-T",
    "object literal intersected with a primitive denotes never",
    "replace the brand with an image or tagged tuple witness",
    null,
];

const toAnonymousFinding: TAnonymousStep = (...args) => [
    args[0],
    "F-T",
    "anonymous object type names no shape",
    "name the shape: a mapped product, tuple, or tagged tuple",
    null,
];

const brandArm: TNativeFileArmStep = (...args) => {
    const bag: Array<INativeNode> = nodesUnder(args[0])[0];
    const hits: Array<INativeNode> = bag.filter(isBrandedLiteral);
    const found: TNativeFindingList = hits.map(toBrandFinding);
    return [found, args[1]];
};

const anonymousArm: TNativeFileArmStep = (...args) => {
    const bag: Array<INativeNode> = nodesUnder(args[0])[0];
    const hits: Array<INativeNode> = bag.filter(isPlainAnonymous);
    const found: TNativeFindingList = hits.map(toAnonymousFinding);
    return [found, args[1]];
};

const noAnonymousObjectTypeLint: TNativeFileArmStep = (...args) => {
    const brands: ReturnType<TNativeFileArmStep> = brandArm(
        args[0],
        args[1],
    );
    const plains: ReturnType<TNativeFileArmStep> = anonymousArm(
        args[0],
        args[1],
    );
    const merged: TNativeFindingList = brands[0].concat(plains[0]);
    return [merged, args[1]];
};
export { noAnonymousObjectTypeLint };
