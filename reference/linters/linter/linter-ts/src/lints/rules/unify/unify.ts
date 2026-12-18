import { SyntaxKind } from "typescript7/unstable/ast";
import { isTypeAliasDeclaration } from "typescript7/unstable/ast/is";
import type {
    TNativeIsNodeStep,
} from "../../../engine/native/native.types.ts";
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
    TIsTextStep,
} from "../provenance-comments/provenance-comments.types.ts";
import {
    drainText,
    foldFiles,
    nodesUnder,
    ownFileName,
    paramsOf,
    siteOf,
} from "../dedupe/dedupe.ts";
import type {
    IAliasDecl,
    ITypeParamDecl,
} from "../dedupe/dedupe.interfaces.ts";
import type {
    TFetchedTypes,
    TFileFoldStep,
    TFlagMaskStep,
    TFormSite,
    TMaybeNativeType,
    TMaybeTypeProbeStep,
    TNativeFindingList,
    TOrdinalStep,
    TTailBatchStep,
    TTextListStage,
} from "../dedupe/dedupe.types.ts";
import type { IUnionKind } from "./unify.interfaces.ts";
import type {
    TAliasProbeStep,
    TArrowFact,
    TArrowFactProbeStep,
    TArrowPathStage,
    TArrowPre,
    TArrowPresDrainStep,
    TArrowPresStep,
    TArrowPreStep,
    TArrowScanStage,
    TArrowSeedStage,
    TArrowZipStep,
    TEndpoint,
    TEndpointListStage,
    TEndpointProbeStep,
    TEndpointSeedStage,
    TEndpointTextDrainStep,
    TEndpointZipStep,
    TFamilyDrainStep,
    TFamilyFact,
    TFamilyFactProbeStep,
    TFamilyFactsStep,
    TFamilyFactStep,
    TFamilyPathStage,
    TFamilyPeersStage,
    TFamilySeedStage,
    TMaybeCountStep,
    TMismatchedConverseStep,
    TParallelFamilyStep,
    TParamProbeStep,
    TRefSeedList,
    TSeedFoldStep,
    TSeedNodeDrainStep,
    TUndecidableConverseStep,
    TUnifyArmStep,
    TUnifyFacts,
    TUnifyFactsStep,
    TUnionCountStep,
} from "./unify.types.ts";

const isDomainRef: TNativeIsNodeStep = (...args) =>
    args[0].kind === SyntaxKind.TypeReference &&
        parentKindOf(args[0]) === SyntaxKind.Parameter;

const isCodomainRef: TNativeIsNodeStep = (...args) =>
    args[0].kind === SyntaxKind.TypeReference &&
        parentKindOf(args[0]) === SyntaxKind.FunctionType;

const isConstraintRef: TNativeIsNodeStep = (...args) =>
    args[0].kind === SyntaxKind.TypeReference &&
        parentKindOf(args[0]) === SyntaxKind.TypeParameter;

const isArrowAlias: TAliasProbeStep = (...args) =>
    args[0].type.kind === SyntaxKind.FunctionType;

const isConditionalAlias: TAliasProbeStep = (...args) =>
    args[0].type.kind === SyntaxKind.ConditionalType;

const heldConstraintOf: TParamProbeStep = (...args) =>
    (args[0].constraint ?? null) !== null;

const heldDefaultOf: TParamProbeStep = (...args) =>
    (args[0].defaultType ?? null) !== null;

const constrainedParamOf: TParamProbeStep = (...args) =>
    heldConstraintOf(args[0]) || heldDefaultOf(args[0]);

const hasConstrainedParam: TAliasProbeStep = (...args) => {
    const held: Array<ITypeParamDecl> = paramsOf(args[0])[0];
    return held.some(constrainedParamOf);
};

const isFamilyAlias: TAliasProbeStep = (...args) =>
    isConditionalAlias(args[0]) && hasConstrainedParam(args[0]);

const membersOf: TUnionCountStep = (...args) => {
    const held: ReturnType<IUnionKind["getTypes"]> = args[0].getTypes();
    return held.length;
};

const noneTypeCountOf: TFlagMaskStep = (...args) => {
    const bag: Array<INativeType> = [args[0]].slice(1);
    return bag.length;
};

const unionCountOf: TFlagMaskStep = (...args) =>
    args[0].isUnionType() ? membersOf(args[0]) : noneTypeCountOf(args[0]);

const noneCountOf: TMaybeCountStep = (...args) => {
    const bag: Array<TMaybeNativeType> = [args[0]].slice(1);
    return bag.length;
};

const maybeCountOf: TMaybeCountStep = (...args) =>
    args[0] === null ? noneCountOf(args[0]) : unionCountOf(args[0]);

const finiteOf: TMaybeTypeProbeStep = (...args) =>
    args[0] !== null && args[0].isUnionType();

const toRefSeed: TTailBatchStep = (...args) => {
    const text: ReturnType<INativeNode["getText"]> = args[0].getText();
    return [text, args[0]];
};

const toArrowPre: TArrowPreStep = (...args) => {
    const bag: Array<INativeNode> = nodesUnder(args[0])[0];
    const domNodes: Array<INativeNode> = bag.filter(isDomainRef);
    const codNodes: Array<INativeNode> = bag.filter(isCodomainRef);
    const doms: TRefSeedList = domNodes.map(toRefSeed);
    const cods: TRefSeedList = codNodes.map(toRefSeed);
    const site: TFormSite = siteOf(args[0])[0];
    return [args[0], site, doms, cods];
};

const toFamilyFact: TFamilyFactStep = (...args) => {
    const bag: Array<INativeNode> = nodesUnder(args[0])[0];
    const baseNodes: Array<INativeNode> = bag.filter(isConstraintRef);
    const baseTexts: Array<string> = baseNodes
        .map(toRefSeed)
        .map(drainText);
    const condProbe: TNativeIsNodeStep = kindProbe(
        SyntaxKind.ConditionalType,
    );
    const conds: Array<INativeNode> = bag.filter(condProbe);
    const body: ReturnType<INativeNode["getText"]> = args[0].type
        .getText();
    const site: TFormSite = siteOf(args[0])[0];
    return [args[0], site, baseTexts, conds.length, body];
};

const arrowPresOf: TArrowPresStep = (...args) => {
    const bag: Array<INativeNode> = nodesUnder(args[0])[0];
    const aliases: Array<IAliasDecl> = bag.filter(isTypeAliasDeclaration);
    const arrows: Array<IAliasDecl> = aliases.filter(isArrowAlias);
    const pres: Array<TArrowPre> = arrows.map(toArrowPre);
    return [pres, args[0]];
};

const drainArrowPres: TArrowPresDrainStep = (...args) => args[0][0];

const familyFactsOf: TFamilyFactsStep = (...args) => {
    const bag: Array<INativeNode> = nodesUnder(args[0])[0];
    const aliases: Array<IAliasDecl> = bag.filter(isTypeAliasDeclaration);
    const families: Array<IAliasDecl> = aliases.filter(isFamilyAlias);
    const facts: Array<TFamilyFact> = families.map(toFamilyFact);
    return [facts, args[0]];
};

const drainFamilyFacts: TFamilyDrainStep = (...args) => args[0][0];

const drainSeedNode: TSeedNodeDrainStep = (...args) => args[0][1];

const foldSeeds: TSeedFoldStep = (...args) => {
    const grown: TRefSeedList = args[0][1].concat(args[1][2], args[1][3]);
    return [args[0][0], grown];
};

const foldEndpoint: TEndpointZipStep = (...args) => {
    const at: ReturnType<TOrdinalStep> = args[0][0].length;
    const got: TMaybeNativeType = args[0][1][at] ?? null;
    const finite: ReturnType<TMaybeTypeProbeStep> = finiteOf(got);
    const count: ReturnType<TMaybeCountStep> = maybeCountOf(got);
    const trip: TEndpoint = [args[1][0], finite, count];
    const grown: Array<TEndpoint> = args[0][0].concat([trip]);
    return [grown, args[0][1]];
};

const foldArrowZip: TArrowZipStep = (...args) => {
    const before: ReturnType<TOrdinalStep> = args[0][1].length;
    const domSeed: ReturnType<TEndpointZipStep> = [args[0][1], args[0][2]];
    const domZip: ReturnType<TEndpointZipStep> = args[1][2]
        .reduce(foldEndpoint, domSeed);
    const mid: ReturnType<TOrdinalStep> = domZip[0].length;
    const codZip: ReturnType<TEndpointZipStep> = args[1][3]
        .reduce(foldEndpoint, domZip);
    const doms: Array<TEndpoint> = domZip[0].slice(before, mid);
    const cods: Array<TEndpoint> = codZip[0].slice(mid);
    const fact: TArrowFact = [args[1][0], args[1][1], doms, cods];
    const facts: Array<TArrowFact> = args[0][0].concat([fact]);
    return [facts, codZip[0], args[0][2]];
};

const collectUnifyFacts: TUnifyFactsStep = (...args) => {
    const names: Array<string> = args[0].program.getSourceFileNames()
        .slice();
    const owned: TIsTextStep = ownFileName(args[0].program);
    const kept: Array<string> = names.filter(owned);
    const seeded: ReturnType<TFileFoldStep> = [args[0].program, []];
    const folded: ReturnType<TFileFoldStep> = kept
        .reduce(foldFiles, seeded);
    const files: Array<INativeSourceFile> = folded[1];
    const arrowPres: Array<TArrowPre> = files
        .map(arrowPresOf)
        .flatMap(drainArrowPres);
    const familyFacts: Array<TFamilyFact> = files
        .map(familyFactsOf)
        .flatMap(drainFamilyFacts);
    const seedInit: ReturnType<TSeedFoldStep> = [args[0].program, []];
    const seedFold: ReturnType<TSeedFoldStep> = arrowPres
        .reduce(foldSeeds, seedInit);
    const seeds: TRefSeedList = seedFold[1];
    const nodes: Array<INativeNode> = seeds.map(drainSeedNode);
    const fetched: TFetchedTypes = args[0].checker
        .getTypeAtLocation(nodes);
    const zipSeed: ReturnType<TArrowZipStep> = [[], [], fetched];
    const zipped: ReturnType<TArrowZipStep> = arrowPres
        .reduce(foldArrowZip, zipSeed);
    const facts: TUnifyFacts = [zipped[0], familyFacts];
    return [facts, args[0]];
};

const drainEndpointText: TEndpointTextDrainStep = (...args) => args[0][0];

const inTexts: TTextListStage = (...args) =>
    (...cand) => args[0].includes(cand[0]);

const isFiniteEndpointFact: TEndpointProbeStep = (...args) => args[0][1];

const countDiffersFor: TEndpointSeedStage = (...args) =>
    (...cand) => cand[0][2] !== args[0][2];

const anyCountDiffers: TEndpointListStage = (...args) =>
    (...cand) => {
        const differs: TEndpointProbeStep = countDiffersFor(cand[0]);
        return args[0].some(differs);
    };
const hasBothEndpoints: TArrowFactProbeStep = (...args) =>
    args[0][2].length > 0 && args[0][3].length > 0;

const endpointsDiffer: TArrowFactProbeStep = (...args) => {
    const codTexts: Array<string> = args[0][3].map(drainEndpointText);
    const domTexts: Array<string> = args[0][2].map(drainEndpointText);
    const inCod: TIsTextStep = inTexts(codTexts);
    return !domTexts.some(inCod);
};

const isCanonicalFact: TArrowFactProbeStep = (...args) =>
    hasBothEndpoints(args[0]) && endpointsDiffer(args[0]);

const isFiniteBothFact: TArrowFactProbeStep = (...args) => {
    const domFin: ReturnType<TEndpointProbeStep> = args[0][2]
        .some(isFiniteEndpointFact);
    const codFin: ReturnType<TEndpointProbeStep> = args[0][3]
        .some(isFiniteEndpointFact);
    return domFin && codFin;
};

const isCountMismatchFact: TArrowFactProbeStep = (...args) => {
    const differs: TEndpointProbeStep = anyCountDiffers(args[0][3]);
    return isFiniteBothFact(args[0]) && args[0][2].some(differs);
};

const notFiniteBoth: TArrowFactProbeStep = (...args) =>
    !isFiniteBothFact(args[0]);

const conversesWithFor: TArrowSeedStage = (...args) =>
    (...peer) => {
        const ownDoms: Array<string> = args[0][2].map(drainEndpointText);
        const ownCods: Array<string> = args[0][3].map(drainEndpointText);
        const peerDoms: Array<string> = peer[0][2].map(drainEndpointText);
        const peerCods: Array<string> = peer[0][3].map(drainEndpointText);
        const inPeerDoms: TIsTextStep = inTexts(peerDoms);
        const inPeerCods: TIsTextStep = inTexts(peerCods);
        const codCrosses: ReturnType<TIsTextStep> = ownCods
            .some(inPeerDoms);
        const domCrosses: ReturnType<TIsTextStep> = ownDoms
            .some(inPeerCods);
        return codCrosses && domCrosses;
    };

const hasConverseIn: TArrowScanStage = (...args) =>
    (...fact) => {
        const probe: TArrowFactProbeStep = conversesWithFor(fact[0]);
        return args[0].some(probe);
    };

const atArrowPath: TArrowPathStage = (...args) =>
    (...fact) => fact[0][1][0] === args[0];

const atFamilyPath: TFamilyPathStage = (...args) =>
    (...fact) => fact[0][1][0] === args[0];
const sameBaseFor: TFamilySeedStage = (...args) =>
    (...peer) => {
        const inPeerBase: TIsTextStep = inTexts(peer[0][2]);
        return args[0][2].some(inPeerBase);
    };

const sameCountFor: TFamilySeedStage = (...args) =>
    (...peer) => peer[0][3] === args[0][3];

const sameBodyFor: TFamilySeedStage = (...args) =>
    (...peer) => peer[0][4] === args[0][4];

const otherStartFor: TFamilySeedStage = (...args) =>
    (...peer) => peer[0][1][1] !== args[0][1][1];

const sharesSpineFor: TFamilySeedStage = (...args) =>
    (...peer) => {
        const base: TFamilyFactProbeStep = sameBaseFor(args[0]);
        const count: TFamilyFactProbeStep = sameCountFor(args[0]);
        return base(peer[0]) && count(peer[0]);
    };

const otherSpineFor: TFamilySeedStage = (...args) =>
    (...peer) => {
        const other: TFamilyFactProbeStep = otherStartFor(args[0]);
        const spine: TFamilyFactProbeStep = sharesSpineFor(args[0]);
        return other(peer[0]) && spine(peer[0]);
    };

const divergentTwinFor: TFamilySeedStage = (...args) =>
    (...peer) => {
        const located: TFamilyFactProbeStep = otherSpineFor(args[0]);
        const body: TFamilyFactProbeStep = sameBodyFor(args[0]);
        return located(peer[0]) && !body(peer[0]);
    };

const hasFamilyTwinIn: TFamilyPeersStage = (...args) =>
    (...fact) => {
        const twin: TFamilyFactProbeStep = divergentTwinFor(fact[0]);
        return args[0].some(twin);
    };

const toParallelFamilyFinding: TParallelFamilyStep = (...args) => [
    args[0][0],
    "G3",
    "parallel families over one base differ only in leaves",
    "unify the families; parameterise the differing leaves",
    null,
];

const toMismatchedConverseFinding: TMismatchedConverseStep = (...args) => [
    args[0][0],
    "G3",
    "converse arrows between unions of different sizes",
    "no bijection exists; fix a domain or keep one arrow",
    null,
];

const toUndecidableConverseFinding: TUndecidableConverseStep = (...args) => [
    args[0][0],
    "G3",
    "converse arrows over non-enumerable endpoints",
    "carry the claim on named finite literal unions",
    null,
];

const parallelFamilyArm: TUnifyArmStep = (...args) => {
    const here: TFamilyFactProbeStep = atFamilyPath(args[1]);
    const mine: Array<TFamilyFact> = args[0][1].filter(here);
    const scan: TFamilyFactProbeStep = hasFamilyTwinIn(mine);
    const hits: Array<TFamilyFact> = mine.filter(scan);
    const found: TNativeFindingList = hits.map(toParallelFamilyFinding);
    return [found, args[1]];
};

const mismatchedConverseArm: TUnifyArmStep = (...args) => {
    const here: TArrowFactProbeStep = atArrowPath(args[1]);
    const mine: Array<TArrowFact> = args[0][0].filter(here);
    const canon: Array<TArrowFact> = mine.filter(isCanonicalFact);
    const scan: TArrowFactProbeStep = hasConverseIn(mine);
    const paired: Array<TArrowFact> = canon.filter(scan);
    const hits: Array<TArrowFact> = paired.filter(isCountMismatchFact);
    const found: TNativeFindingList = hits
        .map(toMismatchedConverseFinding);
    return [found, args[1]];
};

const undecidableConverseArm: TUnifyArmStep = (...args) => {
    const here: TArrowFactProbeStep = atArrowPath(args[1]);
    const mine: Array<TArrowFact> = args[0][0].filter(here);
    const canon: Array<TArrowFact> = mine.filter(isCanonicalFact);
    const scan: TArrowFactProbeStep = hasConverseIn(mine);
    const paired: Array<TArrowFact> = canon.filter(scan);
    const hits: Array<TArrowFact> = paired.filter(notFiniteBoth);
    const found: TNativeFindingList = hits
        .map(toUndecidableConverseFinding);
    return [found, args[1]];
};

const unifyLint: TUnifyArmStep = (...args) => {
    const familyArm: ReturnType<TUnifyArmStep> = parallelFamilyArm(
        args[0],
        args[1],
    );
    const mismatchArm: ReturnType<TUnifyArmStep> = mismatchedConverseArm(
        args[0],
        args[1],
    );
    const openArm: ReturnType<TUnifyArmStep> = undecidableConverseArm(
        args[0],
        args[1],
    );
    const merged: TNativeFindingList = familyArm[0].concat(
        mismatchArm[0],
        openArm[0],
    );
    return [merged, args[1]];
};
export {
    collectUnifyFacts,
    heldConstraintOf,
    heldDefaultOf,
    inTexts,
    isArrowAlias,
    noneCountOf,
    toRefSeed,
    unifyLint,
};
