import type {
    TMaybeCounterpart,
    TProductionId,
} from "../../core/finding/finding.types.ts";
import type {
    TIsTextStep,
    TTextArg,
} from "../provenance-comments/provenance-comments.types.ts";

type TLineFinding<
    TPath extends string,
    TConstruct extends string,
    TRewrite extends string,
> = [TPath, number, TProductionId, TConstruct, TRewrite, TMaybeCounterpart];

type TLineFindingList<TPath extends string> = Array<
    TLineFinding<TPath, string, string>
>;

type TLineConstruct =
    | "indentation exceeds three levels"
    | "comment carries process provenance";

type TLineRewrite =
    | "keep nesting within twelve leading spaces"
    | "state the constraint or move history to the commit log";

type TLineFindingStepOf<
    TConstruct extends TLineConstruct,
    TRewrite extends TLineRewrite,
> = <TPath extends string>(
    ...args: TLineNumArgs<TPath>
) => TLineFinding<TPath, TConstruct, TRewrite>;

type TMaxColumn = 12;

type TFirstLine = 0;

type TLineStep = 1;

type TTickParity = 2;

type TLineBreak = "\n";

type TLineComment = "//";

type TBlockOpen = "/*";

type TBlockClose = "*/";

type TTemplateTick = "`";

type TClean = false;

type TScanState = [boolean, boolean, boolean];

type TCleanState = [TClean, TClean, TClean];

type TScanCarry<TPath extends string> = [
    TPath,
    TScanState,
    TLineFindingList<TPath>,
    number,
];

type TScanArgs<TPath extends string> = [TScanCarry<TPath>, string];

type TTextWith<TPath extends string> = [string, TPath];

type TIndentBatch<TPath extends string> = [TLineFindingList<TPath>, TPath];

type TStateArg = [TScanState];

type TLineNumArgs<TPath extends string> = [TPath, number];

type TStateProbeStep = (...args: TStateArg) => boolean;

type TIndentAtStep = (...args: TStateTextOf<TScanState>) => boolean;

type TSteppedState<TState extends TScanState> = [TScanState, TState];

type TNextStateStep = <TState extends TScanState>(
    ...args: TStateTextOf<TState>
) => TSteppedState<TState>;

type TStateTextOf<TState extends TScanState> = [TState, string];

type TLeadingStep = (...args: TTextArg) => number;

type TTrimStep = <TText extends string>(
    ...args: TTextOf<TText>
) => TTextWith<TText>;

type TTextOf<TText extends string> = [TText];

type TScanStep = <TPath extends string>(
    ...args: TScanArgs<TPath>
) => TScanCarry<TPath>;

type TIndentLintStep = <TPath extends string>(
    ...args: TTextWith<TPath>
) => TIndentBatch<TPath>;


export type {
    TBlockClose,
    TClean,
    TCleanState,
    TBlockOpen,
    TFirstLine,
    TTextWith,
    TLineBreak,
    TLineComment,
    TLineStep,
    TMaxColumn,
    TTemplateTick,
    TTickParity,
    TIndentBatch,
    TIndentLintStep,
    TIsTextStep,
    TTextOf,
    TLeadingStep,
    TTrimStep,
    TLineFinding,
    TLineFindingList,
    TLineFindingStepOf,
    TIndentAtStep,
    TLineNumArgs,
    TNextStateStep,
    TScanArgs,
    TScanCarry,
    TScanState,
    TScanStep,
    TStateArg,
    TStateTextOf,
    TSteppedState,
    TStateProbeStep,
};
