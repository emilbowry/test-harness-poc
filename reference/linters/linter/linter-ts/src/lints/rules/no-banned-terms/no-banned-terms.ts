import { ModifierFlags, SyntaxKind } from "typescript7/unstable/ast";
import {
    isCallExpression,
    isElementAccessExpression,
    isFunctionDeclaration,
    isPropertyAccessExpression,
    isTypeOperatorNode,
    isVariableStatement,
} from "typescript7/unstable/ast/is";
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
import { nodesUnder } from "../dedupe/dedupe.ts";
import type {
    TNativeFindingList,
    TNodeBagStep,
} from "../dedupe/dedupe.types.ts";
import {
    ancestorsFrom,
    andPairOf,
    heldParentOf,
    orPairOf,
} from "../parametric-flow/parametric-flow.ts";
import type {
    THeldParentStep,
} from "../parametric-flow/parametric-flow.types.ts";
import { childBagOf, growNodes } from "../refine/refine.ts";
import type { TBagDrainStep, TMaybeNode } from "../refine/refine.types.ts";
import type { TNativeFileArmStep } from "../totality/totality.types.ts";
import type {
    TTreeHeldStep,
} from "../valid-mapped-pi/valid-mapped-pi.types.ts";
import type {
    TModifiedCountStep,
    TModifiedProbeStep,
    TChainTokenStep,
} from "./no-banned-terms.types.ts";
import type {
    TNodeFindingStep,
} from "../dedupe/dedupe.types.ts";

const isArrowFunction: TNativeIsNodeStep = kindProbe(
    SyntaxKind.ArrowFunction,
);

const isSwitchNode: TNativeIsNodeStep = kindProbe(
    SyntaxKind.SwitchStatement,
);

const isTryNode: TNativeIsNodeStep = kindProbe(SyntaxKind.TryStatement);

const isThrowNode: TNativeIsNodeStep = kindProbe(SyntaxKind.ThrowStatement);

const isAsyncKeyword: TNativeIsNodeStep = kindProbe(SyntaxKind.AsyncKeyword);

const isAwaitNode: TNativeIsNodeStep = kindProbe(SyntaxKind.AwaitExpression);

const isPromiseName: TNativeIsNodeStep = (...args) =>
    args[0].getText() === "Promise";

const isTypeReferenceKind: TNativeIsNodeStep = kindProbe(
    SyntaxKind.TypeReference,
);

const isMemberAccessKind: TNativeIsNodeStep = kindProbe(
    SyntaxKind.PropertyAccessExpression,
);

const isFunctionKeyword: TNativeIsNodeStep = (...args) => {
    const declared: ReturnType<TNativeIsNodeStep> = args[0].kind ===
        SyntaxKind.FunctionDeclaration;
    const expressed: ReturnType<TNativeIsNodeStep> = args[0].kind ===
        SyntaxKind.FunctionExpression;
    return orPairOf(declared, expressed);
};

const isFunctionLike: TNativeIsNodeStep = (...args) => {
    const arrow: ReturnType<TNativeIsNodeStep> = isArrowFunction(args[0]);
    const keyword: ReturnType<TNativeIsNodeStep> = isFunctionKeyword(
        args[0],
    );
    return orPairOf(arrow, keyword);
};

const isArrowBodied: TNativeIsNodeStep = (...args) =>
    parentKindOf(args[0]) === SyntaxKind.ArrowFunction;

const isReturnedPos: TNativeIsNodeStep = (...args) =>
    parentKindOf(args[0]) === SyntaxKind.ReturnStatement;

const isSanctionedReturnPos: TNativeIsNodeStep = (...args) => {
    const bodied: ReturnType<TNativeIsNodeStep> = isArrowBodied(args[0]);
    const returned: ReturnType<TNativeIsNodeStep> = isReturnedPos(args[0]);
    return orPairOf(bodied, returned);
};

const hasFunctionAncestor: TNativeIsNodeStep = (...args) => {
    const climbed: ReturnType<TTreeHeldStep> = ancestorsFrom(
        args[0].parent,
    );
    return climbed[0].some(isFunctionLike);
};

const isNestedArrow: TNativeIsNodeStep = (...args) => {
    const arrow: ReturnType<TNativeIsNodeStep> = isArrowFunction(args[0]);
    const held: ReturnType<TNativeIsNodeStep> = hasFunctionAncestor(
        args[0],
    );
    return andPairOf(arrow, held);
};

const isStrayNestedArrow: TNativeIsNodeStep = (...args) => {
    const nested: ReturnType<TNativeIsNodeStep> = isNestedArrow(args[0]);
    const stray: ReturnType<TNativeIsNodeStep> = !isSanctionedReturnPos(
        args[0],
    );
    return andPairOf(nested, stray);
};

const isFnExpressionKind: TNativeIsNodeStep = (...args) => {
    const arrow: ReturnType<TNativeIsNodeStep> = isArrowFunction(args[0]);
    const expressed: ReturnType<TNativeIsNodeStep> = args[0].kind ===
        SyntaxKind.FunctionExpression;
    return orPairOf(arrow, expressed);
};

const isParenCalleeChild: TNativeIsNodeStep = (...args) =>
    parentKindOf(args[0]) === SyntaxKind.ParenthesizedExpression;

const isCallParent: TNativeIsNodeStep = (...args) =>
    parentKindOf(args[0]) === SyntaxKind.CallExpression;

const isCalledParen: TNativeIsNodeStep = (...args) => {
    const held: ReturnType<THeldParentStep> = heldParentOf(args[0]);
    const up: Array<INativeNode> = growNodes([], held[0]);
    return up.some(isCallParent);
};

const isParenCallee: TNativeIsNodeStep = (...args) => {
    const held: ReturnType<TNativeIsNodeStep> = isParenCalleeChild(args[0]);
    const called: ReturnType<TNativeIsNodeStep> = isCalledParen(args[0]);
    return andPairOf(held, called);
};

const isInlineCallee: TNativeIsNodeStep = (...args) => {
    const expressed: ReturnType<TNativeIsNodeStep> = isFnExpressionKind(
        args[0],
    );
    const applied: ReturnType<TNativeIsNodeStep> = isParenCallee(args[0]);
    return andPairOf(expressed, applied);
};

const isNewParent: TNativeIsNodeStep = (...args) =>
    parentKindOf(args[0]) === SyntaxKind.NewExpression;

const isContainerIdent: TNativeIsNodeStep = (...args) => {
    const mapped: ReturnType<TNativeIsNodeStep> = args[0].getText() ===
        "Map";
    const setted: ReturnType<TNativeIsNodeStep> = args[0].getText() ===
        "Set";
    return orPairOf(mapped, setted);
};

const isBannedNewCallee: TNativeIsNodeStep = (...args) => {
    const built: ReturnType<TNativeIsNodeStep> = isNewParent(args[0]);
    const named: ReturnType<TNativeIsNodeStep> = isContainerIdent(args[0]);
    return andPairOf(built, named);
};

const headNodesOf: TNodeBagStep = (...args) => {
    const kids: Array<INativeNode> = childBagOf(args[0])[0];
    return [kids.slice(0, 1), args[0]];
};

const tailNodesOf: TNodeBagStep = (...args) => {
    const kids: Array<INativeNode> = childBagOf(args[0])[0];
    return [kids.slice(-1), args[0]];
};

const isReadonlyRefA: TNativeIsNodeStep = (...args) => {
    const held: ReturnType<TNativeIsNodeStep> = args[0].getText() ===
        "Readonly";
    const listed: ReturnType<TNativeIsNodeStep> = args[0].getText() ===
        "ReadonlyArray";
    return orPairOf(held, listed);
};

const isReadonlyRefB: TNativeIsNodeStep = (...args) =>
    args[0].getText() === "ReadonlyMap";

const isReadonlyName: TNativeIsNodeStep = (...args) => {
    const plain: ReturnType<TNativeIsNodeStep> = isReadonlyRefA(args[0]);
    const mapped: ReturnType<TNativeIsNodeStep> = isReadonlyRefB(args[0]);
    return orPairOf(plain, mapped);
};

const isBannedName: TNativeIsNodeStep = (...args) => {
    const container: ReturnType<TNativeIsNodeStep> = isContainerIdent(
        args[0],
    );
    const held: ReturnType<TNativeIsNodeStep> = isReadonlyName(args[0]);
    return orPairOf(container, held);
};

const isPromiseRefName: TNativeIsNodeStep = (...args) => {
    const heads: ReturnType<TNodeBagStep> = headNodesOf(args[0]);
    return heads[0].some(isPromiseName);
};

const isPromiseRef: TNativeIsNodeStep = (...args) => {
    const named: ReturnType<TNativeIsNodeStep> = isTypeReferenceKind(
        args[0],
    );
    const promised: ReturnType<TNativeIsNodeStep> = isPromiseRefName(
        args[0],
    );
    return andPairOf(named, promised);
};

const isWireHeadCodomain: TNativeIsNodeStep = (...args) =>
    parentKindOf(args[0]) === SyntaxKind.FunctionType;

const isStrayPromise: TNativeIsNodeStep = (...args) => {
    const promised: ReturnType<TNativeIsNodeStep> = isPromiseRef(args[0]);
    const stray: ReturnType<TNativeIsNodeStep> = !isWireHeadCodomain(
        args[0],
    );
    return andPairOf(promised, stray);
};

const isNestedAwait: TNativeIsNodeStep = (...args) => {
    const awaited: ReturnType<TNativeIsNodeStep> = isAwaitNode(args[0]);
    const held: ReturnType<TNativeIsNodeStep> = hasFunctionAncestor(
        args[0],
    );
    return andPairOf(awaited, held);
};

const isBannedRefName: TNativeIsNodeStep = (...args) => {
    const heads: ReturnType<TNodeBagStep> = headNodesOf(args[0]);
    return heads[0].some(isBannedName);
};

const isBannedTypeRef: TNativeIsNodeStep = (...args) => {
    const named: ReturnType<TNativeIsNodeStep> = isTypeReferenceKind(
        args[0],
    );
    const banned: ReturnType<TNativeIsNodeStep> = isBannedRefName(args[0]);
    return andPairOf(named, banned);
};

const isReadonlyOperator: TNativeIsNodeStep = (...args) =>
    isTypeOperatorNode(args[0]) &&
        args[0].operator === SyntaxKind.ReadonlyKeyword;

const isGlobalThisText: TNativeIsNodeStep = (...args) =>
    args[0].getText() === "globalThis";

const hasGlobalThisObject: TNativeIsNodeStep = (...args) => {
    const heads: ReturnType<TNodeBagStep> = headNodesOf(args[0]);
    return heads[0].some(isGlobalThisText);
};

const isGlobalAccess: TNativeIsNodeStep = (...args) => {
    const member: ReturnType<TNativeIsNodeStep> = isMemberAccessKind(
        args[0],
    );
    const global: ReturnType<TNativeIsNodeStep> = hasGlobalThisObject(
        args[0],
    );
    return andPairOf(member, global);
};

const isContainerProperty: TNativeIsNodeStep = (...args) => {
    const tails: ReturnType<TNodeBagStep> = tailNodesOf(args[0]);
    return tails[0].some(isContainerIdent);
};

const isGlobalContainerAccess: TNativeIsNodeStep = (...args) => {
    const global: ReturnType<TNativeIsNodeStep> = isGlobalAccess(args[0]);
    const container: ReturnType<TNativeIsNodeStep> = isContainerProperty(
        args[0],
    );
    return andPairOf(global, container);
};

const isBindText: TNativeIsNodeStep = (...args) =>
    args[0].getText() === "bind";

const isBindName: TNativeIsNodeStep = (...args) => {
    const tails: ReturnType<TNodeBagStep> = tailNodesOf(args[0]);
    return tails[0].some(isBindText);
};

const isBindAccess: TNativeIsNodeStep = (...args) => {
    const member: ReturnType<TNativeIsNodeStep> = isMemberAccessKind(
        args[0],
    );
    const bound: ReturnType<TNativeIsNodeStep> = isBindName(args[0]);
    return andPairOf(member, bound);
};

const exportMaskOf: TModifiedCountStep = (...args) =>
    args[0].modifierFlags & ModifierFlags.Export;

const hasExportModifier: TModifiedProbeStep = (...args) => {
    const mask: ReturnType<TModifiedCountStep> = exportMaskOf(args[0]);
    return mask !== 0;
};

const isExportedStatement: TNativeIsNodeStep = (...args) =>
    isVariableStatement(args[0]) && hasExportModifier(args[0]);

const isExportedFunction: TNativeIsNodeStep = (...args) =>
    isFunctionDeclaration(args[0]) && hasExportModifier(args[0]);

const isInlineTermExport: TNativeIsNodeStep = (...args) => {
    const bound: ReturnType<TNativeIsNodeStep> = isExportedStatement(
        args[0],
    );
    const declared: ReturnType<TNativeIsNodeStep> = isExportedFunction(
        args[0],
    );
    return orPairOf(bound, declared);
};

const isNotTypesFile: TNativeIsNodeStep = (...args) => {
    const home: ReturnType<INativeNode["getSourceFile"]> = args[0]
        .getSourceFile();
    return !home.fileName.endsWith(".types.ts");
};

const isDefaultExport: TNativeIsNodeStep = (...args) => {
    const assigned: ReturnType<TNativeIsNodeStep> = args[0].kind ===
        SyntaxKind.ExportAssignment;
    const outside: ReturnType<TNativeIsNodeStep> = isNotTypesFile(args[0]);
    return andPairOf(assigned, outside);
};

const isAssertionKind: TNativeIsNodeStep = (...args) => {
    const asserted: ReturnType<TNativeIsNodeStep> = args[0].kind ===
        SyntaxKind.AsExpression;
    const angled: ReturnType<TNativeIsNodeStep> = args[0].kind ===
        SyntaxKind.TypeAssertionExpression;
    return orPairOf(asserted, angled);
};

const isConstRef: TNativeIsNodeStep = (...args) => {
    const named: ReturnType<TNativeIsNodeStep> = isTypeReferenceKind(
        args[0],
    );
    const held: ReturnType<TNativeIsNodeStep> = args[0].getText() ===
        "const";
    return andPairOf(named, held);
};

const hasConstAnnotation: TNativeIsNodeStep = (...args) => {
    const kids: Array<INativeNode> = childBagOf(args[0])[0];
    return kids.some(isConstRef);
};

const isConstAssertion: TNativeIsNodeStep = (...args) => {
    const asserted: ReturnType<TNativeIsNodeStep> = isAssertionKind(
        args[0],
    );
    const held: ReturnType<TNativeIsNodeStep> = hasConstAnnotation(args[0]);
    return andPairOf(asserted, held);
};

const isWideningAssertion: TNativeIsNodeStep = (...args) => {
    const asserted: ReturnType<TNativeIsNodeStep> = isAssertionKind(
        args[0],
    );
    const widened: ReturnType<TNativeIsNodeStep> = !hasConstAnnotation(
        args[0],
    );
    return andPairOf(asserted, widened);
};

const chainTokenOf: TChainTokenStep = (...args) => {
    const got: TMaybeNode = args[0].questionDotToken ?? null;
    return [got, args[0]];
};

const accessChainTokensOf: TNodeBagStep = (...args) => {
    const held: TMaybeNode = isPropertyAccessExpression(args[0])
        ? chainTokenOf(args[0])[0]
        : null;
    const grown: Array<INativeNode> = growNodes([], held);
    return [grown, args[0]];
};

const elementChainTokensOf: TNodeBagStep = (...args) => {
    const held: TMaybeNode = isElementAccessExpression(args[0])
        ? chainTokenOf(args[0])[0]
        : null;
    const grown: Array<INativeNode> = growNodes([], held);
    return [grown, args[0]];
};

const callChainTokensOf: TNodeBagStep = (...args) => {
    const held: TMaybeNode = isCallExpression(args[0])
        ? chainTokenOf(args[0])[0]
        : null;
    const grown: Array<INativeNode> = growNodes([], held);
    return [grown, args[0]];
};

const chainTokensOf: TNodeBagStep = (...args) => {
    const accessed: ReturnType<TNodeBagStep> = accessChainTokensOf(args[0]);
    const indexed: ReturnType<TNodeBagStep> = elementChainTokensOf(args[0]);
    const called: ReturnType<TNodeBagStep> = callChainTokensOf(args[0]);
    const merged: Array<INativeNode> = accessed[0].concat(
        indexed[0],
        called[0],
    );
    return [merged, args[0]];
};

const drainChainTokens: TBagDrainStep = (...args) => args[0][0];

const toFunctionKeywordFinding: TNodeFindingStep<
    "function keyword definition",
    "declare a named const arrow typed by a function alias"
> = (...args) => [
    args[0],
    "F-E",
    "function keyword definition",
    "declare a named const arrow typed by a function alias",
    null,
];

const toNestedArrowFinding: TNodeFindingStep<
    "arrow defined inside another definition",
    "lift the definition to a module-level named binding"
> = (...args) => [
    args[0],
    "F-E",
    "arrow defined inside another definition",
    "lift the definition to a module-level named binding",
    null,
];

const toIifeFinding: TNodeFindingStep<
    "anonymous morphism applied in place",
    "name the morphism; apply it in its own statement"
> = (...args) => [
    args[0],
    "F-E",
    "anonymous morphism applied in place",
    "name the morphism; apply it in its own statement",
    null,
];

const toSwitchFinding: TNodeFindingStep<
    "switch statement is unreified branching",
    "eliminate through a dispatch record over a key domain"
> = (...args) => [
    args[0],
    "F-E",
    "switch statement is unreified branching",
    "eliminate through a dispatch record over a key domain",
    null,
];

const toBannedNewFinding: TNodeFindingStep<
    "banned container constructor",
    "use a declared union table or an array built whole"
> = (...args) => [
    args[0],
    "F-E",
    "banned container constructor",
    "use a declared union table or an array built whole",
    null,
];

const toBannedTypeRefFinding: TNodeFindingStep<
    "banned container or readonly type vocabulary",
    "use a mapped product or array; immutability is term law"
> = (...args) => [
    args[0],
    "F-T",
    "banned container or readonly type vocabulary",
    "use a mapped product or array; immutability is term law",
    null,
];

const toReadonlyOperatorFinding: TNodeFindingStep<
    "readonly type modifier is withdrawn vocabulary",
    "drop the modifier; mutation forms are banned directly"
> = (...args) => [
    args[0],
    "F-T",
    "readonly type modifier is withdrawn vocabulary",
    "drop the modifier; mutation forms are banned directly",
    null,
];

const toGlobalContainerFinding: TNodeFindingStep<
    "builtin container reached through globalThis",
    "the banned form does not launder through qualification"
> = (...args) => [
    args[0],
    "F-E",
    "builtin container reached through globalThis",
    "the banned form does not launder through qualification",
    null,
];

const toBindAccessFinding: TNodeFindingStep<
    "bind access introduces a closure by other means",
    "stage the arrow; supply early arguments as a stage"
> = (...args) => [
    args[0],
    "F-E",
    "bind access introduces a closure by other means",
    "stage the arrow; supply early arguments as a stage",
    null,
];

const toAsyncFinding: TNodeFindingStep<
    "async keyword; suspension is not a modifier",
    "return the thunk; the wire head carries the suspension"
> = (...args) => [
    args[0],
    "F-E",
    "async keyword; suspension is not a modifier",
    "return the thunk; the wire head carries the suspension",
    null,
];

const toAwaitFinding: TNodeFindingStep<
    "await inside a function; only the runner discharges",
    "await at module top level; pass the thunk down"
> = (...args) => [
    args[0],
    "F-E",
    "await inside a function; only the runner discharges",
    "await at module top level; pass the thunk down",
    null,
];

const toPromiseFinding: TNodeFindingStep<
    "Promise outside the wire-head codomain",
    "a promise is eager; carry the thunk that suspends it"
> = (...args) => [
    args[0],
    "F-T",
    "Promise outside the wire-head codomain",
    "a promise is eager; carry the thunk that suspends it",
    null,
];

const toThrowFinding: TNodeFindingStep<
    "throw statement exits outside the declared codomain",
    "return the failure; the codomain carries the refusal"
> = (...args) => [
    args[0],
    "F-E",
    "throw statement exits outside the declared codomain",
    "return the failure; the codomain carries the refusal",
    null,
];

const toTryFinding: TNodeFindingStep<
    "try statement; the throw kernel is deferred",
    "encode failure as a tagged union in the codomain"
> = (...args) => [
    args[0],
    "F-E",
    "try statement; the throw kernel is deferred",
    "encode failure as a tagged union in the codomain",
    null,
];

const toInlineTermExportFinding: TNodeFindingStep<
    "inline export carrying a term declaration",
    "declare unexported; export in the one grouped statement"
> = (...args) => [
    args[0],
    "E0",
    "inline export carrying a term declaration",
    "declare unexported; export in the one grouped statement",
    null,
];

const toDefaultExportFinding: TNodeFindingStep<
    "default export has no name to key on",
    "bind a named const; export the name in the group"
> = (...args) => [
    args[0],
    "E0",
    "default export has no name to key on",
    "bind a named const; export the name in the group",
    null,
];

const toConstAssertionFinding: TNodeFindingStep<
    "const assertion infers the type from the value",
    "state the literal type and bind the value against it"
> = (...args) => [
    args[0],
    "F-E",
    "const assertion infers the type from the value",
    "state the literal type and bind the value against it",
    null,
];

const toWideningAssertionFinding: TNodeFindingStep<
    "type assertion launders phantom structure",
    "delete the assertion; bind at the named annotation"
> = (...args) => [
    args[0],
    "F-E",
    "type assertion launders phantom structure",
    "delete the assertion; bind at the named annotation",
    null,
];

const toOptionalChainFinding: TNodeFindingStep<
    "optional chain forks access on absence",
    "guard absence first; access is total on the present value"
> = (...args) => [
    args[0],
    "F-E",
    "optional chain forks access on absence",
    "guard absence first; access is total on the present value",
    null,
];

const functionKeywordArm: TNativeFileArmStep = (...args) => {
    const bag: Array<INativeNode> = nodesUnder(args[0])[0];
    const hits: Array<INativeNode> = bag.filter(isFunctionKeyword);
    const found: TNativeFindingList = hits.map(toFunctionKeywordFinding);
    return [found, args[1]];
};

const nestedArrowArm: TNativeFileArmStep = (...args) => {
    const bag: Array<INativeNode> = nodesUnder(args[0])[0];
    const hits: Array<INativeNode> = bag.filter(isStrayNestedArrow);
    const found: TNativeFindingList = hits.map(toNestedArrowFinding);
    return [found, args[1]];
};

const iifeArm: TNativeFileArmStep = (...args) => {
    const bag: Array<INativeNode> = nodesUnder(args[0])[0];
    const hits: Array<INativeNode> = bag.filter(isInlineCallee);
    const found: TNativeFindingList = hits.map(toIifeFinding);
    return [found, args[1]];
};

const switchArm: TNativeFileArmStep = (...args) => {
    const bag: Array<INativeNode> = nodesUnder(args[0])[0];
    const hits: Array<INativeNode> = bag.filter(isSwitchNode);
    const found: TNativeFindingList = hits.map(toSwitchFinding);
    return [found, args[1]];
};

const bannedNewArm: TNativeFileArmStep = (...args) => {
    const bag: Array<INativeNode> = nodesUnder(args[0])[0];
    const hits: Array<INativeNode> = bag.filter(isBannedNewCallee);
    const found: TNativeFindingList = hits.map(toBannedNewFinding);
    return [found, args[1]];
};

const bannedTypeRefArm: TNativeFileArmStep = (...args) => {
    const bag: Array<INativeNode> = nodesUnder(args[0])[0];
    const hits: Array<INativeNode> = bag.filter(isBannedTypeRef);
    const found: TNativeFindingList = hits.map(toBannedTypeRefFinding);
    return [found, args[1]];
};

const readonlyOperatorArm: TNativeFileArmStep = (...args) => {
    const bag: Array<INativeNode> = nodesUnder(args[0])[0];
    const hits: Array<INativeNode> = bag.filter(isReadonlyOperator);
    const found: TNativeFindingList = hits.map(toReadonlyOperatorFinding);
    return [found, args[1]];
};

const globalContainerArm: TNativeFileArmStep = (...args) => {
    const bag: Array<INativeNode> = nodesUnder(args[0])[0];
    const hits: Array<INativeNode> = bag.filter(isGlobalContainerAccess);
    const found: TNativeFindingList = hits.map(toGlobalContainerFinding);
    return [found, args[1]];
};

const bindAccessArm: TNativeFileArmStep = (...args) => {
    const bag: Array<INativeNode> = nodesUnder(args[0])[0];
    const hits: Array<INativeNode> = bag.filter(isBindAccess);
    const found: TNativeFindingList = hits.map(toBindAccessFinding);
    return [found, args[1]];
};

const asyncArm: TNativeFileArmStep = (...args) => {
    const bag: Array<INativeNode> = nodesUnder(args[0])[0];
    const hits: Array<INativeNode> = bag.filter(isAsyncKeyword);
    const found: TNativeFindingList = hits.map(toAsyncFinding);
    return [found, args[1]];
};

const awaitArm: TNativeFileArmStep = (...args) => {
    const bag: Array<INativeNode> = nodesUnder(args[0])[0];
    const hits: Array<INativeNode> = bag.filter(isNestedAwait);
    const found: TNativeFindingList = hits.map(toAwaitFinding);
    return [found, args[1]];
};

const promiseArm: TNativeFileArmStep = (...args) => {
    const bag: Array<INativeNode> = nodesUnder(args[0])[0];
    const hits: Array<INativeNode> = bag.filter(isStrayPromise);
    const found: TNativeFindingList = hits.map(toPromiseFinding);
    return [found, args[1]];
};

const throwArm: TNativeFileArmStep = (...args) => {
    const bag: Array<INativeNode> = nodesUnder(args[0])[0];
    const hits: Array<INativeNode> = bag.filter(isThrowNode);
    const found: TNativeFindingList = hits.map(toThrowFinding);
    return [found, args[1]];
};

const tryArm: TNativeFileArmStep = (...args) => {
    const bag: Array<INativeNode> = nodesUnder(args[0])[0];
    const hits: Array<INativeNode> = bag.filter(isTryNode);
    const found: TNativeFindingList = hits.map(toTryFinding);
    return [found, args[1]];
};

const inlineTermExportArm: TNativeFileArmStep = (...args) => {
    const bag: Array<INativeNode> = nodesUnder(args[0])[0];
    const hits: Array<INativeNode> = bag.filter(isInlineTermExport);
    const found: TNativeFindingList = hits.map(toInlineTermExportFinding);
    return [found, args[1]];
};

const defaultExportArm: TNativeFileArmStep = (...args) => {
    const bag: Array<INativeNode> = nodesUnder(args[0])[0];
    const hits: Array<INativeNode> = bag.filter(isDefaultExport);
    const found: TNativeFindingList = hits.map(toDefaultExportFinding);
    return [found, args[1]];
};

const constAssertionArm: TNativeFileArmStep = (...args) => {
    const bag: Array<INativeNode> = nodesUnder(args[0])[0];
    const hits: Array<INativeNode> = bag.filter(isConstAssertion);
    const found: TNativeFindingList = hits.map(toConstAssertionFinding);
    return [found, args[1]];
};

const wideningAssertionArm: TNativeFileArmStep = (...args) => {
    const bag: Array<INativeNode> = nodesUnder(args[0])[0];
    const hits: Array<INativeNode> = bag.filter(isWideningAssertion);
    const found: TNativeFindingList = hits.map(toWideningAssertionFinding);
    return [found, args[1]];
};

const optionalChainArm: TNativeFileArmStep = (...args) => {
    const bag: Array<INativeNode> = nodesUnder(args[0])[0];
    const hits: Array<INativeNode> = bag
        .map(chainTokensOf)
        .flatMap(drainChainTokens);
    const found: TNativeFindingList = hits.map(toOptionalChainFinding);
    return [found, args[1]];
};

const bannedFormFindings: TNativeFileArmStep = (...args) => {
    const keywords: ReturnType<TNativeFileArmStep> = functionKeywordArm(
        args[0],
        args[1],
    );
    const nested: ReturnType<TNativeFileArmStep> = nestedArrowArm(
        args[0],
        args[1],
    );
    const applied: ReturnType<TNativeFileArmStep> = iifeArm(
        args[0],
        args[1],
    );
    const switched: ReturnType<TNativeFileArmStep> = switchArm(
        args[0],
        args[1],
    );
    const built: ReturnType<TNativeFileArmStep> = bannedNewArm(
        args[0],
        args[1],
    );
    const named: ReturnType<TNativeFileArmStep> = bannedTypeRefArm(
        args[0],
        args[1],
    );
    const held: ReturnType<TNativeFileArmStep> = readonlyOperatorArm(
        args[0],
        args[1],
    );
    const merged: TNativeFindingList = keywords[0].concat(
        nested[0],
        applied[0],
        switched[0],
        built[0],
        named[0],
        held[0],
    );
    return [merged, args[1]];
};

const bannedTermFindings: TNativeFileArmStep = (...args) => {
    const global: ReturnType<TNativeFileArmStep> = globalContainerArm(
        args[0],
        args[1],
    );
    const bound: ReturnType<TNativeFileArmStep> = bindAccessArm(
        args[0],
        args[1],
    );
    const tried: ReturnType<TNativeFileArmStep> = tryArm(args[0], args[1]);
    const thrown: ReturnType<TNativeFileArmStep> = throwArm(
        args[0],
        args[1],
    );
    const asynced: ReturnType<TNativeFileArmStep> = asyncArm(
        args[0],
        args[1],
    );
    const awaited: ReturnType<TNativeFileArmStep> = awaitArm(
        args[0],
        args[1],
    );
    const promised: ReturnType<TNativeFileArmStep> = promiseArm(
        args[0],
        args[1],
    );
    const inlined: ReturnType<TNativeFileArmStep> = inlineTermExportArm(
        args[0],
        args[1],
    );
    const defaulted: ReturnType<TNativeFileArmStep> = defaultExportArm(
        args[0],
        args[1],
    );
    const asserted: ReturnType<TNativeFileArmStep> = constAssertionArm(
        args[0],
        args[1],
    );
    const widened: ReturnType<TNativeFileArmStep> = wideningAssertionArm(
        args[0],
        args[1],
    );
    const chained: ReturnType<TNativeFileArmStep> = optionalChainArm(
        args[0],
        args[1],
    );
    const merged: TNativeFindingList = global[0].concat(
        bound[0],
        tried[0],
        thrown[0],
        asynced[0],
        awaited[0],
        promised[0],
        inlined[0],
        defaulted[0],
        asserted[0],
        widened[0],
        chained[0],
    );
    return [merged, args[1]];
};

const noBannedTermsLint: TNativeFileArmStep = (...args) => {
    const forms: ReturnType<TNativeFileArmStep> = bannedFormFindings(
        args[0],
        args[1],
    );
    const terms: ReturnType<TNativeFileArmStep> = bannedTermFindings(
        args[0],
        args[1],
    );
    const merged: TNativeFindingList = forms[0].concat(terms[0]);
    return [merged, args[1]];
};
export { noBannedTermsLint };
