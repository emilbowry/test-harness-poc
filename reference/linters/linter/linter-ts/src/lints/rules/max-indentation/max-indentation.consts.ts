import type {
    TBlockClose,
    TBlockOpen,
    TFirstLine,
    TLineBreak,
    TLineComment,
    TLineStep,
    TMaxColumn,
    TCleanState,
    TTemplateTick,
    TTickParity,
} from "./max-indentation.types.ts";

const MAX_INDENT_COLUMN: TMaxColumn = 12;

const FIRST_LINE: TFirstLine = 0;

const LINE_STEP: TLineStep = 1;

const TICK_PARITY: TTickParity = 2;

const NO_REMAINDER: TFirstLine = 0;

const LINE_BREAK: TLineBreak = "\n";

const LINE_COMMENT: TLineComment = "//";

const BLOCK_OPEN: TBlockOpen = "/*";

const BLOCK_CLOSE: TBlockClose = "*/";

const TEMPLATE_TICK: TTemplateTick = "`";

const CLEAN_STATE: TCleanState = [false, false, false];
export {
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
};
