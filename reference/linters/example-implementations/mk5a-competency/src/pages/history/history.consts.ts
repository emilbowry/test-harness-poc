import type {
    THistoryTitle,
    TStages,
    TViews,
    TWtSegs,
} from "./history.types";

const HISTORY_TITLE: THistoryTitle = "Task History";

const VIEWS: TViews = ["List", "Board"];

const STAGES: TStages = ["Not started", "In progress", "Complete"];

const WT_SEGS: TWtSegs = "wt-segs";

export { HISTORY_TITLE, STAGES, VIEWS, WT_SEGS };
