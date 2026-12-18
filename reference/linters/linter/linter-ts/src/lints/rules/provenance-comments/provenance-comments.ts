import {
    getLeadingCommentRanges,
    getTrailingCommentRanges,
} from "typescript7/unstable/ast/scanner";
import type {
    INativeNode,
    INativeSourceFile,
} from "../../../engine/native/native.interfaces.ts";
import { LINE_ORIGIN } from "./provenance-comments.consts.ts";
import { nodesUnder } from "../dedupe/dedupe.ts";
import { orPairOf } from "../parametric-flow/parametric-flow.ts";
import type {
    TLineFinding,
    TLineFindingList,
} from "../max-indentation/max-indentation.types.ts";
import type {
    TCommentArmStep,
    TCommentRangeList,
    TFileRangesStep,
    TFindingFoldStep,
    TFindingSeed,
    TIsTextStep,
    TNodeRangeFoldStep,
    TProvenanceStep,
    TRangeFoldStep,
    TRangeProbeStage,
    TRangeProbeStep,
    TRangeSeed,
    TRangeStartStep,
    TRangesAtStep,
} from "./provenance-comments.types.ts";

const isTaskMarker: TIsTextStep = (...args) =>
    /\b(?:task|ticket|issue|bug|pr|mr)\s*#\d+/i.test(args[0]);

const isCommitMarker: TIsTextStep = (...args) =>
    /\b(?:fixes|closes|resolves)\s+#\d+/i.test(args[0]);

const isNumberedStage: TIsTextStep = (...args) =>
    /\b(?:phase|sprint|session|wave)\s*#?\s*\d+\b/i.test(args[0]);

const isDemonstrativeStage: TIsTextStep = (...args) =>
    /\b(?:this|that|last|next)\s+(?:session|sprint|wave)\b/i.test(args[0]);

const isCurrentStage: TIsTextStep = (...args) =>
    /\b(?:current|previous)\s+(?:session|sprint|wave)\b/i.test(args[0]);

const isChangeMarkerA: TIsTextStep = (...args) =>
    /\b(?:added|changed)\s+in\s+(?:session|sprint|wave)\b/i.test(args[0]);

const isChangeMarkerB: TIsTextStep = (...args) =>
    /\b(?:introduced|updated)\s+in\s+(?:sprint|wave)\b/i.test(args[0]);

const isChangeMarkerC: TIsTextStep = (...args) =>
    /\b(?:removed|moved|renamed)\s+in\s+(?:sprint|wave)\b/i.test(args[0]);

const isAuthorshipMarker: TIsTextStep = (...args) =>
    /\badded by\b|\bchanged during\b|\bas per discussion\b/i.test(args[0]);

const isOwnerTodo: TIsTextStep = (...args) => /\bTODO\s*\(/.test(args[0]);

const isTrackerShape: TIsTextStep = (...args) =>
    /\b[A-Z][A-Z]+-\d+\b/.test(args[0]);

const isStandardKey: TIsTextStep = (...args) =>
    /\b(?:ANSI|CRC|CVE|ECMA|IEEE|ISO|RFC|SHA|UTF)-\d+\b/.test(args[0]);

const isTrackerKey: TIsTextStep = (...args) =>
    isTrackerShape(args[0]) && !isStandardKey(args[0]);

const isReferenceMarker: TIsTextStep = (...args) => {
    const task: ReturnType<TIsTextStep> = isTaskMarker(args[0]);
    const commit: ReturnType<TIsTextStep> = isCommitMarker(args[0]);
    return orPairOf(task, commit);
};

const isStageMarker: TIsTextStep = (...args) => {
    const numbered: ReturnType<TIsTextStep> = isNumberedStage(args[0]);
    const named: ReturnType<TIsTextStep> = isDemonstrativeStage(args[0]);
    return orPairOf(numbered, named);
};

const isChangeMarkerAB: TIsTextStep = (...args) => {
    const added: ReturnType<TIsTextStep> = isChangeMarkerA(args[0]);
    const updated: ReturnType<TIsTextStep> = isChangeMarkerB(args[0]);
    return orPairOf(added, updated);
};

const isChangeMarker: TIsTextStep = (...args) => {
    const early: ReturnType<TIsTextStep> = isChangeMarkerAB(args[0]);
    const moved: ReturnType<TIsTextStep> = isChangeMarkerC(args[0]);
    return orPairOf(early, moved);
};

const isProcessMarker: TIsTextStep = (...args) => {
    const authored: ReturnType<TIsTextStep> = isAuthorshipMarker(args[0]);
    const owned: ReturnType<TIsTextStep> = isOwnerTodo(args[0]);
    return orPairOf(authored, owned);
};

const isPointerMarker: TIsTextStep = (...args) => {
    const referenced: ReturnType<TIsTextStep> = isReferenceMarker(args[0]);
    const tracked: ReturnType<TIsTextStep> = isTrackerKey(args[0]);
    return orPairOf(referenced, tracked);
};

const isStageOrChange: TIsTextStep = (...args) => {
    const staged: ReturnType<TIsTextStep> = isStageMarker(args[0]);
    const changed: ReturnType<TIsTextStep> = isChangeMarker(args[0]);
    return orPairOf(staged, changed);
};

const isNarrationMarker: TIsTextStep = (...args) => {
    const staged: ReturnType<TIsTextStep> = isStageOrChange(args[0]);
    const current: ReturnType<TIsTextStep> = isCurrentStage(args[0]);
    return orPairOf(staged, current);
};

const isProcessNarration: TIsTextStep = (...args) => {
    const narrated: ReturnType<TIsTextStep> = isNarrationMarker(args[0]);
    const processed: ReturnType<TIsTextStep> = isProcessMarker(args[0]);
    return orPairOf(narrated, processed);
};

const isProvenanceText: TIsTextStep = (...args) => {
    const narrated: ReturnType<TIsTextStep> = isProcessNarration(args[0]);
    const pointed: ReturnType<TIsTextStep> = isPointerMarker(args[0]);
    return orPairOf(narrated, pointed);
};

const leadingRangesAt: TRangesAtStep = (...args) => {
    const got: TCommentRangeList = getLeadingCommentRanges(
        args[0],
        args[1],
    ) ?? [];
    return [got, args[0]];
};

const trailingRangesAt: TRangesAtStep = (...args) => {
    const got: TCommentRangeList = getTrailingCommentRanges(
        args[0],
        args[1],
    ) ?? [];
    return [got, args[0]];
};

const foldNodeRanges: TNodeRangeFoldStep = (...args) => {
    const lead: ReturnType<TRangesAtStep> = leadingRangesAt(
        args[0][0].text,
        args[1].pos,
    );
    const trail: ReturnType<TRangesAtStep> = trailingRangesAt(
        args[0][0].text,
        args[1].end,
    );
    const grown: TCommentRangeList = args[0][1].concat(lead[0], trail[0]);
    return [args[0][0], grown];
};

const drainRangeStart: TRangeStartStep = (...args) => args[0].pos;

const foldSeenRange: TRangeFoldStep = (...args) => {
    const starts: Array<number> = args[0][1].map(drainRangeStart);
    const seen: ReturnType<TIsTextStep> = starts.includes(args[1].pos);
    const kept: TCommentRangeList = seen ? [] : [args[1]];
    return [args[0][0], args[0][1].concat(kept)];
};

const commentRangesIn: TFileRangesStep = (...args) => {
    const bag: Array<INativeNode> = nodesUnder(args[0])[0];
    const seeded: TRangeSeed<typeof args[0]> = [args[0], []];
    const collected: TRangeSeed<typeof args[0]> = bag
        .reduce(foldNodeRanges, seeded);
    const emptied: TRangeSeed<typeof args[0]> = [args[0], []];
    const deduped: TRangeSeed<typeof args[0]> = collected[1]
        .reduce(foldSeenRange, emptied);
    return [deduped[1], args[0]];
};

const isProvenanceRangeFor: TRangeProbeStage = (...args) =>
    (...range) => {
        const text: ReturnType<INativeNode["getText"]> = args[0].text
            .slice(range[0].pos, range[0].end);
        return isProvenanceText(text);
    };

const toProvenanceFinding: TProvenanceStep = (...args) => [
    args[0],
    args[1],
    "D11",
    "comment carries process provenance",
    "state the constraint or move history to the commit log",
    null,
];

const foldRangeFinding: TFindingFoldStep = (...args) => {
    const at: ReturnType<
        INativeSourceFile["getLineAndCharacterOfPosition"]
    > = args[0][0].getLineAndCharacterOfPosition(args[1].pos);
    const line: ReturnType<TRangeStartStep> = at.line + LINE_ORIGIN;
    const found: TLineFinding<
        typeof args[0][1],
        "comment carries process provenance",
        "state the constraint or move history to the commit log"
    > = toProvenanceFinding(args[0][1], line);
    const grown: TLineFindingList<typeof args[0][1]> = args[0][2]
        .concat([found]);
    return [args[0][0], args[0][1], grown];
};

const provenanceCommentsLint: TCommentArmStep = (...args) => {
    const ranges: ReturnType<TFileRangesStep> = commentRangesIn(args[0]);
    const probe: TRangeProbeStep = isProvenanceRangeFor(args[0]);
    const hits: TCommentRangeList = ranges[0].filter(probe);
    const seeded: TFindingSeed<typeof args[1]> = [args[0], args[1], []];
    const folded: TFindingSeed<typeof args[1]> = hits
        .reduce(foldRangeFinding, seeded);
    return [folded[2], args[1]];
};
export { provenanceCommentsLint };
