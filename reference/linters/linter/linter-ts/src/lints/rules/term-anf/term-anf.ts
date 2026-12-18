import { SyntaxKind } from "typescript7/unstable/ast";
import type {
    INativeNode,
} from "../../../engine/native/native.interfaces.ts";
import type {
    TNativeIsNodeStep,
} from "../../../engine/native/native.types.ts";
import { drainText, nodesUnder } from "../dedupe/dedupe.ts";
import type {
    TNativeFindingList,
    TSpanSiblingStage,
    TTextListStage,
} from "../dedupe/dedupe.types.ts";
import {
    ancestorsFrom,
    heldParentOf,
    parentIsKind,
} from "../parametric-flow/parametric-flow.ts";
import type {
    THeldParentStep,
} from "../parametric-flow/parametric-flow.types.ts";
import type {
    TIsTextStep,
} from "../provenance-comments/provenance-comments.types.ts";
import { childBagOf, drainBagNodes } from "../refine/refine.ts";
import type { TNativeFileArmStep } from "../totality/totality.types.ts";
import { toRefSeed } from "../unify/unify.ts";
import type { TMaybeNode } from "../refine/refine.types.ts";
import type {
    TTreeHeldStep,
} from "../valid-mapped-pi/valid-mapped-pi.types.ts";
import type {
    TNodeTextsStep,
} from "./term-anf.types.ts";
import type {
} from "./term-anf.types.ts";
import type {
    TNodeFindingStep,
} from "../dedupe/dedupe.types.ts";

const isCallLike: TNativeIsNodeStep = (...args) =>
    args[0].kind === SyntaxKind.CallExpression ||
        args[0].kind === SyntaxKind.NewExpression;

const isLogicalToken: TNativeIsNodeStep = (...args) =>
    isAndOrToken(args[0]) ||
        args[0].kind === SyntaxKind.QuestionQuestionToken;

const isAndOrToken: TNativeIsNodeStep = (...args) =>
    args[0].kind === SyntaxKind.AmpersandAmpersandToken ||
        args[0].kind === SyntaxKind.BarBarToken;

const isBinaryExpr: TNativeIsNodeStep = (...args) =>
    args[0].kind === SyntaxKind.BinaryExpression;

const isLogicalBinary: TNativeIsNodeStep = (...args) => {
    const kids: Array<INativeNode> = childBagOf(args[0])[0];
    const logical: ReturnType<TNativeIsNodeStep> = kids
        .some(isLogicalToken);
    return isBinaryExpr(args[0]) && logical;
};

const slotsOf: TTreeHeldStep = (...args) =>
    args[0] === null ? [[], args[0]] : childBagOf(args[0]);

const isFirstChild: TNativeIsNodeStep = (...args) => {
    const held: ReturnType<THeldParentStep> = heldParentOf(args[0]);
    const kids: ReturnType<TTreeHeldStep> = slotsOf(held[0]);
    const head: Array<INativeNode> = kids[0].slice(0, 1);
    return head.includes(args[0]);
};

const parentIsCallLike: TNativeIsNodeStep = (...args) => {
    const call: TNativeIsNodeStep = parentIsKind(
        SyntaxKind.CallExpression,
    );
    const made: TNativeIsNodeStep = parentIsKind(SyntaxKind.NewExpression);
    return call(args[0]) || made(args[0]);
};

const isArgumentNode: TNativeIsNodeStep = (...args) =>
    parentIsCallLike(args[0]) && !isFirstChild(args[0]);

const isNestedCallArg: TNativeIsNodeStep = (...args) =>
    isCallLike(args[0]) && isArgumentNode(args[0]);

const isPlainBinary: TNativeIsNodeStep = (...args) =>
    isBinaryExpr(args[0]) && !isLogicalBinary(args[0]);

const isBinaryArg: TNativeIsNodeStep = (...args) =>
    isPlainBinary(args[0]) && isArgumentNode(args[0]);

const isDecisionKind: TNativeIsNodeStep = (...args) =>
    args[0].kind === SyntaxKind.ConditionalExpression ||
        isLogicalBinary(args[0]);

const isDecisionArg: TNativeIsNodeStep = (...args) =>
    isDecisionKind(args[0]) && isArgumentNode(args[0]);

const isNotParen: TNativeIsNodeStep = (...args) =>
    args[0].kind !== SyntaxKind.ParenthesizedExpression;

const nearestNonParen: TTreeHeldStep = (...args) => {
    const climbed: ReturnType<TTreeHeldStep> = ancestorsAboveMaybe(args[0]);
    const kept: Array<INativeNode> = climbed[0].filter(isNotParen);
    return [kept.slice(0, 1), args[0]];
};

const ancestorsAboveMaybe: TTreeHeldStep = (...args) => {
    const held: TMaybeNode = args[0] === null
        ? null
        : heldParentOf(args[0])[0];
    const climbed: ReturnType<TTreeHeldStep> = ancestorsFrom(held);
    return [climbed[0], args[0]];
};

const parentIsPlainBinary: TNativeIsNodeStep = (...args) => {
    const nearest: ReturnType<TTreeHeldStep> = nearestNonParen(args[0]);
    return nearest[0].some(isPlainBinary);
};

const isNestedBinary: TNativeIsNodeStep = (...args) =>
    isPlainBinary(args[0]) && parentIsPlainBinary(args[0]);
const ownsBody: TNativeIsNodeStep = (...args) => {
    const arrow: TNativeIsNodeStep = parentIsKind(SyntaxKind.ArrowFunction);
    return arrow(args[0]) || parentIsKeywordFunction(args[0]);
};

const parentIsKeywordFunction: TNativeIsNodeStep = (...args) => {
    const decl: TNativeIsNodeStep = parentIsKind(
        SyntaxKind.FunctionDeclaration,
    );
    const expr: TNativeIsNodeStep = parentIsKind(
        SyntaxKind.FunctionExpression,
    );
    return decl(args[0]) || expr(args[0]);
};

const isBlockNode: TNativeIsNodeStep = (...args) =>
    args[0].kind === SyntaxKind.Block;

const isFnBlock: TNativeIsNodeStep = (...args) =>
    isBlockNode(args[0]) && ownsBody(args[0]);

const isReturnStatement: TNativeIsNodeStep = (...args) =>
    args[0].kind === SyntaxKind.ReturnStatement;

const ownerBlocksOf: TTreeHeldStep = (...args) => {
    const climbed: ReturnType<TTreeHeldStep> = ancestorsAboveMaybe(args[0]);
    const blocks: Array<INativeNode> = climbed[0].filter(isFnBlock);
    return [blocks.slice(0, 1), args[0]];
};

const isLastChildOfBlock: TSpanSiblingStage = (...args) =>
    (...inner) => {
        const kids: Array<INativeNode> = childBagOf(inner[0])[0];
        const last: Array<INativeNode> = kids.slice(-1);
        return last.includes(args[0]);
    };

const ownedByBlock: TSpanSiblingStage = (...args) =>
    (...inner) => {
        const blocks: ReturnType<TTreeHeldStep> = ownerBlocksOf(inner[0]);
        return blocks[0].includes(args[0]);
    };

const isFinalInOwnerBlock: TNativeIsNodeStep = (...args) => {
    const blocks: ReturnType<TTreeHeldStep> = ownerBlocksOf(args[0]);
    const probe: TNativeIsNodeStep = isLastChildOfBlock(args[0]);
    return blocks[0].some(probe);
};

const isEarlyReturn: TNativeIsNodeStep = (...args) =>
    isReturnStatement(args[0]) && !isFinalInOwnerBlock(args[0]);

const lacksOwnReturn: TNativeIsNodeStep = (...args) => {
    const bag: Array<INativeNode> = nodesUnder(args[0])[0];
    const returns: Array<INativeNode> = bag.filter(isReturnStatement);
    const owned: TNativeIsNodeStep = ownedByBlock(args[0]);
    return !returns.some(owned);
};

const requiresConclusion: TNativeIsNodeStep = (...args) => {
    const expr: TNativeIsNodeStep = parentIsKind(
        SyntaxKind.FunctionExpression,
    );
    return isFnBlock(args[0]) && !expr(args[0]);
};

const isNoConclusion: TNativeIsNodeStep = (...args) =>
    requiresConclusion(args[0]) && lacksOwnReturn(args[0]);

const isArrowBlock: TNativeIsNodeStep = (...args) => {
    const arrow: TNativeIsNodeStep = parentIsKind(SyntaxKind.ArrowFunction);
    return isBlockNode(args[0]) && arrow(args[0]);
};

const isReturnWithArg: TNativeIsNodeStep = (...args) => {
    const kids: Array<INativeNode> = childBagOf(args[0])[0];
    return isReturnStatement(args[0]) && kids.length > 0;
};

const blockHasOneReturn: TNativeIsNodeStep = (...args) => {
    const kids: Array<INativeNode> = childBagOf(args[0])[0];
    const lone: ReturnType<TNativeIsNodeStep> = kids.length === 1;
    return lone && kids.some(isReturnWithArg);
};

const isCollapsibleBlock: TNativeIsNodeStep = (...args) =>
    isArrowBlock(args[0]) && blockHasOneReturn(args[0]);

const isNullishMerge: TNativeIsNodeStep = (...args) => {
    const kids: Array<INativeNode> = childBagOf(args[0])[0];
    const nullish: ReturnType<TNativeIsNodeStep> = kids
        .some(isNullishToken);
    return isBinaryExpr(args[0]) && nullish;
};

const isNullishToken: TNativeIsNodeStep = (...args) =>
    args[0].kind === SyntaxKind.QuestionQuestionToken;

const isRootExpr: TNativeIsNodeStep = (...args) => {
    const arrow: TNativeIsNodeStep = parentIsKind(SyntaxKind.ArrowFunction);
    const returned: TNativeIsNodeStep = parentIsKind(
        SyntaxKind.ReturnStatement,
    );
    return arrow(args[0]) || returned(args[0]);
};

const isRootMerge: TNativeIsNodeStep = (...args) =>
    isNullishMerge(args[0]) && isRootExpr(args[0]);

const isCallPairMerge: TNativeIsNodeStep = (...args) => {
    const kids: Array<INativeNode> = childBagOf(args[0])[0];
    const left: ReturnType<TNativeIsNodeStep> = kids.slice(0, 1)
        .some(isCallLike);
    const right: ReturnType<TNativeIsNodeStep> = kids.slice(-1)
        .some(isCallLike);
    return left && right;
};

const isMergeShape: TNativeIsNodeStep = (...args) =>
    isRootMerge(args[0]) && isCallPairMerge(args[0]);

const leftArgsOf: TTreeHeldStep = (...args) => {
    const kids: Array<INativeNode> = args[0] === null
        ? []
        : childBagOf(args[0])[0];
    const left: Array<INativeNode> = kids.slice(0, 1);
    const inner: Array<INativeNode> = left
        .map(childBagOf)
        .flatMap(drainBagNodes);
    return [inner.slice(1), args[0]];
};

const rightArgsOf: TTreeHeldStep = (...args) => {
    const kids: Array<INativeNode> = args[0] === null
        ? []
        : childBagOf(args[0])[0];
    const right: Array<INativeNode> = kids.slice(-1);
    const inner: Array<INativeNode> = right
        .map(childBagOf)
        .flatMap(drainBagNodes);
    return [inner.slice(1), args[0]];
};

const textsOf: TNodeTextsStep = (...args) => {
    const got: Array<string> = args[0].map(toRefSeed).map(drainText);
    return [got, args[0]];
};


const anyTextMatches: TTextListStage = (...args) =>
    (...inner) => args[0].includes(inner[0]);

const operandTextsAlign: TNativeIsNodeStep = (...args) => {
    const lefts: ReturnType<TTreeHeldStep> = leftArgsOf(args[0]);
    const rights: ReturnType<TTreeHeldStep> = rightArgsOf(args[0]);
    const leftTexts: Array<string> = textsOf(lefts[0])[0];
    const rightTexts: Array<string> = textsOf(rights[0])[0];
    const probe: TIsTextStep = anyTextMatches(rightTexts);
    return leftTexts.every(probe);
};

const hasMergeOperands: TNativeIsNodeStep = (...args) => {
    const lefts: ReturnType<TTreeHeldStep> = leftArgsOf(args[0]);
    return lefts[0].length > 0;
};

const isProjectionText: TIsTextStep = (...args) => args[0].endsWith("]");

const hasProjectionOperand: TNativeIsNodeStep = (...args) => {
    const lefts: ReturnType<TTreeHeldStep> = leftArgsOf(args[0]);
    const texts: Array<string> = textsOf(lefts[0])[0];
    return texts.some(isProjectionText);
};

const isAlignedMerge: TNativeIsNodeStep = (...args) =>
    isMergeShape(args[0]) && operandTextsAlign(args[0]);

const isSameOperandMerge: TNativeIsNodeStep = (...args) =>
    isAlignedMerge(args[0]) && hasMergeOperands(args[0]);

const isDisplacedBranchMerge: TNativeIsNodeStep = (...args) =>
    isSameOperandMerge(args[0]) && hasProjectionOperand(args[0]);

const toNestedCallFinding: TNodeFindingStep<
    "nested call in argument position",
    "name the operand first; pass the identifier"
> = (...args) => [
    args[0],
    "P4",
    "nested call in argument position",
    "name the operand first; pass the identifier",
    null,
];

const toBinaryArgFinding: TNodeFindingStep<
    "binary expression in argument position",
    "name the composite operand before passing it"
> = (...args) => [
    args[0],
    "P4",
    "binary expression in argument position",
    "name the composite operand before passing it",
    null,
];

const toDecisionArgFinding: TNodeFindingStep<
    "decision expression in argument position",
    "bind the decided value; pass the identifier"
> = (...args) => [
    args[0],
    "P4",
    "decision expression in argument position",
    "bind the decided value; pass the identifier",
    null,
];

const toNestedBinaryFinding: TNodeFindingStep<
    "binary expression nested inside a binary",
    "name the inner operand as its own binding"
> = (...args) => [
    args[0],
    "P4",
    "binary expression nested inside a binary",
    "name the inner operand as its own binding",
    null,
];

const toNoConclusionFinding: TNodeFindingStep<
    "block body that never concludes",
    "a body concludes exactly once with a final return"
> = (...args) => [
    args[0],
    "E4",
    "block body that never concludes",
    "a body concludes exactly once with a final return",
    null,
];

const toEarlyReturnFinding: TNodeFindingStep<
    "early return is a second conclusion",
    "one conclusion; reify the branch as one decision"
> = (...args) => [
    args[0],
    "E4",
    "early return is a second conclusion",
    "one conclusion; reify the branch as one decision",
    null,
];

const toCollapsibleFinding: TNodeFindingStep<
    "block wrapping a single return",
    "collapse to the expression body form"
> = (...args) => [
    args[0],
    "E4",
    "block wrapping a single return",
    "collapse to the expression body form",
    null,
];

const toMergeShapeFinding: TNodeFindingStep<
    "nullish merge of two same-operand applications",
    "name the decision; merge joins absent values only"
> = (...args) => [
    args[0],
    "E7",
    "nullish merge of two same-operand applications",
    "name the decision; merge joins absent values only",
    null,
];

const termAnfLint: TNativeFileArmStep = (...args) => {
    const bag: Array<INativeNode> = nodesUnder(args[0])[0];
    const calls: TNativeFindingList = bag
        .filter(isNestedCallArg)
        .map(toNestedCallFinding);
    const binaries: TNativeFindingList = bag
        .filter(isBinaryArg)
        .map(toBinaryArgFinding);
    const decisions: TNativeFindingList = bag
        .filter(isDecisionArg)
        .map(toDecisionArgFinding);
    const nested: TNativeFindingList = bag
        .filter(isNestedBinary)
        .map(toNestedBinaryFinding);
    const open: TNativeFindingList = bag
        .filter(isNoConclusion)
        .map(toNoConclusionFinding);
    const early: TNativeFindingList = bag
        .filter(isEarlyReturn)
        .map(toEarlyReturnFinding);
    const wrapped: TNativeFindingList = bag
        .filter(isCollapsibleBlock)
        .map(toCollapsibleFinding);
    const merges: TNativeFindingList = bag
        .filter(isDisplacedBranchMerge)
        .map(toMergeShapeFinding);
    const merged: TNativeFindingList = calls.concat(
        binaries,
        decisions,
        nested,
        open,
        early,
        wrapped,
        merges,
    );
    return [merged, args[1]];
};
export { termAnfLint };
