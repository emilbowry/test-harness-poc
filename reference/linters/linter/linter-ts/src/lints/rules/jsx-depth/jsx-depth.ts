import { SyntaxKind } from "typescript7/unstable/ast";
import type {
    INativeNode,
} from "../../../engine/native/native.interfaces.ts";
import { kindProbe } from "../../../engine/native/native.ts";
import type {
    TNativeIsNodeStep,
} from "../../../engine/native/native.types.ts";
import { nodesUnder } from "../dedupe/dedupe.ts";
import type {
    TNativeFindingList,
    TSpanSiblingStage,
} from "../dedupe/dedupe.types.ts";
import {
    ancestorsFrom,
    heldParentOf,
} from "../parametric-flow/parametric-flow.ts";
import type {
    THeldParentStep,
} from "../parametric-flow/parametric-flow.types.ts";
import { childBagOf } from "../refine/refine.ts";
import type { TNativeFileArmStep } from "../totality/totality.types.ts";
import type {
    TTreeHeldStep,
} from "../valid-mapped-pi/valid-mapped-pi.types.ts";
import type { TJsxDepthStep } from "./jsx-depth.types.ts";

const isJsxElementLike: TNativeIsNodeStep = (...args) =>
    args[0].kind === SyntaxKind.JsxElement ||
        args[0].kind === SyntaxKind.JsxSelfClosingElement;

const isJsxNode: TNativeIsNodeStep = (...args) =>
    isJsxElementLike(args[0]) ||
        args[0].kind === SyntaxKind.JsxFragment;

const isClassicFunction: TNativeIsNodeStep = (...args) =>
    args[0].kind === SyntaxKind.FunctionDeclaration ||
        args[0].kind === SyntaxKind.FunctionExpression;

const isMethodOrArrow: TNativeIsNodeStep = (...args) =>
    args[0].kind === SyntaxKind.MethodDeclaration ||
        args[0].kind === SyntaxKind.ArrowFunction;

const isFunctionNode: TNativeIsNodeStep = (...args) =>
    isClassicFunction(args[0]) || isMethodOrArrow(args[0]);

const hasTwoJsxAncestors: TNativeIsNodeStep = (...args) => {
    const held: ReturnType<THeldParentStep> = heldParentOf(args[0]);
    const climbed: ReturnType<TTreeHeldStep> = ancestorsFrom(held[0]);
    const jsx: Array<INativeNode> = climbed[0].filter(isJsxNode);
    return jsx.length > 1;
};

const isTooDeepJsx: TNativeIsNodeStep = (...args) =>
    isJsxNode(args[0]) && hasTwoJsxAncestors(args[0]);

const subtreeHasDeepJsx: TNativeIsNodeStep = (...args) => {
    const bag: Array<INativeNode> = nodesUnder(args[0])[0];
    return bag.some(isTooDeepJsx);
};

const ownerIs: TSpanSiblingStage = (...args) =>
    (...inner) => {
        const held: ReturnType<THeldParentStep> = heldParentOf(inner[0]);
        const climbed: ReturnType<TTreeHeldStep> = ancestorsFrom(held[0]);
        const owners: Array<INativeNode> = climbed[0]
            .filter(isFunctionNode)
            .slice(0, 1);
        return owners.includes(args[0]);
    };

const returnStatementHasViolation: TNativeIsNodeStep = (...args) => {
    const kids: Array<INativeNode> = childBagOf(args[0])[0];
    return kids.some(subtreeHasDeepJsx);
};

const explicitReturnHasViolation: TNativeIsNodeStep = (...args) => {
    const bag: Array<INativeNode> = nodesUnder(args[0])[0];
    const returnProbe: TNativeIsNodeStep = kindProbe(
        SyntaxKind.ReturnStatement,
    );
    const owned: TNativeIsNodeStep = ownerIs(args[0]);
    const returns: Array<INativeNode> = bag
        .filter(returnProbe)
        .filter(owned);
    return returns.some(returnStatementHasViolation);
};

const arrowBodyHasViolation: TNativeIsNodeStep = (...args) => {
    const kids: Array<INativeNode> = childBagOf(args[0])[0];
    const bodies: Array<INativeNode> = kids.slice(-1);
    const expressions: Array<INativeNode> = bodies.filter(isNotBlock);
    return expressions.some(subtreeHasDeepJsx);
};

const isNotBlock: TNativeIsNodeStep = (...args) =>
    args[0].kind !== SyntaxKind.Block;

const implicitReturnHasViolation: TNativeIsNodeStep = (...args) => {
    const arrow: ReturnType<TNativeIsNodeStep> = args[0].kind ===
        SyntaxKind.ArrowFunction;
    return arrow && arrowBodyHasViolation(args[0]);
};

const functionHasViolation: TNativeIsNodeStep = (...args) =>
    explicitReturnHasViolation(args[0]) ||
        implicitReturnHasViolation(args[0]);

const toJsxDepthFinding: TJsxDepthStep = (...args) => [
    args[0],
    "E2",
    "JSX returned from a function nests more than two levels",
    "split nested JSX into named child components",
    null,
];

const jsxDepthLint: TNativeFileArmStep = (...args) => {
    const bag: Array<INativeNode> = nodesUnder(args[0])[0];
    const fns: Array<INativeNode> = bag.filter(isFunctionNode);
    const hits: Array<INativeNode> = fns.filter(functionHasViolation);
    const found: TNativeFindingList = hits.map(toJsxDepthFinding);
    return [found, args[1]];
};
export { jsxDepthLint };
