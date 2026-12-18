import { SyntaxKind } from "typescript7/unstable/ast";
import type {
    INativeNode,
} from "../../../engine/native/native.interfaces.ts";
import {
    kindProbe,
    parentKindOf,
} from "../../../engine/native/native.ts";
import type {
    TNativeIsNodeStep,
    TNativeWalkStage,
} from "../../../engine/native/native.types.ts";
import {
    ARRAY_HEAD,
    READONLY_HEAD,
} from "./constructive-elimination.consts.ts";
import { nodesUnder } from "../dedupe/dedupe.ts";
import type {
    TNativeFindingList,
    TNodeBagStep,
    TSpanSiblingStage,
} from "../dedupe/dedupe.types.ts";
import { isKeywordKind } from "../no-identity-alias/no-identity-alias.ts";
import {
    ancestorsFrom,
    andPairOf,
    orPairOf,
} from "../parametric-flow/parametric-flow.ts";
import { childBagOf } from "../refine/refine.ts";
import type { TNativeFileArmStep } from "../totality/totality.types.ts";
import type {
    TTreeHeldStep,
} from "../valid-mapped-pi/valid-mapped-pi.types.ts";
import type {
    TQueryBranchStep,
} from "./constructive-elimination.types.ts";
import type {
    TNodeFindingStep,
} from "../dedupe/dedupe.types.ts";

const isConditionalType: TNativeIsNodeStep = kindProbe(
    SyntaxKind.ConditionalType,
);

const isInferType: TNativeIsNodeStep = kindProbe(SyntaxKind.InferType);

const isTypeReference: TNativeIsNodeStep = kindProbe(
    SyntaxKind.TypeReference,
);

const isLiteralType: TNativeIsNodeStep = kindProbe(SyntaxKind.LiteralType);

const isTemplateLiteralType: TNativeIsNodeStep = kindProbe(
    SyntaxKind.TemplateLiteralType,
);

const isTemplateSpan: TNativeIsNodeStep = kindProbe(
    SyntaxKind.TemplateLiteralTypeSpan,
);

const isThisType: TNativeIsNodeStep = kindProbe(SyntaxKind.ThisType);

const isNeverKeyword: TNativeIsNodeStep = kindProbe(
    SyntaxKind.NeverKeyword,
);

const isTypeParameter: TNativeIsNodeStep = kindProbe(
    SyntaxKind.TypeParameter,
);

const isTypeAlias: TNativeIsNodeStep = kindProbe(
    SyntaxKind.TypeAliasDeclaration,
);

const isReadOrInfer: TNativeIsNodeStep = (...args) => {
    const held: ReturnType<TNativeIsNodeStep> = args[0].kind ===
        SyntaxKind.ReadonlyKeyword;
    const inferred: ReturnType<TNativeIsNodeStep> = args[0].kind ===
        SyntaxKind.InferKeyword;
    return orPairOf(held, inferred);
};

const isTypeOfOrKeyOf: TNativeIsNodeStep = (...args) => {
    const queried: ReturnType<TNativeIsNodeStep> = args[0].kind ===
        SyntaxKind.TypeOfKeyword;
    const keyed: ReturnType<TNativeIsNodeStep> = args[0].kind ===
        SyntaxKind.KeyOfKeyword;
    return orPairOf(queried, keyed);
};

const isOperatorKeyword: TNativeIsNodeStep = (...args) => {
    const held: ReturnType<TNativeIsNodeStep> = isReadOrInfer(args[0]);
    const queried: ReturnType<TNativeIsNodeStep> = isTypeOfOrKeyOf(args[0]);
    return orPairOf(held, queried);
};

const isPlainKeyword: TNativeIsNodeStep = (...args) => {
    const keyword: ReturnType<TNativeIsNodeStep> = isKeywordKind(args[0]);
    const inhabited: ReturnType<TNativeIsNodeStep> = !isNeverKeyword(
        args[0],
    );
    return andPairOf(keyword, inhabited);
};

const isAmbientKeyword: TNativeIsNodeStep = (...args) => {
    const plain: ReturnType<TNativeIsNodeStep> = isPlainKeyword(args[0]);
    const bare: ReturnType<TNativeIsNodeStep> = !isOperatorKeyword(args[0]);
    return andPairOf(plain, bare);
};

const isAmbientLike: TNativeIsNodeStep = (...args) => {
    const ambient: ReturnType<TNativeIsNodeStep> = isAmbientKeyword(
        args[0],
    );
    const self: ReturnType<TNativeIsNodeStep> = isThisType(args[0]);
    return orPairOf(ambient, self);
};

const isNonConditional: TNativeIsNodeStep = (...args) =>
    !isConditionalType(args[0]);

const parentIsConditional: TNativeIsNodeStep = (...args) =>
    parentKindOf(args[0]) === SyntaxKind.ConditionalType;

const isSameNode: TSpanSiblingStage = (...args) =>
    (...inner) => inner[0] === args[0];

const isSecondChild: TNativeIsNodeStep = (...args) => {
    const kids: Array<INativeNode> = childBagOf(args[0].parent)[0];
    const isThis: TNativeIsNodeStep = isSameNode(args[0]);
    return kids.slice(1, 2).some(isThis);
};

const isBranchChild: TNativeIsNodeStep = (...args) => {
    const kids: Array<INativeNode> = childBagOf(args[0].parent)[0];
    const isThis: TNativeIsNodeStep = isSameNode(args[0]);
    return kids.slice(2).some(isThis);
};

const isExtendsSlot: TNativeIsNodeStep = (...args) => {
    const held: ReturnType<TNativeIsNodeStep> = parentIsConditional(
        args[0],
    );
    const second: ReturnType<TNativeIsNodeStep> = isSecondChild(args[0]);
    return andPairOf(held, second);
};

const isBranchRole: TNativeIsNodeStep = (...args) => {
    const held: ReturnType<TNativeIsNodeStep> = parentIsConditional(
        args[0],
    );
    const branch: ReturnType<TNativeIsNodeStep> = isBranchChild(args[0]);
    return andPairOf(held, branch);
};

const hasBranchParent: TNativeIsNodeStep = (...args) => {
    const climbed: ReturnType<TTreeHeldStep> = ancestorsFrom(
        args[0].parent,
    );
    const held: Array<INativeNode> = climbed[0].slice(0, 1);
    const kept: Array<INativeNode> = held.filter(isNonConditional);
    return kept.some(isDirectBranchContent);
};

const isDirectBranchContent: TNativeIsNodeStep = (...args) => {
    const role: ReturnType<TNativeIsNodeStep> = isBranchRole(args[0]);
    const held: ReturnType<TNativeIsNodeStep> = hasBranchParent(args[0]);
    return orPairOf(role, held);
};

const hasInferPattern: TNativeIsNodeStep = (...args) => {
    const bag: Array<INativeNode> = nodesUnder(args[0])[0];
    return bag.some(isInferType);
};

const sameNodeText: TSpanSiblingStage = (...args) =>
    (...inner) => inner[0].getText() === args[0].getText();

const textIn: TNativeWalkStage = (...args) =>
    (...inner) => {
        const same: TNativeIsNodeStep = sameNodeText(inner[0]);
        return args[0].some(same);
    };

const paramConstrainsAs: TSpanSiblingStage = (...args) =>
    (...inner) => {
        const same: TNativeIsNodeStep = sameNodeText(args[0]);
        const kids: Array<INativeNode> = childBagOf(inner[0])[0];
        return kids.slice(-1).some(same);
    };

const aliasHasMatchingParam: TSpanSiblingStage = (...args) =>
    (...inner) => {
        const bag: Array<INativeNode> = nodesUnder(inner[0])[0];
        const params: Array<INativeNode> = bag.filter(isTypeParameter);
        const matcher: TNativeIsNodeStep = paramConstrainsAs(args[0]);
        return params.some(matcher);
    };

const enclosingAliasOf: TNodeBagStep = (...args) => {
    const climbed: ReturnType<TTreeHeldStep> = ancestorsFrom(
        args[0].parent,
    );
    const aliases: Array<INativeNode> = climbed[0].filter(isTypeAlias);
    return [aliases.slice(0, 1), args[0]];
};

const isOwnConstraintSplit: TNativeIsNodeStep = (...args) => {
    const aliases: ReturnType<TNodeBagStep> = enclosingAliasOf(args[0]);
    const matcher: TNativeIsNodeStep = aliasHasMatchingParam(args[0]);
    return aliases[0].some(matcher);
};

const checkMatchesExtends: TSpanSiblingStage = (...args) =>
    (...inner) => {
        const kids: Array<INativeNode> = childBagOf(inner[0])[0];
        const same: TNativeIsNodeStep = sameNodeText(args[0]);
        return kids.slice(0, 1).some(same);
    };

const extendsMatchesCheck: TSpanSiblingStage = (...args) =>
    (...inner) => {
        const mine: Array<INativeNode> = childBagOf(args[0].parent)[0];
        const kids: Array<INativeNode> = childBagOf(inner[0])[0];
        const head: Array<INativeNode> = mine.slice(0, 1);
        const inMyCheck: TNativeIsNodeStep = textIn(head);
        return kids.slice(1, 2).some(inMyCheck);
    };

const swappedShape: TSpanSiblingStage = (...args) =>
    (...inner) => {
        const checkM: TNativeIsNodeStep = checkMatchesExtends(args[0]);
        const shaped: ReturnType<TNativeIsNodeStep> = isConditionalType(
            inner[0],
        );
        const matched: ReturnType<TNativeIsNodeStep> = checkM(inner[0]);
        return andPairOf(shaped, matched);
    };

const swappedConditional: TSpanSiblingStage = (...args) =>
    (...inner) => {
        const shape: TNativeIsNodeStep = swappedShape(args[0]);
        const extM: TNativeIsNodeStep = extendsMatchesCheck(args[0]);
        const shaped: ReturnType<TNativeIsNodeStep> = shape(inner[0]);
        const swapped: ReturnType<TNativeIsNodeStep> = extM(inner[0]);
        return andPairOf(shaped, swapped);
    };

const hasSwappedSibling: TNativeIsNodeStep = (...args) => {
    const sibs: Array<INativeNode> = childBagOf(args[0].parent)[0];
    const matcher: TNativeIsNodeStep = swappedConditional(args[0]);
    return sibs.some(matcher);
};

const hasSwappedParent: TNativeIsNodeStep = (...args) => {
    const climbed: ReturnType<TTreeHeldStep> = ancestorsFrom(
        args[0].parent,
    );
    const held: Array<INativeNode> = climbed[0].slice(1, 2);
    const matcher: TNativeIsNodeStep = swappedConditional(args[0]);
    return held.some(matcher);
};

const isBidirectionalHalf: TNativeIsNodeStep = (...args) => {
    const sibling: ReturnType<TNativeIsNodeStep> = hasSwappedSibling(
        args[0],
    );
    const held: ReturnType<TNativeIsNodeStep> = hasSwappedParent(args[0]);
    return orPairOf(sibling, held);
};

const isSanctionedSplit: TNativeIsNodeStep = (...args) => {
    const inferred: ReturnType<TNativeIsNodeStep> = hasInferPattern(
        args[0],
    );
    const owned: ReturnType<TNativeIsNodeStep> = isOwnConstraintSplit(
        args[0],
    );
    return orPairOf(inferred, owned);
};

const isLegalPattern: TNativeIsNodeStep = (...args) => {
    const sanctioned: ReturnType<TNativeIsNodeStep> = isSanctionedSplit(
        args[0],
    );
    const paired: ReturnType<TNativeIsNodeStep> = isBidirectionalHalf(
        args[0],
    );
    return orPairOf(sanctioned, paired);
};

const isPatternViolation: TNativeIsNodeStep = (...args) => {
    const slot: ReturnType<TNativeIsNodeStep> = isExtendsSlot(args[0]);
    const stray: ReturnType<TNativeIsNodeStep> = !isLegalPattern(args[0]);
    return andPairOf(slot, stray);
};

const isForeignSplit: TNativeIsNodeStep = (...args) => {
    const stray: ReturnType<TNativeIsNodeStep> = isPatternViolation(
        args[0],
    );
    const named: ReturnType<TNativeIsNodeStep> = isTypeReference(args[0]);
    return andPairOf(stray, named);
};

const isShapeSplit: TNativeIsNodeStep = (...args) => {
    const stray: ReturnType<TNativeIsNodeStep> = isPatternViolation(
        args[0],
    );
    const shaped: ReturnType<TNativeIsNodeStep> = !isTypeReference(args[0]);
    return andPairOf(stray, shaped);
};

const isAmbientBranch: TNativeIsNodeStep = (...args) => {
    const branch: ReturnType<TNativeIsNodeStep> = isDirectBranchContent(
        args[0],
    );
    const ambient: ReturnType<TNativeIsNodeStep> = isAmbientLike(args[0]);
    return andPairOf(branch, ambient);
};

const isLiteralBranch: TNativeIsNodeStep = (...args) => {
    const branch: ReturnType<TNativeIsNodeStep> = isDirectBranchContent(
        args[0],
    );
    const literal: ReturnType<TNativeIsNodeStep> = isLiteralType(args[0]);
    return andPairOf(branch, literal);
};

const hasNoSpan: TNativeIsNodeStep = (...args) => {
    const kids: Array<INativeNode> = childBagOf(args[0])[0];
    return kids.filter(isTemplateSpan).length === 0;
};

const isBareTemplate: TNativeIsNodeStep = (...args) => {
    const template: ReturnType<TNativeIsNodeStep> = isTemplateLiteralType(
        args[0],
    );
    const bare: ReturnType<TNativeIsNodeStep> = hasNoSpan(args[0]);
    return andPairOf(template, bare);
};

const isTemplateBranch: TNativeIsNodeStep = (...args) => {
    const branch: ReturnType<TNativeIsNodeStep> = isDirectBranchContent(
        args[0],
    );
    const bare: ReturnType<TNativeIsNodeStep> = isBareTemplate(args[0]);
    return andPairOf(branch, bare);
};

const isArrayHeadNode: TNativeIsNodeStep = (...args) => {
    const listed: ReturnType<TNativeIsNodeStep> = args[0].getText() ===
        ARRAY_HEAD;
    const held: ReturnType<TNativeIsNodeStep> = args[0].getText() ===
        READONLY_HEAD;
    return orPairOf(listed, held);
};

const isSanctionedHead: TNativeIsNodeStep = (...args) => {
    const kids: Array<INativeNode> = childBagOf(args[0])[0];
    const heads: Array<INativeNode> = kids.slice(0, 1);
    return heads.some(isArrayHeadNode);
};

const sameHeadText: TSpanSiblingStage = (...args) =>
    (...inner) => {
        const mine: Array<INativeNode> = childBagOf(args[0])[0];
        const kids: Array<INativeNode> = childBagOf(inner[0])[0];
        const head: Array<INativeNode> = mine.slice(0, 1);
        const same: TNativeIsNodeStep = textIn(head);
        return kids.slice(0, 1).some(same);
    };

const scopeNodesMatch: TSpanSiblingStage = (...args) =>
    (...inner) => {
        const aliasMatch: TNativeIsNodeStep = sameHeadText(args[0]);
        const bag: Array<INativeNode> = nodesUnder(inner[0])[0];
        const params: Array<INativeNode> = bag.filter(isTypeParameter);
        const own: ReturnType<TNativeIsNodeStep> = aliasMatch(inner[0]);
        const held: ReturnType<TNativeIsNodeStep> = params.some(aliasMatch);
        return orPairOf(own, held);
    };

const isScopeVariable: TNativeIsNodeStep = (...args) => {
    const aliases: ReturnType<TNodeBagStep> = enclosingAliasOf(args[0]);
    const matcher: TNativeIsNodeStep = scopeNodesMatch(args[0]);
    return aliases[0].some(matcher);
};

const isLegalBranchRef: TNativeIsNodeStep = (...args) => {
    const sanctioned: ReturnType<TNativeIsNodeStep> = isSanctionedHead(
        args[0],
    );
    const scoped: ReturnType<TNativeIsNodeStep> = isScopeVariable(args[0]);
    return orPairOf(sanctioned, scoped);
};

const isBranchReference: TNativeIsNodeStep = (...args) => {
    const branch: ReturnType<TNativeIsNodeStep> = isDirectBranchContent(
        args[0],
    );
    const named: ReturnType<TNativeIsNodeStep> = isTypeReference(args[0]);
    return andPairOf(branch, named);
};

const isForeignBranchRef: TNativeIsNodeStep = (...args) => {
    const named: ReturnType<TNativeIsNodeStep> = isBranchReference(args[0]);
    const foreign: ReturnType<TNativeIsNodeStep> = !isLegalBranchRef(
        args[0],
    );
    return andPairOf(named, foreign);
};

const isQueryKind: TNativeIsNodeStep = (...args) => {
    const queried: ReturnType<TNativeIsNodeStep> = args[0].kind ===
        SyntaxKind.TypeQuery;
    const imported: ReturnType<TNativeIsNodeStep> = args[0].kind ===
        SyntaxKind.ImportType;
    return orPairOf(queried, imported);
};

const isQueryBranch: TNativeIsNodeStep = (...args) => {
    const branch: ReturnType<TNativeIsNodeStep> = isDirectBranchContent(
        args[0],
    );
    const queried: ReturnType<TNativeIsNodeStep> = isQueryKind(args[0]);
    return andPairOf(branch, queried);
};

const toForeignSplitFinding: TNodeFindingStep<
    "case split against a foreign named type assumes LEM",
    "split on the own constraint, infer, or pair the query"
> = (...args) => [
    args[0],
    "T9",
    "case split against a foreign named type assumes LEM",
    "split on the own constraint, infer, or pair the query",
    null,
];

const toShapeSplitFinding: TNodeFindingStep<
    "extends pattern is not a sanctioned constructive form",
    "use own-constraint, infer patterns, or a swapped pair"
> = (...args) => [
    args[0],
    "T9",
    "extends pattern is not a sanctioned constructive form",
    "use own-constraint, infer patterns, or a swapped pair",
    null,
];

const toAmbientFinding: TNodeFindingStep<
    "ambient keyword in a conditional branch",
    "build branches from the checked input or never"
> = (...args) => [
    args[0],
    "T10",
    "ambient keyword in a conditional branch",
    "build branches from the checked input or never",
    null,
];

const toLiteralFinding: TNodeFindingStep<
    "literal constant in a conditional branch",
    "a labelled per-case output is a mapped product by key"
> = (...args) => [
    args[0],
    "T10",
    "literal constant in a conditional branch",
    "a labelled per-case output is a mapped product by key",
    null,
];

const toTemplateFinding: TNodeFindingStep<
    "constant template in a conditional branch",
    "interpolate checked structure or map the cases by key"
> = (...args) => [
    args[0],
    "T10",
    "constant template in a conditional branch",
    "interpolate checked structure or map the cases by key",
    null,
];

const toForeignBranchFinding: TNodeFindingStep<
    "foreign named alias in a conditional branch",
    "lift the alias to a constrained type parameter"
> = (...args) => [
    args[0],
    "T10",
    "foreign named alias in a conditional branch",
    "lift the alias to a constrained type parameter",
    null,
];

const toQueryFinding: TQueryBranchStep = (...args) => [
    args[0],
    "T10",
    "term or import reference in a conditional branch",
    "lift the referent to a constrained type parameter",
    null,
];

const foreignSplitArm: TNativeFileArmStep = (...args) => {
    const bag: Array<INativeNode> = nodesUnder(args[0])[0];
    const hits: Array<INativeNode> = bag.filter(isForeignSplit);
    const found: TNativeFindingList = hits.map(toForeignSplitFinding);
    return [found, args[1]];
};

const shapeSplitArm: TNativeFileArmStep = (...args) => {
    const bag: Array<INativeNode> = nodesUnder(args[0])[0];
    const hits: Array<INativeNode> = bag.filter(isShapeSplit);
    const found: TNativeFindingList = hits.map(toShapeSplitFinding);
    return [found, args[1]];
};

const ambientArm: TNativeFileArmStep = (...args) => {
    const bag: Array<INativeNode> = nodesUnder(args[0])[0];
    const hits: Array<INativeNode> = bag.filter(isAmbientBranch);
    const found: TNativeFindingList = hits.map(toAmbientFinding);
    return [found, args[1]];
};

const literalArm: TNativeFileArmStep = (...args) => {
    const bag: Array<INativeNode> = nodesUnder(args[0])[0];
    const hits: Array<INativeNode> = bag.filter(isLiteralBranch);
    const found: TNativeFindingList = hits.map(toLiteralFinding);
    return [found, args[1]];
};

const templateArm: TNativeFileArmStep = (...args) => {
    const bag: Array<INativeNode> = nodesUnder(args[0])[0];
    const hits: Array<INativeNode> = bag.filter(isTemplateBranch);
    const found: TNativeFindingList = hits.map(toTemplateFinding);
    return [found, args[1]];
};

const foreignBranchArm: TNativeFileArmStep = (...args) => {
    const bag: Array<INativeNode> = nodesUnder(args[0])[0];
    const hits: Array<INativeNode> = bag.filter(isForeignBranchRef);
    const found: TNativeFindingList = hits.map(toForeignBranchFinding);
    return [found, args[1]];
};

const queryArm: TNativeFileArmStep = (...args) => {
    const bag: Array<INativeNode> = nodesUnder(args[0])[0];
    const hits: Array<INativeNode> = bag.filter(isQueryBranch);
    const found: TNativeFindingList = hits.map(toQueryFinding);
    return [found, args[1]];
};

const branchSplitFindings: TNativeFileArmStep = (...args) => {
    const foreign: ReturnType<TNativeFileArmStep> = foreignSplitArm(
        args[0],
        args[1],
    );
    const shaped: ReturnType<TNativeFileArmStep> = shapeSplitArm(
        args[0],
        args[1],
    );
    const ambient: ReturnType<TNativeFileArmStep> = ambientArm(
        args[0],
        args[1],
    );
    const literal: ReturnType<TNativeFileArmStep> = literalArm(
        args[0],
        args[1],
    );
    const template: ReturnType<TNativeFileArmStep> = templateArm(
        args[0],
        args[1],
    );
    const named: ReturnType<TNativeFileArmStep> = foreignBranchArm(
        args[0],
        args[1],
    );
    const queried: ReturnType<TNativeFileArmStep> = queryArm(
        args[0],
        args[1],
    );
    const merged: TNativeFindingList = foreign[0].concat(
        shaped[0],
        ambient[0],
        literal[0],
        template[0],
        named[0],
        queried[0],
    );
    return [merged, args[1]];
};

const constructiveEliminationLint: TNativeFileArmStep = (...args) => {
    const bag: Array<INativeNode> = nodesUnder(args[0])[0];
    const seen: ReturnType<TNativeIsNodeStep> = bag.some(isConditionalType);
    return seen ? branchSplitFindings(args[0], args[1]) : [[], args[1]];
};
export { constructiveEliminationLint };
