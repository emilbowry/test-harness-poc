import { SyntaxKind } from "typescript7/unstable/ast";
import { isTypeAliasDeclaration } from "typescript7/unstable/ast/is";
import type {
    INativeNode,
    INativeSourceFile,
} from "../../../engine/native/native.interfaces.ts";
import { parentKindOf } from "../../../engine/native/native.ts";
import type {
    TNativeIsNodeStep,
} from "../../../engine/native/native.types.ts";
import {
    foldFiles,
    nodesUnder,
    ownFileName,
} from "../dedupe/dedupe.ts";
import type { IAliasDecl } from "../dedupe/dedupe.interfaces.ts";
import type {
    TFetchedTypes,
    TFileFoldStep,
    TFormSite,
    TMaybeNativeType,
    TNativeFindingList,
} from "../dedupe/dedupe.types.ts";
import type {
    TIsTextStep,
} from "../provenance-comments/provenance-comments.types.ts";
import { drainBagNodes } from "../refine/refine.ts";
import { callSigsOf } from "../parametric-flow/parametric-flow.ts";
import { noneCountOf } from "../unify/unify.ts";
import type {
    TCallSigsStep,
} from "../parametric-flow/parametric-flow.types.ts";
import type {
    TMaybeSigCountStep,
} from "../../shared/type-bound.types.ts";
import type {
    TKeptFactStep,
    TOverloadArmStep,
    TOverloadFact,
    TOverloadFactProbeStep,
    TOverloadFactsStep,
    TOverloadFoldStep,
    TOverloadPathStage,
    TOverloadStep,
    TSigCountStep,
} from "./no-overloads.types.ts";

const sigCountOfType: TSigCountStep = (...args) => {
    const batch: ReturnType<TCallSigsStep> = callSigsOf(args[0], args[1]);
    return batch[0].length;
};

const sigCountOfMaybe: TMaybeSigCountStep = (...args) =>
    args[1] === null
        ? noneCountOf(args[1])
        : sigCountOfType(args[0], args[1]);

const overloadedFactsOf: TKeptFactStep = (...args) =>
    args[1] > 1 ? [args[0]] : [];

const foldOverloadFact: TOverloadFoldStep = (...args) => {
    const got: TFetchedTypes = args[0][0].getTypeAtLocation([args[1]]);
    const held: TMaybeNativeType = got[0] ?? null;
    const count: ReturnType<TMaybeSigCountStep> = sigCountOfMaybe(
        args[0][0],
        held,
    );
    const home: ReturnType<INativeNode["getSourceFile"]> = args[1]
        .getSourceFile();
    const start: ReturnType<INativeNode["getStart"]> = args[1].getStart();
    const top: ReturnType<TNativeIsNodeStep> = parentKindOf(args[1]) ===
        SyntaxKind.SourceFile;
    const site: TFormSite = [home.fileName, start, top];
    const fact: TOverloadFact = [args[1], site];
    const kept: Array<TOverloadFact> = overloadedFactsOf(fact, count);
    const facts: Array<TOverloadFact> = args[0][1].concat(kept);
    return [args[0][0], facts];
};

const collectOverloadFacts: TOverloadFactsStep = (...args) => {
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
    const aliases: Array<IAliasDecl> = bags.filter(isTypeAliasDeclaration);
    const factSeed: ReturnType<TOverloadFoldStep> = [args[0].checker, []];
    const factFold: ReturnType<TOverloadFoldStep> = aliases
        .reduce(foldOverloadFact, factSeed);
    return [factFold[1], args[0]];
};

const atOverloadPath: TOverloadPathStage = (...args) =>
    (...fact) => fact[0][1][0] === args[0];

const toOverloadFinding: TOverloadStep = (...args) => [
    args[0][0],
    "T8",
    "alias resolves to more than one call signature",
    "one signature; reify the cases as a dispatch record",
    null,
];

const noOverloadsLint: TOverloadArmStep = (...args) => {
    const here: TOverloadFactProbeStep = atOverloadPath(args[1]);
    const mine: Array<TOverloadFact> = args[0].filter(here);
    const found: TNativeFindingList = mine.map(toOverloadFinding);
    return [found, args[1]];
};
export { collectOverloadFacts, noOverloadsLint, sigCountOfMaybe };
