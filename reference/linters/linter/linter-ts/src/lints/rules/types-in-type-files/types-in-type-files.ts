import { SyntaxKind } from "typescript7/unstable/ast";
import { SymbolFlags } from "typescript7/unstable/sync";
import type {
    INativeNode,
    INativeSourceFile,
    INativeSymbol,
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
    TFetchedTypes,
    TFileFoldStep,
    TFormSite,
    TMaybeNativeType,
    TMaybeTypeProbeStep,
    TNativeFindingList,
} from "../dedupe/dedupe.types.ts";
import {
    andPairOf,
    heldParentOf,
    kindHeldFor,
    parentIsKind,
} from "../parametric-flow/parametric-flow.ts";
import type {
    THeldParentStep,
} from "../parametric-flow/parametric-flow.types.ts";
import type {
    TIsTextStep,
} from "../provenance-comments/provenance-comments.types.ts";
import { childBagOf, drainBagNodes } from "../refine/refine.ts";
import type { IRefHandle } from "../refine/refine.interfaces.ts";
import type { TMaybeNode } from "../refine/refine.types.ts";
import {
    isExactLiteralMaybe,
} from "../consts-in-const-files/consts-in-const-files.ts";
import {
    atDomainPath,
    notAndOf,
} from "../valid-mapped-pi/valid-mapped-pi.ts";
import type {
    TDomainFact,
    TDomainFactProbeStep,
    TFlagPairStep,
    THeldNodeStep,
    TMaybeNodeProbeStep,
} from "../valid-mapped-pi/valid-mapped-pi.types.ts";
import type { TNativeFileArmStep } from "../totality/totality.types.ts";
import type {
    TAliasArmStep,
    TAliasFactsStep,
    TAliasFoldStep,
    TAliasRefStep,
    TConstAliasStep,
    TDeclarationsStep,
    TDeclDrainStep,
    THandleProbeStep,
    TKeptAliasStep,
    TMaybeAliasStep,
    TMaybeSymbol,
    TMaybeSymbolProbeStep,
    TNodeSymbolStep,
    TPresentSymbolsStep,
    TSymbolAliasStep,
    TSymbolMaskStep,
    TSymbolProbeStep,
    TSymbolAtStep,
} from "./types-in-type-files.types.ts";
import type {
    TNodeFindingStep,
} from "../dedupe/dedupe.types.ts";

const isTypeStratumFile: TNativeIsNodeStep = (...args) => {
    const home: ReturnType<INativeNode["getSourceFile"]> = args[0]
        .getSourceFile();
    return home.fileName.endsWith(".types.ts") ||
        home.fileName.endsWith(".interfaces.ts");
};

const isTypesFile: TNativeIsNodeStep = (...args) => {
    const home: ReturnType<INativeNode["getSourceFile"]> = args[0]
        .getSourceFile();
    return home.fileName.endsWith(".types.ts");
};

const isImportSourceLiteral: TNativeIsNodeStep = (...args) => {
    const held: TNativeIsNodeStep = parentIsKind(
        SyntaxKind.ImportDeclaration,
    );
    const sourced: ReturnType<TNativeIsNodeStep> = held(args[0]);
    return args[0].kind === SyntaxKind.StringLiteral && sourced;
};

const isExternalImportText: TNativeIsNodeStep = (...args) => {
    const raw: ReturnType<INativeNode["getText"]> = args[0].getText();
    const cut: ReturnType<INativeNode["getText"]> = raw.slice(1);
    return !cut.startsWith(".") && !cut.startsWith("/");
};

const isExternalTypesImport: TNativeIsNodeStep = (...args) => {
    const sourced: ReturnType<TNativeIsNodeStep> = isImportSourceLiteral(
        args[0],
    );
    const typed: ReturnType<TNativeIsNodeStep> = isTypesFile(args[0]);
    const here: ReturnType<TFlagPairStep> = andPairOf(typed, sourced);
    return here && isExternalImportText(args[0]);
};

const isStrayAlias: TNativeIsNodeStep = (...args) => {
    const isAlias: ReturnType<TNativeIsNodeStep> = args[0].kind ===
        SyntaxKind.TypeAliasDeclaration;
    const stratum: ReturnType<TNativeIsNodeStep> = isTypeStratumFile(
        args[0],
    );
    return notAndOf(isAlias, stratum);
};

const isTypeDeclKind: TNativeIsNodeStep = (...args) =>
    args[0].kind === SyntaxKind.TypeAliasDeclaration ||
        args[0].kind === SyntaxKind.InterfaceDeclaration;

const isInlineExportBreach: TNativeIsNodeStep = (...args) => {
    const held: TNativeIsNodeStep = parentIsKind(
        SyntaxKind.ExportDeclaration,
    );
    const declared: ReturnType<TNativeIsNodeStep> = isTypeDeclKind(args[0]);
    const inline: ReturnType<TNativeIsNodeStep> = held(args[0]);
    const exported: ReturnType<TFlagPairStep> = andPairOf(declared, inline);
    return exported && isTypeStratumFile(args[0]);
};

const isTermBindingKind: TNativeIsNodeStep = (...args) =>
    args[0].kind === SyntaxKind.VariableDeclaration ||
        args[0].kind === SyntaxKind.FunctionDeclaration;

const isTermStatementKind: TNativeIsNodeStep = (...args) =>
    args[0].kind === SyntaxKind.ExpressionStatement ||
        args[0].kind === SyntaxKind.ExportAssignment;

const isTermCode: TNativeIsNodeStep = (...args) =>
    isTermBindingKind(args[0]) || isTermStatementKind(args[0]);

const isTermCodeBreach: TNativeIsNodeStep = (...args) =>
    isTermCode(args[0]) && isTypeStratumFile(args[0]);
const symbolOfNode: TNodeSymbolStep = (...args) => {
    const got: TMaybeSymbol = args[0].getSymbolAtLocation(args[1]) ?? null;
    return [got, args[0]];
};

const symbolAt: TSymbolAtStep = (...args) =>
    args[1] === null
        ? [null, args[0]]
        : symbolOfNode(args[0], args[1]);

const aliasOfSymbol: TSymbolAliasStep = (...args) => {
    const got: TMaybeSymbol = args[0].getAliasedSymbol(args[1]) ?? null;
    return [got, args[0]];
};

const aliasMaskOf: TSymbolMaskStep = (...args) =>
    args[0].flags & SymbolFlags.Alias;

const isAliasSymbol: TSymbolProbeStep = (...args) => {
    const mask: ReturnType<TSymbolMaskStep> = aliasMaskOf(args[0]);
    return mask !== 0;
};

const resolvableAliasOf: TSymbolAliasStep = (...args) =>
    isAliasSymbol(args[1])
        ? aliasOfSymbol(args[0], args[1])
        : [null, args[0]];

const aliasedSymbolOf: TMaybeAliasStep = (...args) =>
    args[1] === null
        ? [args[1], args[0]]
        : resolvableAliasOf(args[0], args[1]);

const declaresTypesAlias: TMaybeSymbolProbeStep = (...args) => {
    const held: Array<INativeSymbol> = presentSymbols(args[0])[0];
    const decls: Array<IRefHandle> = held
        .map(declarationsOf)
        .flatMap(drainDeclarations);
    return decls.some(isTypesAliasHandle);
};

const presentSymbols: TPresentSymbolsStep = (...args) => {
    const held: Array<INativeSymbol> = args[0] === null ? [] : [args[0]];
    return [held, args[0]];
};

const declarationsOf: TDeclarationsStep = (...args) => {
    const got: Array<IRefHandle> = args[0].declarations.slice();
    return [got, args[0]];
};

const drainDeclarations: TDeclDrainStep = (...args) => args[0][0];

const isTypesAliasHandle: THandleProbeStep = (...args) => {
    const aliasKind: ReturnType<TNativeIsNodeStep> = args[0].kind ===
        SyntaxKind.TypeAliasDeclaration;
    const typed: ReturnType<TNativeIsNodeStep> = args[0].path
        .endsWith(".types.ts");
    return aliasKind && typed;
};
const headOfTypeNode: THeldNodeStep = (...args) => {
    const got: TMaybeNode = args[0][0] ?? null;
    return [got, args[0]];
};

const constTypeIsTypesAlias: TAliasRefStep = (...args) => {
    const kids: Array<INativeNode> = childBagOf(args[1])[0];
    const annotated: Array<INativeNode> = kids
        .filter(isTypeReferenceNode);
    const heads: Array<INativeNode> = annotated
        .map(childBagOf)
        .flatMap(drainBagNodes);
    const named: ReturnType<THeldNodeStep> = headOfTypeNode(heads);
    const direct: ReturnType<TSymbolAtStep> = symbolAt(
        args[0],
        named[0],
    );
    const aliased: ReturnType<TMaybeAliasStep> = aliasedSymbolOf(
        args[0],
        direct[0],
    );
    const viaAlias: ReturnType<TMaybeSymbolProbeStep> = declaresTypesAlias(
        aliased[0],
    );
    const viaDirect: ReturnType<TMaybeSymbolProbeStep> =
        declaresTypesAlias(direct[0]);
    const resolved: ReturnType<TFlagPairStep> = viaDirect || viaAlias;
    return [resolved, args[0]];
};

const isTypeReferenceNode: TNativeIsNodeStep = (...args) =>
    args[0].kind === SyntaxKind.TypeReference;

const isConstDeclNode: TNativeIsNodeStep = (...args) => {
    const held: ReturnType<THeldParentStep> = heldParentOf(args[0]);
    const listed: TMaybeNodeProbeStep = kindHeldFor(
        SyntaxKind.VariableDeclarationList,
    );
    return listed(held[0]);
};

const toStrayAliasFinding: TNodeFindingStep<
    "type alias declared outside the type stratum",
    "move the alias into the sibling types file; import type it"
> = (...args) => [
    args[0],
    "T1",
    "type alias declared outside the type stratum",
    "move the alias into the sibling types file; import type it",
    null,
];

const toInlineExportFinding: TNodeFindingStep<
    "inline exported type declaration scatters the surface",
    "declare unexported; add the name to the one grouped export"
> = (...args) => [
    args[0],
    "T1",
    "inline exported type declaration scatters the surface",
    "declare unexported; add the name to the one grouped export",
    null,
];

const toTermCodeFinding: TNodeFindingStep<
    "term code inside a type stratum file",
    "move term code to a term file; the stratum is declarations"
> = (...args) => [
    args[0],
    "T1",
    "term code inside a type stratum file",
    "move term code to a term file; the stratum is declarations",
    null,
];

const toExternalImportFinding: TNodeFindingStep<
    "external import in a types file leaks an unwrapped boundary",
    "wrap the external shape in a sibling interfaces file; import it"
> = (...args) => [
    args[0],
    "T1",
    "external import in a types file leaks an unwrapped boundary",
    "wrap the external shape in a sibling interfaces file; import it",
    null,
];

const toConstAliasFinding: TConstAliasStep = (...args) => [
    args[0][0],
    "T1",
    "literal const type is not a named types-file alias",
    "declare the literal alias in the sibling types file; annotate with it",
    null,
];

const strayAliasArm: TNativeFileArmStep = (...args) => {
    const bag: Array<INativeNode> = nodesUnder(args[0])[0];
    const hits: Array<INativeNode> = bag.filter(isStrayAlias);
    const found: TNativeFindingList = hits.map(toStrayAliasFinding);
    return [found, args[1]];
};

const inlineExportArm: TNativeFileArmStep = (...args) => {
    const bag: Array<INativeNode> = nodesUnder(args[0])[0];
    const hits: Array<INativeNode> = bag.filter(isInlineExportBreach);
    const found: TNativeFindingList = hits.map(toInlineExportFinding);
    return [found, args[1]];
};

const termCodeArm: TNativeFileArmStep = (...args) => {
    const bag: Array<INativeNode> = nodesUnder(args[0])[0];
    const hits: Array<INativeNode> = bag.filter(isTermCodeBreach);
    const found: TNativeFindingList = hits.map(toTermCodeFinding);
    return [found, args[1]];
};

const externalImportArm: TNativeFileArmStep = (...args) => {
    const bag: Array<INativeNode> = nodesUnder(args[0])[0];
    const hits: Array<INativeNode> = bag.filter(isExternalTypesImport);
    const found: TNativeFindingList = hits.map(toExternalImportFinding);
    return [found, args[1]];
};

const typesInTypeFilesLint: TNativeFileArmStep = (...args) => {
    const strays: ReturnType<TNativeFileArmStep> = strayAliasArm(
        args[0],
        args[1],
    );
    const inlines: ReturnType<TNativeFileArmStep> = inlineExportArm(
        args[0],
        args[1],
    );
    const terms: ReturnType<TNativeFileArmStep> = termCodeArm(
        args[0],
        args[1],
    );
    const imports: ReturnType<TNativeFileArmStep> = externalImportArm(
        args[0],
        args[1],
    );
    const merged: TNativeFindingList = strays[0].concat(
        inlines[0],
        terms[0],
        imports[0],
    );
    return [merged, args[1]];
};

const isConstsFileNode: TNativeIsNodeStep = (...args) => {
    const home: ReturnType<INativeNode["getSourceFile"]> = args[0]
        .getSourceFile();
    return home.fileName.endsWith(".consts.ts");
};

const foldAliasFact: TAliasFoldStep = (...args) => {
    const got: TFetchedTypes = args[0][0].getTypeAtLocation([args[1]]);
    const held: TMaybeNativeType = got[0] ?? null;
    const literal: ReturnType<TMaybeTypeProbeStep> = isExactLiteralMaybe(
        held,
    );
    const resolved: ReturnType<TAliasRefStep> = constTypeIsTypesAlias(
        args[0][0],
        args[1],
    );
    const unaliased: ReturnType<TFlagPairStep> = notAndOf(
        literal,
        resolved[0],
    );
    const home: ReturnType<INativeNode["getSourceFile"]> = args[1]
        .getSourceFile();
    const start: ReturnType<INativeNode["getStart"]> = args[1].getStart();
    const top: ReturnType<TNativeIsNodeStep> = parentKindOf(args[1]) ===
        SyntaxKind.SourceFile;
    const site: TFormSite = [home.fileName, start, top];
    const fact: TDomainFact = [args[1], site];
    const kept: Array<TDomainFact> = keptAliasFacts(fact, unaliased);
    const grown: Array<TDomainFact> = args[0][1].concat(kept);
    return [args[0][0], grown];
};

const keptAliasFacts: TKeptAliasStep = (...args) =>
    args[1] ? [args[0]] : [];



const collectAliasFacts: TAliasFactsStep = (...args) => {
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
    const consts: Array<INativeNode> = decls.filter(isConstsFileNode);
    const owning: Array<INativeNode> = consts.filter(isConstDeclNode);
    const factSeed: ReturnType<TAliasFoldStep> = [args[0].checker, []];
    const factFold: ReturnType<TAliasFoldStep> = owning
        .reduce(foldAliasFact, factSeed);
    return [factFold[1], args[0]];
};

const constAliasLint: TAliasArmStep = (...args) => {
    const here: TDomainFactProbeStep = atDomainPath(args[1]);
    const mine: Array<TDomainFact> = args[0].filter(here);
    const found: TNativeFindingList = mine.map(toConstAliasFinding);
    return [found, args[1]];
};
export { collectAliasFacts, constAliasLint, typesInTypeFilesLint };
