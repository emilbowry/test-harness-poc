import { SyntaxKind } from "typescript7/unstable/ast";
import {
    isBinaryExpression,
    isFalseLiteral,
    isNoSubstitutionTemplateLiteral,
    isNumericLiteral,
    isStringLiteral,
    isTemplateExpression,
    isTrueLiteral,
} from "typescript7/unstable/ast/is";
import { TypeFlags } from "typescript7/unstable/sync";
import type {
    INativeNode,
    INativeSourceFile,
    INativeType,
} from "../../../engine/native/native.interfaces.ts";
import {
    kindProbe,
    parentKindOf,
} from "../../../engine/native/native.ts";
import type {
    TNativeIsNodeStep,
} from "../../../engine/native/native.types.ts";
import {
    foldFiles,
    nodesUnder,
    ownFileName,
} from "../dedupe/dedupe.ts";
import type {
    TFileFoldStep,
    TFlagMaskStep,
    TFormSite,
    TMaybeNativeType,
    TNativeFindingList,
    TTypeProbeStep,
} from "../dedupe/dedupe.types.ts";
import { heldParentOf } from "../parametric-flow/parametric-flow.ts";
import type {
    THeldParentStep,
} from "../parametric-flow/parametric-flow.types.ts";
import type {
    TIsTextStep,
} from "../provenance-comments/provenance-comments.types.ts";
import { childBagOf, drainBagNodes } from "../refine/refine.ts";
import type {
    TBaseTypesStep,
} from "../../shared/type-bound.types.ts";
import type { IExprNode } from "./defined-literals.interfaces.ts";
import { atDomainPath } from "../valid-mapped-pi/valid-mapped-pi.ts";
import type {
    TKeptAliasStep,
} from "../types-in-type-files/types-in-type-files.types.ts";
import type {
    TDomainFact,
    TDomainFactProbeStep,
    TTreeHeldStep,
} from "../valid-mapped-pi/valid-mapped-pi.types.ts";
import type {
    TCollapseStep,
    TContextProbeStep,
    TCtxExprStage,
    TExprProbeStep,
    TExprBagStep,
    TCtxHoldStep,
    TCtxProbeStage,
    TLiteralFactsStep,
    TLiteralArmStep,
    TLiteralFoldStep,
} from "./defined-literals.types.ts";
import type {
    TFactFindingStep,
} from "../valid-mapped-pi/valid-mapped-pi.types.ts";

const stringMaskOf: TFlagMaskStep = (...args) =>
    args[0].flags & TypeFlags.String;

const stringLiteralMaskOf: TFlagMaskStep = (...args) =>
    args[0].flags & TypeFlags.StringLiteral;

const numberMaskOf: TFlagMaskStep = (...args) =>
    args[0].flags & TypeFlags.Number;

const booleanMaskOf: TFlagMaskStep = (...args) =>
    args[0].flags & TypeFlags.Boolean;

const unionMaskOf: TFlagMaskStep = (...args) =>
    args[0].flags & TypeFlags.Union;

const typeIsString: TTypeProbeStep = (...args) => {
    const bit: ReturnType<TFlagMaskStep> = stringMaskOf(args[0]);
    return bit !== 0;
};

const typeIsStringLit: TTypeProbeStep = (...args) => {
    const bit: ReturnType<TFlagMaskStep> = stringLiteralMaskOf(args[0]);
    return bit !== 0;
};

const typeIsNumber: TTypeProbeStep = (...args) => {
    const bit: ReturnType<TFlagMaskStep> = numberMaskOf(args[0]);
    return bit !== 0;
};

const typeIsBoolean: TTypeProbeStep = (...args) => {
    const bit: ReturnType<TFlagMaskStep> = booleanMaskOf(args[0]);
    return bit !== 0;
};

const typeIsStringPrim: TTypeProbeStep = (...args) =>
    typeIsString(args[0]) && !typeIsStringLit(args[0]);

const unionPartsOf: TBaseTypesStep = (...args) => {
    const bit: ReturnType<TFlagMaskStep> = unionMaskOf(args[0]);
    const held: Array<INativeType> = bit === 0
        ? []
        : memberTypesOf(args[0])[0];
    return [held, args[0]];
};

const memberTypesOf: TBaseTypesStep = (...args) => {
    const held: Array<INativeType> = args[0].isUnionType()
        ? args[0].getTypes().slice()
        : [];
    return [held, args[0]];
};

const unionHasPrim: TTypeProbeStep = (...args) => {
    const parts: ReturnType<TBaseTypesStep> = unionPartsOf(args[0]);
    return parts[0].some(typeIsStringPrim);
};

const unionHasLit: TTypeProbeStep = (...args) => {
    const parts: ReturnType<TBaseTypesStep> = unionPartsOf(args[0]);
    return parts[0].some(typeIsStringLit);
};

const candidateExprs: TExprBagStep = (...args) => {
    const seed: Array<INativeNode> = [args[0]];
    const strings: Array<IExprNode> = seed.filter(isStringLiteral);
    const numbers: Array<IExprNode> = seed.filter(isNumericLiteral);
    const trues: Array<IExprNode> = seed.filter(isTrueLiteral);
    const falses: Array<IExprNode> = seed.filter(isFalseLiteral);
    const binaries: Array<IExprNode> = seed.filter(isBinaryExpression);
    const templates: Array<IExprNode> = seed
        .filter(isTemplateExpression);
    const raws: Array<IExprNode> = seed
        .filter(isNoSubstitutionTemplateLiteral);
    const held: Array<IExprNode> = strings.concat(
        numbers,
        trues,
        falses,
        binaries,
        templates,
        raws,
    );
    return [held, args[0]];
};

const ctxHoldsFor: TCtxExprStage = (...args) =>
    (...node) => {
        const got: TMaybeNativeType = args[0]
            .getContextualType(node[0]) ?? null;
        return ctxHolds(got, args[1]);
    };
const ctxSatisfies: TCtxProbeStage = (...args) =>
    (...node) => {
        const held: Array<IExprNode> = candidateExprs(node[0])[0];
        const probe: TExprProbeStep = ctxHoldsFor(args[0], args[1]);
        return held.some(probe);
    };

const ctxHolds: TCtxHoldStep = (...args) =>
    args[0] !== null && args[1](args[0]);

const isWidenedString: TContextProbeStep = (...args) => {
    const prim: TNativeIsNodeStep = ctxSatisfies(args[0], unionHasPrim);
    const lit: TNativeIsNodeStep = ctxSatisfies(args[0], unionHasLit);
    return prim(args[1]) && !lit(args[1]);
};

const litStringCtx: TContextProbeStep = (...args) => {
    const plain: TNativeIsNodeStep = ctxSatisfies(args[0], typeIsString);
    return plain(args[1]) || isWidenedString(args[0], args[1]);
};

const isWideStringConst: TContextProbeStep = (...args) => {
    const literal: ReturnType<TNativeIsNodeStep> = args[1].kind ===
        SyntaxKind.StringLiteral;
    return literal && litStringCtx(args[0], args[1]);
};

const isWideNumberConst: TContextProbeStep = (...args) => {
    const literal: ReturnType<TNativeIsNodeStep> = args[1].kind ===
        SyntaxKind.NumericLiteral;
    const probe: TNativeIsNodeStep = ctxSatisfies(args[0], typeIsNumber);
    return literal && probe(args[1]);
};

const isBooleanKeyword: TNativeIsNodeStep = (...args) =>
    args[0].kind === SyntaxKind.TrueKeyword ||
        args[0].kind === SyntaxKind.FalseKeyword;

const isWideBooleanConst: TContextProbeStep = (...args) => {
    const probe: TNativeIsNodeStep = ctxSatisfies(args[0], typeIsBoolean);
    return isBooleanKeyword(args[1]) && probe(args[1]);
};

const isWideScalarText: TContextProbeStep = (...args) =>
    isWideStringConst(args[0], args[1]) ||
        isWideNumberConst(args[0], args[1]);

const isWideScalar: TContextProbeStep = (...args) =>
    isWideScalarText(args[0], args[1]) ||
        isWideBooleanConst(args[0], args[1]);

const isTypedInitOwner: TNativeIsNodeStep = (...args) => {
    const decl: ReturnType<TNativeIsNodeStep> = args[0].kind ===
        SyntaxKind.VariableDeclaration;
    return decl && hasTypeNode(args[0]);
};

const hasTypeNode: TNativeIsNodeStep = (...args) => {
    const kids: Array<INativeNode> = childBagOf(args[0])[0];
    return kids.length > 2;
};

const isTransparentA: TNativeIsNodeStep = (...args) =>
    args[0].kind === SyntaxKind.ArrayLiteralExpression ||
        args[0].kind === SyntaxKind.PropertyAssignment;

const isTransparentB: TNativeIsNodeStep = (...args) =>
    args[0].kind === SyntaxKind.ConditionalExpression ||
        args[0].kind === SyntaxKind.ArrowFunction;

const isTransparentC: TNativeIsNodeStep = (...args) =>
    args[0].kind === SyntaxKind.ReturnStatement ||
        args[0].kind === SyntaxKind.Block;

const isTransparentD: TNativeIsNodeStep = (...args) =>
    args[0].kind === SyntaxKind.ParenthesizedExpression ||
        args[0].kind === SyntaxKind.ObjectLiteralExpression;

const isTransparentAB: TNativeIsNodeStep = (...args) =>
    isTransparentA(args[0]) || isTransparentB(args[0]);

const isTransparentCD: TNativeIsNodeStep = (...args) =>
    isTransparentC(args[0]) || isTransparentD(args[0]);

const isTransparentNode: TNativeIsNodeStep = (...args) =>
    isTransparentAB(args[0]) || isTransparentCD(args[0]);

const reachesTypedConst: TNativeIsNodeStep = (...args) => {
    const held: ReturnType<THeldParentStep> = heldParentOf(args[0]);
    const parents: Array<INativeNode> = heldOnly(held[0])[0];
    return parents.some(climbsToConst);
};

const heldOnly: TTreeHeldStep = (...args) => {
    const got: Array<INativeNode> = args[0] === null ? [] : [args[0]];
    return [got, args[0]];
};

const transparentClimb: TNativeIsNodeStep = (...args) =>
    isTransparentNode(args[0]) && reachesTypedConst(args[0]);

const climbsToConst: TNativeIsNodeStep = (...args) =>
    isTypedInitOwner(args[0]) || transparentClimb(args[0]);

const isWideConstant: TContextProbeStep = (...args) =>
    isWideScalar(args[0], args[1]) && reachesTypedConst(args[1]);

const isStringConcat: TNativeIsNodeStep = (...args) => {
    const binary: ReturnType<TNativeIsNodeStep> = args[0].kind ===
        SyntaxKind.BinaryExpression;
    return binary && hasPlusAndString(args[0]);
};

const hasPlusAndString: TNativeIsNodeStep = (...args) => {
    const kids: Array<INativeNode> = childBagOf(args[0])[0];
    const plusProbe: TNativeIsNodeStep = kindProbe(SyntaxKind.PlusToken);
    const strProbe: TNativeIsNodeStep = kindProbe(SyntaxKind.StringLiteral);
    return kids.some(plusProbe) && kids.some(strProbe);
};

const isCollapseKind: TNativeIsNodeStep = (...args) =>
    args[0].kind === SyntaxKind.TemplateExpression ||
        args[0].kind === SyntaxKind.NoSubstitutionTemplateLiteral;

const isCollapseShape: TNativeIsNodeStep = (...args) =>
    isCollapseKind(args[0]) || isStringConcat(args[0]);

const isCollapseScalar: TContextProbeStep = (...args) => {
    const shaped: ReturnType<TNativeIsNodeStep> = isCollapseShape(args[1]);
    const probe: TNativeIsNodeStep = ctxSatisfies(args[0], typeIsString);
    return shaped && probe(args[1]);
};

const isCollapse: TContextProbeStep = (...args) =>
    isCollapseScalar(args[0], args[1]) && reachesTypedConst(args[1]);

const foldLiteralFact: TLiteralFoldStep = (...args) => {
    const wide: ReturnType<TContextProbeStep> = isWideConstant(
        args[0][0],
        args[1],
    );
    const collapse: ReturnType<TContextProbeStep> = isCollapse(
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
    const wideKept: Array<TDomainFact> = keptFact(fact, wide);
    const collapseKept: Array<TDomainFact> = keptFact(fact, collapse);
    const wides: Array<TDomainFact> = args[0][1][0].concat(wideKept);
    const collapses: Array<TDomainFact> = args[0][1][1].concat(
        collapseKept,
    );
    return [args[0][0], [wides, collapses]];
};

const keptFact: TKeptAliasStep = (...args) =>
    args[1] ? [args[0]] : [];

const collectLiteralFacts: TLiteralFactsStep = (...args) => {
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
    const factSeed: ReturnType<TLiteralFoldStep> = [
        args[0].checker,
        [[], []],
    ];
    const factFold: ReturnType<TLiteralFoldStep> = bags
        .reduce(foldLiteralFact, factSeed);
    return [factFold[1], args[0]];
};

const toWideConstantFinding: TFactFindingStep<
    "constant sits at a wide scalar position",
    "carry the constant at its position in the declared type"
> = (...args) => [
    args[0][0],
    "E1",
    "constant sits at a wide scalar position",
    "carry the constant at its position in the declared type",
    null,
];

const toCollapseFinding: TCollapseStep = (...args) => [
    args[0][0],
    "E1",
    "constant text collapses into a wide string position",
    "the position wants a template image carrying the text",
    null,
];

const definedLiteralsLint: TLiteralArmStep = (...args) => {
    const here: TDomainFactProbeStep = atDomainPath(args[1]);
    const wides: Array<TDomainFact> = args[0][0].filter(here);
    const collapses: Array<TDomainFact> = args[0][1].filter(here);
    const wideFound: TNativeFindingList = wides
        .map(toWideConstantFinding);
    const collapseFound: TNativeFindingList = collapses
        .map(toCollapseFinding);
    const found: TNativeFindingList = wideFound.concat(collapseFound);
    return [found, args[1]];
};
export { collectLiteralFacts, definedLiteralsLint };
