import { SyntaxKind } from "typescript7/unstable/ast";
import { isTypeAliasDeclaration } from "typescript7/unstable/ast/is";
import type {
    INativeNode,
} from "../../../engine/native/native.interfaces.ts";
import { kindProbe } from "../../../engine/native/native.ts";
import type {
    TNativeIsNodeStep,
} from "../../../engine/native/native.types.ts";
import { nodesUnder } from "../dedupe/dedupe.ts";
import type { IAliasDecl } from "../dedupe/dedupe.interfaces.ts";
import type { TNativeFindingList } from "../dedupe/dedupe.types.ts";
import {
    heldParentOf,
    kindHeldFor,
} from "../parametric-flow/parametric-flow.ts";
import type {
    THeldParentStep,
} from "../parametric-flow/parametric-flow.types.ts";
import type { TNativeFileArmStep } from "../totality/totality.types.ts";
import type { TAliasProbeStep } from "../unify/unify.types.ts";
import type {
    TMaybeNodeProbeStep,
} from "../valid-mapped-pi/valid-mapped-pi.types.ts";
import type { THiddenAxisStep } from "./no-hidden-axis.types.ts";

const isWideScalarKind: TNativeIsNodeStep = (...args) =>
    args[0].kind === SyntaxKind.StringKeyword ||
        args[0].kind === SyntaxKind.NumberKeyword;

const isWideTemplateSpan: TNativeIsNodeStep = (...args) => {
    const held: ReturnType<THeldParentStep> = heldParentOf(args[0]);
    const probe: TMaybeNodeProbeStep = kindHeldFor(
        SyntaxKind.TemplateLiteralType,
    );
    const framed: ReturnType<TMaybeNodeProbeStep> = probe(held[0]);
    return framed && isWideScalarKind(args[0]);
};

const isGenericAlias: TAliasProbeStep = (...args) => {
    const bag: Array<INativeNode> = nodesUnder(args[0])[0];
    const paramProbe: TNativeIsNodeStep = kindProbe(
        SyntaxKind.TypeParameter,
    );
    return bag.some(paramProbe);
};

const hasWideHole: TAliasProbeStep = (...args) => {
    const bag: Array<INativeNode> = nodesUnder(args[0])[0];
    return bag.some(isWideTemplateSpan);
};

const isHiddenAxisAlias: TAliasProbeStep = (...args) =>
    isGenericAlias(args[0]) && hasWideHole(args[0]);

const toHiddenAxisFinding: THiddenAxisStep = (...args) => [
    args[0],
    "T11",
    "generic alias hides a wide template hole axis",
    "declare the axis; write width at the instantiation",
    null,
];

const noHiddenAxisLint: TNativeFileArmStep = (...args) => {
    const bag: Array<INativeNode> = nodesUnder(args[0])[0];
    const aliases: Array<IAliasDecl> = bag.filter(isTypeAliasDeclaration);
    const hits: Array<IAliasDecl> = aliases.filter(isHiddenAxisAlias);
    const found: TNativeFindingList = hits.map(toHiddenAxisFinding);
    return [found, args[1]];
};
export { noHiddenAxisLint };
