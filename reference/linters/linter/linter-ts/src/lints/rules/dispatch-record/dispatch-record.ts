import { SyntaxKind } from "typescript7/unstable/ast";
import type {
    INativeNode,
} from "../../../engine/native/native.interfaces.ts";
import type {
    TNativeIsNodeStep,
} from "../../../engine/native/native.types.ts";
import { drainText, nodesUnder } from "../dedupe/dedupe.ts";
import type { TNativeFindingList } from "../dedupe/dedupe.types.ts";
import {
    heldParentOf,
    kindHeldFor,
} from "../parametric-flow/parametric-flow.ts";
import type {
    THeldParentStep,
} from "../parametric-flow/parametric-flow.types.ts";
import { childBagOf } from "../refine/refine.ts";
import type { TNativeFileArmStep } from "../totality/totality.types.ts";
import { toRefSeed } from "../unify/unify.ts";
import type {
    TMaybeNode,
} from "../refine/refine.types.ts";
import type {
    TMaybeNodeProbeStep,
    TTreeHeldStep,
} from "../valid-mapped-pi/valid-mapped-pi.types.ts";
import type { TUndeclaredKeyStep } from "./dispatch-record.types.ts";

const kidsOfHeld: TTreeHeldStep = (...args) =>
    args[0] === null ? [[], args[0]] : childBagOf(args[0]);

const isObjectish: TNativeIsNodeStep = (...args) =>
    args[0].kind === SyntaxKind.ObjectLiteralExpression ||
        args[0].kind === SyntaxKind.SatisfiesExpression;

const isRecordName: TNativeIsNodeStep = (...args) => {
    const kids: Array<INativeNode> = childBagOf(args[0])[0];
    const heads: Array<INativeNode> = kids.slice(0, 1);
    const texts: Array<string> = heads.map(toRefSeed).map(drainText);
    return texts.includes("Record");
};

const isRecordRef: TNativeIsNodeStep = (...args) =>
    args[0].kind === SyntaxKind.TypeReference && isRecordName(args[0]);

const isSecondChild: TNativeIsNodeStep = (...args) => {
    const held: ReturnType<THeldParentStep> = heldParentOf(args[0]);
    const kids: ReturnType<TTreeHeldStep> = kidsOfHeld(held[0]);
    const second: TMaybeNode = kids[0][1] ?? null;
    return second === args[0];
};

const varDeclHasObject: TNativeIsNodeStep = (...args) => {
    const held: ReturnType<THeldParentStep> = heldParentOf(args[0]);
    const kids: ReturnType<TTreeHeldStep> = kidsOfHeld(held[0]);
    return kids[0].some(isObjectish);
};

const isTableContext: TNativeIsNodeStep = (...args) => {
    const held: ReturnType<THeldParentStep> = heldParentOf(args[0]);
    const probe: TMaybeNodeProbeStep = kindHeldFor(
        SyntaxKind.VariableDeclaration,
    );
    const onVar: ReturnType<TMaybeNodeProbeStep> = probe(held[0]);
    return onVar && varDeclHasObject(args[0]);
};

const isRecordTableAnnotation: TNativeIsNodeStep = (...args) =>
    isRecordRef(args[0]) && isTableContext(args[0]);

const isMappedTableAnnotation: TNativeIsNodeStep = (...args) =>
    args[0].kind === SyntaxKind.MappedType && isTableContext(args[0]);

const parentIsRecordTable: TNativeIsNodeStep = (...args) => {
    const held: ReturnType<THeldParentStep> = heldParentOf(args[0]);
    return held[0] !== null && isRecordTableAnnotation(held[0]);
};

const isRecordKeyDomain: TNativeIsNodeStep = (...args) =>
    parentIsRecordTable(args[0]) && isSecondChild(args[0]);

const parentIsMappedTableAnn: TNativeIsNodeStep = (...args) => {
    const held: ReturnType<THeldParentStep> = heldParentOf(args[0]);
    return held[0] !== null && isMappedTableAnnotation(held[0]);
};

const mappedTableGrandparent: TNativeIsNodeStep = (...args) => {
    const held: ReturnType<THeldParentStep> = heldParentOf(args[0]);
    return held[0] !== null && parentIsMappedTableAnn(held[0]);
};

const isConstraintSlot: TNativeIsNodeStep = (...args) => {
    const held: ReturnType<THeldParentStep> = heldParentOf(args[0]);
    const probe: TMaybeNodeProbeStep = kindHeldFor(
        SyntaxKind.TypeParameter,
    );
    const onParam: ReturnType<TMaybeNodeProbeStep> = probe(held[0]);
    return onParam && isSecondChild(args[0]);
};

const isMappedKeyDomain: TNativeIsNodeStep = (...args) =>
    isConstraintSlot(args[0]) && mappedTableGrandparent(args[0]);

const isTableKeyDomain: TNativeIsNodeStep = (...args) =>
    isRecordKeyDomain(args[0]) || isMappedKeyDomain(args[0]);

const isUndeclaredKeyDomain: TNativeIsNodeStep = (...args) =>
    isTableKeyDomain(args[0]) &&
        args[0].kind !== SyntaxKind.TypeReference;

const toUndeclaredKeyFinding: TUndeclaredKeyStep = (...args) => [
    args[0],
    "E5",
    "dispatch key domain is not a declared named union",
    "declare the key domain as a named literal union alias",
    null,
];

const dispatchRecordLint: TNativeFileArmStep = (...args) => {
    const bag: Array<INativeNode> = nodesUnder(args[0])[0];
    const hits: Array<INativeNode> = bag.filter(isUndeclaredKeyDomain);
    const found: TNativeFindingList = hits.map(toUndeclaredKeyFinding);
    return [found, args[1]];
};
export { dispatchRecordLint };
