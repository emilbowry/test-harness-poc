import { SyntaxKind } from "typescript7/unstable/ast";
import {
    isInterfaceDeclaration,
    isTemplateHead,
    isTemplateLiteralTypeSpan,
    isTypeAliasDeclaration,
} from "typescript7/unstable/ast/is";
import { TypeFlags } from "typescript7/unstable/sync";
import type {
    INativeNode,
    INativeSourceFile,
} from "../../../engine/native/native.interfaces.ts";
import {
    kindProbe,
    mutuallyAssignable,
    parentKindOf,
    walkInto,
} from "../../../engine/native/native.ts";
import type {
    TNativeIsNodeStep,
    TTypePairStep,
} from "../../../engine/native/native.types.ts";
import type {
    TCoversForStep,
} from "../../../engine/scope/scope.types.ts";
import type {
    TIsTextStep,
} from "../provenance-comments/provenance-comments.types.ts";
import type {
    IAliasDecl,
    ITemplateSpanDecl,
    ITypeParamDecl,
    IWrapDecl,
} from "./dedupe.interfaces.ts";
import type {
    TAliasFact,
    TAliasFactProbeStep,
    TAliasNodeDrainStep,
    TAliasPathStage,
    TAliasPre,
    TAliasPresDrainStep,
    TAliasPresStep,
    TAliasPreStep,
    TAliasZipStep,
    TArmStep,
    TCandProbeStep,
    TCandSeedStage,
    TDeclBoolStep,
    TDeclHeldStep,
    TDeclParamsStep,
    TDeclSiteStep,
    TDeclTextStep,
    TDedupeFacts,
    TDuplicateAliasStep,
    TDuplicateWrapStep,
    TFactsStep,
    TFamilyInstanceStep,
    TFamilyScanStage,
    TFetchedTypes,
    TFileFoldStep,
    TFileGrowStep,
    TFlagMaskStep,
    TFlatEchoStep,
    TFlatFoldStep,
    TFlattenStep,
    TFormalMaybeStep,
    TFormalPairStep,
    TFormalWithStep,
    TFormSite,
    THeadBatchStep,
    TLocalBatchList,
    TLocalBatchStep,
    TLocalDrainStep,
    TLocalProbeStep,
    TLocalShape,
    TLocalsStep,
    TMaybeFile,
    TMaybeMeta,
    TMaybeMetaProbeStep,
    TMaybeNativeType,
    TMaybeParamList,
    TMaybeShapeProbeStep,
    TMaybeTemplateShape,
    TMaybeTypeProbeStep,
    TMetaKeptStep,
    TNativeFindingList,
    TNodeBagStep,
    TOrdinalStep,
    TOwnNameStage,
    TParamFoldStep,
    TPeerScanStep,
    TRoundsStep,
    TShapeBuildStep,
    TShapeDrainStep,
    TShapeFactBatchStep,
    TShapePairStep,
    TShapeSeedStage,
    TShapeStep,
    TSitePairStep,
    TSiteProbeStep,
    TSiteSeedStage,
    TSpanFoldStep,
    TSpanListStage,
    TSpanSeedStage,
    TSpanShape,
    TSpanShapeProbeStep,
    TSpanSiblingStage,
    TTailBatchStep,
    TTemplateShape,
    TTextDrainStep,
    TTextEchoStep,
    TTextListStage,
    TTwinCand,
    TTwinScanStage,
    TTwinStage,
    TTypeProbeStep,
    TWrapCand,
    TWrapCandBatchStep,
    TWrapCandDrainStep,
    TWrapCandProbeStep,
    TWrapFact,
    TWrapFactProbeStep,
    TWrapNodeDrainStep,
    TWrapPathStage,
    TWrapPre,
    TWrapPreFoldStep,
    TWrapPresDrainStep,
    TWrapPresStep,
    TWrapPreStep,
    TWrapScanStage,
    TWrapSeedStage,
    TWrapZipStep,
} from "./dedupe.types.ts";

const nonExternalMeta: TMetaKeptStep = (...args) =>
    !args[0].isDefaultLibrary && !args[0].isFromExternalLibrary;

const keptMeta: TMaybeMetaProbeStep = (...args) =>
    args[0] !== null && nonExternalMeta(args[0]);

const ownFileName: TOwnNameStage = (...args) =>
    (...name) => {
        const meta: TMaybeMeta =
            args[0].getSourceFileMetadata(name[0]) ?? null;
        return keptMeta(meta);
    };
const growFiles: TFileGrowStep = (...args) =>
    args[1] === null ? args[0] : args[0].concat([args[1]]);

const foldFiles: TFileFoldStep = (...args) => {
    const got: TMaybeFile = args[0][0].getSourceFile(args[1]) ?? null;
    const grown: ReturnType<TFileGrowStep> = growFiles(args[0][1], got);
    return [args[0][0], grown];
};
const nodesUnder: TNodeBagStep = (...args) => {
    const bag: Array<INativeNode> = [];
    const step: TNativeIsNodeStep = walkInto(bag);
    const seeded: Array<INativeNode> = [args[0]].filter(step);
    const walked: Array<INativeNode> = seeded.concat(bag);
    return [walked.slice(1), args[0]];
};

const genericOf: TDeclBoolStep = (...args) =>
    (args[0].typeParameters ?? null) !== null;

const heldParamsOf: TDeclHeldStep = (...args) => {
    const held: TMaybeParamList = args[0].typeParameters ?? null;
    return [held, args[0]];
};

const paramsOf: TDeclParamsStep = (...args) => {
    const held: TMaybeParamList = heldParamsOf(args[0])[0];
    const list: Array<ITypeParamDecl> = held === null ? [] : held.slice();
    return [list, args[0]];
};
const seedText: TTextEchoStep = (...args) => [args[0], args[1]];

const foldParameterName: TParamFoldStep = (...args) => {
    const parameterName: ReturnType<INativeNode["getText"]> = args[1].name
        .getText();
    const pattern: RegExp = new RegExp(`\\b${parameterName}\\b`, "g");
    const swapped: ReturnType<INativeNode["getText"]> = args[0][0]
        .replace(pattern, `__P${args[2]}__`);
    return [swapped, args[0][1]];
};

const canonicalTextOf: TDeclTextStep = (...args) => {
    const whole: ReturnType<INativeNode["getText"]> = args[0].getText();
    const name: ReturnType<INativeNode["getText"]> = args[0].name
        .getText();
    const found: ReturnType<typeof whole.indexOf> = whole.indexOf(name);
    const start: ReturnType<typeof whole.indexOf> = found + name.length;
    const sliced: ReturnType<INativeNode["getText"]> = whole.slice(start);
    const seeded: ReturnType<TTextEchoStep> = seedText(sliced, args[0]);
    const folded: ReturnType<INativeNode["getText"]> = paramsOf(args[0])[0]
        .reduce(foldParameterName, seeded)[0];
    const stripped: ReturnType<INativeNode["getText"]> = folded
        .replaceAll(" ", "")
        .replaceAll("\n", "")
        .replaceAll("\r", "")
        .replaceAll("\t", "");
    return [stripped, args[0]];
};
const siteOf: TDeclSiteStep = (...args) => {
    const home: ReturnType<INativeNode["getSourceFile"]> = args[0]
        .getSourceFile();
    const start: ReturnType<INativeNode["getStart"]> = args[0].getStart();
    const top: ReturnType<TDeclBoolStep> = parentKindOf(args[0]) ===
        SyntaxKind.SourceFile;
    const site: TFormSite = [home.fileName, start, top];
    return [site, args[0]];
};

const isBoundarySite: TSiteProbeStep = (...args) =>
    args[0][0].endsWith(".interfaces.ts") && args[0][2];

const toLocalBatch: TLocalBatchStep = (...args) => {
    const name: ReturnType<INativeNode["getText"]> = args[0].name
        .getText();
    const canon: ReturnType<INativeNode["getText"]> =
        canonicalTextOf(args[0])[0];
    const site: TFormSite = siteOf(args[0])[0];
    const local: TLocalShape = [name, canon, site];
    return [local, args[0]];
};

const drainLocal: TLocalDrainStep = (...args) => args[0][0];

const localsOf: TLocalsStep = (...args) => {
    const tops: Array<IWrapDecl> = args[0].statements
        .filter(isInterfaceDeclaration);
    const batches: TLocalBatchList = tops.map(toLocalBatch);
    const drained: Array<TLocalShape> = batches.map(drainLocal);
    return [drained, args[0]];
};

const otherLocalSite: TSiteSeedStage = (...args) =>
    (...local) => local[0][2][1] !== args[0][1];

const seedFlat: TFlatEchoStep = (...args) => [args[0], args[1]];

const substituteLocal: TFlatFoldStep = (...args) => {
    const pattern: RegExp = new RegExp(`\\b${args[1][0]}\\b`, "g");
    const swapped: ReturnType<INativeNode["getText"]> = args[0][0]
        .replace(pattern, `(${args[1][1]})`);
    return args[0][0].includes(args[1][0])
        ? [swapped, args[0][1]]
        : args[0];
};

const repeatRounds: TRoundsStep = (...args) => {
    const shrunk: ReturnType<typeof args.indexOf> = args[1] - 1;
    return args[1] < 1 ? [[], args[0]] : growRounds(args[0], shrunk);
};

const growRounds: TRoundsStep = (...args) => {
    const rest: Array<TLocalShape> = repeatRounds(args[0], args[1])[0];
    const grown: Array<TLocalShape> = args[0].concat(rest);
    return [grown, args[0]];
};

const flattenTextOf: TFlattenStep = (...args) => {
    const sited: ReturnType<TDeclSiteStep> = siteOf(args[0]);
    const probe: TLocalProbeStep = otherLocalSite(sited[0]);
    const others: Array<TLocalShape> = args[1].filter(probe);
    const raw: ReturnType<INativeNode["getText"]> =
        canonicalTextOf(args[0])[0];
    const rounds: Array<TLocalShape> = repeatRounds(
        others,
        args[1].length,
    )[0];
    const seeded: ReturnType<TFlatEchoStep> = seedFlat(raw, rounds);
    const flat: ReturnType<INativeNode["getText"]> = rounds
        .reduce(substituteLocal, seeded)[0];
    return [flat, args[0]];
};
const siblingSpanOf: TSpanSiblingStage = (...args) =>
    (...node) =>
        node[0].kind === SyntaxKind.TemplateLiteralTypeSpan &&
        node[0].parent === args[0].parent;

const earlierThan: TSpanSiblingStage = (...args) =>
    (...node) => {
        const sib: TNativeIsNodeStep = siblingSpanOf(args[0]);
        return sib(node[0]) && node[0].getStart() < args[0].getStart();
    };

const ordinalOf: TOrdinalStep = (...args) => {
    const before: TNativeIsNodeStep = earlierThan(args[1]);
    return args[0].filter(before).length;
};

const foldSpanShape: TSpanFoldStep = (...args) => {
    const ord: ReturnType<TOrdinalStep> = ordinalOf(args[0][1], args[1]);
    const holed: ReturnType<INativeNode["getText"]> = args[1].type
        .getText();
    const shaped: TSpanShape = [ord, holed];
    const grown: Array<TSpanShape> = args[0][0].concat([shaped]);
    return [grown, args[0][1]];
};

const toHeadBatch: THeadBatchStep = (...args) => [args[0].text, args[0]];

const toTailBatch: TTailBatchStep = (...args) => {
    const raw: ReturnType<INativeNode["getText"]> = args[0].getText();
    const cut: ReturnType<INativeNode["getText"]> = raw.slice(0, -1);
    return [cut, args[0]];
};

const drainText: TTextDrainStep = (...args) => args[0][0];

const buildShape: TShapeBuildStep = (...args) => {
    const bag: Array<INativeNode> = nodesUnder(args[0])[0];
    const spans: Array<ITemplateSpanDecl> = bag
        .filter(isTemplateLiteralTypeSpan);
    const seeded: ReturnType<TSpanFoldStep> = [[], bag];
    const folded: ReturnType<TSpanFoldStep> = spans
        .reduce(foldSpanShape, seeded);
    const heads: Array<string> = bag
        .filter(isTemplateHead)
        .map(toHeadBatch)
        .map(drainText);
    const tailProbe: TNativeIsNodeStep = kindProbe(SyntaxKind.TemplateTail);
    const tails: Array<string> = bag
        .filter(tailProbe)
        .map(toTailBatch)
        .map(drainText);
    const shape: TTemplateShape = [folded[0], heads, tails];
    return [shape, args[0]];
};

const templateShapeOf: TShapeStep = (...args) => {
    const built: ReturnType<TShapeBuildStep> = buildShape(args[0]);
    return args[0].type.kind === SyntaxKind.TemplateLiteralType
        ? [built[0], args[0]]
        : [null, args[0]];
};
const toAliasPre: TAliasPreStep = (...args) => {
    const sited: ReturnType<TDeclSiteStep> = siteOf(args[0]);
    const texted: ReturnType<TDeclTextStep> = canonicalTextOf(args[0]);
    const generic: ReturnType<TDeclBoolStep> = genericOf(args[0]);
    const shaped: ReturnType<TShapeStep> = templateShapeOf(args[0]);
    return [args[0], sited[0], texted[0], generic, shaped[0]];
};

const aliasPresOf: TAliasPresStep = (...args) => {
    const bag: Array<INativeNode> = nodesUnder(args[0])[0];
    const aliases: Array<IAliasDecl> = bag.filter(isTypeAliasDeclaration);
    const pres: Array<TAliasPre> = aliases.map(toAliasPre);
    return [pres, args[0]];
};

const drainAliasPres: TAliasPresDrainStep = (...args) => args[0][0];

const toWrapPre: TWrapPreStep = (...args) => {
    const sited: ReturnType<TDeclSiteStep> = siteOf(args[0]);
    const texted: ReturnType<TDeclTextStep> = canonicalTextOf(args[0]);
    const generic: ReturnType<TDeclBoolStep> = genericOf(args[0]);
    const flat: ReturnType<TFlattenStep> = flattenTextOf(args[0], args[1]);
    const bound: ReturnType<TSiteProbeStep> = isBoundarySite(sited[0]);
    return [args[0], sited[0], texted[0], generic, flat[0], bound];
};

const foldWrapPres: TWrapPreFoldStep = (...args) => {
    const pre: ReturnType<TWrapPreStep> = toWrapPre(args[1], args[0][1]);
    const grown: Array<TWrapPre> = args[0][0].concat([pre]);
    return [grown, args[0][1]];
};

const wrapPresOf: TWrapPresStep = (...args) => {
    const bag: Array<INativeNode> = nodesUnder(args[0])[0];
    const wraps: Array<IWrapDecl> = bag.filter(isInterfaceDeclaration);
    const locals: Array<TLocalShape> = localsOf(args[0])[0];
    const seeded: ReturnType<TWrapPreFoldStep> = [[], locals];
    const folded: ReturnType<TWrapPreFoldStep> = wraps
        .reduce(foldWrapPres, seeded);
    return [folded[0], args[0]];
};

const drainWrapPres: TWrapPresDrainStep = (...args) => args[0][0];

const drainAliasNode: TAliasNodeDrainStep = (...args) => args[0][0];

const drainWrapNode: TWrapNodeDrainStep = (...args) => args[0][0];
const zipAlias: TAliasZipStep = (...args) => {
    const at: ReturnType<TOrdinalStep> = args[0][0].length;
    const got: TMaybeNativeType = args[0][2][at] ?? null;
    const fact: TAliasFact = [
        args[1][0],
        args[1][1],
        args[1][2],
        args[1][3],
        got,
        args[1][4],
    ];
    const cand: TTwinCand = [args[1][1], args[1][2], args[1][3], got];
    const facts: Array<TAliasFact> = args[0][0].concat([fact]);
    const cands: Array<TTwinCand> = args[0][1].concat([cand]);
    return [facts, cands, args[0][2]];
};

const zipWrap: TWrapZipStep = (...args) => {
    const at: ReturnType<TOrdinalStep> = args[0][0].length;
    const got: TMaybeNativeType = args[0][2][at] ?? null;
    const fact: TWrapFact = [
        args[1][0],
        args[1][1],
        args[1][2],
        args[1][3],
        got,
        args[1][4],
        args[1][5],
    ];
    const cand: TTwinCand = [args[1][1], args[1][2], args[1][3], got];
    const facts: Array<TWrapFact> = args[0][0].concat([fact]);
    const cands: Array<TTwinCand> = args[0][1].concat([cand]);
    return [facts, cands, args[0][2]];
};

const isBoundaryFact: TWrapFactProbeStep = (...args) => args[0][6];

const toWrapCandBatch: TWrapCandBatchStep = (...args) => {
    const cand: TWrapCand = [args[0][1], args[0][5]];
    return [cand, args[0]];
};

const drainWrapCand: TWrapCandDrainStep = (...args) => args[0][0];

const collectDedupeFacts: TFactsStep = (...args) => {
    const names: Array<string> = args[0].program.getSourceFileNames()
        .slice();
    const owned: TIsTextStep = ownFileName(args[0].program);
    const kept: Array<string> = names.filter(owned);
    const seeded: ReturnType<TFileFoldStep> = [args[0].program, []];
    const folded: ReturnType<TFileFoldStep> = kept
        .reduce(foldFiles, seeded);
    const files: Array<INativeSourceFile> = folded[1];
    const aliasPres: Array<TAliasPre> = files
        .map(aliasPresOf)
        .flatMap(drainAliasPres);
    const wrapPres: Array<TWrapPre> = files
        .map(wrapPresOf)
        .flatMap(drainWrapPres);
    const aliasNodes: Array<INativeNode> = aliasPres.map(drainAliasNode);
    const wrapNodes: Array<INativeNode> = wrapPres.map(drainWrapNode);
    const allNodes: Array<INativeNode> = aliasNodes.concat(wrapNodes);
    const fetched: TFetchedTypes = args[0].checker
        .getTypeAtLocation(allNodes);
    const aliasGot: TFetchedTypes = fetched.slice(0, aliasNodes.length);
    const wrapGot: TFetchedTypes = fetched.slice(aliasNodes.length);
    const aliasSeed: ReturnType<TAliasZipStep> = [[], [], aliasGot];
    const zippedA: ReturnType<TAliasZipStep> = aliasPres
        .reduce(zipAlias, aliasSeed);
    const wrapSeed: ReturnType<TWrapZipStep> = [[], [], wrapGot];
    const zippedW: ReturnType<TWrapZipStep> = wrapPres
        .reduce(zipWrap, wrapSeed);
    const twinCands: Array<TTwinCand> = zippedA[1].concat(zippedW[1]);
    const bounds: Array<TWrapFact> = zippedW[0].filter(isBoundaryFact);
    const wrapCands: Array<TWrapCand> = bounds
        .map(toWrapCandBatch)
        .map(drainWrapCand);
    const facts: TDedupeFacts = [
        args[0].checker,
        zippedA[0],
        zippedW[0],
        twinCands,
        wrapCands,
    ];
    return [facts, args[0]];
};
const otherSite: TSitePairStep = (...args) =>
    args[0][0] !== args[1][0] || args[0][1] !== args[1][1];

const anyMaskOf: TFlagMaskStep = (...args) =>
    args[0].flags & TypeFlags.Any;

const unknownMaskOf: TFlagMaskStep = (...args) =>
    args[0].flags & TypeFlags.Unknown;

const isOpaqueFlags: TTypeProbeStep = (...args) => {
    const anyBit: ReturnType<TFlagMaskStep> = anyMaskOf(args[0]);
    const unknownBit: ReturnType<TFlagMaskStep> = unknownMaskOf(args[0]);
    return anyBit !== 0 || unknownBit !== 0;
};

const isOpaqueType: TMaybeTypeProbeStep = (...args) =>
    args[0] === null || isOpaqueFlags(args[0]);

const formalPair: TFormalPairStep = (...args) => {
    const match: TTypePairStep = mutuallyAssignable(args[0]);
    return !isOpaqueFlags(args[2]) && match(args[1], args[2]);
};

const formalWith: TFormalWithStep = (...args) =>
    args[2] !== null && formalPair(args[0], args[1], args[2]);

const formalMaybe: TFormalMaybeStep = (...args) =>
    args[1] !== null && formalWith(args[0], args[1], args[2]);

const twinGateFor: TCandSeedStage = (...args) =>
    (...cand) =>
        otherSite(args[0][0], cand[0][0]) && args[0][2] === cand[0][2];

const sameFormFor: TTwinStage = (...args) =>
    (...cand) =>
        cand[0][1] === args[1][1] ||
        formalMaybe(args[0], args[1][3], cand[0][3]);

const matchesTwin: TTwinStage = (...args) =>
    (...cand) => {
        const gate: TCandProbeStep = twinGateFor(args[1]);
        const same: TCandProbeStep = sameFormFor(args[0], args[1]);
        return gate(cand[0]) && same(cand[0]);
    };

const hasTwinIn: TTwinScanStage = (...args) =>
    (...fact) => {
        const own: TTwinCand = [
            fact[0][1],
            fact[0][2],
            fact[0][3],
            fact[0][4],
        ];
        const probe: TCandProbeStep = matchesTwin(args[0], own);
        return args[1].some(probe);
    };

const clearFact: TAliasFactProbeStep = (...args) =>
    !isOpaqueType(args[0][4]);

const atAliasPath: TAliasPathStage = (...args) =>
    (...fact) => fact[0][1][0] === args[0];

const atWrapPath: TWrapPathStage = (...args) =>
    (...fact) => fact[0][1][0] === args[0];
const matchesWrap: TWrapSeedStage = (...args) =>
    (...cand) =>
        otherSite(args[0][1], cand[0][0]) && cand[0][1] === args[0][5];

const hasWrapTwinIn: TWrapScanStage = (...args) =>
    (...fact) => {
        const probe: TWrapCandProbeStep = matchesWrap(fact[0]);
        return args[0].some(probe);
    };

const sameSpanShape: TSpanSeedStage = (...args) =>
    (...cand) =>
        cand[0][0] === args[0][0] && cand[0][1] === args[0][1];

const pairedIn: TSpanListStage = (...args) =>
    (...span) => {
        const probe: TSpanShapeProbeStep = sameSpanShape(span[0]);
        return args[0].some(probe);
    };

const holesAlign: TShapePairStep = (...args) => {
    const paired: TSpanShapeProbeStep = pairedIn(args[1][0]);
    return args[0][0].every(paired);
};

const sameArity: TShapePairStep = (...args) =>
    args[1][0].length === args[0][0].length;

const prefixedBy: TCoversForStep = (...args) =>
    (...cand) => cand[0].startsWith(args[0]);

const anyPrefixed: TTextListStage = (...args) =>
    (...peer) => {
        const probe: TIsTextStep = prefixedBy(peer[0]);
        return args[0].some(probe);
    };

const headsAlign: TShapePairStep = (...args) => {
    const aligned: TIsTextStep = anyPrefixed(args[0][1]);
    return args[1][1].some(aligned);
};

const suffixedBy: TCoversForStep = (...args) =>
    (...cand) => cand[0].endsWith(args[0]);

const anySuffixed: TTextListStage = (...args) =>
    (...peer) => {
        const probe: TIsTextStep = suffixedBy(peer[0]);
        return args[0].some(probe);
    };

const tailsAlign: TShapePairStep = (...args) => {
    const aligned: TIsTextStep = anySuffixed(args[0][2]);
    return args[1][2].some(aligned);
};

const matchesShape: TShapePairStep = (...args) =>
    sameArity(args[0], args[1]) && holesAlign(args[0], args[1]);

const edgesAlign: TShapePairStep = (...args) =>
    headsAlign(args[0], args[1]) && tailsAlign(args[0], args[1]);

const matchesInstance: TShapePairStep = (...args) =>
    matchesShape(args[0], args[1]) && edgesAlign(args[0], args[1]);

const instanceWith: TShapeSeedStage = (...args) =>
    (...peer) => peer[0] !== null && matchesInstance(args[0], peer[0]);

const scanPeers: TPeerScanStep = (...args) => {
    const probe: TMaybeShapeProbeStep = instanceWith(args[1]);
    return args[0].some(probe);
};

const hasFamilyPeerIn: TFamilyScanStage = (...args) =>
    (...fact) => {
        const own: TMaybeTemplateShape = fact[0][5];
        return own !== null && scanPeers(args[0], own);
    };

const isFamilyFact: TAliasFactProbeStep = (...args) =>
    args[0][5] !== null && args[0][3];

const isLonghandFact: TAliasFactProbeStep = (...args) =>
    args[0][5] !== null && !args[0][3];

const toShapeFactBatch: TShapeFactBatchStep = (...args) => [
    args[0][5],
    args[0],
];

const drainShape: TShapeDrainStep = (...args) => args[0][0];
const toDuplicateAliasFinding: TDuplicateAliasStep = (...args) => [
    args[0][0],
    "G1:A",
    "two aliases share one canonical form",
    "keep one name; rename every use to the survivor",
    null,
];

const toDuplicateWrapFinding: TDuplicateWrapStep = (...args) => [
    args[0][0],
    "G1:B",
    "boundary wrap repeats a shape already named in the codebase",
    "reference the existing name; do not re-wrap the same external shape",
    null,
];

const toFamilyInstanceFinding: TFamilyInstanceStep = (...args) => [
    args[0][0],
    "G1",
    "alias is the longhand expansion of a family instance",
    "reference the written family instantiation instead",
    null,
];

const duplicateAliasArm: TArmStep = (...args) => {
    const here: TAliasFactProbeStep = atAliasPath(args[1]);
    const mine: Array<TAliasFact> = args[0][1].filter(here);
    const typed: Array<TAliasFact> = mine.filter(clearFact);
    const scan: TAliasFactProbeStep = hasTwinIn(args[0][0], args[0][3]);
    const twinned: Array<TAliasFact> = typed.filter(scan);
    const found: TNativeFindingList = twinned
        .map(toDuplicateAliasFinding);
    return [found, args[1]];
};

const duplicateWrapArm: TArmStep = (...args) => {
    const here: TWrapFactProbeStep = atWrapPath(args[1]);
    const mine: Array<TWrapFact> = args[0][2].filter(here);
    const scan: TWrapFactProbeStep = hasWrapTwinIn(args[0][4]);
    const twinned: Array<TWrapFact> = mine.filter(scan);
    const found: TNativeFindingList = twinned.map(toDuplicateWrapFinding);
    return [found, args[1]];
};

const familyInstanceArm: TArmStep = (...args) => {
    const here: TAliasFactProbeStep = atAliasPath(args[1]);
    const mine: Array<TAliasFact> = args[0][1].filter(here);
    const peers: Array<TMaybeTemplateShape> = mine
        .filter(isFamilyFact)
        .map(toShapeFactBatch)
        .map(drainShape);
    const longs: Array<TAliasFact> = mine.filter(isLonghandFact);
    const scan: TAliasFactProbeStep = hasFamilyPeerIn(peers);
    const hits: Array<TAliasFact> = longs.filter(scan);
    const found: TNativeFindingList = hits.map(toFamilyInstanceFinding);
    return [found, args[1]];
};

const dedupeLint: TArmStep = (...args) => {
    const aliasArm: ReturnType<TArmStep> = duplicateAliasArm(
        args[0],
        args[1],
    );
    const wrapArm: ReturnType<TArmStep> = duplicateWrapArm(
        args[0],
        args[1],
    );
    const familyArm: ReturnType<TArmStep> = familyInstanceArm(
        args[0],
        args[1],
    );
    const merged: TNativeFindingList = aliasArm[0].concat(
        wrapArm[0],
        familyArm[0],
    );
    return [merged, args[1]];
};
export {
    collectDedupeFacts,
    dedupeLint,
    drainText,
    foldFiles,
    isOpaqueFlags,
    nodesUnder,
    ownFileName,
    paramsOf,
    siteOf
};

