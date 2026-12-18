import {
    BLOCK_CLOSE,
    BLOCK_OPEN,
    CLEAN_STATE,
    FIRST_LINE,
    LINE_BREAK,
    LINE_COMMENT,
    LINE_STEP,
    MAX_INDENT_COLUMN,
    NO_REMAINDER,
    TEMPLATE_TICK,
    TICK_PARITY,
} from "./max-indentation.consts.ts";
import type {
    TIndentAtStep,
    TIndentLintStep,
    TLeadingStep,
    TLineFinding,
    TLineFindingList,
    TScanCarry,
    TLineFindingStepOf,
    TIsTextStep,
    TTrimStep,
    TNextStateStep,
    TScanState,
    TScanStep,
    TStateProbeStep,
} from "./max-indentation.types.ts";

const leadingWidthOf: TLeadingStep = (...args) => {
    const bare: ReturnType<TLeadingStep> = args[0].trimStart().length;
    return args[0].length - bare;
};

const isBlankLine: TIsTextStep = (...args) =>
    args[0].trim().length === NO_REMAINDER;

const trimmedOf: TTrimStep = (...args) => [args[0].trimStart(), args[0]];

const opensComment: TIsTextStep = (...args) => {
    const bare: ReturnType<TIsTextStep> = trimmedOf(args[0])[0]
        .startsWith(LINE_COMMENT);
    const blocked: ReturnType<TIsTextStep> = trimmedOf(args[0])[0]
        .startsWith(BLOCK_OPEN);
    return bare || blocked;
};

const carriesTemplate: TIsTextStep = (...args) => {
    const ticks: Array<string> = args[0].split(TEMPLATE_TICK);
    const rest: ReturnType<TLeadingStep> = ticks.length % TICK_PARITY;
    return rest === NO_REMAINDER;
};

const carriesBlockOpen: TIsTextStep = (...args) => {
    const opened: ReturnType<TIsTextStep> = args[0].includes(BLOCK_OPEN);
    return opened && !args[0].includes(BLOCK_CLOSE);
};

const carriesBlockClose: TIsTextStep = (...args) =>
    args[0].includes(BLOCK_CLOSE);

const nextState: TNextStateStep = (...args) => {
    const inBlock: ReturnType<TIndentAtStep> = blockAfter(args[0], args[1]);
    const inTemplate: ReturnType<TIndentAtStep> = templateAfter(
        args[0],
        args[1],
    );
    const grown: TScanState = [inBlock, inTemplate, args[0][2]];
    return [grown, args[0]];
};


const blockAfter: TIndentAtStep = (...args) =>
    args[0][0]
        ? !carriesBlockClose(args[1])
        : opensBlock(args[0], args[1]);

const opensBlock: TIndentAtStep = (...args) =>
    !args[0][1] && carriesBlockOpen(args[1]);

const templateAfter: TIndentAtStep = (...args) =>
    args[0][0] ? args[0][1] : flippedTemplate(args[0], args[1]);

const flippedTemplate: TIndentAtStep = (...args) =>
    carriesTemplate(args[1]) ? !args[0][1] : args[0][1];

const isCarried: TStateProbeStep = (...args) => args[0][0] || args[0][1];

const isSkippedLine: TIndentAtStep = (...args) =>
    isCarried(args[0]) || isBlankLine(args[1]);

const startsToken: TIndentAtStep = (...args) => {
    const skipped: ReturnType<TIndentAtStep> = isSkippedLine(
        args[0],
        args[1],
    );
    return !skipped && !opensComment(args[1]);
};

const isOverIndented: TIsTextStep = (...args) => {
    const width: ReturnType<TLeadingStep> = leadingWidthOf(args[0]);
    return width > MAX_INDENT_COLUMN;
};

const isViolation: TIndentAtStep = (...args) =>
    startsToken(args[0], args[1]) && isOverIndented(args[1]);

const toIndentFinding: TLineFindingStepOf<
    "indentation exceeds three levels",
    "keep nesting within twelve leading spaces"
> = (...args) => [
    args[0],
    args[1],
    "E2",
    "indentation exceeds three levels",
    "keep nesting within twelve leading spaces",
    null,
];

const scanLine: TScanStep = (...args) => {
    const line: ReturnType<TIndentAtStep> = isViolation(
        args[0][1],
        args[1],
    );
    const at: ReturnType<TLeadingStep> = args[0][3] + LINE_STEP;
    const found: TLineFinding<
        typeof args[0][0],
        "indentation exceeds three levels",
        "keep nesting within twelve leading spaces"
    > = toIndentFinding(
        args[0][0],
        at,
    );
    const kept: TLineFindingList<typeof args[0][0]> = line ? [found] : [];
    const grown: TLineFindingList<typeof args[0][0]> = args[0][2]
        .concat(kept);
    const stepped: ReturnType<TNextStateStep> = nextState(
        args[0][1],
        args[1],
    );
    return [args[0][0], stepped[0], grown, at];
};

const maxIndentationLint: TIndentLintStep = (...args) => {
    const lines: Array<string> = args[0].split(LINE_BREAK);
    const seeded: TScanCarry<typeof args[1]> = [
        args[1],
        CLEAN_STATE,
        [],
        FIRST_LINE,
    ];
    const scanned: TScanCarry<typeof args[1]> = lines
        .reduce(scanLine, seeded);
    return [scanned[2], args[1]];
};
export { maxIndentationLint };
