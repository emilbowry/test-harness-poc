import { FALSE, TRUE, ZERO } from "./contracts.consts.js";
import type {
    TFailureOf,
    TSuccessOf,
} from "./contracts.types.js";

const successOf: TSuccessOf = (...result) => [
    TRUE,
    result[0],
    result[1],
    null,
];

const failureOf: TFailureOf = (...message) => [
    FALSE,
    null,
    ZERO,
    message[0],
];

export { failureOf, successOf };
export {
    AVAILABLE,
    CHECKING,
    FALSE,
    IPC_CHANNELS,
    MILLISECONDS_PER_SECOND,
    TRUE,
    UNAVAILABLE,
    ZERO,
} from "./contracts.consts.js";
export type {
    IAsyncPromise,
    IDependencies,
    IPathBoundary,
    IProcessBoundary,
} from "./contracts.interfaces.js";
export type {
    TAvailable,
    TCell,
    TChecking,
    TDirectoryCount,
    TDeviceSummaries,
    TDeviceAvailability,
    TDeviceIndex,
    TDeviceSummary,
    TDeviceSummaryArray,
    TEffectWire,
    TEffectWireOf,
    TEffectResult,
    TEffectSink,
    TFailure,
    TFailureOf,
    TFalse,
    TIpcChannels,
    TMessage,
    TMaybeTransferResult,
    TMaybeTransferProgress,
    TMaybeNumber,
    TMaybeText,
    TLoginFailure,
    TLoginResult,
    TLoginSuccess,
    TMillisecondsPerSecond,
    TOne,
    TSuccess,
    TSuccessOf,
    TTextPair,
    TTransferResult,
    TTransferPhase,
    TTransferProgress,
    TTransferProgresses,
    TTruth,
    TTrue,
    TUnavailable,
    TZero,
} from "./contracts.types.js";
