import { NodeFlags, SyntaxKind } from "typescript7/unstable/ast";
import { TypeFlags } from "typescript7/unstable/sync";
import type {
    INativeNode,
    INativeSourceFile,
} from "../../../engine/native/native.interfaces.ts";
import {
    kindProbe,
    parentKindOf,
} from "../../../engine/native/native.ts";
import type {
    TNativeIsNodeStep,
} from "../../../engine/native/native.types.ts";
import {
    drainText,
    foldFiles,
    nodesUnder,
    ownFileName,
} from "../dedupe/dedupe.ts";
import type {
    TFetchedTypes,
    TFileFoldStep,
    TFlagMaskStep,
    TFormSite,
    TMaybeNativeType,
    TMaybeTypeProbeStep,
    TNativeFindingList,
    TTypeProbeStep,
} from "../dedupe/dedupe.types.ts";
import { UPPER_SNAKE_PATTERN } from "./consts-in-const-files.consts.ts";
import type {
    TIsTextStep,
} from "../provenance-comments/provenance-comments.types.ts";
import { childBagOf, drainBagNodes } from "../refine/refine.ts";
import {
    andPairOf,
    heldParentOf,
} from "../parametric-flow/parametric-flow.ts";
import { notAndOf } from "../valid-mapped-pi/valid-mapped-pi.ts";
import type {
    TFlagPairStep,
} from "../valid-mapped-pi/valid-mapped-pi.types.ts";
import type {
    THeldParentStep,
} from "../parametric-flow/parametric-flow.types.ts";
import { toRefSeed } from "../unify/unify.ts";
import type {
    TConstArmStep,
    TConstFact,
    TConstFactProbeStep,
    TConstFactsStep,
    TConstFoldStep,
    TConstPathStage,
    TConstNameStep,
    TConstPlacementStep,
} from "./consts-in-const-files.types.ts";

const textLiteralMaskOf: TFlagMaskStep = (...args) =>
    args[0].flags & TypeFlags.StringOrNumberLiteral;

const booleanLiteralMaskOf: TFlagMaskStep = (...args) =>
    args[0].flags & TypeFlags.BooleanLiteral;

const bigintLiteralMaskOf: TFlagMaskStep = (...args) =>
    args[0].flags & TypeFlags.BigIntLiteral;

const unionMaskOf: TFlagMaskStep = (...args) =>
    args[0].flags & TypeFlags.Union;

const isTextLiteralType: TTypeProbeStep = (...args) => {
    const bit: ReturnType<TFlagMaskStep> = textLiteralMaskOf(args[0]);
    return bit !== 0;
};

const isBooleanishLiteralType: TTypeProbeStep = (...args) => {
    const boolBit: ReturnType<TFlagMaskStep> = booleanLiteralMaskOf(
        args[0],
    );
    const bigBit: ReturnType<TFlagMaskStep> = bigintLiteralMaskOf(args[0]);
    return boolBit !== 0 || bigBit !== 0;
};

const isPrimitiveLiteralType: TTypeProbeStep = (...args) =>
    isTextLiteralType(args[0]) || isBooleanishLiteralType(args[0]);

const isExactLiteralType: TTypeProbeStep = (...args) => {
    const unionBit: ReturnType<TFlagMaskStep> = unionMaskOf(args[0]);
    const exact: ReturnType<TTypeProbeStep> = unionBit === 0;
    return isPrimitiveLiteralType(args[0]) && exact;
};

const isExactLiteralMaybe: TMaybeTypeProbeStep = (...args) =>
    args[0] !== null && isExactLiteralType(args[0]);

const isConstDeclaration: TNativeIsNodeStep = (...args) => {
    const held: ReturnType<THeldParentStep> = heldParentOf(args[0]);
    const listed: ReturnType<TNativeIsNodeStep> = held[0] !== null &&
        constFlagged(held[0]);
    return listed;
};

const constFlagged: TNativeIsNodeStep = (...args) => {
    const bit: ReturnType<TFlagMaskStep> = args[0].flags & NodeFlags.Const;
    return bit !== 0;
};

const nameIsUpperSnake: TNativeIsNodeStep = (...args) => {
    const kids: Array<INativeNode> = childBagOf(args[0])[0];
    const heads: Array<INativeNode> = kids.slice(0, 1);
    const texts: Array<string> = heads.map(toRefSeed).map(drainText);
    return texts.every(matchesUpperSnake);
};

const matchesUpperSnake: TIsTextStep = (...args) =>
    UPPER_SNAKE_PATTERN.test(args[0]);

const foldConstFact: TConstFoldStep = (...args) => {
    const got: TFetchedTypes = args[0][0].getTypeAtLocation([args[1]]);
    const held: TMaybeNativeType = got[0] ?? null;
    const literal: ReturnType<TMaybeTypeProbeStep> = isExactLiteralMaybe(
        held,
    );
    const home: ReturnType<INativeNode["getSourceFile"]> = args[1]
        .getSourceFile();
    const inConsts: ReturnType<TNativeIsNodeStep> = home.fileName
        .endsWith(".consts.ts");
    const named: ReturnType<TNativeIsNodeStep> = nameIsUpperSnake(args[1]);
    const misplaced: ReturnType<TFlagPairStep> = notAndOf(
        literal,
        inConsts,
    );
    const inFile: ReturnType<TFlagPairStep> = andPairOf(literal, inConsts);
    const misnamed: ReturnType<TFlagPairStep> = notAndOf(inFile, named);
    const start: ReturnType<INativeNode["getStart"]> = args[1].getStart();
    const top: ReturnType<TNativeIsNodeStep> = parentKindOf(args[1]) ===
        SyntaxKind.SourceFile;
    const site: TFormSite = [home.fileName, start, top];
    const fact: TConstFact = [args[1], site, misplaced, misnamed];
    const facts: Array<TConstFact> = args[0][1].concat([fact]);
    return [args[0][0], facts];
};

const collectConstFacts: TConstFactsStep = (...args) => {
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
    const declProbe: TNativeIsNodeStep = kindProbe(
        SyntaxKind.VariableDeclaration,
    );
    const decls: Array<INativeNode> = bags.filter(declProbe);
    const consts: Array<INativeNode> = decls.filter(isConstDeclaration);
    const factSeed: ReturnType<TConstFoldStep> = [args[0].checker, []];
    const factFold: ReturnType<TConstFoldStep> = consts
        .reduce(foldConstFact, factSeed);
    return [factFold[1], args[0]];
};

const atConstPath: TConstPathStage = (...args) =>
    (...fact) => fact[0][1][0] === args[0];

const isMisplacedFact: TConstFactProbeStep = (...args) => args[0][2];

const isMisnamedFact: TConstFactProbeStep = (...args) => args[0][3];

const toConstPlacementFinding: TConstPlacementStep = (...args) => [
    args[0][0],
    "T1",
    "literal primitive term outside the const stratum",
    "move the binding to the sibling consts file",
    null,
];

const toConstNameFinding: TConstNameStep = (...args) => [
    args[0][0],
    "T1",
    "literal primitive const name is not upper snake case",
    "rename the const in capital snake case",
    null,
];

const constsInConstFilesLint: TConstArmStep = (...args) => {
    const here: TConstFactProbeStep = atConstPath(args[1]);
    const mine: Array<TConstFact> = args[0].filter(here);
    const placed: TNativeFindingList = mine
        .filter(isMisplacedFact)
        .map(toConstPlacementFinding);
    const namedHits: TNativeFindingList = mine
        .filter(isMisnamedFact)
        .map(toConstNameFinding);
    const merged: TNativeFindingList = placed.concat(namedHits);
    return [merged, args[1]];
};
export {
    collectConstFacts,
    constsInConstFilesLint,
    isExactLiteralMaybe,
};
