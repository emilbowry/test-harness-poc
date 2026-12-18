import type {
    IDependencies,
} from "../../shared/contracts/contracts.js";
import type {
    TAutoMargin,
    TAvailabilityRefresh,
    TBodyCss,
    TByteScales,
    TMaxWidth,
    TMinHeight,
    TResponsivePadding,
    TTransferPhaseEntries,
    TTransferPhaseEntry,
} from "./app.types.js";

const BODY_CSS: TBodyCss = "body{margin:0}";

const AUTO_MARGIN: TAutoMargin = "0 auto";

const MAX_WIDTH: TMaxWidth = 960;

const MIN_HEIGHT: TMinHeight = "100vh";

const RESPONSIVE_PADDING: TResponsivePadding = "clamp(18px, 4vw, 48px)";

const BYTE_SCALES: TByteScales = [
    [1, "B", 0],
    [1_000, "KB", 1],
    [1_000_000, "MB", 1],
    [1_000_000_000, "GB", 1],
];

const SCANNING_PHASE: TTransferPhaseEntry = ["scanning", "scanning"];

const TRANSFERRING_PHASE: TTransferPhaseEntry = [
    "transferring",
    "transferring",
];

const COMPLETE_PHASE: TTransferPhaseEntry = ["complete", "complete"];

const FAILED_PHASE: TTransferPhaseEntry = ["failed", "failed"];

const TRANSFER_PHASES: TTransferPhaseEntries = [
    SCANNING_PHASE,
    TRANSFERRING_PHASE,
    COMPLETE_PHASE,
    FAILED_PHASE,
];

const TRANSFER_PHASE_NAMES: IDependencies = [
    "scanning",
    "transferring",
    "complete",
    "failed",
];

const ACTIVE_TRANSFER_PHASES: IDependencies = [
    "scanning",
    "transferring",
];

const AVAILABILITY_REFRESH: TAvailabilityRefresh = [
    1_000,
    "availability",
];

export {
    AUTO_MARGIN,
    ACTIVE_TRANSFER_PHASES,
    AVAILABILITY_REFRESH,
    BODY_CSS,
    BYTE_SCALES,
    MAX_WIDTH,
    MIN_HEIGHT,
    RESPONSIVE_PADDING,
    TRANSFER_PHASES,
    TRANSFER_PHASE_NAMES,
};
