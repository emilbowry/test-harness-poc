import type {
    INativeNode,
    INativeSourceFile,
} from "../../../engine/native/native.interfaces.ts";
import type { TFileOf } from "../dedupe/dedupe.types.ts";
import type {
    TIndentBatch,
    TLineFindingList,
    TLineFindingStepOf,
    TLineNumArgs,
} from "../max-indentation/max-indentation.types.ts";
import type {
    TNativeLocatedArgs,
} from "../totality/totality.types.ts";
import type {
    INativeCommentRange,
} from "./provenance-comments.interfaces.ts";

type TTextArg = [string];

type TIsTextStep = (...args: TTextArg) => boolean;

type TCommentRangeList = Array<INativeCommentRange>;

type TRangeSeed<TFile extends INativeSourceFile> = [
    TFile,
    TCommentRangeList,
];

type TRangeFoldArgs<TFile extends INativeSourceFile> = [
    TRangeSeed<TFile>,
    INativeCommentRange,
];

type TRangeFoldStep = <TFile extends INativeSourceFile>(
    ...args: TRangeFoldArgs<TFile>
) => TRangeSeed<TFile>;

type TNodeRangeFoldArgs<TFile extends INativeSourceFile> = [
    TRangeSeed<TFile>,
    INativeNode,
];

type TNodeRangeFoldStep = <TFile extends INativeSourceFile>(
    ...args: TNodeRangeFoldArgs<TFile>
) => TRangeSeed<TFile>;

type TRangesAtBatch<TText extends string> = [TCommentRangeList, TText];

type TRangesAtStep = <TText extends string>(
    ...args: TLineNumArgs<TText>
) => TRangesAtBatch<TText>;

type TFileRangesBatch<TFile extends INativeSourceFile> = [
    TCommentRangeList,
    TFile,
];

type TFileRangesStep = <TFile extends INativeSourceFile>(
    ...args: TFileOf<TFile>
) => TFileRangesBatch<TFile>;

type TFindingSeed<TPath extends string> = [
    INativeSourceFile,
    TPath,
    TLineFindingList<TPath>,
];

type TFindingFoldArgs<TPath extends string> = [
    TFindingSeed<TPath>,
    INativeCommentRange,
];

type TFindingFoldStep = <TPath extends string>(
    ...args: TFindingFoldArgs<TPath>
) => TFindingSeed<TPath>;

type TCommentArmStep = <TPath extends string>(
    ...args: TNativeLocatedArgs<TPath>
) => TIndentBatch<TPath>;

type TProvenanceStep = TLineFindingStepOf<
    "comment carries process provenance",
    "state the constraint or move history to the commit log"
>;

type TRangeArg = [INativeCommentRange];

type TRangeStartStep = (...args: TRangeArg) => number;

type TRangeProbeStep = (...args: TRangeArg) => boolean;

type TRangeProbeStage = (
    ...args: TFileOf<INativeSourceFile>
) => TRangeProbeStep;
export type {
    TCommentArmStep,
    TCommentRangeList,
    TFileRangesBatch,
    TFileRangesStep,
    TFindingFoldArgs,
    TFindingFoldStep,
    TFindingSeed,
    TIsTextStep,
    TNodeRangeFoldArgs,
    TNodeRangeFoldStep,
    TProvenanceStep,
    TRangeArg,
    TRangeFoldArgs,
    TRangeFoldStep,
    TRangeProbeStage,
    TRangeProbeStep,
    TRangeSeed,
    TRangeStartStep,
    TRangesAtBatch,
    TRangesAtStep,
    TTextArg,
};
