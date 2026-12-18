import { SyntaxKind } from "typescript7/unstable/ast";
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
import {
    baseTypesOf as baseTypesOfType,
} from "../boundary-wraps-external/boundary-wraps-external.ts";
import type {
    TFetchedTypes,
    TFileFoldStep,
    TFormSite,
    TMaybeNativeType,
    TNativeFindingList,
    TTypeProbeStep,
} from "../dedupe/dedupe.types.ts";
import { callSigsOf } from "../parametric-flow/parametric-flow.ts";
import type {
    TCallSigsStep,
    TPeeledMaybeStep,
    TPeeledTypeStep,
    TSigFloorStage,
    TSigProbeStep,
} from "../parametric-flow/parametric-flow.types.ts";
import type {
    TIsTextStep,
} from "../provenance-comments/provenance-comments.types.ts";
import { drainBagNodes } from "../refine/refine.ts";
import { toRefSeed } from "../unify/unify.ts";
import type { IRefHandle } from "../refine/refine.interfaces.ts";
import {
    atDomainPath,
    notAndOf,
} from "../valid-mapped-pi/valid-mapped-pi.ts";
import type {
    TDomainFact,
    TDomainFactProbeStep,
} from "../valid-mapped-pi/valid-mapped-pi.types.ts";
import type {
    TAliasArmStep,
    TAliasFactsStep,
    TAliasFoldStep,
    THandleProbeStep,
    TKeptAliasStep,
    TMaybeSymbol,
    TMaybeSymbolProbeStep,
} from "../types-in-type-files/types-in-type-files.types.ts";

import type { TMaybeNode } from "../refine/refine.types.ts";
import type {
    TContextProbeStep,
} from "../defined-literals/defined-literals.types.ts";
import type {
    TFlagPairStep,
    TMaybeNodeProbeStep,
    TTreeHeldStep,
} from "../valid-mapped-pi/valid-mapped-pi.types.ts";
import type {
    TBaseTypesStep,
} from "../../shared/type-bound.types.ts";
import type {
    TCssHandleStage,
    TCssNodeStage,
    TSymbolDeclsStep,
    TTypeSymbolStep,
    TCssMaybeNodeStep,
    TCssTypeStage,
    TStylePlacementStep,
} from "./styles-in-style-files.types.ts";

const nameIsCss: TIsTextStep = (...args) =>
    args[0] === "CSSProperties" || args[0].endsWith("CssProperties");

const nameIsCsstypeName: TIsTextStep = (...args) =>
    args[0] === "Properties" || args[0] === "PropertiesFallback";

const handleIsCsstype: THandleProbeStep = (...args) =>
    args[0].path.includes("/csstype/");

const symbolNameIsCss: TMaybeSymbolProbeStep = (...args) =>
    args[0] !== null && nameIsCss(args[0].name);

const symbolIsCsstypeProduct: TMaybeSymbolProbeStep = (...args) =>
    args[0] !== null && csstypeNamed(args[0]);

const csstypeNamed: TMaybeSymbolProbeStep = (...args) => {
    const named: ReturnType<TIsTextStep> = csstypeNameOf(args[0]);
    return named && csstypeDeclared(args[0]);
};

const csstypeNameOf: TMaybeSymbolProbeStep = (...args) =>
    args[0] !== null && nameIsCsstypeName(args[0].name);

const csstypeDeclared: TMaybeSymbolProbeStep = (...args) => {
    const held: Array<IRefHandle> = aliasDeclsOf(args[0])[0];
    return held.some(handleIsCsstype);
};
const ownSymbolOf: TTypeSymbolStep = (...args) => {
    const got: TMaybeSymbol = args[0].getSymbol() ?? null;
    return [got, args[0]];
};

const aliasSymbolOf: TTypeSymbolStep = (...args) => {
    const got: TMaybeSymbol = args[0].getAliasSymbol() ?? null;
    return [got, args[0]];
};

const typeNameIsCss: TTypeProbeStep = (...args) => {
    const own: TMaybeSymbol = ownSymbolOf(args[0])[0];
    const aliased: TMaybeSymbol = aliasSymbolOf(args[0])[0];
    return symbolNameIsCss(own) || symbolNameIsCss(aliased);
};

const typeSymbolIsCss: TTypeProbeStep = (...args) => {
    const own: TMaybeSymbol = ownSymbolOf(args[0])[0];
    return typeNameIsCss(args[0]) || symbolIsCsstypeProduct(own);
};

const baseTypeIsCss: TPeeledTypeStep = (...args) => {
    const bases: ReturnType<TBaseTypesStep> = baseTypesOfType(args[1]);
    const probe: TTypeProbeStep = baseCssFor(args[0]);
    return bases[0].some(probe);
};

const baseCssFor: TCssTypeStage = (...args) =>
    (...held) => typeIsBaseCss(args[0], held[0]);

const typeIsBaseCss: TPeeledTypeStep = (...args) =>
    typeSymbolIsCss(args[1]) || baseTypeIsCss(args[0], args[1]);

const aliasDeclsOf: TSymbolDeclsStep = (...args) => {
    const got: Array<IRefHandle> = args[0] === null
        ? []
        : args[0].declarations.slice();
    return [got, args[0]];
};

const aliasDeclMentionsCss: TPeeledTypeStep = (...args) => {
    const aliased: TMaybeSymbol = aliasSymbolOf(args[1])[0];
    const held: Array<IRefHandle> = aliasDeclsOf(aliased)[0];
    const probe: THandleProbeStep = declMentionsCssFor(args[0]);
    return held.some(probe);
};

const declMentionsCssFor: TCssHandleStage = (...args) =>
    (...handle) => {
        const held: TMaybeNode = handle[0].resolve() ?? null;
        return declMentionsCss(args[0], held);
    };

const bagUnderMaybe: TTreeHeldStep = (...args) => {
    const got: Array<INativeNode> = args[0] === null
        ? []
        : nodesUnder(args[0])[0];
    return [got, args[0]];
};

const declMentionsCss: TCssMaybeNodeStep = (...args) => {
    const bag: Array<INativeNode> = bagUnderMaybe(args[1])[0];
    const texted: ReturnType<TIsTextStep> = textMentionsCss(args[1]);
    const probe: TNativeIsNodeStep = cssReferenceFor(args[0]);
    return texted || bag.some(probe);
};

const textMentionsCss: TMaybeNodeProbeStep = (...args) => {
    const held: Array<INativeNode> = heldNodeOf(args[0])[0];
    const texts: Array<string> = held.map(toRefSeed).map(drainText);
    return texts.some(mentionsCss);
};

const heldNodeOf: TTreeHeldStep = (...args) => {
    const got: Array<INativeNode> = args[0] === null ? [] : [args[0]];
    return [got, args[0]];
};

const mentionsCss: TIsTextStep = (...args) =>
    args[0].includes("CSSProperties") ||
        args[0].includes("CssProperties");

const cssReferenceFor: TCssNodeStage = (...args) =>
    (...node) => {
        const isRef: ReturnType<TNativeIsNodeStep> = node[0].kind ===
            SyntaxKind.TypeReference;
        return isRef && resolvedRefIsCss(args[0], node[0]);
    };

const resolvedRefIsCss: TContextProbeStep = (...args) => {
    const got: TFetchedTypes = args[0].getTypeAtLocation([args[1]]);
    const held: TMaybeNativeType = got[0] ?? null;
    return maybeTypeIsBaseCss(args[0], held);
};

const maybeTypeIsBaseCss: TPeeledMaybeStep = (...args) =>
    args[1] !== null && typeIsBaseCss(args[0], args[1]);

const typeDeclIsCss: TPeeledTypeStep = (...args) =>
    aliasDeclMentionsCss(args[0], args[1]) ||
        baseTypeIsCss(args[0], args[1]);

const typeIsCssProduct: TPeeledTypeStep = (...args) =>
    typeSymbolIsCss(args[1]) || typeDeclIsCss(args[0], args[1]);

const typeCallReturnsCss: TPeeledTypeStep = (...args) => {
    const sigs: ReturnType<TCallSigsStep> = callSigsOf(args[0], args[1]);
    const probe: TSigProbeStep = sigReturnsCssFor(args[0]);
    return sigs[0].some(probe);
};

const sigReturnsCssFor: TSigFloorStage = (...args) =>
    (...sig) => {
        const got: TMaybeNativeType = args[0]
            .getReturnTypeOfSignature(sig[0]) ?? null;
        return maybeTypeIsCssTerm(args[0], got);
    };

const maybeTypeIsCssTerm: TPeeledMaybeStep = (...args) =>
    args[1] !== null && typeIsCssTerm(args[0], args[1]);

const typeIsCssTerm: TPeeledTypeStep = (...args) =>
    typeIsCssProduct(args[0], args[1]) ||
        typeCallReturnsCss(args[0], args[1]);

const foldStyleFact: TAliasFoldStep = (...args) => {
    const got: TFetchedTypes = args[0][0].getTypeAtLocation([args[1]]);
    const held: TMaybeNativeType = got[0] ?? null;
    const css: ReturnType<TPeeledMaybeStep> = maybeTypeIsCssTerm(
        args[0][0],
        held,
    );
    const home: ReturnType<INativeNode["getSourceFile"]> = args[1]
        .getSourceFile();
    const styled: ReturnType<TNativeIsNodeStep> = home.fileName
        .endsWith(".styles.ts");
    const misplaced: ReturnType<TFlagPairStep> = notAndOf(css, styled);
    const start: ReturnType<INativeNode["getStart"]> = args[1].getStart();
    const top: ReturnType<TNativeIsNodeStep> = parentKindOf(args[1]) ===
        SyntaxKind.SourceFile;
    const site: TFormSite = [home.fileName, start, top];
    const fact: TDomainFact = [args[1], site];
    const kept: Array<TDomainFact> = keptStyleFact(fact, misplaced);
    const grown: Array<TDomainFact> = args[0][1].concat(kept);
    return [args[0][0], grown];
};

const keptStyleFact: TKeptAliasStep = (...args) =>
    args[1] ? [args[0]] : [];

const collectStyleFacts: TAliasFactsStep = (...args) => {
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
    const factSeed: ReturnType<TAliasFoldStep> = [args[0].checker, []];
    const factFold: ReturnType<TAliasFoldStep> = decls
        .reduce(foldStyleFact, factSeed);
    return [factFold[1], args[0]];
};

const toStylePlacementFinding: TStylePlacementStep = (...args) => [
    args[0][0],
    "T1",
    "CSS properties term outside the style stratum",
    "move it to the sibling styles file; pass closure values as args",
    null,
];

const stylesInStyleFilesLint: TAliasArmStep = (...args) => {
    const here: TDomainFactProbeStep = atDomainPath(args[1]);
    const mine: Array<TDomainFact> = args[0].filter(here);
    const found: TNativeFindingList = mine.map(toStylePlacementFinding);
    return [found, args[1]];
};
export { collectStyleFacts, stylesInStyleFilesLint };
