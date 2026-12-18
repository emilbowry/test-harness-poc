import {
    collectDedupeFacts,
    dedupeLint,
} from "../../lints/rules/dedupe/dedupe.ts";
import type {
    TNativeFindingList,
} from "../../lints/rules/dedupe/dedupe.types.ts";
import {
    collectRefineFacts,
    refineLint,
} from "../../lints/rules/refine/refine.ts";
import {
    collectUnifyFacts,
    unifyLint,
} from "../../lints/rules/unify/unify.ts";
import {
    collectMappedPiFacts,
    validMappedPiLint,
} from "../../lints/rules/valid-mapped-pi/valid-mapped-pi.ts";
import {
    collectFlowFacts,
    parametricFlowLint,
} from "../../lints/rules/parametric-flow/parametric-flow.ts";
import {
    collectRelevantFacts,
    relevantTypeParamsLint,
} from "../../lints/rules/relevant-type-params/relevant-type-params.ts";
import {
    collectAliasFacts,
    constAliasLint,
    typesInTypeFilesLint,
} from "../../lints/rules/types-in-type-files/types-in-type-files.ts";
import {
    collectSubsumedFacts,
    subsumedLint,
    validUnionLint,
} from "../../lints/rules/valid-union/valid-union.ts";
import {
    collectConstFacts,
    constsInConstFilesLint,
} from "../../lints/rules/consts-in-const-files/consts-in-const-files.ts";
import {
    collectStyleFacts,
    stylesInStyleFilesLint,
} from "../../lints/rules/styles-in-style-files/styles-in-style-files.ts";
import {
    bindingFormLint,
    collectLostFacts,
    collectUnresolvableFacts,
    lostStructureLint,
    unresolvableLint,
} from "../../lints/rules/binding-form/binding-form.ts";
import {
    collectStagedFacts,
    gratuitousLint,
    stagedArrowLint,
} from "../../lints/rules/staged-arrow/staged-arrow.ts";
import {
    collectFnTypeFacts,
    validFnTypeCarriedLint,
    validFnTypeLint,
} from "../../lints/rules/valid-fn-type/valid-fn-type.ts";
import {
    collectLiteralFacts,
    definedLiteralsLint,
} from "../../lints/rules/defined-literals/defined-literals.ts";
import {
    collectOverloadFacts,
    noOverloadsLint,
} from "../../lints/rules/no-overloads/no-overloads.ts";
import {
    collectDeadFacts,
    noDeadComponentsLint,
} from "../../lints/rules/no-dead-components/no-dead-components.ts";
import {
    collectMintedFacts,
    mintedLint,
    unanchoredArm,
} from "../../lints/rules/boundary-wraps-external/boundary-wraps-external.ts";
import { noFiatNominalLint } from
    "../../lints/rules/no-fiat-nominal/no-fiat-nominal.ts";
import { noIdentityAliasLint } from
    "../../lints/rules/no-identity-alias/no-identity-alias.ts";
import { noAnonymousObjectTypeLint } from
    "../../lints/rules/no-anonymous-object-type/no-anonymous-object-type.ts";
import { noOptionalLint } from "../../lints/rules/no-optional/no-optional.ts";
import { noAbsentFormsLint } from
    "../../lints/rules/no-absent-forms/no-absent-forms.ts";
import { validTupleLint } from "../../lints/rules/valid-tuple/valid-tuple.ts";
import { typeAnfLint } from "../../lints/rules/type-anf/type-anf.ts";
import { constructiveEliminationLint } from
    "../../lints/rules/constructive-elimination/constructive-elimination.ts";
import { validTypeParamsLint } from
    "../../lints/rules/valid-type-params/valid-type-params.ts";
import { termAnfLint } from "../../lints/rules/term-anf/term-anf.ts";
import { dispatchRecordLint } from
    "../../lints/rules/dispatch-record/dispatch-record.ts";
import { noBannedTermsLint } from
    "../../lints/rules/no-banned-terms/no-banned-terms.ts";
import { noHiddenAxisLint } from
    "../../lints/rules/no-hidden-axis/no-hidden-axis.ts";
import { boundaryFormLint } from
    "../../lints/rules/boundary-form/boundary-form.ts";
import { noLocalBoundaryImportsLint } from
    "../../lints/rules/no-local-boundary-imports/no-local-boundary-imports.ts";
import { noUnknownLint } from "../../lints/rules/no-unknown/no-unknown.ts";
import { jsxDepthLint } from "../../lints/rules/jsx-depth/jsx-depth.ts";
import { totalityLint } from "../../lints/rules/totality/totality.ts";
import { provenanceCommentsLint } from
    "../../lints/rules/provenance-comments/provenance-comments.ts";
import type {
    TCommentArmStep,
} from "../../lints/rules/provenance-comments/provenance-comments.types.ts";
import { maxIndentationLint } from
    "../../lints/rules/max-indentation/max-indentation.ts";
import type {
    TIndentBatch,
    TLineFindingList,
} from "../../lints/rules/max-indentation/max-indentation.types.ts";
import type {
    TFactsStep,
    THomePath,
    TFileArmStep,
    TProjectFacts,
} from "./pipeline.types.ts";

const collectProjectFacts: TFactsStep = (...args) => {
    const aliased: ReturnType<typeof collectAliasFacts> = collectAliasFacts(
        args[0],
    );
    const subsumed: ReturnType<typeof collectSubsumedFacts> =
        collectSubsumedFacts(args[0]);
    const consted: ReturnType<typeof collectConstFacts> = collectConstFacts(
        args[0],
    );
    const styled: ReturnType<typeof collectStyleFacts> = collectStyleFacts(
        args[0],
    );
    const lost: ReturnType<typeof collectLostFacts> = collectLostFacts(
        args[0],
    );
    const unresolvable: ReturnType<typeof collectUnresolvableFacts> =
        collectUnresolvableFacts(args[0]);
    const staged: ReturnType<typeof collectStagedFacts> = collectStagedFacts(
        args[0],
    );
    const fnTyped: ReturnType<typeof collectFnTypeFacts> = collectFnTypeFacts(
        args[0],
    );
    const mapped: ReturnType<typeof collectMappedPiFacts> =
        collectMappedPiFacts(args[0]);
    const literal: ReturnType<typeof collectLiteralFacts> =
        collectLiteralFacts(args[0]);
    const flowed: ReturnType<typeof collectFlowFacts> = collectFlowFacts(
        args[0],
    );
    const relevant: ReturnType<typeof collectRelevantFacts> =
        collectRelevantFacts(args[0]);
    const overload: ReturnType<typeof collectOverloadFacts> =
        collectOverloadFacts(args[0]);
    const dead: ReturnType<typeof collectDeadFacts> = collectDeadFacts(
        args[0],
    );
    const minted: ReturnType<typeof collectMintedFacts> = collectMintedFacts(
        args[0],
    );
    const deduped: ReturnType<typeof collectDedupeFacts> =
        collectDedupeFacts(args[0]);
    const unified: ReturnType<typeof collectUnifyFacts> = collectUnifyFacts(
        args[0],
    );
    const refined: ReturnType<typeof collectRefineFacts> =
        collectRefineFacts(args[0]);
    const facts: TProjectFacts = [
        aliased[0],
        subsumed[0],
        consted[0],
        styled[0],
        lost[0],
        unresolvable[0],
        staged[0],
        fnTyped[0],
        mapped[0],
        literal[0],
        flowed[0],
        relevant[0],
        overload[0],
        dead[0],
        minted[0],
        deduped[0],
        unified[0],
        refined[0],
    ];
    return [facts, args[0]];
};

const strataFindings: TFileArmStep = (...args) => {
    const home: THomePath = args[1].fileName;
    const typed: ReturnType<TFileArmStep> = typesInTypeFilesLint(
        args[1],
        args[2],
    );
    const aliased: ReturnType<TFileArmStep> = constAliasLint(
        args[0][0],
        home,
    );
    const nominal: ReturnType<TFileArmStep> = noFiatNominalLint(
        args[1],
        args[2],
    );
    const identity: ReturnType<TFileArmStep> = noIdentityAliasLint(
        args[1],
        args[2],
    );
    const anonymous: ReturnType<TFileArmStep> = noAnonymousObjectTypeLint(
        args[1],
        args[2],
    );
    const optional: ReturnType<TFileArmStep> = noOptionalLint(
        args[1],
        args[2],
    );
    const absent: ReturnType<TFileArmStep> = noAbsentFormsLint(
        args[1],
        args[2],
    );
    const unioned: ReturnType<TFileArmStep> = validUnionLint(
        args[1],
        args[2],
    );
    const merged: TNativeFindingList = typed[0].concat(
        aliased[0],
        nominal[0],
        identity[0],
        anonymous[0],
        optional[0],
        absent[0],
        unioned[0],
    );
    return [merged, args[2]];
};

const formFindings: TFileArmStep = (...args) => {
    const home: THomePath = args[1].fileName;
    const subsumed: ReturnType<TFileArmStep> = subsumedLint(
        args[0][1],
        home,
    );
    const tupled: ReturnType<TFileArmStep> = validTupleLint(args[1], args[2]);
    const typeAnf: ReturnType<TFileArmStep> = typeAnfLint(args[1], args[2]);
    const eliminated: ReturnType<TFileArmStep> = constructiveEliminationLint(
        args[1],
        args[2],
    );
    const params: ReturnType<TFileArmStep> = validTypeParamsLint(
        args[1],
        args[2],
    );
    const termAnf: ReturnType<TFileArmStep> = termAnfLint(args[1], args[2]);
    const dispatch: ReturnType<TFileArmStep> = dispatchRecordLint(
        args[1],
        args[2],
    );
    const banned: ReturnType<TFileArmStep> = noBannedTermsLint(
        args[1],
        args[2],
    );
    const merged: TNativeFindingList = subsumed[0].concat(
        tupled[0],
        typeAnf[0],
        eliminated[0],
        params[0],
        termAnf[0],
        dispatch[0],
        banned[0],
    );
    return [merged, args[2]];
};

const placementFindings: TFileArmStep = (...args) => {
    const home: THomePath = args[1].fileName;
    const hidden: ReturnType<TFileArmStep> = noHiddenAxisLint(
        args[1],
        args[2],
    );
    const boundary: ReturnType<TFileArmStep> = boundaryFormLint(
        args[1],
        args[2],
    );
    const consted: ReturnType<TFileArmStep> = constsInConstFilesLint(
        args[0][2],
        home,
    );
    const styled: ReturnType<TFileArmStep> = stylesInStyleFilesLint(
        args[0][3],
        home,
    );
    const local: ReturnType<TFileArmStep> = noLocalBoundaryImportsLint(
        args[1],
        args[2],
    );
    const unknown: ReturnType<TFileArmStep> = noUnknownLint(args[1], args[2]);
    const bound: ReturnType<TFileArmStep> = bindingFormLint(args[1], args[2]);
    const lost: ReturnType<TFileArmStep> = lostStructureLint(
        args[0][4],
        home,
    );
    const merged: TNativeFindingList = hidden[0].concat(
        boundary[0],
        consted[0],
        styled[0],
        local[0],
        unknown[0],
        bound[0],
        lost[0],
    );
    return [merged, args[2]];
};

const arrowFindings: TFileArmStep = (...args) => {
    const home: THomePath = args[1].fileName;
    const unresolvable: ReturnType<TFileArmStep> = unresolvableLint(
        args[0][5],
        home,
    );
    const staged: ReturnType<TFileArmStep> = stagedArrowLint(
        args[1],
        args[2],
    );
    const gratuitous: ReturnType<TFileArmStep> = gratuitousLint(
        args[0][6],
        home,
    );
    const fnTyped: ReturnType<TFileArmStep> = validFnTypeLint(
        args[1],
        args[2],
    );
    const carried: ReturnType<TFileArmStep> = validFnTypeCarriedLint(
        args[0][7],
        home,
    );
    const mapped: ReturnType<TFileArmStep> = validMappedPiLint(
        args[0][8],
        home,
    );
    const literal: ReturnType<TFileArmStep> = definedLiteralsLint(
        args[0][9],
        home,
    );
    const flowed: ReturnType<TFileArmStep> = parametricFlowLint(
        args[0][10],
        home,
    );
    const merged: TNativeFindingList = unresolvable[0].concat(
        staged[0],
        gratuitous[0],
        fnTyped[0],
        carried[0],
        mapped[0],
        literal[0],
        flowed[0],
    );
    return [merged, args[2]];
};

const reachFindings: TFileArmStep = (...args) => {
    const home: THomePath = args[1].fileName;
    const relevant: ReturnType<TFileArmStep> = relevantTypeParamsLint(
        args[0][11],
        home,
    );
    const overload: ReturnType<TFileArmStep> = noOverloadsLint(
        args[0][12],
        home,
    );
    const dead: ReturnType<TFileArmStep> = noDeadComponentsLint(
        args[0][13],
        home,
    );
    const unanchored: ReturnType<TFileArmStep> = unanchoredArm(
        args[1],
        args[2],
    );
    const minted: ReturnType<TFileArmStep> = mintedLint(args[0][14], home);
    const jsx: ReturnType<TFileArmStep> = jsxDepthLint(args[1], args[2]);
    const merged: TNativeFindingList = relevant[0].concat(
        overload[0],
        dead[0],
        unanchored[0],
        minted[0],
        jsx[0],
    );
    return [merged, args[2]];
};

const factArmFindings: TFileArmStep = (...args) => {
    const strata: ReturnType<TFileArmStep> = strataFindings(
        args[0],
        args[1],
        args[2],
    );
    const forms: ReturnType<TFileArmStep> = formFindings(
        args[0],
        args[1],
        args[2],
    );
    const placed: ReturnType<TFileArmStep> = placementFindings(
        args[0],
        args[1],
        args[2],
    );
    const arrows: ReturnType<TFileArmStep> = arrowFindings(
        args[0],
        args[1],
        args[2],
    );
    const reached: ReturnType<TFileArmStep> = reachFindings(
        args[0],
        args[1],
        args[2],
    );
    const merged: TNativeFindingList = strata[0].concat(
        forms[0],
        placed[0],
        arrows[0],
        reached[0],
    );
    return [merged, args[2]];
};

const graphArmFindings: TFileArmStep = (...args) => {
    const home: THomePath = args[1].fileName;
    const deduped: ReturnType<TFileArmStep> = dedupeLint(
        args[0][15],
        home,
    );
    const unified: ReturnType<TFileArmStep> = unifyLint(args[0][16], home);
    const total: ReturnType<TFileArmStep> = totalityLint(args[1], args[2]);
    const refined: ReturnType<TFileArmStep> = refineLint(
        args[0][17],
        home,
    );
    const merged: TNativeFindingList = deduped[0].concat(
        unified[0],
        total[0],
        refined[0],
    );
    return [merged, args[2]];
};

const lineArmFindings: TCommentArmStep = (...args) => {
    const commented: TIndentBatch<typeof args[1]> = provenanceCommentsLint(
        args[0],
        args[1],
    );
    const indented: TIndentBatch<typeof args[1]> = maxIndentationLint(
        args[0].text,
        args[1],
    );
    const merged: TLineFindingList<typeof args[1]> = commented[0].concat(
        indented[0],
    );
    return [merged, args[1]];
};
export {
    collectProjectFacts,
    factArmFindings,
    graphArmFindings,
    lineArmFindings,
};
