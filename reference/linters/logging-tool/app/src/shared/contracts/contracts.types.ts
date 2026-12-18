import type { IDependencies } from "./contracts.interfaces.js";

type TZero = 0;

type TOne = 1;

type TMillisecondsPerSecond = 1_000;

type TTrue = true;

type TFalse = false;

type TTruth = TTrue | TFalse;

type TSuccess<D extends string, N extends number> = [
    TTrue,
    D,
    N,
    null,
];

type TFailure<M extends string> = [TFalse, null, TZero, M];

type TTransferResult = TSuccess<string, number> | TFailure<string>;

type TMaybeTransferResult = TTransferResult | null;

type TTransferPhase =
    | "scanning"
    | "transferring"
    | "complete"
    | "failed";

type TMaybeText = string | null;

type TMaybeNumber = number | null;

type TTransferProgress = [
    number,
    TTransferPhase,
    number,
    number,
    number,
    number,
    TMaybeText,
    number,
    TMaybeNumber,
];

type TMaybeTransferProgress = TTransferProgress | null;

type TTransferProgresses = Array<TMaybeTransferProgress>;

type TLoginSuccess<I extends TTextPair> = [TTrue, I, null];

type TLoginFailure = [TFalse, null, string];

type TLoginResult = TLoginSuccess<TTextPair> | TLoginFailure;

type TCell<V extends IDependencies[number]> = [V];

type TTextPair = [string, string];

type TDirectoryCount<D extends string, N extends number> = [D, N];

type TSuccessOf = <D extends string, N extends number>(
    ...result: TDirectoryCount<D, N>
) => TSuccess<D, N>;

type TFailureOf = <M extends string>(
    ...message: TCell<M>
) => TFailure<M>;

type TChecking = "checking";

type TAvailable = "available";

type TUnavailable = "unavailable";

type TDeviceAvailability = TChecking | TAvailable | TUnavailable;

type TDeviceSummary = [number, string, string, TDeviceAvailability];

type TDeviceIndex = TDeviceSummary[0];

type TDeviceSummaryArray<S extends TDeviceSummary> = Array<S>;

type TDeviceSummaries = TDeviceSummaryArray<TDeviceSummary>;

type TMessage = TTransferResult | TDeviceSummaries;

type TIpcChannels = [
    "transfer:start",
    "devices:configured",
    "devices:availability",
    "auth:login",
    "transfer:progress",
];

type TEffectWire<D extends IDependencies> = [VoidFunction, D];

type TEffectWireOf<D extends IDependencies> = <G extends D>(
    ...deps: G
) => TEffectWire<G>;

type TEffectResult<
    D extends IDependencies,
    I extends IDependencies,
> = [D, I];

type TEffectSink<
    D extends IDependencies,
    I extends IDependencies,
> = <G extends D, J extends I>(
    ...state: TEffectResult<G, J>
) => TEffectResult<G, J>;

export type {
    TCell,
    TAvailable,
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
};
