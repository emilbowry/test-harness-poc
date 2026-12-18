import type {
    TAvailable,
    TChecking,
    TFalse,
    TIpcChannels,
    TMillisecondsPerSecond,
    TTrue,
    TUnavailable,
    TZero,
} from "./contracts.types.js";

const IPC_CHANNELS: TIpcChannels = [
    "transfer:start",
    "devices:configured",
    "devices:availability",
    "auth:login",
    "transfer:progress",
];

const FALSE: TFalse = false;

const TRUE: TTrue = true;

const ZERO: TZero = 0;

const MILLISECONDS_PER_SECOND: TMillisecondsPerSecond = 1_000;

const CHECKING: TChecking = "checking";

const AVAILABLE: TAvailable = "available";

const UNAVAILABLE: TUnavailable = "unavailable";

export {
    AVAILABLE,
    CHECKING,
    FALSE,
    IPC_CHANNELS,
    MILLISECONDS_PER_SECOND,
    TRUE,
    UNAVAILABLE,
    ZERO,
};
